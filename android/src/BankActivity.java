package in.winch.asterdemo;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.telephony.TelephonyManager;
import android.webkit.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;
import org.json.JSONObject;

public class BankActivity extends Activity {
    private static final String ORIGIN="https://app.winch.invalid/";
    private WebView view;
    private in.winch.sdk.WinchSignals signals;
    @Override public void onStart(){super.onStart();signals.onStart();}
    @Override public void onStop(){signals.onStop();super.onStop();}
    private final ExecutorService uploads=Executors.newSingleThreadExecutor();
    private final ExecutorService inference=Executors.newSingleThreadExecutor();
    private volatile String status="Enter the pairing code from the laptop relay.";
    private String pairingCode(){return getPreferences(MODE_PRIVATE).getString("pair","");}
    private static boolean trustedOrigin(Uri uri){
        return uri!=null&&"https".equalsIgnoreCase(uri.getScheme())&&"app.winch.invalid".equalsIgnoreCase(uri.getHost())&&
            (uri.getPort()==-1||uri.getPort()==443)&&uri.getUserInfo()==null;
    }

    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        signals=new in.winch.sdk.WinchSignals(this);
        getWindow().setStatusBarColor(0xff392653);
        getWindow().setNavigationBarColor(0xff282235);
        view=new WebView(this);
        view.getSettings().setJavaScriptEnabled(true);
        view.getSettings().setDomStorageEnabled(true);
        view.getSettings().setAllowFileAccess(false);
        view.getSettings().setAllowContentAccess(false);
        view.setWebChromeClient(new WebChromeClient());
        view.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView web,WebResourceRequest req){
                return !trustedOrigin(req.getUrl());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView web,WebResourceRequest req){
                Uri uri=req.getUrl();
                if(trustedOrigin(uri)&&"GET".equals(req.getMethod())&&uri.getQuery()==null&&uri.getFragment()==null){
                    String path=uri.getPath().substring(1);
                    if(path.matches("index\\.html|style\\.css|winch\\.js|app\\.js|engine\\.js|ledger\\.js|language\\.js")){
                        String type=path.endsWith(".html")?"text/html":path.endsWith(".css")?"text/css":"application/javascript";
                        try{return new WebResourceResponse(type,"UTF-8",getAssets().open(path));}catch(IOException ignored){}
                    }
                }
                return new WebResourceResponse("text/plain","UTF-8",404,"Unavailable",null,null);
            }
        });
        view.addJavascriptInterface(new Device(),"WinchDevice");
        setContentView(view);
        view.loadUrl(ORIGIN+"index.html");
    }
    private void notifyPage(){runOnUiThread(()->view.evaluateJavascript("window.deviceUpdate && window.deviceUpdate()",null));}
    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results){
        super.onRequestPermissionsResult(code,permissions,results);
        if(code==4 && results.length>0 && results[0]==PackageManager.PERMISSION_GRANTED){
            startForegroundService(new Intent(this,CallVoiceService.class).putExtra("mode","speaker").putExtra("language","auto"));
        }
        notifyPage();
    }
    @Override public void onResume(){super.onResume();if(view!=null)notifyPage();}
    @Override public void onBackPressed(){
        view.evaluateJavascript("Boolean(window.onNativeBack && window.onNativeBack())",handled->{if(!"true".equals(handled))finish();});
    }
    @Override public void onDestroy(){uploads.shutdownNow();inference.shutdownNow();super.onDestroy();}

    private final class Device {
        @JavascriptInterface public void openCallProtection(){runOnUiThread(()->startActivity(new Intent(BankActivity.this,CallVoiceActivity.class)));}
        @JavascriptInterface public int hostRecordingState(){return signals.hostRecordingState();}
        @JavascriptInterface public int hostWindowCaptureState(){return signals.hostWindowCaptureState();}
        @JavascriptInterface public String beginPayment(String attempt){return signals.beginPayment(attempt);}
        @JavascriptInterface public String observeBeforeSubmit(String attempt){return signals.observeBeforeSubmit(attempt);}
        @JavascriptInterface public String signalCapabilities(){return signals.capabilities().toString();}
        @JavascriptInterface public String voiceProtectionState(){
            JSONObject o=new JSONObject();
            try {
                o.put("active", CallVoiceService.active);
                o.put("mode", CallVoiceService.mode);
                o.put("status", CallVoiceService.status);
                o.put("transcript", CallVoiceService.transcript);
                o.put("englishTranscript", CallVoiceService.englishTranscript);
                o.put("language", CallVoiceService.detectedLanguage);
                o.put("gemmaVerdict", CallVoiceService.gemmaVerdict);
                o.put("threatDetected", CallVoiceService.threatDetected);
                o.put("threatReason", CallVoiceService.lastMotive);
                o.put("threatSummary", CallVoiceService.threatSummary);
                o.put("threatAgeMs", CallVoiceService.lastThreatAt>0 ? (System.currentTimeMillis() - CallVoiceService.lastThreatAt) : 0);
                o.put("conferenceAvailable", ConferenceCalls.live!=null && ConferenceCalls.live.available());
            } catch(Exception ignored){}
            return o.toString();
        }
        @JavascriptInterface public boolean startSpeakerShield(){
            if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED){
                runOnUiThread(()->requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},4));
                return false;
            }
            startForegroundService(new Intent(BankActivity.this,CallVoiceService.class).putExtra("mode","speaker").putExtra("language","auto"));
            notifyPage();
            return true;
        }
        @JavascriptInterface public void startExotelListener(){
            startForegroundService(new Intent(BankActivity.this,CallVoiceService.class).putExtra("mode","conference").putExtra("language","auto"));
            notifyPage();
        }
        @JavascriptInterface public void stopVoiceShield(){
            stopService(new Intent(BankActivity.this,CallVoiceService.class));
            CallVoiceService.resetState();
            notifyPage();
        }
        @JavascriptInterface public boolean protectCurrentCall(){
            if(ConferenceCalls.protectActiveCall()){
                return true;
            }
            // Fallback if InCallService isn't bound yet (e.g. mid-call install or non-default dialer):
            // Dial Exotel bridge 08047291454 directly AND start Exotel stream listener!
            startForegroundService(new Intent(BankActivity.this, CallVoiceService.class)
                .putExtra("mode", "conference")
                .putExtra("language", "auto"));
            runOnUiThread(()->{
                try {
                    if(checkSelfPermission(Manifest.permission.CALL_PHONE)==PackageManager.PERMISSION_GRANTED){
                        Intent callIntent = new Intent(Intent.ACTION_CALL, Uri.parse("tel:" + ConferenceCalls.BRIDGE));
                        startActivity(callIntent);
                    } else {
                        Intent dialIntent = new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + ConferenceCalls.BRIDGE));
                        startActivity(dialIntent);
                    }
                } catch(Exception e){
                    android.util.Log.e("WinchDial", "Failed to dial bridge", e);
                }
            });
            notifyPage();
            return true;
        }
        @JavascriptInterface public boolean isCallActive(){
            if(CallVoiceService.active) return true;
            return "Active".equalsIgnoreCase(signals.callState());
        }
        @JavascriptInterface public String callState(){
            if(CallVoiceService.active) return "Active";
            String state=signals.callState();
            if("Ringing".equals(state))IncomingState.observe(BankActivity.this,TelephonyManager.EXTRA_STATE_RINGING);
            return state;
        }
        @JavascriptInterface public void simulateScamCall(String motive, String transcriptText, String gemmaSummary) {
            CallVoiceService.active = true;
            CallVoiceService.threatDetected = true;
            CallVoiceService.lastMotive = (motive != null && !motive.isEmpty()) ? motive : "DIGITAL_ARREST_COERCION";
            CallVoiceService.lastReason = 1;
            CallVoiceService.transcript = (transcriptText != null && !transcriptText.isEmpty()) ? transcriptText : "This is CBI Crime Branch. Your Aadhaar is seized in narcotics parcel. Transfer to RBI safe verification account immediately.";
            CallVoiceService.englishTranscript = CallVoiceService.transcript;
            CallVoiceService.detectedLanguage = "en";
            CallVoiceService.threatSummary = (gemmaSummary != null && !gemmaSummary.isEmpty()) ? gemmaSummary : "Gemma Guardian: High-Confidence Digital Arrest Scam — Fake CBI Officer demanding safe account transfer";
            CallVoiceService.lastThreatAt = System.currentTimeMillis();
            CallVoiceService.status = "Gemma Shield: Threat Intercepted";
            notifyPage();
        }
        @JavascriptInterface public void simulateFriendCall(String friendTranscript) {
            CallVoiceService.active = true;
            CallVoiceService.threatDetected = false;
            CallVoiceService.lastMotive = "";
            CallVoiceService.lastReason = -1;
            CallVoiceService.transcript = (friendTranscript != null && !friendTranscript.isEmpty()) ? friendTranscript : "Hey! Are you free? Can you transfer ₹500 for the dinner bill?";
            CallVoiceService.englishTranscript = CallVoiceService.transcript;
            CallVoiceService.detectedLanguage = "en";
            CallVoiceService.threatSummary = "";
            CallVoiceService.lastThreatAt = 0;
            CallVoiceService.status = "Call Active with Friend · Gemma: Clean (0 Threats)";
            notifyPage();
        }
        @JavascriptInterface public void resetCallSimulation() {
            CallVoiceService.active = false;
            CallVoiceService.threatDetected = false;
            CallVoiceService.lastMotive = "";
            CallVoiceService.lastReason = -1;
            CallVoiceService.transcript = "";
            CallVoiceService.englishTranscript = "";
            CallVoiceService.detectedLanguage = "";
            CallVoiceService.threatSummary = "";
            CallVoiceService.lastThreatAt = 0;
            CallVoiceService.status = "Ready";
            notifyPage();
        }
        @JavascriptInterface public void requestCallPermission(){runOnUiThread(()->requestPermissions(new String[]{Manifest.permission.READ_PHONE_STATE},1));}
        @JavascriptInterface public void requestSavedCallerAccess(){runOnUiThread(()->requestPermissions(new String[]{Manifest.permission.READ_CONTACTS},3));}
        @JavascriptInterface public void requestScreening(){
            if(android.os.Build.VERSION.SDK_INT<29)return;
            runOnUiThread(()->{
                android.app.role.RoleManager rm=getSystemService(android.app.role.RoleManager.class);
                if(rm!=null&&rm.isRoleAvailable(android.app.role.RoleManager.ROLE_CALL_SCREENING)&&!rm.isRoleHeld(android.app.role.RoleManager.ROLE_CALL_SCREENING))
                    startActivityForResult(rm.createRequestRoleIntent(android.app.role.RoleManager.ROLE_CALL_SCREENING),2);
            });
        }
        @JavascriptInterface public String lastCaller(){
            android.content.SharedPreferences p=CallerCheck.prefs(BankActivity.this);
            String token=p.getString("last","");
            JSONObject data=new JSONObject();
            try{
                boolean enabled=false;
                if(android.os.Build.VERSION.SDK_INT>=29){
                    android.app.role.RoleManager rm=getSystemService(android.app.role.RoleManager.class);
                    enabled=rm!=null&&rm.isRoleHeld(android.app.role.RoleManager.ROLE_CALL_SCREENING);
                }
                data.put("enabled",enabled);data.put("received",p.getLong("received",0));
                data.put("ring",p.getLong("last-ring",0));
                data.put("saved",checkSelfPermission(Manifest.permission.READ_CONTACTS)==PackageManager.PERMISSION_GRANTED);
                data.put("carrier",p.getString("identity","Unavailable"));data.put("canReport",!token.isEmpty());
                data.put("reported",!token.isEmpty()&&p.getBoolean("report-"+token,false));
            }catch(org.json.JSONException ignored){}
            return data.toString();
        }
        @JavascriptInterface public void setReport(String received,boolean reported){
            android.content.SharedPreferences p=CallerCheck.prefs(BankActivity.this);
            if(!Long.toString(p.getLong("received",0)).equals(received))return;
            String token=p.getString("last","");
            if(!token.isEmpty())p.edit().putBoolean("report-"+token,reported).apply();
        }
        @JavascriptInterface public void pair(String code){
            if(code.matches("[0-9]{8}"))getPreferences(MODE_PRIVATE).edit().putString("pair",code).apply();
        }
        @JavascriptInterface public String syncStatus(){return status;}
        @JavascriptInterface public boolean isPaired(){return !pairingCode().isEmpty();}
        @JavascriptInterface public String pendingDemoCredit(){
            String ref=getIntent().getStringExtra("demo_credit_ref");
            return ref!=null&&ref.matches("W-[A-F0-9]{16}")?ref:"";
        }
        @JavascriptInterface public void confirmDemoCredit(String ref,String balance){
            if(ref.equals(pendingDemoCredit())&&balance.matches("[0-9]{1,16}")){
                getIntent().removeExtra("demo_credit_ref");
                android.util.Log.i("AsterDemoCredit","Posted "+ref+" balance_paise="+balance);
            }
        }
        @JavascriptInterface public void assess(String key,String facts){
            if(!key.matches("W-[A-F0-9]{16}")||facts.length()>300)return;
            inference.submit(()->{
                String result="{}";
                HttpURLConnection conn=null;
                try{
                    conn=(HttpURLConnection)new URL("http://127.0.0.1:8770/api/assess").openConnection();
                    conn.setInstanceFollowRedirects(false);conn.setConnectTimeout(1200);conn.setReadTimeout(9500);
                    conn.setRequestMethod("POST");conn.setDoOutput(true);
                    conn.setRequestProperty("Content-Type","application/json");
                    conn.setRequestProperty("X-Winch-Pair",pairingCode());
                    try(OutputStream out=conn.getOutputStream()){out.write(facts.getBytes(StandardCharsets.UTF_8));}
                    if(conn.getResponseCode()==200)try(BufferedReader input=new BufferedReader(new InputStreamReader(conn.getInputStream(),StandardCharsets.UTF_8))){
                        result=new JSONObject(input.readLine()).toString();
                    }
                }catch(Exception ignored){}finally{if(conn!=null)conn.disconnect();}
                String response=JSONObject.quote(result);
                runOnUiThread(()->view.evaluateJavascript("window.modelResult("+JSONObject.quote(key)+","+response+")",null));
            });
        }
        @JavascriptInterface public void sync(String data){
            String code=pairingCode();
            if(code.isEmpty()||data.length()>1000000)return;
            uploads.submit(()->{
                HttpURLConnection conn=null;
                try{
                    conn=(HttpURLConnection)new URL("http://127.0.0.1:8770/api/sync").openConnection();
                    conn.setInstanceFollowRedirects(false);conn.setConnectTimeout(2000);conn.setReadTimeout(3000);
                    conn.setRequestMethod("POST");conn.setDoOutput(true);
                    conn.setRequestProperty("Content-Type","application/json");
                    conn.setRequestProperty("X-Winch-Pair",code);
                    try(OutputStream out=conn.getOutputStream()){out.write(data.getBytes(StandardCharsets.UTF_8));}
                    status=conn.getResponseCode()==200?"Laptop synced via USB.":"Pairing failed. Check the code on the laptop.";
                }catch(IOException ex){status="Offline. Reconnect USB and tap Pair and sync to retry.";}
                finally{if(conn!=null)conn.disconnect();notifyPage();}
            });
        }
        @JavascriptInterface public void shareEvidence(String json){
            runOnUiThread(()->{Intent send=new Intent(Intent.ACTION_SEND);send.setType("text/plain");send.putExtra(Intent.EXTRA_TEXT,json);startActivity(Intent.createChooser(send,"Share demo incident"));});
        }
    }
}
