package com.example.calllang

import android.app.*
import android.content.Intent
import android.media.AudioManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.Log
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer

/**
 * Listens to the call with Android's speech recogniser (call must be on speaker) but keeps NO transcript:
 * each phrase is analysed by ScamDetector and discarded. Only the verdict and the reasons are kept.
 * Language is chosen by the user (Settings.lang).
 */
class CaptureService : Service() {
    private val handler = Handler(Looper.getMainLooper())
    private var recognizer: SpeechRecognizer? = null
    private var running = false
    private var failures = 0
    private var muted = false
    private val found = linkedMapOf<String, Int>()   // rule reason -> weight, each counted once per call
    private var lastVerdict = ScamDetector.Verdict.CLEAR
    private val recent = StringBuilder()             // last ~1500 chars of recognised speech, RAM only, cleared when the call ends
    private val exec = java.util.concurrent.Executors.newSingleThreadExecutor()
    private var gemma: GemmaJudge? = null
    private var gemmaBusy = false
    private var lastGemmaAt = 0L
    private var gemmaVerdict = ScamDetector.Verdict.CLEAR
    private var gemmaReason = ""

    /** Rules check every phrase at once; Gemma gets the recent speech every ~12 s. */
    private fun scan(text: String?, final: Boolean) {
        if (text.isNullOrBlank()) return
        CallRisk.noteHeard()
        if (final) CallRisk.trail("HEARD a phrase of ${text.trim().split(Regex("\\s+")).size} words")   // a count only, never the words
        var changed = false
        for (sig in ScamDetector.find(text)) if (found.putIfAbsent(sig.reason, sig.weight) == null) changed = true
        if (final) {
            recent.append(text).append(". ")
            if (recent.length > 1500) recent.delete(0, recent.length - 1500)
            askGemma()
        }
        if (changed) render()
    }

    private fun askGemma() {
        val g = gemma ?: return
        if (gemmaBusy || System.currentTimeMillis() - lastGemmaAt < 12000) return
        gemmaBusy = true; lastGemmaAt = System.currentTimeMillis()
        val snap = recent.toString()
        exec.execute {
            val r = try { g.judge(snap) } catch (e: Throwable) { Log.e("Kekava", "Gemma failed", e); null }
            handler.post {
                gemmaBusy = false
                if (r != null && running) { gemmaVerdict = r.verdict; gemmaReason = r.reason; render() }
            }
        }
    }

    /** Overall verdict is the stronger of the rules and Gemma. */
    private fun render() {
        val ruleV = ScamDetector.verdict(found.values.sum())
        val v = if (gemmaVerdict.ordinal > ruleV.ordinal) gemmaVerdict else ruleV
        Transcript.clear()
        Transcript.showHeader((if (v == ScamDetector.Verdict.SCAM) "🚨 " else "⚠ ") + v.label)
        found.keys.forEach { Transcript.add("• $it") }
        if (gemma != null && gemmaVerdict != ScamDetector.Verdict.CLEAR) Transcript.add("Gemma says ${gemmaVerdict.label}: $gemmaReason")
        if (v != lastVerdict && v != ScamDetector.Verdict.CLEAR)
            Notifier.verdict(this, v == ScamDetector.Verdict.SCAM,
                found.keys.toList() + listOfNotNull(if (gemmaReason.isNotBlank()) "Gemma: $gemmaReason" else null))
        lastVerdict = v
        CallRisk.update(v, found.keys.toList(), gemmaReason)
    }

    override fun onBind(i: Intent?): IBinder? = null

    private fun ongoing(title: String, text: String, big: String) = Notification.Builder(this, "cap")
        .setContentTitle(title).setContentText(text).setStyle(Notification.BigTextStyle().bigText(big))
        .setSmallIcon(android.R.drawable.ic_btn_speak_now).setOnlyAlertOnce(true).setOngoing(true)
        .addAction(0, "Stop listening", PendingIntent.getService(this, 1,
            Intent(this, CaptureService::class.java).setAction("STOP"), PendingIntent.FLAG_IMMUTABLE))
        .build()

