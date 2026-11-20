package in.winch.asterdemo;

import android.Manifest;
import android.app.*;
import android.app.role.RoleManager;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.*;
import android.telecom.*;
import android.view.Gravity;
import android.view.View;
import android.widget.*;

public final class WinchDialer extends Activity {
    private LinearLayout controls;
    private EditText number;
    private final Handler timer = new Handler(Looper.getMainLooper());
    private String previous = "";

    private GradientDrawable card(int bgColor, int strokeColor, int radius) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(bgColor);
        g.setCornerRadius(radius);
        if (strokeColor != 0) g.setStroke(2, strokeColor);
        return g;
    }

    private TextView label(String s, int size, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setTextSize(size);
        t.setTextColor(color);
        if (bold) t.setTypeface(null, Typeface.BOLD);
        t.setPadding(0, 8, 0, 8);
        controls.addView(t);
        return t;
    }

    private Button button(String s, int bgColor, int textColor, Runnable action) {
        Button b = new Button(this);
        b.setText(s);
        b.setAllCaps(false);
        b.setTextSize(16);
        b.setTypeface(null, Typeface.BOLD);
        b.setTextColor(textColor);
        b.setBackground(card(bgColor, 0, 24));
        b.setPadding(24, 20, 24, 20);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.setMargins(0, 10, 0, 10);
        b.setLayoutParams(lp);
        b.setOnClickListener(v -> action.run());
        controls.addView(b);
        return b;
    }

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(0xff0f172a);
        getWindow().setNavigationBarColor(0xff0f172a);

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(0xff0f172a);
        LinearLayout body = new LinearLayout(this);
        body.setOrientation(LinearLayout.VERTICAL);
        body.setPadding(36, 48, 36, 48);
        scroll.addView(body);
        setContentView(scroll);

        // Header
        TextView header = new TextView(this);
        header.setText("Aster Bank · WINCH Telephony Shield");
        header.setTextColor(0xff94a3b8);
        header.setTextSize(14);
        header.setTypeface(null, Typeface.BOLD);
        header.setGravity(Gravity.CENTER);
        header.setPadding(0, 0, 0, 24);
        body.addView(header);

        number = new EditText(this);
        number.setHint("Enter phone number to test");
        number.setHintTextColor(0xff64748b);
        number.setTextColor(0xffffffff);
        number.setTextSize(18);
        number.setBackground(card(0xff1e293b, 0xff334155, 18));
        number.setPadding(24, 24, 24, 24);
        number.setInputType(android.text.InputType.TYPE_CLASS_PHONE);
        body.addView(number);

        controls = new LinearLayout(this);
        controls.setOrientation(LinearLayout.VERTICAL);
        body.addView(controls);

        readDialIntent(getIntent());
    }

    private void readDialIntent(Intent i) {
        if (Intent.ACTION_DIAL.equals(i.getAction()) && i.getData() != null &&
            "tel".equals(i.getData().getScheme())) {
            number.setText(i.getData().getSchemeSpecificPart());
        }
    }

    @Override
    public void onNewIntent(Intent i) {
        super.onNewIntent(i);
        readDialIntent(i);
    }

    private final Runnable refresh = new Runnable() {
        public void run() {
            render();
            timer.postDelayed(this, 400);
        }
    };

    @Override
    public void onResume() {
        super.onResume();
        previous = "";
        refresh.run();
    }

    @Override
    public void onPause() {
        timer.removeCallbacks(refresh);
        super.onPause();
    }

    private void render() {
        TelecomManager telecom = getSystemService(TelecomManager.class);
        boolean role = getPackageName().equals(telecom.getDefaultDialerPackage());
        boolean permission = checkSelfPermission(Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED;
        ConferenceCalls svc = ConferenceCalls.live;
        java.util.List<Call> calls = svc == null ? java.util.Collections.emptyList() : svc.getCalls();
        boolean available = svc != null && Build.VERSION.SDK_INT >= 29 && svc.available();

        String key = role + " " + permission + " " + available + " " + ConferenceCalls.message + " " +
                     CallVoiceService.status + " " + CallVoiceService.threatDetected + " " + CallVoiceService.transcript;
        for (Call c : calls) key += " " + c.hashCode() + "/" + c.getState() + "/" + c.getParent();

        if (previous.equals(key)) return;
        previous = key;
        controls.removeAllViews();

        number.setVisibility(calls.isEmpty() ? View.VISIBLE : View.GONE);

        if (!role) {
            LinearLayout roleBox = new LinearLayout(this);
            roleBox.setOrientation(LinearLayout.VERTICAL);
            roleBox.setBackground(card(0xff1e293b, 0xfff59e0b, 20));
            roleBox.setPadding(28, 24, 28, 24);
            LinearLayout.LayoutParams rlp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            rlp.setMargins(0, 16, 0, 16);
            roleBox.setLayoutParams(rlp);

            TextView rt = new TextView(this);
            rt.setText("⚙️ Set as Default Phone App");
            rt.setTextColor(0xfff59e0b);
            rt.setTextSize(16);
            rt.setTypeface(null, Typeface.BOLD);
            roleBox.addView(rt);

            TextView rd = new TextView(this);
            rd.setText("To enable automatic 1-tap call protection when scammers call your SIM number, select Aster Bank Demo as your default dialer.");
            rd.setTextColor(0xffcbd5e1);
            rd.setTextSize(14);
            rd.setPadding(0, 8, 0, 16);
            roleBox.addView(rd);

            Button rb = new Button(this);
            rb.setText("Select Default Phone App");
            rb.setBackground(card(0xfff59e0b, 0, 16));
            rb.setTextColor(0xff000000);
            rb.setTypeface(null, Typeface.BOLD);
            rb.setOnClickListener(v -> {
                Intent i = Build.VERSION.SDK_INT >= 29 ?
                    getSystemService(RoleManager.class).createRequestRoleIntent(RoleManager.ROLE_DIALER) :
                    new Intent(TelecomManager.ACTION_CHANGE_DEFAULT_DIALER)
                        .putExtra(TelecomManager.EXTRA_CHANGE_DEFAULT_DIALER_PACKAGE_NAME, getPackageName());
                startActivityForResult(i, 1);
            });
            roleBox.addView(rb);
            controls.addView(roleBox);
            return;
        }

        if (!permission) {
            button("Grant Phone Call Permission", 0xff3b82f6, 0xffffffff, () ->
                requestPermissions(new String[]{Manifest.permission.CALL_PHONE}, 2));
        }

        if (calls.isEmpty()) {
            if (permission) {
                button("Place Test Call", 0xff2563eb, 0xffffffff, () -> {
                    String n = number.getText().toString().trim();
                    if (!n.isEmpty()) telecom.placeCall(Uri.fromParts("tel", n, null), new Bundle());
                });
            }
            button("🏦 Open Aster Bank App", 0xff334155, 0xffffffff, () ->
                startActivity(new Intent(this, BankActivity.class).addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)));
            button("⚙️ Speech & Conference Settings", 0xff1e293b, 0xff94a3b8, () ->
                startActivity(new Intent(this, CallVoiceActivity.class)));
            return;
        }

        // Active / Ringing Calls UI
        for (Call c : calls) {
            if (c.getParent() != null) continue;
            Uri handle = c.getDetails().getHandle();
            String partyNumber = handle == null ? "Unknown Caller" : handle.getSchemeSpecificPart();
            int state = c.getState();

            LinearLayout callCard = new LinearLayout(this);
            callCard.setOrientation(LinearLayout.VERTICAL);
            callCard.setBackground(card(0xff1e293b, 0xff38bdf8, 22));
            callCard.setPadding(28, 28, 28, 28);
            LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            clp.setMargins(0, 12, 0, 16);
            callCard.setLayoutParams(clp);

            TextView statusBadge = new TextView(this);
            statusBadge.setText(state == Call.STATE_RINGING ? "🔔 INCOMING SIM CALL" :
                               state == Call.STATE_ACTIVE ? "🟢 ACTIVE CALL CONNECTED" :
                               state == Call.STATE_HOLDING ? "⏸️ ON HOLD" : "CALL IN PROGRESS");
            statusBadge.setTextColor(state == Call.STATE_RINGING ? 0xfff59e0b : 0xff38bdf8);
            statusBadge.setTextSize(13);
            statusBadge.setTypeface(null, Typeface.BOLD);
            callCard.addView(statusBadge);

            TextView numText = new TextView(this);
            numText.setText(partyNumber);
            numText.setTextColor(0xffffffff);
            numText.setTextSize(26);
            numText.setTypeface(null, Typeface.BOLD);
            numText.setPadding(0, 10, 0, 16);
            callCard.addView(numText);

            if (state == Call.STATE_RINGING) {
                LinearLayout actRow = new LinearLayout(this);
                actRow.setOrientation(LinearLayout.HORIZONTAL);

                Button ans = new Button(this);
                ans.setText("Answer");
                ans.setBackground(card(0xff10b981, 0, 18));
                ans.setTextColor(0xffffffff);
                ans.setTypeface(null, Typeface.BOLD);
                LinearLayout.LayoutParams lp1 = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
                lp1.setMargins(0, 0, 8, 0);
                ans.setLayoutParams(lp1);
                ans.setOnClickListener(v -> c.answer(VideoProfile.STATE_AUDIO_ONLY));
                actRow.addView(ans);

                Button dec = new Button(this);
                dec.setText("Decline");
                dec.setBackground(card(0xffef4444, 0, 18));
                dec.setTextColor(0xffffffff);
                dec.setTypeface(null, Typeface.BOLD);
                LinearLayout.LayoutParams lp2 = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
                lp2.setMargins(8, 0, 0, 0);
                dec.setLayoutParams(lp2);
                dec.setOnClickListener(v -> c.reject(false, null));
                actRow.addView(dec);

                callCard.addView(actRow);
            } else {
                Button end = new Button(this);
                end.setText("End Call");
                end.setBackground(card(0xffef4444, 0, 18));
                end.setTextColor(0xffffffff);
                end.setTypeface(null, Typeface.BOLD);
                end.setOnClickListener(v -> c.disconnect());
                callCard.addView(end);
            }
            controls.addView(callCard);
        }

        // WINCH 1-TAP PROTECTION HERO SECTION
        LinearLayout shieldCard = new LinearLayout(this);
        shieldCard.setOrientation(LinearLayout.VERTICAL);
        boolean threat = CallVoiceService.threatDetected;
        int shieldBg = threat ? 0xff450a0a : CallVoiceService.active ? 0xff064e3b : 0xff1e1b4b;
        int shieldStroke = threat ? 0xffef4444 : CallVoiceService.active ? 0xff10b981 : 0xff818cf8;
        shieldCard.setBackground(card(shieldBg, shieldStroke, 24));
        shieldCard.setPadding(30, 26, 30, 26);
        LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        slp.setMargins(0, 10, 0, 16);
        shieldCard.setLayoutParams(slp);

        TextView stitle = new TextView(this);
        stitle.setText(threat ? "🚨 CRITICAL SCAM THREAT DETECTED" :
                       CallVoiceService.active ? "🛡️ WINCH Live Voice Shield Active" :
                       "🛡️ WINCH Voice Fraud Protection");
        stitle.setTextColor(threat ? 0xfffca5a5 : CallVoiceService.active ? 0xff6ee7b7 : 0xffa5b4fc);
        stitle.setTextSize(16);
        stitle.setTypeface(null, Typeface.BOLD);
        shieldCard.addView(stitle);

        TextView smsg = new TextView(this);
        if (threat) {
            smsg.setText("Scam Motive Identified: " + CallVoiceService.lastMotive + "\n\n" + CallVoiceService.threatSummary +
                         "\n\n⚠️ WINCH SDK has flagged this active call. Outgoing payments will be intercepted before PIN entry.");
            smsg.setTextColor(0xffffffff);
        } else if (CallVoiceService.active) {
            smsg.setText("● Exotel Carrier Bridge Merged\n● Local Whisper & Gemma Analyzing Speech\nStatus: " +
                         CallVoiceService.status + "\n\nLive Transcript: \"" +
                         (CallVoiceService.transcript.isEmpty() ? "Listening for conversation..." : CallVoiceService.transcript) + "\"");
            smsg.setTextColor(0xffe2e8f0);
        } else {
            smsg.setText("One tap merges this call with the Exotel Stream Bridge (08047291454) to analyze audio locally on this device for coercion, digital arrest threats, or safe-account traps.");
            smsg.setTextColor(0xffcbd5e1);
        }
        smsg.setTextSize(14);
        smsg.setPadding(0, 10, 0, 16);
        shieldCard.addView(smsg);

        if (available && permission) {
            Button protectBtn = new Button(this);
            protectBtn.setText("⚡ Protect This Call (1-Tap Exotel Merge)");
            protectBtn.setBackground(card(0xff4f46e5, 0, 18));
            protectBtn.setTextColor(0xffffffff);
            protectBtn.setTextSize(16);
            protectBtn.setTypeface(null, Typeface.BOLD);
            protectBtn.setPadding(20, 20, 20, 20);
            protectBtn.setOnClickListener(v -> {
                if (svc != null) svc.protect();
            });
            shieldCard.addView(protectBtn);
        }

        controls.addView(shieldCard);

        button("🏦 Open Aster Bank App", 0xff2563eb, 0xffffffff, () ->
            startActivity(new Intent(this, BankActivity.class).addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)));
    }
}
