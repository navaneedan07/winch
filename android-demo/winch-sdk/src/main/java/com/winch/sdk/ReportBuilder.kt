package com.winch.sdk

import com.example.calllang.CallRisk
import org.json.JSONArray
import org.json.JSONObject

/**
 * Builds the report a customer may share with the bank's risk analysis team. Only flags, scores, timings and payment
 * facts go in. There is no audio and no call text anywhere in it, and the backend refuses reports that contain them.
 */
object ReportBuilder {
    /** What is in the report, shown to the customer before they agree to share it. */
    val SCOPE = listOf("call scam signs (names only)", "13 signal scores", "timeline of the call", "payment details", "actions taken")

    fun build(): JSONObject {
        val score = PaymentGate.lastScore
        val started = CallRisk.callStartedAt
        fun rel(t: Long) = if (started > 0) "+" + ((t - started) / 1000) + "s" else ""

        val timeline = JSONArray()
        for ((t, msg) in CallRisk.timeline()) {
            val text = when {
                msg.startsWith("CALL started") -> "Call answered"
                msg.startsWith("CALL ended") -> "Call ended"
                msg.startsWith("KEKAVA listening") -> "Kekava started listening (customer's consent)"
                msg.startsWith("KEKAVA first speech") -> "Kekava heard the caller"
                msg.startsWith("SIGNS") -> "Scam sign: " + msg.substringAfter("reasons=").split("; ").last()
                msg.startsWith("PAYMENT started") -> "Payment started"
                msg.startsWith("BANK scored") -> "Bank risk check: " + msg.substringAfter("index=").substringBefore(" codes")
                msg.startsWith("PAYMENT state") -> "Payment: " + msg.substringAfter(": ")
                else -> null
            } ?: continue
            timeline.put(JSONObject().put("t", rel(t)).put("event", text))
        }

        val firstSign = CallRisk.lastScamSignAt
        val summary = JSONObject()
            .put("verdict", CallRisk.verdict.label)
            .put("call_length_s", CallRisk.callSeconds())
            .put("content_status", CallRisk.contentStatus())
            .put("signs", JSONArray(CallRisk.reasons))
        score?.optJSONObject("caller_assessment")?.let {
            summary.put("caller_assessment", it.optString("label") + " " + it.optInt("confidence") + "%")
        }

        val pay = PaymentGate.payment
        val payment = JSONObject()
        if (pay != null) {
            payment.put("amount_inr", pay.amount).put("payee", pay.payeeName).put("payee_age_minutes", pay.payeeAgeMin)
                .put("decision", PaymentGate.state.name).put("risk_index", score?.optInt("risk_index") ?: JSONObject.NULL)
        }

        return JSONObject()
            .put("call_summary", summary)
            .put("signal_board", score?.optJSONArray("signal_board") ?: JSONArray())
            .put("timeline", timeline)
            .put("payment", payment)
            .put("actions_taken", JSONArray(PaymentGate.actionsTaken.toList()))
            .put("device_evidence_present", PaymentGate.deviceEvidence != null)
    }
}
