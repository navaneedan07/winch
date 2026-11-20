package com.winch.companion

import org.json.JSONArray
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

/**
 * Typed outcomes for synchronous calls to WINCH `/api/v1/risk/score`.
 */
sealed class RiskScoreResult {
    data class Success(
        val transactionId: String,
        val riskLevel: String,
        val riskIndex: Int,
        val latencyMs: Double,
        val recommendation: String,
        val decisionOwner: String,
        val reasonCodesJson: String,
        val reasonCodesList: List<String>
    ) : RiskScoreResult()

    data class HttpFailure(val statusCode: Int, val responseBody: String) : RiskScoreResult()
    data class NetworkFailure(val message: String) : RiskScoreResult()
}

/**
 * Typed outcomes for pan-India multilingual Gemma 4 `/api/v1/assistant/chat`.
 */
data class GuardianReply(
    val reply: String,
    val spokenSummary: String,
    val speechLocale: String,
    val detectedLanguage: String,
    val followUpQuestions: List<String>,
    val actionChecklist: List<String>,
    val modelUsed: String
)

/**
 * Reusable HTTP client helper connecting the Sakura Android app to WINCH endpoints.
 */
object WinchApiClient {

    private const val CONNECT_TIMEOUT_MS = 8000
    private const val READ_TIMEOUT_MS = 9000

    /**
     * Build a contextual risk payload using live AudioManager/DisplayManager signals and user transfer fields.
     */
    fun buildRiskScorePayload(
        transactionId: String,
        amount: Int,
        beneficiaryId: String,
        callState: String,
        screenShareDetected: Boolean,
        otpDuringCallChecked: Boolean,
        newPayeeChecked: Boolean,
        recentLimitChange: Boolean = false
    ): JSONObject {
        val deviation = when {
            amount >= 25000 -> 0.91
            amount >= 10000 -> 0.65
            else -> 0.12
        }
        return JSONObject().apply {
            put("transaction_id", transactionId)
            put("customer_id", "CUS-ANDROID-01")
            put("beneficiary_id", beneficiaryId)
            put("amount", amount)
            put("currency", "INR")
            put("idempotency_key", "IDEM-$transactionId")
            put("call_state", callState)
            put("payment_started_during_call", if (callState == "ACTIVE") "TRUE" else "FALSE")
            put("screen_share_or_remote_access", if (screenShareDetected) "TRUE" else "FALSE")
            put("signal_freshness_seconds", 1)
            put("is_new_beneficiary", newPayeeChecked)
            put("beneficiary_age_minutes", if (newPayeeChecked) 6 else 18000)
            put("otp_requested_during_call", otpDuringCallChecked && callState == "ACTIVE")
            put("recent_limit_change", recentLimitChange)
            put("attempts_last_10_minutes", if (newPayeeChecked) 2 else 1)
            put("amount_deviation_score", deviation)
            put("simulated_dot_fri_risk", if (newPayeeChecked && amount >= 10000) "HIGH" else "NONE")
            put("signal_source", "ANDROID_COMPANION")
        }
    }

