package in.winch.sdk;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.telephony.PhoneStateListener;
import android.telephony.TelephonyCallback;
import android.telephony.TelephonyManager;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

/**
 * Lifecycle-bound Android host signal adapter. It observes call-state metadata only;
 * it does not capture audio, caller numbers, contacts, screenshots, or account data.
 * The host remains responsible for requesting permissions and bank-owned events.
 */
public final class WinchSignals {
    public static final int CONTRACT_VERSION=2;
    private static final long ATTEMPT_TTL_MS=20*60*1000L;
    private static final int MAX_ATTEMPTS=200,MAX_TRANSITIONS=128;
    private final Activity host;
    private final Object lock=new Object();
    private final ArrayDeque<Transition> transitions=new ArrayDeque<>();
    private final Map<String,Entry> attempts=new HashMap<>();
    private final Map<Integer,String> lineStates=new HashMap<>();
    private final List<TelephonyManager> modernManagers=new ArrayList<>();
    private final List<CallStateCallback> modernCallbacks=new ArrayList<>();
    private volatile int recordingState=-1;
    private boolean watchingRecording,watchingCalls;
    private final java.util.function.Consumer<Integer> recordingCallback=state->recordingState=state;
    private PhoneStateListener legacyListener;
    private TelephonyManager legacyManager;

    public WinchSignals(Activity host){if(host==null)throw new IllegalArgumentException("host required");this.host=host;}

    public void onStart(){
        if(android.os.Build.VERSION.SDK_INT>=35){
            try{recordingState=host.getWindowManager().addScreenRecordingCallback(host.getMainExecutor(),recordingCallback);watchingRecording=true;}
            catch(SecurityException unavailable){recordingState=-1;}
        }
        startCallMonitoring();
        sampleAndRecord("lifecycle sample");
    }

    public void onStop(){
        if(android.os.Build.VERSION.SDK_INT>=35&&watchingRecording){
            try{host.getWindowManager().removeScreenRecordingCallback(recordingCallback);}catch(RuntimeException ignored){}
            watchingRecording=false;
        }
        stopCallMonitoring();recordingState=-1;
    }

    /** Returns Active/Idle/Ringing only when permission and telephony are available. */
    public String callState(){return sampleAndRecord("Android TelephonyManager");}
    public int hostRecordingState(){return recordingState;}
    /** Diagnostic for capture of the host's own visible window; not a remote-access signal. */
    public int hostWindowCaptureState(){return recordingState;}

    /** Snapshot the current platform support without collecting call content or identity. */
    public JSONObject capabilities(){
        JSONObject result=new JSONObject();JSONArray values=new JSONArray();
        try{
            result.put("contractVersion",CONTRACT_VERSION);
            for(int i=1;i<=13;i++){
                String id=String.format(java.util.Locale.ROOT,"S%02d",i);
                String capability=i<=2?"Android telephony call-state metadata":"Issuer or approved provider feed required";
                String status=i<=2?(hasPhonePermission()?"permission-dependent":"permission-required"):"external-feed-required";
                values.put(new JSONObject().put("id",id).put("capability",capability).put("status",status));
            }
            result.put("signals",values);
        }catch(JSONException ignored){}
        return result;
    }

    /** Capture the separate payment-entry boundary. Call this when the host opens payment flow. */
    public String beginPayment(String attemptId){
        requireAttempt(attemptId);long now=System.currentTimeMillis();String state=sampleAndRecord("Android payment-entry sample");
        long sequence;
        synchronized(lock){
            sweep(now);if(attempts.size()>=MAX_ATTEMPTS&&!attempts.containsKey(attemptId))attempts.remove(attempts.keySet().iterator().next());
            sequence=transitionSequence();attempts.put(attemptId,new Entry(attemptId,state,now,sequence));
        }
        try{
            JSONObject out=new JSONObject();out.put("contractVersion",CONTRACT_VERSION);out.put("attempt",attemptId);
            out.put("entryState",state);out.put("entryAt",now);out.put("entrySequence",sequence);
            out.put("entryObservation",observation("S02",state,"Active".equals(state)?Boolean.TRUE:"Idle".equals(state)||"Ringing".equals(state)?Boolean.FALSE:null,
                now,"Android payment-entry call-state sample",quality(state)));
            return out.toString();
        }catch(JSONException ex){throw new IllegalStateException("Could not encode payment-entry evidence",ex);}
    }

