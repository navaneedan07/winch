package in.winch.asterdemo;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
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
    private final ExecutorService uploads=Executors.newSingleThreadExecutor();
    private final ExecutorService inference=Executors.newSingleThreadExecutor();
    private volatile String status="Enter the pairing code from the laptop relay.";
    private String pairingCode(){return getPreferences(MODE_PRIVATE).getString("pair","");}

    @Override public void onCreate(Bundle state){
        super.onCreate(state);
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
                return !req.getUrl().toString().startsWith(ORIGIN);
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView web,WebResourceRequest req){
                String url=req.getUrl().toString();
                if(url.startsWith(ORIGIN)){
                    String path=req.getUrl().getPath().substring(1);
                    if(path.matches("index\\.html|style\\.css|app\\.js|engine\\.js|ledger\\.js|language\\.js")){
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
        super.onRequestPermissionsResult(code,permissions,results);notifyPage();
    }
    @Override public void onResume(){super.onResume();if(view!=null)notifyPage();}
    @Override public void onBackPressed(){
        view.evaluateJavascript("Boolean(window.onNativeBack && window.onNativeBack())",handled->{if(!"true".equals(handled))finish();});
    }
    @Override public void onDestroy(){uploads.shutdownNow();inference.shutdownNow();super.onDestroy();}

    private final class Device {
        @JavascriptInterface public String callState(){
            if(checkSelfPermission(Manifest.permission.READ_PHONE_STATE)!=PackageManager.PERMISSION_GRANTED)return "Unknown";
            if(!getPackageManager().hasSystemFeature(PackageManager.FEATURE_TELEPHONY))return "Unknown";
            try {
                TelephonyManager tm=getSystemService(TelephonyManager.class);
                if(tm==null)return "Unknown";
                int state=TelephonyManager.CALL_STATE_IDLE;
                if(android.os.Build.VERSION.SDK_INT>=31){
                    android.telephony.SubscriptionManager subscriptions=getSystemService(android.telephony.SubscriptionManager.class);
                    java.util.List<android.telephony.SubscriptionInfo> active=subscriptions==null?null:subscriptions.getActiveSubscriptionInfoList();
                    if(active==null||active.isEmpty())state=tm.getCallStateForSubscription();
                    else for(android.telephony.SubscriptionInfo subscription:active){
                        int line=tm.createForSubscriptionId(subscription.getSubscriptionId()).getCallStateForSubscription();
                        if(line==TelephonyManager.CALL_STATE_OFFHOOK)state=line;
                        else if(line==TelephonyManager.CALL_STATE_RINGING&&state!=TelephonyManager.CALL_STATE_OFFHOOK)state=line;
                    }
                }else state=tm.getCallState();
                if(state==TelephonyManager.CALL_STATE_RINGING){
                    IncomingState.observe(BankActivity.this,TelephonyManager.EXTRA_STATE_RINGING);return "Ringing";
                }
                if(state==TelephonyManager.CALL_STATE_OFFHOOK)return "Active";
                return "Idle";
            }catch(RuntimeException ex){return "Unknown";}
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
