package in.winch.asterdemo;

import android.app.*;
import android.content.*;
import android.os.IBinder;
import java.io.*;
import java.net.*;
import java.util.concurrent.*;
import javax.net.ssl.HttpsURLConnection;

/** Foreground, user-started analysis of a short-lived, consented conference stream. */
public final class CallVoiceService extends Service {
    private static final String CHANNEL="winch-voice-monitor";
    static volatile String status="Ready";
    static volatile String transcript="";
    static volatile String englishTranscript="";
    static volatile String detectedLanguage="";
    static volatile boolean active;
    private volatile boolean stopped;
    private volatile HttpsURLConnection connection;
    private final ExecutorService executor=Executors.newSingleThreadExecutor();
    private URL endpoint;
    private String key;
    static final String[][] WARN={
        {"Possible request for a secret code or password.","Possible request to move money to a so-called safe account.","Possible request for screen sharing or remote access.","Possible threat demanding payment.","Possible request to approve a payment to receive money."},
        {"ரகசியக் குறியீடு அல்லது கடவுச்சொல் கேட்கப்பட்டிருக்கலாம்.","பாதுகாப்புக் கணக்கிற்கு பணம் அனுப்பச் சொல்லியிருக்கலாம்.","திரையைப் பகிர அல்லது சாதனத்தைக் கட்டுப்படுத்த அனுமதி கேட்டிருக்கலாம்.","மிரட்டிப் பணம் கேட்கப்பட்டிருக்கலாம்.","பணம் பெறுவதற்காகப் பணம் செலுத்த ஒப்புதல் கேட்கப்பட்டிருக்கலாம்."},
        {"गोपनीय कोड या पासवर्ड माँगा गया हो सकता है।","किसी कथित सुरक्षित खाते में पैसे भेजने को कहा गया हो सकता है।","स्क्रीन साझा करने या डिवाइस का नियंत्रण देने को कहा गया हो सकता है।","धमकी देकर भुगतान माँगा गया हो सकता है।","पैसे पाने के लिए भुगतान मंज़ूर करने को कहा गया हो सकता है।"}
    };
    static final String[][] PAYMENT={
        {"Payment discussed.","Payment requested. No specific warning sign heard in this excerpt.","Verify the recipient independently before paying.","Possible request to authorise a payment to receive money."},
        {"பணம் பற்றிப் பேசப்படுகிறது.","பணம் கேட்கப்பட்டது. இந்தப் பகுதியில் குறிப்பிட்ட அபாய அறிகுறி கேட்கவில்லை.","பணம் அனுப்பும் முன் பெறுநரைத் தனியாகச் சரிபார்க்கவும்.","பணத்தைப் பெறுவதற்காகப் பணம் செலுத்த ஒப்புதல் கேட்டிருக்கலாம்."},
        {"भुगतान की चर्चा हुई।","पैसे माँगे गए। इस अंश में कोई खास चेतावनी संकेत नहीं सुना गया।","भुगतान से पहले प्राप्तकर्ता की अलग से पुष्टि करें।","पैसे प्राप्त करने के लिए भुगतान मंज़ूर करने को कहा गया हो सकता है।"}
    };
    static String message(int reason,String lang){
        int i="ta".equals(lang)?1:"hi".equals(lang)?2:0;
        if(reason>=0 && reason<WARN[i].length)return WARN[i][reason];
        return PAYMENT[i][reason==MobileSpeech.DISCUSSION?0:reason==MobileSpeech.REQUEST?1:reason==MobileSpeech.VERIFY?2:3];
    }
    public IBinder onBind(Intent intent){return null;}
    private Notification notice(String text){
        PendingIntent stop=PendingIntent.getService(this,0,new Intent(this,CallVoiceService.class).setAction("stop"),PendingIntent.FLAG_IMMUTABLE);
        PendingIntent open=PendingIntent.getActivity(this,0,new Intent(this,CallVoiceActivity.class),PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(this,CHANNEL).setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("WINCH · Call protection")
            .setContentText(text).setStyle(new Notification.BigTextStyle().bigText(text)).setOngoing(true).setContentIntent(open).addAction(android.R.drawable.ic_delete,"Stop",stop).build();
    }
    public int onStartCommand(Intent intent,int flags,int id){
        if(intent==null||"stop".equals(intent.getAction())){stopSelf();return START_NOT_STICKY;}
        if(active)return START_NOT_STICKY;
        getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(CHANNEL,"Call protection",NotificationManager.IMPORTANCE_HIGH));
        status="Preparing on-device speech model";active=true;startForeground(17,notice(status));
        String address=intent.getStringExtra("endpoint"),token=intent.getStringExtra("key"),language=intent.getStringExtra("language");
        boolean test=intent.getBooleanExtra("selftest",false);
        executor.execute(()->{
            try(MobileSpeech speech=new MobileSpeech(this)){
                if(test){
                    int pass=0;
                    String[] files={"request","benign","dinner","refund"};
                    int[] expected={0,MobileSpeech.NO_INDICATOR,MobileSpeech.REQUEST,4};
                    for(int i=0;i<files.length;i++){
                        String file=files[i];
                        try(InputStream in=getAssets().open("voice/"+file+".pcm")){
                            int reason=speech.analyze(MobileSpeech.read(in,256000),"auto").reason;
                            if(reason==expected[i])pass++;
                            android.util.Log.i("WinchVoiceCheck",file+" fixture result "+reason);
                        }
                    }
                    status="On-device English speech check: "+pass+"/4 fixtures passed";
                    android.util.Log.i("WinchVoiceCheck",status);return;
                }
                endpoint=new URL(address);key=token;
                if(!"https".equals(endpoint.getProtocol())||key==null||!key.matches("[A-Za-z0-9_-]{32,80}"))throw new IOException();
                long after=0;boolean warned=false;
                while(!stopped){
                    HttpsURLConnection c=(HttpsURLConnection)new URL(endpoint+"?after="+after).openConnection();
                    connection=c;c.setInstanceFollowRedirects(false);c.setConnectTimeout(5000);c.setReadTimeout(10000);
                    c.setRequestProperty("Authorization","Bearer "+key);c.setUseCaches(false);
                    try{
                        int http=c.getResponseCode();
                        if(http==410){status="Conference analysis ended";break;}
                        if(http==204){if(!warned)status="Waiting for conference audio";continue;}
                        if(http!=200)throw new IOException();
                        long version=Long.parseLong(c.getHeaderField("X-Window"));
                        if(version<=after)throw new IOException();
                        after=version;
                        MobileSpeech.Analysis analysis;
                        try(InputStream in=c.getInputStream()){analysis=speech.analyze(MobileSpeech.read(in,256000),language);}
                        if(stopped)break;
                        transcript=analysis.transcript;englishTranscript=analysis.english;detectedLanguage=analysis.language;
                        int reason=analysis.reason;
                        if(reason>=0){warned=true;status=message(reason,language);}
                        else if(!warned)status=reason<=MobileSpeech.DISCUSSION?message(reason,language):
                            reason==MobileSpeech.UNCLEAR?"Insufficient clear speech":"Speech detected · no specific risk phrase in this window";
                        getSystemService(NotificationManager.class).notify(17,notice(status));
                    }finally{c.disconnect();connection=null;}
                }
            }catch(Exception|LinkageError error){status=stopped?"Analysis stopped":"Speech analysis unavailable. Check the model or conference connection.";transcript="";englishTranscript="";}
            finally{stopSelf();}
        });
        return START_NOT_STICKY;
    }
    public void onDestroy(){
        stopped=true;active=false;
        HttpsURLConnection current=connection;if(current!=null)current.disconnect();
        final URL url=endpoint;final String secret=key;
        if(url!=null&&secret!=null)new Thread(()->{
            try{HttpsURLConnection c=(HttpsURLConnection)url.openConnection();c.setRequestMethod("DELETE");c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(3000);c.setReadTimeout(3000);c.setRequestProperty("Authorization","Bearer "+secret);c.getResponseCode();c.disconnect();}catch(IOException ignored){}
        }).start();
        executor.shutdownNow();stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();
    }
}