    /**
     * Post synchronous transaction risk request to `/api/v1/risk/score`.
     */
    fun submitRiskScore(
        baseUrl: String,
        transactionId: String,
        payload: JSONObject
    ): RiskScoreResult {
        val cleanBase = baseUrl.trim().trimEnd('/')
        var connection: HttpURLConnection? = null
        return try {
            connection = (URL("$cleanBase/api/v1/risk/score").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Content-Type", "application/json")
                doOutput = true
                connectTimeout = CONNECT_TIMEOUT_MS
                readTimeout = READ_TIMEOUT_MS
            }
            OutputStreamWriter(connection.outputStream, Charsets.UTF_8).use { writer ->
                writer.write(payload.toString())
            }

            val code = connection.responseCode
            val stream = if (code >= 400) connection.errorStream else connection.inputStream
            val body = stream?.bufferedReader(Charsets.UTF_8)?.readText() ?: ""
            if (code >= 400) {
                return RiskScoreResult.HttpFailure(statusCode = code, responseBody = body)
            }

            val responseJson = JSONObject(body)
            val codesArray = responseJson.optJSONArray("reason_codes") ?: JSONArray()
            val reasons = List(codesArray.length()) { idx -> codesArray.optString(idx) }

            RiskScoreResult.Success(
                transactionId = transactionId,
                riskLevel = responseJson.getString("risk_level"),
                riskIndex = responseJson.getInt("risk_index"),
                latencyMs = responseJson.getDouble("latency_ms"),
                recommendation = responseJson.getString("recommendation"),
                decisionOwner = responseJson.getString("decision_owner"),
                reasonCodesJson = codesArray.toString(),
                reasonCodesList = reasons
            )
        } catch (ex: Exception) {
            RiskScoreResult.NetworkFailure(message = ex.message ?: "Unknown network failure")
        } finally {
            connection?.disconnect()
        }
    }

    /**
     * Send an interactive customer query to Gemma 4 `/api/v1/assistant/chat`, falling back gracefully offline.
     */
    fun submitGuardianChat(
        baseUrl: String,
        message: String,
        language: String,
        contextJson: JSONObject? = null
    ): GuardianReply {
        val cleanBase = baseUrl.trim().trimEnd('/')
        var connection: HttpURLConnection? = null
        try {
            val reqJson = JSONObject().apply {
                put("message", message)
                put("language", language)
                put("history", JSONArray())
                if (contextJson != null) {
                    put("context_type", "ANDROID_TXN")
                    put("context_data", contextJson)
                }
            }
            connection = (URL("$cleanBase/api/v1/assistant/chat").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Content-Type", "application/json")
                doOutput = true
                connectTimeout = CONNECT_TIMEOUT_MS
                readTimeout = READ_TIMEOUT_MS
            }
            OutputStreamWriter(connection.outputStream, Charsets.UTF_8).use { writer ->
                writer.write(reqJson.toString())
            }
            if (connection.responseCode in 200..299) {
                val body = connection.inputStream.bufferedReader(Charsets.UTF_8).readText()
                val json = JSONObject(body)
                return GuardianReply(
                    reply = json.optString("reply"),
                    spokenSummary = json.optString("spoken_summary", json.optString("reply")),
                    speechLocale = json.optString("speech_locale", "en-IN"),
                    detectedLanguage = json.optString("detected_language", language),
                    followUpQuestions = jsonArrayToList(json.optJSONArray("follow_up_questions")),
                    actionChecklist = jsonArrayToList(json.optJSONArray("action_checklist")),
                    modelUsed = json.optString("model_used", "gemma-4")
                )
            }
        } catch (_: Exception) {
            // Fall through cleanly to offline human-friendly guidance
        } finally {
            connection?.disconnect()
        }

        val offlineReply =
            "Stay calm — no real police, CBI, or bank officer asks for UPI transfers or OTP on calls. Hang up immediately, close AnyDesk/TeamViewer, call 1930 or report at cybercrime.gov.in with your UTR number if money moved."
        return GuardianReply(
            reply = offlineReply,
            spokenSummary = offlineReply,
            speechLocale = "en-IN",
            detectedLanguage = language,
            followUpQuestions = listOf(
                "Has money already left your account, or is it paused safely?",
                "Did they ask you to install AnyDesk or share your UPI PIN?"
            ),
            actionChecklist = listOf(
                "Hang up the suspicious call right away.",
                "Dial 1930 immediately or visit https://cybercrime.gov.in if any money left.",
                "Never pay anyone offering 'paid fund recovery'."
            ),
            modelUsed = "android-offline-safety-fallback"
        )
    }

    private fun jsonArrayToList(arr: JSONArray?): List<String> {
        if (arr == null) return emptyList()
        return List(arr.length()) { idx -> arr.optString(idx) }.filter { it.isNotBlank() }
    }
}
