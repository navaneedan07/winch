package com.example.calllang

import android.content.Context
import android.util.Log
import android.os.Handler
import android.os.Looper
import android.telephony.TelephonyManager

/**
 * What Kekava currently knows about the call. Flags and timings only: no audio and no call text live here.
 * Findings are kept for 30 minutes after hang-up (a scammer can say "pay now" the moment you put the phone down).
 */
object CallRisk {
    private const val WINDOW_MS = 30 * 60 * 1000L

    @Volatile var callActive = false
    @Volatile var verdict = ScamDetector.Verdict.CLEAR
    @Volatile var reasons: List<String> = emptyList()
    @Volatile var gemmaNote = ""
    @Volatile var callStartedAt = 0L
    @Volatile var callEndedAt = 0L
    @Volatile var lastScamSignAt = 0L
    @Volatile var everRan = false      // the call checker started during this call
    @Volatile var heard = false        // the call checker actually heard speech
    @Volatile var listening = false    // active microphone/speech capture state (not persisted)
    @Volatile var engineStatus = "Idle"
        private set
    private val listeners = java.util.concurrent.CopyOnWriteArrayList<() -> Unit>()
    fun addListener(l: () -> Unit) { if (!listeners.contains(l)) listeners.add(l) }
    fun removeListener(l: () -> Unit) { listeners.remove(l) }

    val asksSecret get() = reasons.any { it.startsWith("Asks for OTP") || it.startsWith("Asks for PIN") }
    val asksRemote get() = reasons.any { it.startsWith("Asks to install remote") }
    val pressure get() = reasons.any {
        it.startsWith("Threatens") || it.startsWith("Creates urgency") || it.startsWith("Demands secrecy") || it.startsWith("Claims to be")
    }

    // ---- values sent to the bank's risk engine ----
    fun contentStatus() = when { heard -> "HEARD"; everRan -> "NO_AUDIO"; else -> "NOT_RUNNING" }
    fun inWindow() = callActive || (callEndedAt > 0 && System.currentTimeMillis() - callEndedAt <= WINDOW_MS)
    fun endedSecondsAgo(): Int? = if (!callActive && callEndedAt > 0) ((System.currentTimeMillis() - callEndedAt) / 1000).toInt() else null
    fun sinceScamSignSeconds(): Int? = if (lastScamSignAt > 0) ((System.currentTimeMillis() - lastScamSignAt) / 1000).toInt() else null
    fun callSeconds(): Int =
        if (callStartedAt == 0L) 0 else (((if (callActive) System.currentTimeMillis() else callEndedAt) - callStartedAt) / 1000).toInt().coerceAtLeast(0)

    /** Timeline for testing: signals and timings only, never audio or call text. */
    private val events = java.util.concurrent.CopyOnWriteArrayList<Pair<Long, String>>()
    /** What happened and when, for the customer's consented report: flags and timings only. */
    fun timeline(): List<Pair<Long, String>> = events.toList()

    fun trail(msg: String) {
        events.add(System.currentTimeMillis() to msg)
        while (events.size > 300) events.removeAt(0)
        val into = if (callStartedAt > 0 && (callActive || callEndedAt == 0L)) " [+${(System.currentTimeMillis() - callStartedAt) / 1000}s into call]" else ""
        Log.i("KekavaTrail", msg + into)
    }

    private val main = Handler(Looper.getMainLooper())
    private var ctx: Context? = null
    private fun prefs() = ctx?.getSharedPreferences("callrisk", Context.MODE_PRIVATE)

    /** Call once from any entry point (receiver, service, activity). Restores memory if the process was restarted. */
    @Synchronized fun attach(c: Context) {
        if (ctx != null) return
        ctx = c.applicationContext
        val p = prefs() ?: return
        callActive = p.getBoolean("active", false)
        verdict = ScamDetector.Verdict.values().getOrElse(p.getInt("verdict", 0)) { ScamDetector.Verdict.CLEAR }
        reasons = p.getString("reasons", "")!!.split("|").filter { it.isNotBlank() }
        callStartedAt = p.getLong("started", 0); callEndedAt = p.getLong("ended", 0); lastScamSignAt = p.getLong("scam", 0)
        everRan = p.getBoolean("ran", false); heard = p.getBoolean("heard", false)
        // If we were told a call was active but the phone is idle now, it ended while we were not running.
        if (callActive) try {
            @Suppress("DEPRECATION")
            if (ctx!!.getSystemService(TelephonyManager::class.java).callState == TelephonyManager.CALL_STATE_IDLE) {
                callActive = false; callEndedAt = System.currentTimeMillis(); save()
            }
        } catch (e: Exception) { /* no phone permission: keep what we have */ }
    }

    private fun save() {
        prefs()?.edit()?.putBoolean("active", callActive)?.putInt("verdict", verdict.ordinal)
            ?.putString("reasons", reasons.joinToString("|"))?.putLong("started", callStartedAt)?.putLong("ended", callEndedAt)
            ?.putLong("scam", lastScamSignAt)?.putBoolean("ran", everRan)?.putBoolean("heard", heard)?.apply()
    }

    private fun fire() { save(); main.post { listeners.forEach { it() } } }

    fun update(v: ScamDetector.Verdict, r: List<String>, note: String) {
        verdict = v; reasons = r; gemmaNote = note
        if (v != ScamDetector.Verdict.CLEAR || r.isNotEmpty()) lastScamSignAt = System.currentTimeMillis()
        trail("SIGNS verdict=${v.name} count=${r.size} reasons=${r.joinToString("; ")}")
        fire()
    }

    fun noteStarted() {
        val firstRun = !everRan
        listening = true
        everRan = true
        engineStatus = "Starting microphone..."
        if (firstRun) trail("KEKAVA listening started")
        fire()
    }

    fun noteRan() = noteStarted()

    fun noteStopped(reason: String = "Stopped") {
        val wasListening = listening
        listening = false
        engineStatus = reason
        if (wasListening || reason != "Idle") trail("KEKAVA listening stopped ($reason)")
        fire()
    }

    fun setEngineStatus(status: String) {
        if (engineStatus == status) return
        engineStatus = status
        main.post { listeners.forEach { it() } }
    }

    fun clearFindings() {
        listening = false
        verdict = ScamDetector.Verdict.CLEAR
        reasons = emptyList()
        gemmaNote = ""
        everRan = false
        heard = false
        lastScamSignAt = 0L
        callEndedAt = 0L
        engineStatus = "Idle"
        Transcript.clear()
        trail("KEKAVA findings cleared by user")
        fire()
    }

    fun noteHeard() { if (!heard) { heard = true; trail("KEKAVA first speech heard (call content status HEARD)"); fire() } }

    /** A new call clears the previous call's findings. */
    fun setCall(active: Boolean) {
        if (callActive == active) return
        callActive = active
        if (active) {
            verdict = ScamDetector.Verdict.CLEAR; reasons = emptyList(); gemmaNote = ""
            callStartedAt = System.currentTimeMillis(); callEndedAt = 0; lastScamSignAt = 0; everRan = false; heard = false
            events.clear()
        } else callEndedAt = System.currentTimeMillis()
        trail(if (active) "CALL started (phone off-hook)" else "CALL ended after ${callSeconds()}s")
        fire()
    }
}
