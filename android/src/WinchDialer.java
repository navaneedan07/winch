package in.winch.asterdemo;

import android.Manifest;
import android.app.*;
import android.app.role.RoleManager;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.*;
import android.telecom.*;
import android.widget.*;

public final class WinchDialer extends Activity {
    private LinearLayout controls;
    private EditText number;
    private final Handler timer=new Handler(Looper.getMainLooper());
    private String previous="";
    private void label(String s){TextView t=new TextView(this);t.setTextSize(19);t.setText(s);controls.addView(t);}
    private void button(String s,Runnable action){Button b=new Button(this);b.setText(s);b.setAllCaps(false);
        b.setOnClickListener(v->action.run());controls.addView(b);}
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        ScrollView scroll=new ScrollView(this);LinearLayout body=new LinearLayout(this);body.setOrientation(1);
        body.setPadding(32,48,32,32);scroll.addView(body);setContentView(scroll);
        number=new EditText(this);number.setHint("Phone number");number.setInputType(android.text.InputType.TYPE_CLASS_PHONE);
        body.addView(number);controls=new LinearLayout(this);controls.setOrientation(1);body.addView(controls);readDialIntent(getIntent());
    }
    private void readDialIntent(Intent i){if(Intent.ACTION_DIAL.equals(i.getAction()) && i.getData()!=null &&
        "tel".equals(i.getData().getScheme()))number.setText(i.getData().getSchemeSpecificPart());}
    @Override public void onNewIntent(Intent i){super.onNewIntent(i);readDialIntent(i);}
    private final Runnable refresh=new Runnable(){public void run(){render();timer.postDelayed(this,400);}};
    @Override public void onResume(){super.onResume();previous="";refresh.run();}
    @Override public void onPause(){timer.removeCallbacks(refresh);super.onPause();}
    private void render(){
        TelecomManager telecom=getSystemService(TelecomManager.class);
        boolean role=getPackageName().equals(telecom.getDefaultDialerPackage());
        boolean permission=checkSelfPermission(Manifest.permission.CALL_PHONE)==PackageManager.PERMISSION_GRANTED;
        ConferenceCalls svc=ConferenceCalls.live;
        java.util.List<Call> calls=svc==null?java.util.Collections.emptyList():svc.getCalls();
        boolean available=svc!=null && Build.VERSION.SDK_INT>=29 && svc.available();
        String key=role+" "+permission+" "+available+" "+ConferenceCalls.message+" "+CallVoiceService.status;
        for(Call c:calls)key+=" "+c.hashCode()+"/"+c.getState()+"/"+c.getParent();
        if(previous.equals(key))return;previous=key;controls.removeAllViews();
        number.setVisibility(calls.isEmpty()?android.view.View.VISIBLE:android.view.View.GONE);
        button("Open Aster Bank",()->startActivity(new Intent(this,BankActivity.class).addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)));
        if(!role){label("Choose WINCH as your default phone app to use one-tap conference protection.");
            button("Choose default phone app",()->{
                Intent i=Build.VERSION.SDK_INT>=29?getSystemService(RoleManager.class).createRequestRoleIntent(RoleManager.ROLE_DIALER):
                    new Intent(TelecomManager.ACTION_CHANGE_DEFAULT_DIALER).putExtra(TelecomManager.EXTRA_CHANGE_DEFAULT_DIALER_PACKAGE_NAME,getPackageName());
                startActivityForResult(i,1);
            });return;}
        if(!permission)button("Allow phone calls",()->requestPermissions(new String[]{Manifest.permission.CALL_PHONE},2));
        if(calls.isEmpty()){
            if(permission)button("Call",()->{String n=number.getText().toString().trim();
                if(!n.isEmpty())telecom.placeCall(Uri.fromParts("tel",n,null),new Bundle());});
        }
        for(Call c:calls){
            if(c.getParent()!=null)continue;
            Uri handle=c.getDetails().getHandle();
            label((c.getState()==Call.STATE_RINGING?"Incoming call":c.getState()==Call.STATE_ACTIVE?"Connected":c.getState()==Call.STATE_HOLDING?"On hold":"Call")+" · "+(handle==null?"Phone call":handle.getSchemeSpecificPart()));
            if(c.getState()==Call.STATE_RINGING){button("Answer",()->c.answer(VideoProfile.STATE_AUDIO_ONLY));button("Decline",()->c.reject(false,null));}
            else {button("End call",c::disconnect);
                if(c.getState()==Call.STATE_HOLDING)button("Resume call",c::unhold);}
        }
        label(ConferenceCalls.message);
        if(available && permission)button("Protect this call",svc::protect);
        if(CallVoiceService.active)label(CallVoiceService.status);
        if(calls.isEmpty())button("Conference invitation and speech settings",()->startActivity(new Intent(this,CallVoiceActivity.class)));
    }
}
