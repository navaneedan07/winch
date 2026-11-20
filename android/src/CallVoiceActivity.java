package in.winch.asterdemo;

import android.app.Activity;
import android.os.*;
import android.content.Intent;
import android.graphics.Color;
import android.text.InputType;
import android.view.View;
import android.widget.*;
import java.net.URI;

public final class CallVoiceActivity extends Activity {
    private final Handler handler=new Handler(Looper.getMainLooper());
    private TextView status;
    private TextView words,gloss,languageLabel;
    private final Runnable refresh=new Runnable(){public void run(){
        status.setText(CallVoiceService.status);
        String code=CallVoiceService.detectedLanguage;
        languageLabel.setText(code.isEmpty()?"Detected speech language: waiting":"Detected speech language: "+code);
        words.setText(CallVoiceService.transcript.isEmpty()?"No clear words recognized yet.":CallVoiceService.transcript);
        String english=CallVoiceService.englishTranscript,original=CallVoiceService.transcript;
        gloss.setText(!english.isEmpty()&&!english.equals(original)?"English analysis view: "+english:"");
        handler.postDelayed(this,750);
    }};
    private TextView text(LinearLayout box,String value,int size){
        TextView v=new TextView(this);v.setText(value);v.setTextSize(size);v.setTextColor(Color.rgb(26,52,62));v.setPadding(0,12,0,12);box.addView(v);return v;
    }
    private void button(LinearLayout box,String label,View.OnClickListener action){
        Button b=new Button(this);b.setText(label);b.setAllCaps(false);b.setOnClickListener(action);box.addView(b);
    }
    public void onCreate(Bundle bundle){
        super.onCreate(bundle);getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
        ScrollView scroll=new ScrollView(this);LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);
        int p=(int)(20*getResources().getDisplayMetrics().density);box.setPadding(p,p,p,p);scroll.addView(box);setContentView(scroll);
        text(box,"WINCH call protection",28);
        text(box,"Join a supported phone conference with both participants’ consent. WINCH analyses its authorised audio on this phone. You can return to the payment screen while protection is active.",16);
        text(box,"Warnings can be shown in",16);
        Spinner language=new Spinner(this);language.setAdapter(new ArrayAdapter<String>(this,android.R.layout.simple_spinner_dropdown_item,new String[]{"English","தமிழ்","हिन्दी"}));box.addView(language);
        text(box,"Private conference invitation",16);
        EditText invite=new EditText(this);invite.setHint("https://…/listen/…#…");invite.setSingleLine();invite.setSaveEnabled(false);
        invite.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);box.addView(invite);
        button(box,"Set up one-tap conference test",v->{
            try {
                URI u=new URI(invite.getText().toString().trim());
                if(!"https".equals(u.getScheme()) || u.getHost()==null || u.getUserInfo()!=null || u.getQuery()!=null ||
                    !u.getPath().matches("/listen/[A-Za-z0-9_-]{20,80}") || u.getFragment()==null ||
                    !u.getFragment().matches("[A-Za-z0-9_-]{32,80}"))throw new IllegalArgumentException();
                ConferenceCalls.arm(u,new String[]{"en","ta","hi"}[language.getSelectedItemPosition()]);
                invite.setText("");startActivity(new Intent(this,WinchDialer.class));
            } catch(Exception e){invite.setError("Enter a fresh conference test invitation.");}
        });
        button(box,"Start on-device analysis",v->{
            try{
                URI u=new URI(invite.getText().toString().trim());
                if(!"https".equals(u.getScheme())||u.getHost()==null||u.getUserInfo()!=null||u.getQuery()!=null||
                    !u.getPath().matches("/listen/[A-Za-z0-9_-]{20,80}")||u.getFragment()==null||!u.getFragment().matches("[A-Za-z0-9_-]{32,80}"))throw new IllegalArgumentException();
                Intent i=new Intent(this,CallVoiceService.class).putExtra("endpoint",u.toASCIIString().split("#",2)[0]).putExtra("key",u.getFragment())
                    .putExtra("language",new String[]{"en","ta","hi"}[language.getSelectedItemPosition()]);
                startForegroundService(i);invite.setText("");
            }catch(Exception e){invite.setError("Enter the private HTTPS invitation issued for this conference.");}
        });
        button(box,"Stop analysis",v->startService(new Intent(this,CallVoiceService.class).setAction("stop")));
        button(box,"Run offline speech self-test",v->startForegroundService(new Intent(this,CallVoiceService.class).putExtra("selftest",true)));
        text(box,"Status",16);status=text(box,"Ready",18);
        text(box,"Recognized speech · last rolling window",18);languageLabel=text(box,"Detected speech language: waiting",14);
        words=text(box,"No clear words recognized yet.",18);gloss=text(box,"",15);
        text(box,"Speech is transcribed on this phone. Language auto-detection supports Whisper’s multilingual model; recognition quality varies, especially for code-switching and noisy calls. This is an assistive signal, not proof of fraud or speaker identity.",14);
    }
    public void onResume(){super.onResume();handler.post(refresh);}
    public void onPause(){handler.removeCallbacks(refresh);super.onPause();}
}