    /** Capture submission and the call transitions observed since payment entry. */
    public String observeBeforeSubmit(String attemptId){
        requireAttempt(attemptId);long now=System.currentTimeMillis();String submit=sampleAndRecord("Android pre-submit sample");
        Entry entry;
        List<Transition> between=new ArrayList<>();
        synchronized(lock){
            sweep(now);entry=attempts.get(attemptId);
            if(entry==null)throw new IllegalStateException("Payment entry snapshot expired or missing");
            for(Transition t:transitions)if(t.sequence>entry.sequence&&t.at>=entry.at&&t.at<=now)between.add(t);
        }
        try{
            JSONArray evidence=new JSONArray();
            evidence.put(observation("S02",entry.state,"Active".equals(entry.state)?Boolean.TRUE:"Idle".equals(entry.state)||"Ringing".equals(entry.state)?Boolean.FALSE:null,
                entry.at,"Android payment-entry call-state sample",quality(entry.state)));
            evidence.put(observation("S01",submit,"Active".equals(submit)?Boolean.TRUE:"Idle".equals(submit)||"Ringing".equals(submit)?Boolean.FALSE:null,
                now,"Android pre-submit call-state sample",quality(submit)));
            int capture=recordingState;
            // Capturing this host window is not evidence of remote access in another app.
            evidence.put(observation("D01",capture<0?"Unknown":capture==1?"Host window captured":"Host window not captured",capture<0?null:capture==1,now,
                "Android host-window recording-visibility callback",capture<0?"unknown":"observed"));
            JSONObject out=new JSONObject();out.put("contractVersion",CONTRACT_VERSION);out.put("attempt",attemptId);
            out.put("entryState",entry.state);out.put("entryAt",entry.at);out.put("submitState",submit);out.put("submitAt",now);
            out.put("transitions",transitionJson(between));out.put("observations",evidence);
            // Signals owned by the bank or an approved provider remain explicitly unknown
            // until the host supplies a verified feed; the SDK does not invent them.
            JSONArray missing=new JSONArray();
            for(int i=4;i<=13;i++)missing.put(observation(String.format(java.util.Locale.ROOT,"S%02d",i),"Unavailable",null,JSONObject.NULL,"Bank or approved partner feed required","unknown"));
            out.put("bankSignalsPending",missing);return out.toString();
        }catch(JSONException ex){throw new IllegalStateException("Could not encode host evidence",ex);}
    }

