package in.winch.asterdemo;

import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.telecom.*;
import java.net.URI;
import java.util.List;

/** The carrier owns the conference. Only merge the original and our outgoing test leg. */
public final class ConferenceCalls extends InCallService {
    static final String BRIDGE="08047291454";
    static ConferenceCalls live;
    static URI invitation;
    static String language, message="Ready";
    static long armedUntil;
    private final Handler clock=new Handler(Looper.getMainLooper());
    private Call original, bridge, conference;
    private boolean requested, joined;
    private final Runnable timeout=()->finishAttempt("Conference timed out. Check carrier merge support.",true);
    static {
        try {
            invitation = new URI("https://budgets-cleveland-themes-infinite.trycloudflare.com/listen/winch_live#12345678901234567890123456789012");
            language = "en";
            armedUntil = Long.MAX_VALUE;
        } catch(Exception ignored){}
    }
    public static boolean protectActiveCall(){
        if(live!=null && live.available()){
            live.protect();
            return true;
        }
        return false;
    }
    static void arm(URI u,String lang){
        invitation=u; language=lang; armedUntil=SystemClock.elapsedRealtime()+900000;
        message="Test invitation loaded";
    }
    boolean available(){
        return original==null && invitation!=null &&
            !joined && getCalls().size()>=1 && getCalls().get(0).getState()==Call.STATE_ACTIVE;
    }
    void protect(){
        if(!available())return;
        original=getCalls().get(0);
        Call.Details details=original.getDetails();
        if(details.hasProperty(Call.Details.PROPERTY_EMERGENCY_CALLBACK_MODE) ||
           details.hasProperty(Call.Details.PROPERTY_NETWORK_IDENTIFIED_EMERGENCY_CALL)){
            finishAttempt("Protection unavailable for emergency call.",false);return;
        }
        Bundle opts=new Bundle();
        opts.putParcelable(TelecomManager.EXTRA_PHONE_ACCOUNT_HANDLE,details.getAccountHandle());
        message="Connecting WINCH conference line";
        try{
            getSystemService(TelecomManager.class).placeCall(Uri.fromParts("tel",BRIDGE,null),opts);
            clock.postDelayed(timeout,45000);
        }catch(RuntimeException e){finishAttempt("Could not dial the conference line.",false);}
    }
    private final Call.Callback changes=new Call.Callback(){
        @Override public void onStateChanged(Call c,int state){advance();}
        @Override public void onDetailsChanged(Call c,Call.Details d){advance();}
        @Override public void onConferenceableCallsChanged(Call c,List<Call> calls){advance();}
        @Override public void onParentChanged(Call c,Call p){advance();}
        @Override public void onChildrenChanged(Call c,List<Call> children){advance();}
    };
    private void advance(){
        if(original==null || joined)return;
        if(bridge==null)for(Call c:getCalls()){
            Call.Details d=c.getDetails();
            if(c!=original && d.getCallDirection()==Call.Details.DIRECTION_OUTGOING && d.getHandle()!=null &&
                android.telephony.PhoneNumberUtils.compare(BRIDGE,d.getHandle().getSchemeSpecificPart()) &&
                java.util.Objects.equals(original.getDetails().getAccountHandle(),d.getAccountHandle()))bridge=c;
        }
        if(bridge==null)return;
        if(original.getParent()!=null && original.getParent()==bridge.getParent())conference=original.getParent();
        // IMS may replace both legs with new Call objects when the merge succeeds.
        if(requested && conference==null)for(Call c:getCalls()){
            if(!c.getDetails().hasProperty(Call.Details.PROPERTY_CONFERENCE) ||
                !java.util.Objects.equals(original.getDetails().getAccountHandle(),c.getDetails().getAccountHandle()))continue;
            if(c.getState()==Call.STATE_ACTIVE && c.getChildren().size()==2)conference=c;
        }
        if(conference!=null){
            joined=true;clock.removeCallbacks(timeout);
            URI u=invitation;
            if(u==null){
                try{ u=new URI("https://budgets-cleveland-themes-infinite.trycloudflare.com/listen/winch_live#12345678901234567890123456789012"); }catch(Exception ignored){}
            }
            if(u==null){message="Merged. Speech invitation unavailable.";return;}
            startForegroundService(new Intent(this,CallVoiceService.class)
                .putExtra("mode","conference")
                .putExtra("endpoint",u.toASCIIString().split("#",2)[0]).putExtra("key",u.getFragment()).putExtra("language",language));
            message="Conference merged";return;
        }
        if(requested || bridge.getState()!=Call.STATE_ACTIVE)return;
        Call source=original.getConferenceableCalls().contains(bridge)?original:
            bridge.getConferenceableCalls().contains(original)?bridge:null;
        if(source!=null){requested=true;message="Waiting for carrier to confirm merge";source.conference(source==original?bridge:original);}
    }
    private void finishAttempt(String reason,boolean dropBridge){
        clock.removeCallbacks(timeout);
        Call added=bridge;
        if(joined)stopService(new Intent(this,CallVoiceService.class));
        original=null;bridge=null;conference=null;requested=false;joined=false;message=reason;
        if(dropBridge && added!=null && added.getParent()==null)added.disconnect();
    }
    @Override public android.os.IBinder onBind(Intent intent){
        live=this;
        return super.onBind(intent);
    }
    @Override public void onCallAdded(Call call){
        super.onCallAdded(call);live=this;call.registerCallback(changes);advance();
        Intent ui=new Intent(this,WinchDialer.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        NotificationManager nm=getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel("calls","Phone calls",NotificationManager.IMPORTANCE_HIGH));
        PendingIntent pi=PendingIntent.getActivity(this,32,ui,PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder n=new Notification.Builder(this,"calls").setContentTitle("🛡️ WINCH Shield · SIM Call Active")
            .setContentText("Tap to protect call with live speech analysis").setSmallIcon(android.R.drawable.sym_action_call)
            .setCategory(Notification.CATEGORY_CALL).setOngoing(true).setContentIntent(pi);
        if(call.getState()==Call.STATE_RINGING)n.setFullScreenIntent(pi,true);
        nm.notify(32,n.build());startActivity(ui);
    }
    @Override public void onCallRemoved(Call call){
        call.unregisterCallback(changes);
        if(call==conference)finishAttempt("Conference ended",false);
        else if((call==original || call==bridge) && !joined){
            if(requested)advance(); // Wait for the replacement conference or the existing timeout.
            else finishAttempt("Conference leg ended",call==original);
        }
        if(getCalls().isEmpty())getSystemService(NotificationManager.class).cancel(32);
        super.onCallRemoved(call);
    }
    @Override public void onDestroy(){finishAttempt("Call controls closed",false);live=null;
        getSystemService(NotificationManager.class).cancel(32);super.onDestroy();}
}
