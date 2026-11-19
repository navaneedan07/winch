package in.winch.asterdemo;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.telephony.TelephonyManager;

/** Receives only Android's protected phone-state broadcast. Does not read caller number extras. */
public final class IncomingState extends BroadcastReceiver {
    @Override public void onReceive(Context context,Intent intent){
        if(!TelephonyManager.ACTION_PHONE_STATE_CHANGED.equals(intent.getAction()))return;
        observe(context,intent.getStringExtra(TelephonyManager.EXTRA_STATE));
    }
    static synchronized void observe(Context context,String state){
        if(state==null)return;
        SharedPreferences prefs=CallerCheck.prefs(context);
        if(state.equals(prefs.getString("line-state","")))return;
        SharedPreferences.Editor edit=prefs.edit().putString("line-state",state);
        if(TelephonyManager.EXTRA_STATE_RINGING.equals(state)){
            edit.putLong("last-ring",System.currentTimeMillis());
            android.util.Log.i("AsterCallCheck","Android incoming ring observed");
        }
        edit.apply();
    }
}