    /** Live guidance in the notification, so it is visible even when another app (the phone screen) is in front. */
    private val guidanceListener: () -> Unit = { updateGuidanceNotification() }
    private fun updateGuidanceNotification() {
        val card = Guidance.now() ?: return
        getSystemService(NotificationManager::class.java).notify(1, ongoing(card.headline,
            card.steps.firstOrNull() ?: "", card.steps.joinToString("\n") { "• $it" }))
    }

    override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
        CallRisk.attach(this)
        if (i?.action == "STOP") { stopSelf(); return START_NOT_STICKY }
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel("cap", "Call check", NotificationManager.IMPORTANCE_LOW))
        startForeground(1, ongoing("Watching this call for scam signs",
            "Speech is not saved. Guidance will appear here.", "Speech is not saved. Guidance will appear here."))
        CallRisk.addListener(guidanceListener)
        updateGuidanceNotification()
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            Transcript.add("[Speech recognition is not available on this phone]")
            stopSelf(); return START_NOT_STICKY
        }
        CallRisk.noteRan()
        running = true; failures = 0; found.clear(); lastVerdict = ScamDetector.Verdict.CLEAR
        recent.clear(); gemmaVerdict = ScamDetector.Verdict.CLEAR; gemmaReason = ""; gemmaBusy = false
        muteBeeps(true)
        Transcript.clear()
        exec.execute {
            val g = GemmaJudge.load(this)
            handler.post {
                gemma = g
                if (g == null) Transcript.add("[Gemma model not found, using rules only]") else Transcript.add("[Gemma ready]")
            }
        }
        listen()
        return START_NOT_STICKY
    }

    /** The recogniser beeps each time it restarts; silence the music stream while we run. */
    private fun muteBeeps(on: Boolean) {
        if (on == muted) return
        val am = getSystemService(AudioManager::class.java)
        am.adjustStreamVolume(AudioManager.STREAM_MUSIC,
            if (on) AudioManager.ADJUST_MUTE else AudioManager.ADJUST_UNMUTE, 0)
        muted = on
    }

    private fun listen() {
        if (!running) return
        recognizer?.destroy()
        val r = if (Build.VERSION.SDK_INT >= 33 && SpeechRecognizer.isOnDeviceRecognitionAvailable(this))
            SpeechRecognizer.createOnDeviceSpeechRecognizer(this) else SpeechRecognizer.createSpeechRecognizer(this)
        recognizer = r
        r.setRecognitionListener(object : RecognitionListener {
            override fun onResults(b: Bundle?) {
                val t = b?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
                if (!t.isNullOrBlank()) failures = 0
                scan(t, true)
                again()
            }
            override fun onPartialResults(b: Bundle?) {
                scan(b?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull(), false)
            }
            override fun onError(e: Int) {
                if (e == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                    Transcript.add("[Microphone permission missing]"); stopSelf(); return
                }
                // "no speech" and "no match" are normal during pauses; only count real trouble
                if (e != SpeechRecognizer.ERROR_NO_MATCH && e != SpeechRecognizer.ERROR_SPEECH_TIMEOUT) failures++
                if (failures == 3 || failures == 8) Notifier.cantHear(this@CaptureService)
                again()
            }
            override fun onReadyForSpeech(p: Bundle?) {}
            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(v: Float) {}
            override fun onBufferReceived(b: ByteArray?) {}
            override fun onEndOfSpeech() {}
            override fun onEvent(t: Int, b: Bundle?) {}
        })
        val lang = Settings.lang(this)
        r.startListening(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
            putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, packageName)
            // Keep listening through short pauses so sentences are not cut and fewer words are lost between restarts.
            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L)
            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2000L)
            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, 5000L)
        })
    }

    private fun again() { handler.postDelayed({ listen() }, 100) }

    override fun onDestroy() {
        CallRisk.removeListener(guidanceListener)
        running = false
        handler.removeCallbacksAndMessages(null)
        recognizer?.destroy(); recognizer = null
        muteBeeps(false)
        recent.clear()
        exec.execute { gemma?.close(); gemma = null }
        exec.shutdown()
        super.onDestroy()
    }
}
