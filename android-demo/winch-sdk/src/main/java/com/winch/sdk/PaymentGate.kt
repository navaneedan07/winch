package com.winch.sdk

import `in`.winch.sdk.WinchSignals
import android.content.Context
import com.example.calllang.CallRisk
import com.example.calllang.Notifier
import com.example.calllang.ScamDetector
import com.example.calllang.Settings
import com.example.calllang.Ui
import android.os.Handler
import android.os.Looper
import org.json.JSONObject
import java.util.concurrent.Executors

/**
 * Simulated bank payment with HOLD-FIRST behaviour. A payment is held from the moment it starts and only leaves
 * when the bank's risk engine allows it. The risk engine sees the payment, the call state and Kekava's call
 * findings together (also for 30 minutes after hang-up). If the bank cannot be reached the payment stays held.
 */
object PaymentGate {
    enum class State { NONE, HELD, NEEDS_CONFIRM, FROZEN, RELEASED, CANCELLED }
    class Payment(val id: String, val payeeId: String, val payeeName: String, val payeeAgeMin: Int,
                  val amount: Int, val startedDuringCall: Boolean)

    private const val MAX_SCORES = 8
    private const val COOLING_OFF_MS = 20_000L
    private const val SCAM_COOLING_OFF_MS = 60_000L   // longer wait when the call looked like a scam

    @Volatile var balance = 120000
    @Volatile var payment: Payment? = null
    @Volatile var state = State.NONE
    @Volatile var headline = ""
    @Volatile var detail = ""
    @Volatile var caseId: String? = null
    @Volatile var confirmEnabledAt = 0L
    var onChange: (() -> Unit)? = null
    @Volatile var lastScore: JSONObject? = null                       // latest bank answer: risk index, 13-signal board, caller verdict
    @Volatile var deviceEvidence: String? = null                      // the WINCH SDK's own device observations (call-state evidence)
    val actionsTaken = java.util.concurrent.CopyOnWriteArrayList<String>()
    private var signals: WinchSignals? = null

    /** The host app hands over its WINCH device-signal adapter (lifecycle-bound to its activity). */
    fun attachSignals(s: WinchSignals?) { signals = s }

    /** Call state as the SDK sees it: the device's own telephony state, or the Kekava engine's. */
    fun callNow(): Boolean = CallRisk.callActive || (try { signals?.callState() == "Active" } catch (e: Exception) { false })

    private val exec = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    private var app: Context? = null
    private var recommendation = ""
    private var scoreCount = 0
    private var triagedKey = ""
    private var lastKey = ""
    private val attemptTimes = mutableListOf<Long>()   // when payments were started, for the "attempts in 10 minutes" signal
    private var attemptsNow = 1

    private val reassessListener: () -> Unit = { reassess(false) }

    fun init(ctx: Context) {
        app = ctx.applicationContext
        CallRisk.attach(ctx)
        CallRisk.addListener(reassessListener)
    }

    private fun set(s: State, h: String, d: String) {
        if (s != state) CallRisk.trail("PAYMENT state ${state.name} -> ${s.name}: $h")
        state = s; headline = h; detail = d
        main.post { onChange?.invoke() }
    }

    fun start(p: Payment) {
        app?.let { c ->
            if (Recovery.upiBlocked(c)) {
                payment = p; caseId = null
                set(State.CANCELLED, "UPI is blocked", "You blocked UPI. Unblock it in WINCH Shield once your bank has verified you.")
                return
            }
        }
        payment = p; caseId = null; recommendation = ""; scoreCount = 0; triagedKey = ""; lastKey = ""; confirmEnabledAt = 0
        lastScore = null; actionsTaken.clear()
        try { signals?.beginPayment(p.id) } catch (e: Exception) { /* device evidence is optional */ }
        val now = System.currentTimeMillis()
        attemptTimes.removeAll { now - it > 10 * 60 * 1000L }
        attemptTimes.add(now)
        attemptsNow = attemptTimes.size
        CallRisk.trail("PAYMENT started amount=${p.amount} payee=${p.payeeName} payeeAgeMin=${p.payeeAgeMin} callActive=${CallRisk.callActive} content=${CallRisk.contentStatus()} verdict=${CallRisk.verdict.name}")
        set(State.HELD, "Payment held", "The bank is checking this payment before any money leaves.")
        reassess(true)
    }

    fun confirm() {
        val p = payment ?: return
        if (state == State.NEEDS_CONFIRM && System.currentTimeMillis() >= confirmEnabledAt) release(p)
    }

    fun cancel() {
        if (state == State.HELD || state == State.NEEDS_CONFIRM) set(State.CANCELLED, "Payment cancelled", "No money left your account.")
    }

    /** Re-check when the call evidence changes (call starts or ends, Kekava hears something, a new scam sign appears). */
    fun reassess(force: Boolean) {
        val p = payment ?: return
        if (state != State.HELD && state != State.NEEDS_CONFIRM) return
        val key = "${CallRisk.callActive}|${CallRisk.verdict}|${CallRisk.reasons.size}|${CallRisk.contentStatus()}"
        if (!force && key == lastKey) return
        lastKey = key
        exec.execute {
            try { decide(p) } catch (e: Exception) {
                if (payment === p && (state == State.HELD || state == State.NEEDS_CONFIRM))
                    set(State.HELD, "Payment held", "The bank could not be reached, so the payment stays held. (${e.message})")
            }
        }
    }

