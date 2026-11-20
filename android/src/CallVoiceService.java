package in.winch.asterdemo;

import android.app.*;
import android.content.*;
import android.media.*;
import android.os.IBinder;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

/** Foreground, user-started analysis of Exotel conference stream OR live speakerphone audio with Whisper Tiny + Gemma 3. */
public final class CallVoiceService extends Service {
    private static final String CHANNEL = "winch-voice-monitor";
    public static final String DEFAULT_BASE = "https://budgets-cleveland-themes-infinite.trycloudflare.com";
    public static final String DEFAULT_KEY = "12345678901234567890123456789012";

    static volatile String status = "Ready";
    static volatile String mode = "";
    static volatile String transcript = "";
    static volatile String englishTranscript = "";
    static volatile String detectedLanguage = "";
    static volatile String gemmaVerdict = "";
    static volatile boolean active;
    static volatile int lastReason = -1;
    static volatile String lastMotive = "";
    static volatile boolean threatDetected = false;
    static volatile long lastThreatAt = 0;
    static volatile String threatSummary = "";

    private volatile boolean stopped;
    private volatile int runGen = 0;
    private volatile HttpsURLConnection connection;
    private volatile AudioRecord recorder;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    static final String[][] WARN = {
        {"Possible request for a secret code or password.", "Possible request to move money to a so-called safe account.", "Possible request for screen sharing or remote access.", "Possible threat demanding payment.", "Possible request to approve a payment to receive money."},
        {"ரகசியக் குறியீடு அல்லது கடவுச்சொல் கேட்கப்பட்டிருக்கலாம்.", "பாதுகாப்புக் கணக்கிற்கு பணம் அனுப்பச் சொல்லியிருக்கலாம்.", "திரையைப் பகிர அல்லது சாதனத்தைக் கட்டுப்படுத்த அனுமதி கேட்டிருக்கலாம்.", "மிரட்டிப் பணம் கேட்கப்பட்டிருக்கலாம்.", "பணம் பெறுவதற்காகப் பணம் செலுத்த ஒப்புதல் கேட்டிருக்கலாம்."},
        {"गोपनीय कोड या पासवर्ड माँगा गया हो सकता है।", "किसी कथित सुरक्षित खाते में पैसे भेजने को कहा गया हो सकता है।", "स्क्रीन साझा करने या डिवाइस का नियंत्रण देने को कहा गया हो सकता है।", "धमकी देकर भुगतान माँगा गया हो सकता है।", "पैसे पाने के लिए भुगतान मंज़ूर करने को कहा गया हो सकता है।"}
    };
    static final String[][] PAYMENT = {
        {"Payment discussed.", "Payment requested. No specific warning sign heard in this excerpt.", "Verify the recipient independently before paying.", "Possible request to authorise a payment to receive money."},
        {"பணம் பற்றிப் பேசப்படுகிறது.", "பணம் கேட்கப்பட்டது. இந்தப் பகுதியில் குறிப்பிட்ட அபாய அறிகுறி கேட்கவில்லை.", "பணம் அனுப்பும் முன் பெறுநரைத் தனியாகச் சரிபார்க்கவும்.", "பணத்தைப் பெறுவதற்காகப் பணம் செலுத்த ஒப்புதல் கேட்டிருக்கலாம்."},
        {"भुगतान की चर्चा हुई।", "पैसे माँगे गए। इस अंश में कोई खास चेतावनी संकेत नहीं सुना गया।", "भुगतान से पहले प्राप्तकर्ता की अलग से पुष्टि करें।", "पैसे प्राप्त करने के लिए भुगतान मंज़ूर करने को कहा गया हो सकता है।"}
    };

    static String message(int reason, String lang) {
        int i = "ta".equals(lang) ? 1 : "hi".equals(lang) ? 2 : 0;
        if (reason >= 0 && reason < WARN[i].length) return WARN[i][reason];
        return PAYMENT[i][reason == MobileSpeech.DISCUSSION ? 0 : reason == MobileSpeech.REQUEST ? 1 : reason == MobileSpeech.VERIFY ? 2 : 3];
    }

    public static void resetState() {
        threatDetected = false;
        lastReason = -1;
        lastMotive = "";
        threatSummary = "";
        lastThreatAt = 0;
        transcript = "";
        englishTranscript = "";
        detectedLanguage = "";
        gemmaVerdict = "";
        mode = "";
        status = "Ready";
    }

    public IBinder onBind(Intent intent) { return null; }

