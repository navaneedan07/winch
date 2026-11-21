package com.example.calllang

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.util.Log
import java.util.concurrent.Executors

/**
 * Listens to live speech via Android's speech recogniser (on-device first, automatic fallback to standard
 * Android Speech) and keeps transcript strictly in RAM only: cleared on Stop and call end, never stored or uploaded.
 */
class CaptureService : Service() {
    companion object {
        const val ACTION_START = "START"
        const val ACTION_STOP = "STOP"
        const val ACTION_RESTART = "RESTART"
    }

    private val handler = Handler(Looper.getMainLooper())
    private var recognizer: SpeechRecognizer? = null
    private var restartRunnable: Runnable? = null
    private var running = false
    private var preferOnDevice = false
    private var failures = 0
    private val found = linkedMapOf<String, Int>()   // rule reason -> weight, each counted once per call
    private var lastVerdict = ScamDetector.Verdict.CLEAR
    private val recent = StringBuilder()             // last ~1500 chars of recognised speech, RAM only, cleared on stop/hang-up
    private val exec = Executors.newSingleThreadExecutor()
    private var gemma: GemmaJudge? = null
    private var gemmaBusy = false
    private var lastGemmaAt = 0L
    private var gemmaVerdict = ScamDetector.Verdict.CLEAR
    private var gemmaReason = ""

    /** Rules check every phrase at once; Gemma (if loaded on phone) inspects recent speech every ~12 s. */
    private fun scan(text: String?, final: Boolean) {
        if (!running || text.isNullOrBlank()) return
        CallRisk.noteHeard()
        if (final) {
            Transcript.add(text)
            CallRisk.trail("HEARD a phrase of ${text.trim().split(Regex("\\s+")).size} words")
            recent.append(text).append(". ")
            if (recent.length > 1500) recent.delete(0, recent.length - 1500)
            askGemma()
        } else {
            Transcript.setPartial(text)
        }
        var changed = false
        for (sig in ScamDetector.find(text)) {
            if (found.putIfAbsent(sig.reason, sig.weight) == null) changed = true
        }
        if (changed) render()
    }

    private fun askGemma() {
        val g = gemma ?: return
        if (!running || gemmaBusy || System.currentTimeMillis() - lastGemmaAt < 12000) return
        gemmaBusy = true
        lastGemmaAt = System.currentTimeMillis()
        val snap = recent.toString()
        exec.execute {
            val r = try {
                g.judge(snap)
            } catch (e: Throwable) {
                Log.e("Kekava", "Gemma failed", e)
                null
            }
            handler.post {
                gemmaBusy = false
                if (r != null && running) {
                    gemmaVerdict = r.verdict
                    gemmaReason = r.reason
                    render()
                }
            }
        }
    }

    /** Update verdict and notifications without overwriting the live RAM-only transcript. */
    private fun render() {
        val ruleV = ScamDetector.verdict(found.values.sum())
        val v = if (gemmaVerdict.ordinal > ruleV.ordinal) gemmaVerdict else ruleV
        if (v != lastVerdict && v != ScamDetector.Verdict.CLEAR) {
            Notifier.verdict(
                this,
                v == ScamDetector.Verdict.SCAM,
                found.keys.toList() + listOfNotNull(if (gemmaReason.isNotBlank()) "Gemma: $gemmaReason" else null),
            )
        }
        lastVerdict = v
        CallRisk.update(v, found.keys.toList(), gemmaReason)
    }

    override fun onBind(i: Intent?): IBinder? = null

