package com.winch.sdk

import android.content.Context
import com.example.calllang.Settings
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

/** Talks to the bank's WINCH risk backend. Blocking: call from a background thread. */
object WinchClient {
    @Volatile private var token: String? = null

    private fun open(ctx: Context, method: String, path: String, auth: String?, body: JSONObject?): Pair<Int, String> {
        val c = URL(Settings.backend(ctx) + path).openConnection() as HttpURLConnection
        c.requestMethod = method; c.connectTimeout = 4000; c.readTimeout = 10000
        c.setRequestProperty("Content-Type", "application/json")
        if (auth != null) c.setRequestProperty("Authorization", "Bearer $auth")
        if (body != null) { c.doOutput = true; c.outputStream.use { it.write(body.toString().toByteArray()) } }
        val code = c.responseCode
        val text = (if (code in 200..299) c.inputStream else c.errorStream)?.bufferedReader()?.readText() ?: ""
        return code to text
    }

    private fun login(ctx: Context): String {
        val (code, text) = open(ctx, "POST", "/api/v1/auth/demo-login", null, JSONObject().put("role", "DEMO_USER"))
        if (code != 200) throw IOException("login HTTP $code")
        return JSONObject(text).getString("access_token").also { token = it }
    }

    private fun call(ctx: Context, method: String, path: String, body: JSONObject?, retry: Boolean = true): JSONObject {
        val (code, text) = open(ctx, method, path, token ?: login(ctx), body)
        if (code == 401 && retry) { token = null; return call(ctx, method, path, body, false) }
        if (code !in 200..299) throw IOException("HTTP $code ${text.take(120)}")
        return JSONObject(text)
    }

    fun score(ctx: Context, body: JSONObject) = call(ctx, "POST", "/api/v1/risk/score", body)
    fun triage(ctx: Context, caseId: String, body: JSONObject) = call(ctx, "POST", "/api/v1/cases/$caseId/triage", body)

    /** A protective action recorded by the bank (simulated): freeze, card block, UPI block, callback, trusted contact. */
    fun protect(ctx: Context, txId: String, caseId: String?, action: String): JSONObject {
        val b = JSONObject().put("transaction_id", txId).put("action_type", action)
        if (caseId != null) b.put("case_id", caseId)
        return call(ctx, "POST", "/api/v1/protective-actions", b)
    }
    fun freeze(ctx: Context, txId: String, caseId: String?) = protect(ctx, txId, caseId, "MOCK_FREEZE_UPI")

    /** Share a report with the bank's risk analysis team. The backend refuses it without consent. */
    fun shareReport(ctx: Context, caseId: String, scope: List<String>, report: JSONObject): JSONObject {
        val consent = JSONObject().put("granted", true).put("scope", org.json.JSONArray(scope))
            .put("granted_at", java.time.OffsetDateTime.now().toString())
        return call(ctx, "POST", "/api/v1/cases/$caseId/customer-report", JSONObject().put("consent", consent).put("report", report))
    }

    /** Prepare the 1930 and cybercrime.gov.in report pack. The customer files it; the demo submits nothing. */
    fun reportAuthorities(ctx: Context, caseId: String, note: String): JSONObject {
        val consent = JSONObject().put("granted", true).put("scope", org.json.JSONArray(listOf("case summary", "payment details", "call signs")))
            .put("granted_at", java.time.OffsetDateTime.now().toString())
        return call(ctx, "POST", "/api/v1/cases/$caseId/report-authorities", JSONObject().put("consent", consent).put("note", note))
    }
}