    private fun decide(p: Payment) {
        val ctx = app ?: return
        val seeCall = Settings.callState(ctx) || Settings.optedIn(ctx)
        val share = Settings.shareFlags(ctx)
        val active = seeCall && callNow()
        val flags = share && seeCall && CallRisk.inWindow()
        val verdict = if (flags) CallRisk.verdict else ScamDetector.Verdict.CLEAR

        // The bank scores the payment together with the call evidence. Same transaction id, so one case is updated.
        if (scoreCount < MAX_SCORES) {
            try { deviceEvidence = signals?.observeBeforeSubmit(p.id) } catch (e: Exception) { /* optional */ }
            val res = WinchClient.score(ctx, scoreBody(p, p.id + "-" + scoreCount, seeCall, share, flags))
            lastScore = res
            scoreCount++
            recommendation = res.optString("recommendation")
            CallRisk.trail("BANK scored #$scoreCount index=${res.optInt("risk_index")} rec=$recommendation codes=${res.optJSONArray("reason_codes")}")
            if (!res.isNull("case_id")) caseId = res.getString("case_id")
        }

        // Give the risk team Kekava's flags on the case (flags only, never audio or text).
        var guidance = ""
        val cid = caseId
        val tkey = "${CallRisk.verdict}|${CallRisk.reasons.size}"
        if (flags && cid != null && CallRisk.reasons.isNotEmpty() && tkey != triagedKey) {
            triagedKey = tkey
            guidance = WinchClient.triage(ctx, cid, JSONObject()
                .put("language", "en")
                .put("on_active_call_with_stranger", true)
                .put("asked_for_otp_or_remote_app", CallRisk.asksSecret || CallRisk.asksRemote)
                .put("pressured_or_threatened", CallRisk.pressure)
                .put("customer_note", "Kekava call engine verdict: ${verdict.label}. Signs: ${CallRisk.reasons.joinToString("; ")}".take(390))
            ).optString("calm_guidance")
        }

        if (payment !== p || (state != State.HELD && state != State.NEEDS_CONFIRM)) return
        when {
            recommendation == "INTERVENE" -> freeze(ctx, p, guidance)   // the bank decides; no local override
            recommendation == "ALLOW" -> release(p)
            active -> set(State.HELD, "Payment suspended for now",
                "It is paused while your call is on. Hang up, and you can release it after a short wait." +
                    (if (flags && CallRisk.reasons.isNotEmpty()) "\nKekava noticed: ${CallRisk.reasons.joinToString(", ")}." else ""))
            else -> {
                if (state != State.NEEDS_CONFIRM)
                    confirmEnabledAt = System.currentTimeMillis() + (if (flags && verdict != ScamDetector.Verdict.CLEAR) SCAM_COOLING_OFF_MS else COOLING_OFF_MS)
                set(State.NEEDS_CONFIRM, "Payment suspended: release when ready",
                    "Wait for the timer, then release it only if you started this payment yourself and nobody on a call told you to." +
                        (if (flags && CallRisk.reasons.isNotEmpty()) "\nKekava noticed on your call: ${CallRisk.reasons.joinToString(", ")}." else ""))
            }
        }
    }

    private fun scoreBody(p: Payment, key: String, seeCall: Boolean, share: Boolean, flags: Boolean): JSONObject {
        val b = JSONObject()
            .put("transaction_id", p.id).put("customer_id", "CUST-DEMO").put("beneficiary_id", p.payeeId)
            .put("amount", p.amount.toDouble()).put("idempotency_key", key)
            .put("is_new_beneficiary", p.payeeAgeMin < 1440).put("beneficiary_age_minutes", p.payeeAgeMin)
            .put("amount_deviation_score", minOf(1.0, p.amount / 7500.0))
            .put("attempts_last_10_minutes", attemptsNow)
            .put("signal_source", "ANDROID_COMPANION")
            .put("call_state", if (!seeCall) "UNKNOWN" else if (callNow()) "ACTIVE" else "INACTIVE")
            .put("payment_started_during_call", if (!seeCall) "UNKNOWN" else if (p.startedDuringCall) "TRUE" else "FALSE")
            .put("call_content_status", if (!seeCall) "NOT_REPORTED" else if (share) CallRisk.contentStatus() else "NOT_RUNNING")
            .put("kekava_verdict", if (flags) CallRisk.verdict.name else "CLEAR")
            .put("kekava_pressure", flags && CallRisk.pressure)
            .put("otp_requested_during_call", flags && CallRisk.asksSecret)
            .put("screen_share_or_remote_access", if (flags && CallRisk.asksRemote) "TRUE" else "UNKNOWN")
        if (seeCall) {
            b.put("call_duration_seconds", CallRisk.callSeconds())
            CallRisk.endedSecondsAgo()?.let { b.put("call_ended_seconds_ago", it) }
        }
        if (flags) CallRisk.sinceScamSignSeconds()?.let { b.put("seconds_since_scam_sign", it) }
        return b
    }

    private fun freeze(ctx: Context, p: Payment, guidance: String) {
        WinchClient.freeze(ctx, p.id, caseId)
        actionsTaken.add("Payment of ${Ui.inr(p.amount)} frozen by the bank")
        val where = caseId?.let { " Case $it is with the bank's risk team." } ?: ""
        set(State.FROZEN, "Payment frozen by the bank",
            (if (guidance.isNotBlank()) guidance else "Hang up. Never share an OTP or PIN on a call.") + where)
        Notifier.frozen(ctx, p.amount)
    }

    private fun release(p: Payment) {
        balance -= p.amount
        actionsTaken.add("Payment of ${Ui.inr(p.amount)} sent")
        set(State.RELEASED, "Payment sent", "${Ui.inr(p.amount)} sent to ${p.payeeName}.")
    }
}