    private fun ongoing(title: String, text: String, big: String): Notification {
        val stopPending = PendingIntent.getService(
            this,
            1,
            Intent(this, CaptureService::class.java).setAction(ACTION_STOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        return Notification.Builder(this, "cap")
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(Notification.BigTextStyle().bigText(big))
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setOnlyAlertOnce(true)
            .setOngoing(true)
            .addAction(0, "Stop listening", stopPending)
            .build()
    }

    /** Live guidance in the ongoing notification when Kekava is actively listening. */
    private val guidanceListener: () -> Unit = {
        if (running) updateGuidanceNotification()
    }

    private fun updateGuidanceNotification() {
        if (!running) return
        val card = Guidance.now() ?: return
        getSystemService(NotificationManager::class.java).notify(
            1,
            ongoing(
                card.headline,
                card.steps.firstOrNull() ?: "",
                card.steps.joinToString("\n") { "• $it" },
            ),
        )
    }

    private fun destroyRecognizer() {
        try {
            recognizer?.cancel()
        } catch (_: Exception) {
        }
        try {
            recognizer?.destroy()
        } catch (_: Exception) {
        }
        recognizer = null
    }

    private fun scheduleRestart(delayMs: Long) {
        restartRunnable?.let { handler.removeCallbacks(it) }
        if (!running) {
            restartRunnable = null
            return
        }
        val next = Runnable {
            restartRunnable = null
            if (running) listen()
        }
        restartRunnable = next
        handler.postDelayed(next, delayMs)
    }

    private fun shutdownCapture(reason: String) {
        running = false
        restartRunnable?.let { handler.removeCallbacks(it) }
        restartRunnable = null
        handler.removeCallbacksAndMessages(null)
        destroyRecognizer()
        CallRisk.removeListener(guidanceListener)
        recent.clear()
        Transcript.clear()
        try {
            stopForeground(STOP_FOREGROUND_REMOVE)
        } catch (_: Exception) {
        }
        Notifier.cancel(this, 1)
        CallRisk.noteStopped(reason)
    }

    override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
        CallRisk.attach(this)
        val action = i?.action
        if (action == ACTION_STOP) {
            shutdownCapture("Stopped by user")
            stopSelf()
            return START_NOT_STICKY
        }

        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            CallRisk.noteStopped("Microphone permission missing — allow Microphone and tap Start")
            stopSelf()
            return START_NOT_STICKY
        }

        val hasOnDevice = Build.VERSION.SDK_INT >= 33 && SpeechRecognizer.isOnDeviceRecognitionAvailable(this)
        val hasStandard = SpeechRecognizer.isRecognitionAvailable(this)
        if (!hasOnDevice && !hasStandard) {
            CallRisk.noteStopped("Speech recognition unavailable on this phone (enable Google Speech Services)")
            stopSelf()
            return START_NOT_STICKY
        }

        if (running && action != ACTION_RESTART) {
            updateGuidanceNotification()
            return START_NOT_STICKY
        }

        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel("cap", "Call check", NotificationManager.IMPORTANCE_LOW))
        Notifier.cancel(this, 11)
        val initialNotif = ongoing(
            "Watching and transcribing live speech",
            "Speech stays in RAM only and clears when you tap Stop.",
            "Speech stays in RAM only and clears when you tap Stop.",
        )
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                startForeground(1, initialNotif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
            } else {
                startForeground(1, initialNotif)
            }
        } catch (e: SecurityException) {
            Log.w("Kekava", "startForeground microphone blocked", e)
            CallRisk.noteStopped("Android blocked background mic — open Kekava screen and tap Start")
            stopSelf()
            return START_NOT_STICKY
        }

        if (action == ACTION_RESTART && running) {
            restartRunnable?.let { handler.removeCallbacks(it) }
            restartRunnable = null
            destroyRecognizer()
            preferOnDevice = hasOnDevice
            CallRisk.setEngineStatus("Switching language to ${Settings.lang(this)}...")
            listen()
            return START_NOT_STICKY
        }

        CallRisk.addListener(guidanceListener)
        running = true
        preferOnDevice = hasOnDevice
        failures = 0
        found.clear()
        lastVerdict = ScamDetector.Verdict.CLEAR
        recent.clear()
        gemmaVerdict = ScamDetector.Verdict.CLEAR
        gemmaReason = ""
        gemmaBusy = false
        Transcript.clear()
        CallRisk.noteStarted()
        updateGuidanceNotification()

        exec.execute {
            val g = GemmaJudge.load(this)
            handler.post {
                if (!running) {
                    try {
                        g?.close()
                    } catch (_: Throwable) {
                    }
                    return@post
                }
                gemma = g
                Log.i("Kekava", if (g == null) "Optional local Gemma model absent; rule engine active" else "Local Gemma model ready")
            }
        }
        listen()
        return START_NOT_STICKY
    }

    private fun listen() {
        if (!running) return
        restartRunnable?.let { handler.removeCallbacks(it) }
        restartRunnable = null
        destroyRecognizer()

        val hasStandard = SpeechRecognizer.isRecognitionAvailable(this)
        val hasOnDevice = Build.VERSION.SDK_INT >= 33 && SpeechRecognizer.isOnDeviceRecognitionAvailable(this)
        var usingOnDevice = preferOnDevice && hasOnDevice
        val r: SpeechRecognizer = if (usingOnDevice) {
            try {
                SpeechRecognizer.createOnDeviceSpeechRecognizer(this)
            } catch (t: Throwable) {
                Log.w("Kekava", "On-device SpeechRecognizer unavailable, falling back", t)
                usingOnDevice = false
                preferOnDevice = false
                SpeechRecognizer.createSpeechRecognizer(this)
            }
        } else {
            SpeechRecognizer.createSpeechRecognizer(this)
        }
        recognizer = r

        r.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(p: Bundle?) {
                if (!running) return
                failures = 0
                val engineLabel = if (usingOnDevice) "on-device" else "Android speech"
                CallRisk.setEngineStatus("Listening ($engineLabel · ${Settings.lang(this@CaptureService)}) — speak now")
            }

            override fun onBeginningOfSpeech() {
                if (!running) return
                CallRisk.setEngineStatus("Hearing speech — transcribing...")
            }

            override fun onPartialResults(b: Bundle?) {
                if (!running) return
                scan(b?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull(), false)
            }

            override fun onResults(b: Bundle?) {
                if (!running) return
                val t = b?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
                if (!t.isNullOrBlank()) failures = 0
                scan(t, true)
                scheduleRestart(250L)
            }

            override fun onError(e: Int) {
                if (!running) return
                Log.w("Kekava", "SpeechRecognizer error=$e usingOnDevice=$usingOnDevice")
                if (e == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                    shutdownCapture("Microphone permission missing")
                    stopSelf()
                    return
                }

                // If the device lacks the offline/on-device speech pack, automatically switch to standard Android Speech.
                val onDeviceMissing = e in setOf(
                    SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED,
                    SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE,
                    SpeechRecognizer.ERROR_SERVER_DISCONNECTED,
                    SpeechRecognizer.ERROR_CLIENT,
                    SpeechRecognizer.ERROR_SERVER,
                    SpeechRecognizer.ERROR_NETWORK,
                    SpeechRecognizer.ERROR_NETWORK_TIMEOUT,
                    14,
                )
                if (usingOnDevice && hasStandard && onDeviceMissing) {
                    preferOnDevice = false
                    CallRisk.setEngineStatus("Offline speech pack missing — switching to Android Speech...")
                    scheduleRestart(350L)
                    return
                }

                if (e == SpeechRecognizer.ERROR_NO_MATCH || e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                    val engineLabel = if (usingOnDevice) "on-device" else "Android speech"
                    CallRisk.setEngineStatus("Listening ($engineLabel) — waiting for speech...")
                    scheduleRestart(350L)
                    return
                }

                failures++
                CallRisk.setEngineStatus(
                    when (e) {
                        SpeechRecognizer.ERROR_AUDIO ->
                            "Mic busy or blocked by cellular call — put call on speaker or test outside a SIM call"
                        SpeechRecognizer.ERROR_RECOGNIZER_BUSY ->
                            "Speech recognizer busy — retrying..."
                        SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT ->
                            "Internet needed for speech recognition — retrying..."
                        SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED, SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE ->
                            "Language not supported on this device — try English (India)"
                        else ->
                            "Speech error ($e) — retrying..."
                    },
                )
                if (failures == 3 || failures == 8) Notifier.cantHear(this@CaptureService)
                scheduleRestart(if (failures >= 4) 2000L else 1100L)
            }

            override fun onRmsChanged(v: Float) {}
            override fun onBufferReceived(b: ByteArray?) {}
            override fun onEndOfSpeech() {}
            override fun onEvent(t: Int, b: Bundle?) {}
        })

        val lang = Settings.lang(this)
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, packageName)
            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L)
            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2000L)
            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, 4000L)
        }
        try {
            r.startListening(intent)
        } catch (t: Throwable) {
            Log.e("Kekava", "startListening failed", t)
            CallRisk.setEngineStatus("Could not start mic (${t.javaClass.simpleName}) — retrying...")
            scheduleRestart(1200L)
        }
    }

    override fun onDestroy() {
        if (running || CallRisk.listening) shutdownCapture("Stopped")
        val oldGemma = gemma
        gemma = null
        if (oldGemma != null) {
            exec.execute {
                try {
                    oldGemma.close()
                } catch (_: Throwable) {
                }
            }
        }
        exec.shutdown()
        super.onDestroy()
    }
}