    private String sampleAndRecord(String source){
        String state=sampleCallState();
        record(state,source,System.currentTimeMillis());return state;
    }
    private String sampleCallState(){
        if(!hasPhonePermission()||!host.getPackageManager().hasSystemFeature(PackageManager.FEATURE_TELEPHONY))return "Unknown";
        try{
            TelephonyManager tm=host.getSystemService(TelephonyManager.class);if(tm==null)return "Unknown";
            int state=TelephonyManager.CALL_STATE_IDLE;
            if(android.os.Build.VERSION.SDK_INT>=31){
                android.telephony.SubscriptionManager subscriptions=host.getSystemService(android.telephony.SubscriptionManager.class);
                List<android.telephony.SubscriptionInfo> active=subscriptions==null?null:subscriptions.getActiveSubscriptionInfoList();
                if(active==null||active.isEmpty())state=tm.getCallStateForSubscription();
                else for(android.telephony.SubscriptionInfo subscription:active){
                    int line=tm.createForSubscriptionId(subscription.getSubscriptionId()).getCallStateForSubscription();
                    if(line==TelephonyManager.CALL_STATE_OFFHOOK)state=line;
                    else if(line==TelephonyManager.CALL_STATE_RINGING&&state!=TelephonyManager.CALL_STATE_OFFHOOK)state=line;
                }
            }else state=tm.getCallState();
            return state==TelephonyManager.CALL_STATE_OFFHOOK?"Active":state==TelephonyManager.CALL_STATE_RINGING?"Ringing":"Idle";
        }catch(RuntimeException unavailable){return "Unknown";}
    }
    private boolean hasPhonePermission(){return host.checkSelfPermission(Manifest.permission.READ_PHONE_STATE)==PackageManager.PERMISSION_GRANTED;}
    private static String quality(String state){return "Unknown".equals(state)?"unknown":"observed";}
    private static JSONObject observation(String id,String value,Object match,Object at,String source,String quality)throws JSONException{
        JSONObject out=new JSONObject().put("id",id).put("value",value).put("at",at).put("source",source).put("quality",quality);
        out.put("match",match==null?JSONObject.NULL:match);return out;
    }
    private JSONArray transitionJson(List<Transition> values)throws JSONException{
        JSONArray out=new JSONArray();for(Transition t:values)out.put(new JSONObject().put("state",t.state).put("at",t.at).put("source",t.source));return out;
    }
    private long transitionSequence(){return transitions.isEmpty()?0:transitions.peekLast().sequence;}
    private void record(String state,String source,long at){
        if("Unknown".equals(state))return;
        synchronized(lock){
            if(!transitions.isEmpty()&&transitions.peekLast().state.equals(state))return;
            long sequence=transitionSequence()+1;transitions.addLast(new Transition(sequence,state,at,source));
            while(transitions.size()>MAX_TRANSITIONS)transitions.removeFirst();
        }
    }
    private void sweep(long now){
        Iterator<Map.Entry<String,Entry>> it=attempts.entrySet().iterator();while(it.hasNext())if(now-it.next().getValue().at>ATTEMPT_TTL_MS)it.remove();
        while(!transitions.isEmpty()&&now-transitions.peekFirst().at>ATTEMPT_TTL_MS)transitions.removeFirst();
    }
    private static void requireAttempt(String id){if(id==null||!id.matches("[A-Za-z0-9_-]{1,64}"))throw new IllegalArgumentException("Invalid attempt ID");}
    private void startCallMonitoring(){
        if(watchingCalls||!hasPhonePermission()||!host.getPackageManager().hasSystemFeature(PackageManager.FEATURE_TELEPHONY))return;
        TelephonyManager base=host.getSystemService(TelephonyManager.class);if(base==null)return;
        try{
            if(android.os.Build.VERSION.SDK_INT>=31){
                android.telephony.SubscriptionManager subscriptions=host.getSystemService(android.telephony.SubscriptionManager.class);
                List<android.telephony.SubscriptionInfo> active=subscriptions==null?null:subscriptions.getActiveSubscriptionInfoList();
                if(active==null||active.isEmpty())registerModern(base,-1);
                else for(android.telephony.SubscriptionInfo info:active)registerModern(base.createForSubscriptionId(info.getSubscriptionId()),info.getSubscriptionId());
            }else{
                legacyManager=base;
                legacyListener=new PhoneStateListener(){
                    @Override public void onCallStateChanged(int state,String number){record(mapState(state),"Android phone-state callback",System.currentTimeMillis());}
                };
                legacyManager.listen(legacyListener,PhoneStateListener.LISTEN_CALL_STATE);
            }
            watchingCalls=!modernManagers.isEmpty()||legacyListener!=null;
        }catch(SecurityException|IllegalStateException unavailable){stopCallMonitoring();}
    }
    private void registerModern(TelephonyManager manager,int subscriptionId){
        CallStateCallback callback=new CallStateCallback(subscriptionId);
        manager.registerTelephonyCallback(host.getMainExecutor(),callback);
        modernManagers.add(manager);modernCallbacks.add(callback);
    }
    private void stopCallMonitoring(){
        for(int i=0;i<modernManagers.size();i++)try{modernManagers.get(i).unregisterTelephonyCallback(modernCallbacks.get(i));}catch(RuntimeException ignored){}
        modernManagers.clear();modernCallbacks.clear();lineStates.clear();
        if(legacyManager!=null&&legacyListener!=null){try{legacyManager.listen(legacyListener,PhoneStateListener.LISTEN_NONE);}catch(RuntimeException ignored){}}
        legacyManager=null;legacyListener=null;watchingCalls=false;
    }
    private static String mapState(int state){return state==TelephonyManager.CALL_STATE_OFFHOOK?"Active":state==TelephonyManager.CALL_STATE_RINGING?"Ringing":state==TelephonyManager.CALL_STATE_IDLE?"Idle":"Unknown";}
    private void registerState(int subscriptionId,String state){
        synchronized(lock){lineStates.put(subscriptionId,state);}
        String combined="Unknown";synchronized(lock){
            if(!lineStates.isEmpty()){
                combined="Idle";
                for(String value:lineStates.values())if("Active".equals(value)){combined="Active";break;}else if("Ringing".equals(value))combined="Ringing";
            }
        }
        record(combined,"Android subscription call-state callback",System.currentTimeMillis());
    }
    private final class CallStateCallback extends TelephonyCallback implements TelephonyCallback.CallStateListener{
        private final int subscriptionId;CallStateCallback(int id){subscriptionId=id;}
        @Override public void onCallStateChanged(int state){registerState(subscriptionId,mapState(state));}
    }
    private static final class Entry{final String attempt,state;final long at,sequence;Entry(String i,String s,long t,long q){attempt=i;state=s;at=t;sequence=q;}}
    private static final class Transition{final long sequence,at;final String state,source;Transition(long q,String s,long t,String p){sequence=q;state=s;at=t;source=p;}}
}
