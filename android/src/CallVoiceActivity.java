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
    private static final String DEFAULT_TUNNEL = "https://budgets-cleveland-themes-infinite.trycloudflare.com/listen/winch_live#12345678901234567890123456789012";
    private final Handler handler = new Handler(Looper.getMainLooper());
    private TextView status;
    private TextView words, gloss, languageLabel;
    private final Runnable refresh = new Runnable() {
        public void run() {
            status.setText(CallVoiceService.status);
            String code = CallVoiceService.detectedLanguage;
            languageLabel.setText(code.isEmpty() ? "Detected speech language: waiting" : "Detected speech language: " + code);
            words.setText(CallVoiceService.transcript.isEmpty() ? "No clear words recognized yet." : CallVoiceService.transcript);
            String english = CallVoiceService.englishTranscript, original = CallVoiceService.transcript;
            gloss.setText(!english.isEmpty() && !english.equals(original) ? "English analysis view: " + english : "");
            handler.postDelayed(this, 750);
        }
    };

    private TextView text(LinearLayout box, String value, int size) {
        TextView v = new TextView(this);
        v.setText(value);
        v.setTextSize(size);
        v.setTextColor(Color.rgb(26, 52, 62));
        v.setPadding(0, 8, 0, 8);
        box.addView(v);
        return v;
    }

    private Button button(LinearLayout box, String label, int bgColor, int textColor, View.OnClickListener action) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setBackgroundColor(bgColor);
        b.setTextColor(textColor);
        b.setPadding(24, 18, 24, 18);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.setMargins(0, 8, 0, 8);
        b.setLayoutParams(lp);
        b.setOnClickListener(action);
        box.addView(b);
        return b;
    }

    public void onCreate(Bundle bundle) {
        super.onCreate(bundle);
        getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
        ScrollView scroll = new ScrollView(this);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = (int)(20 * getResources().getDisplayMetrics().density);
        box.setPadding(p, p, p, p);
        scroll.addView(box);
        setContentView(scroll);

        text(box, "WINCH · Carrier Call Protection", 24);
        text(box, "Carrier bridge: Exotel (08047291454) · On-Device Whisper Tiny + Gemma motive engine.", 14);

        text(box, "Language for Speech Detection", 15);
        Spinner language = new Spinner(this);
        language.setAdapter(new ArrayAdapter<String>(this, android.R.layout.simple_spinner_dropdown_item, new String[]{"English", "தமிழ் (Tamil)", "हिन्दी (Hindi)"}));
        box.addView(language);

        text(box, "Carrier Gateway Endpoint (Auto-Configured)", 14);
        EditText invite = new EditText(this);
        invite.setText(DEFAULT_TUNNEL);
        invite.setSingleLine();
        invite.setTextSize(12);
        invite.setTextColor(Color.rgb(71, 85, 105));
        box.addView(invite);

        button(box, "⚡ Arm Live Exotel Carrier Line (1-Tap)", 0xff2563eb, 0xffffffff, v -> {
            try {
                String raw = invite.getText().toString().trim();
                if (raw.isEmpty()) raw = DEFAULT_TUNNEL;
                URI u = new URI(raw);
                ConferenceCalls.arm(u, new String[]{"en", "ta", "hi"}[language.getSelectedItemPosition()]);
                Toast.makeText(this, "Exotel Conference Line Armed!", Toast.LENGTH_SHORT).show();
                startActivity(new Intent(this, WinchDialer.class));
            } catch (Exception e) {
                invite.setError("Invalid gateway endpoint URL.");
            }
        });

        button(box, "🛡️ Start On-Device Speech AI Service", 0xff059669, 0xffffffff, v -> {
            try {
                String raw = invite.getText().toString().trim();
                if (raw.isEmpty()) raw = DEFAULT_TUNNEL;
                URI u = new URI(raw);
                Intent i = new Intent(this, CallVoiceService.class)
                    .putExtra("endpoint", u.toASCIIString().split("#", 2)[0])
                    .putExtra("key", u.getFragment())
                    .putExtra("language", new String[]{"en", "ta", "hi"}[language.getSelectedItemPosition()]);
                startForegroundService(i);
                Toast.makeText(this, "Speech AI Service Started!", Toast.LENGTH_SHORT).show();
            } catch (Exception e) {
                invite.setError("Invalid gateway endpoint URL.");
            }
        });

        button(box, "🛑 Stop Speech Analysis", 0xffdc2626, 0xffffffff, v -> {
            startService(new Intent(this, CallVoiceService.class).setAction("stop"));
            Toast.makeText(this, "Speech Service Stopped", Toast.LENGTH_SHORT).show();
        });

        button(box, "🏦 Return to Aster Bank App", 0xff334155, 0xffffffff, v -> {
            startActivity(new Intent(this, BankActivity.class).addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT));
        });

        text(box, "Live Service Status", 16);
        status = text(box, "Ready", 17);
        text(box, "Recognized Speech Audio Window", 16);
        languageLabel = text(box, "Detected speech language: waiting", 13);
        words = text(box, "No words captured yet.", 16);
        gloss = text(box, "", 14);

        text(box, "Note: Zero mic surveillance on normal banking. Telecom audio is streamed strictly via Exotel carrier conference.", 12);
    }

    public void onResume() {
        super.onResume();
        handler.post(refresh);
    }

    public void onPause() {
        handler.removeCallbacks(refresh);
        super.onPause();
    }
}
