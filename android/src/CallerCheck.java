package in.winch.asterdemo;

import android.content.Context;
import android.content.SharedPreferences;
import android.telecom.Call;
import android.telecom.CallScreeningService;
import android.telephony.PhoneNumberUtils;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/** Records carrier verification and a device-local identifier. Every incoming call is allowed. */
public final class CallerCheck extends CallScreeningService {
    static SharedPreferences prefs(Context context){return context.getSharedPreferences("caller-check",MODE_PRIVATE);}
    private String localId(String number) throws Exception {
        SharedPreferences p=prefs(this);
        String secret=p.getString("salt","");
        if(secret.isEmpty()){
            byte[] bytes=new byte[32];new SecureRandom().nextBytes(bytes);
            secret=Base64.encodeToString(bytes,Base64.NO_WRAP);p.edit().putString("salt",secret).apply();
        }
        Mac mac=Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(Base64.decode(secret,Base64.NO_WRAP),"HmacSHA256"));
        return Base64.encodeToString(mac.doFinal(PhoneNumberUtils.normalizeNumber(number).getBytes(StandardCharsets.UTF_8)),Base64.NO_WRAP);
    }
    @Override public void onScreenCall(Call.Details details){
        if(android.os.Build.VERSION.SDK_INT<29 || details.getCallDirection()!=Call.Details.DIRECTION_INCOMING)return;
        respondToCall(details,new CallResponse.Builder().build());
        String identity="Unavailable",token="";
        if(android.os.Build.VERSION.SDK_INT>=30){
            int verification=details.getCallerNumberVerificationStatus();
            if(verification==android.telecom.Connection.VERIFICATION_STATUS_PASSED)identity="Passed";
            if(verification==android.telecom.Connection.VERIFICATION_STATUS_FAILED)identity="Failed";
        }
        if(details.getHandle()!=null && "tel".equals(details.getHandle().getScheme())){
            String number=details.getHandle().getSchemeSpecificPart();
            if(number!=null&&!PhoneNumberUtils.normalizeNumber(number).isEmpty()){
                try{token=localId(number);}catch(Exception ignored){}
            }
        }
        prefs(this).edit().putString("last",token).putString("identity",identity)
            .putLong("received",System.currentTimeMillis()).apply();
        android.util.Log.i("AsterCallCheck","Android caller-screening callback received");
    }
}