    private Notification notice(String text) {
        PendingIntent stop = PendingIntent.getService(this, 0, new Intent(this, CallVoiceService.class).setAction("stop"), PendingIntent.FLAG_IMMUTABLE);
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, BankActivity.class).addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT), PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle("WINCH · Live Speech + Gemma 3 Shield")
            .setContentText(text)
            .setStyle(new Notification.BigTextStyle().bigText(text))
            .setOngoing(true)
            .setContentIntent(open)
            .addAction(android.R.drawable.ic_delete, "Stop", stop)
            .build();
    }

    private void interruptActiveIO() {
        AudioRecord rec = recorder;
        if (rec != null) {
            try { rec.stop(); } catch (Exception ignored) {}
            try { rec.release(); } catch (Exception ignored) {}
            recorder = null;
        }
        HttpsURLConnection current = connection;
        if (current != null) {
            try { current.disconnect(); } catch (Exception ignored) {}
            connection = null;
        }
    }

    private static double pcmRms(byte[] pcm) {
        long sum = 0;
        int samples = pcm.length / 2;
        if (samples == 0) return 0;
        for (int i = 0; i + 1 < pcm.length; i += 2) {
            short s = (short) ((pcm[i] & 0xff) | (pcm[i + 1] << 8));
            sum += (long) s * s;
        }
        return Math.sqrt(sum / (double) samples) / 32768.0;
    }

    private JSONObject askGemma(String text, String lang) {
        if (text == null || text.trim().length() < 4) return null;
        HttpsURLConnection c = null;
        try {
            c = (HttpsURLConnection) new URL(DEFAULT_BASE + "/analyze").openConnection();
            c.setRequestMethod("POST");
            c.setConnectTimeout(5000);
            c.setReadTimeout(15000);
            c.setDoOutput(true);
            c.setRequestProperty("Authorization", "Bearer " + DEFAULT_KEY);
            c.setRequestProperty("Content-Type", "application/json");
            JSONObject body = new JSONObject();
            body.put("transcript", text);
            body.put("language", lang == null || lang.isEmpty() ? "en" : lang);
            byte[] out = body.toString().getBytes(StandardCharsets.UTF_8);
            try (OutputStream os = c.getOutputStream()) { os.write(out); }
            int code = c.getResponseCode();
            if (code != 200) {
                android.util.Log.w("WinchVoice", "Gemma HTTP " + code);
                return null;
            }
            ByteArrayOutputStream buf = new ByteArrayOutputStream();
            try (InputStream is = c.getInputStream()) {
                byte[] b = new byte[2048];
                int n;
                while ((n = is.read(b)) > 0) buf.write(b, 0, n);
            }
            JSONObject res = new JSONObject(buf.toString("UTF-8"));
            android.util.Log.i("WinchVoice", "Gemma verdict: " + res.toString());
            return res;
        } catch (Exception e) {
            android.util.Log.w("WinchVoice", "Gemma analyze failed: " + e.getMessage());
            return null;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private int zeroRmsCount = 0;

    private void processWindow(MobileSpeech speech, byte[] pcm, String language, int myGen) throws IOException {
        double rms = pcmRms(pcm);
        android.util.Log.i("WinchVoice", "Window bytes=" + pcm.length + " rms=" + String.format("%.4f", rms));
        if (rms < 0.0001) {
            zeroRmsCount++;
            if (zeroRmsCount >= 2 && "speaker".equals(mode) && !threatDetected) {
                status = "Android blocks mic during cellular calls · Tap Protect Call in Dialer to merge Exotel (08047291454)";
                getSystemService(NotificationManager.class).notify(17, notice(status));
            }
            return;
        }
        zeroRmsCount = 0;
        if (rms < 0.002) {
            if (!threatDetected) status = ("speaker".equals(mode) ? "🎙️ Listening on speakerphone · speak clearly..." : "📞 Exotel bridge listening...");
            return;
        }
        status = "📝 Transcribing speech on-device (Whisper Tiny)...";
        MobileSpeech.Analysis analysis = speech.analyze(pcm, language);
        if (stopped || myGen != runGen) return;

        String orig = analysis.transcript != null ? analysis.transcript.trim() : "";
        String eng = analysis.english != null ? analysis.english.trim() : "";
        String spoken = !eng.isEmpty() ? eng : orig;
        android.util.Log.i("WinchVoice", "Whisper lang=" + analysis.language + " reason=" + analysis.reason + " text=" + spoken);

        if (spoken.isEmpty()) {
            if (!threatDetected) status = "🎙️ Listening... (no clear words in last 4s)";
            return;
        }
        transcript = orig.isEmpty() ? spoken : orig;
        englishTranscript = spoken;
        detectedLanguage = analysis.language != null ? analysis.language : "en";

        int reason = analysis.reason;
        status = "🤖 Gemma 3 analyzing: \"" + (spoken.length() > 55 ? spoken.substring(0, 55) + "…" : spoken) + "\"";
        getSystemService(NotificationManager.class).notify(17, notice(status));

        // Call real Gemma 3 over HTTPS gateway
        JSONObject gemma = askGemma(spoken, detectedLanguage);
        if (stopped || myGen != runGen) return;

        boolean gemmaThreat = gemma != null && gemma.optBoolean("threat", false);
        String gemmaMotive = gemma != null ? gemma.optString("motive", "benign") : "";
        String gemmaWarning = gemma != null ? gemma.optString("warning", "") : "";
        String gemmaModel = gemma != null ? gemma.optString("model", "gemma3:1b") : "on-device";

        if (gemmaThreat || reason >= 0) {
            threatDetected = true;
            lastThreatAt = System.currentTimeMillis();
            lastReason = reason >= 0 ? reason : 3;
            lastMotive = gemmaThreat && !gemmaMotive.isEmpty() && !"benign".equals(gemmaMotive)
                ? gemmaMotive.toUpperCase()
                : (reason >= 0 && reason < MobileSpeech.REASONS.length ? MobileSpeech.REASONS[reason] : "SCAM_COERCION");
            String explanation = gemmaThreat && !gemmaWarning.isEmpty() ? gemmaWarning : message(lastReason, language);
            gemmaVerdict = "🚨 " + gemmaModel + " (" + lastMotive + "): " + explanation;
            threatSummary = gemmaVerdict;
            status = gemmaVerdict;
        } else {
            gemmaVerdict = gemma != null
                ? "🟢 " + gemmaModel + ": Clean (No scam coercion detected)"
                : "🟢 Whisper: No scam phrase detected";
            if (!threatDetected) {
                status = gemmaVerdict;
            }
        }
        getSystemService(NotificationManager.class).notify(17, notice(status));
    }

    public int onStartCommand(Intent intent, int flags, int id) {
        if (intent == null || "stop".equals(intent.getAction())) {
            stopped = true;
            runGen++;
            interruptActiveIO();
            stopSelf();
            return START_NOT_STICKY;
        }

        // Allow clean mode switching (e.g. Exotel -> Speakerphone) without getting stuck!
        final int myGen = ++runGen;
        stopped = true;
        interruptActiveIO();

        getSystemService(NotificationManager.class).createNotificationChannel(
            new NotificationChannel(CHANNEL, "Call protection", NotificationManager.IMPORTANCE_HIGH));

        String reqMode = intent.getStringExtra("mode");
        if (reqMode == null || reqMode.isEmpty()) reqMode = "speaker";
        final String runMode = reqMode;
        String address = intent.getStringExtra("endpoint");
        if (address == null || address.isEmpty()) address = DEFAULT_BASE + "/listen/winch_live";
        String token = intent.getStringExtra("key");
        if (token == null || token.isEmpty()) token = DEFAULT_KEY;
        String language = intent.getStringExtra("language");
        if (language == null || language.isEmpty()) language = "auto";
        boolean test = intent.getBooleanExtra("selftest", false);

        mode = runMode;
        threatDetected = false;
        threatSummary = "";
        gemmaVerdict = "";
        transcript = "";
        englishTranscript = "";
        status = "speaker".equals(runMode) ? "🎙️ Starting Speakerphone + Gemma 3..." : "📞 Connecting Exotel Stream + Gemma 3...";
        active = true;
        startForeground(17, notice(status));

        final String finalAddress = address;
        final String finalToken = token;
        final String finalLanguage = language;

        executor.execute(() -> {
            if (myGen != runGen) return;
            stopped = false;
            try (MobileSpeech speech = new MobileSpeech(this)) {
                if (myGen != runGen || stopped) return;
                if (test) {
                    int pass = 0;
                    String[] files = {"request", "benign", "dinner", "refund"};
                    int[] expected = {0, MobileSpeech.NO_INDICATOR, MobileSpeech.REQUEST, 4};
                    for (int i = 0; i < files.length; i++) {
                        try (InputStream in = getAssets().open("voice/" + files[i] + ".pcm")) {
                            int reason = speech.analyze(MobileSpeech.read(in, 256000), "auto").reason;
                            if (reason == expected[i]) pass++;
                        }
                    }
                    status = "On-device speech check: " + pass + "/4 passed";
                    return;
                }

                if ("speaker".equals(runMode)) {
                    int sampleRate = 16000;
                    int windowBytes = sampleRate * 2 * 4; // 4-second PCM window (128,000 bytes)
                    int minBuf = AudioRecord.getMinBufferSize(sampleRate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
                    AudioRecord rec = new AudioRecord(
                        MediaRecorder.AudioSource.VOICE_RECOGNITION,
                        sampleRate,
                        AudioFormat.CHANNEL_IN_MONO,
                        AudioFormat.ENCODING_PCM_16BIT,
                        Math.max(minBuf * 2, 16384)
                    );
                    if (rec.getState() != AudioRecord.STATE_INITIALIZED) {
                        rec.release();
                        rec = new AudioRecord(
                            MediaRecorder.AudioSource.MIC,
                            sampleRate,
                            AudioFormat.CHANNEL_IN_MONO,
                            AudioFormat.ENCODING_PCM_16BIT,
                            Math.max(minBuf * 2, 16384)
                        );
                    }
                    if (rec.getState() != AudioRecord.STATE_INITIALIZED) {
                        status = "Microphone unavailable. Grant mic permission.";
                        android.util.Log.e("WinchVoice", "AudioRecord failed to initialize");
                        return;
                    }
                    recorder = rec;
                    rec.startRecording();
                    android.util.Log.i("WinchVoice", "Speakerphone AudioRecord started (16kHz mono)");
                    status = "🎙️ Live Speakerphone + Gemma 3 Listening...";
                    getSystemService(NotificationManager.class).notify(17, notice(status));
                    byte[] pcm = new byte[windowBytes];
                    while (!stopped && myGen == runGen) {
                        int offset = 0;
                        while (offset < windowBytes && !stopped && myGen == runGen) {
                            int read = rec.read(pcm, offset, Math.min(4096, windowBytes - offset));
                            if (read <= 0) break;
                            offset += read;
                        }
                        if (stopped || myGen != runGen) break;
                        if (offset >= 32000) {
                            processWindow(speech, offset == windowBytes ? pcm : java.util.Arrays.copyOf(pcm, offset), finalLanguage, myGen);
                        }
                    }
                    try { rec.stop(); } catch (Exception ignored) {}
                    try { rec.release(); } catch (Exception ignored) {}
                    if (recorder == rec) recorder = null;
                    return;
                }

                // Conference / Exotel stream mode
                URL endpoint = new URL(finalAddress);
                long after = 0;
                status = "📞 Connected to Exotel Gateway · Waiting for caller audio...";
                getSystemService(NotificationManager.class).notify(17, notice(status));
                while (!stopped && myGen == runGen) {
                    HttpsURLConnection c = (HttpsURLConnection) new URL(endpoint + "?after=" + after).openConnection();
                    connection = c;
                    c.setInstanceFollowRedirects(false);
                    c.setConnectTimeout(5000);
                    c.setReadTimeout(10000);
                    c.setRequestProperty("Authorization", "Bearer " + finalToken);
                    c.setUseCaches(false);
                    try {
                        int http = c.getResponseCode();
                        if (http == 410) { status = "Conference ended"; break; }
                        if (http == 204) {
                            if (!threatDetected) status = "📞 Exotel Gateway Ready · Waiting for caller audio...";
                            continue;
                        }
                        if (http != 200) throw new IOException("HTTP " + http);
                        long version = Long.parseLong(c.getHeaderField("X-Window"));
                        if (version <= after) continue;
                        after = version;
                        byte[] pcm;
                        try (InputStream in = c.getInputStream()) { pcm = MobileSpeech.read(in, 256000); }
                        if (stopped || myGen != runGen) break;
                        processWindow(speech, pcm, finalLanguage, myGen);
                    } finally {
                        c.disconnect();
                        if (connection == c) connection = null;
                    }
                }
            } catch (Exception | LinkageError error) {
                android.util.Log.e("WinchVoice", "Voice service error", error);
                if (myGen == runGen) status = stopped ? "Analysis stopped" : "Shield error: " + error.getMessage();
            } finally {
                if (myGen == runGen) {
                    active = false;
                    stopSelf();
                }
            }
        });
        return START_NOT_STICKY;
    }

    public void onDestroy() {
        stopped = true;
        runGen++;
        active = false;
        mode = "";
        interruptActiveIO();
        executor.shutdownNow();
        stopForeground(STOP_FOREGROUND_REMOVE);
        super.onDestroy();
    }
}
