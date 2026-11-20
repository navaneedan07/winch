package com.winch.sdk

import android.app.AlertDialog
import android.content.Intent
import android.graphics.Typeface
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.widget.LinearLayout
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import com.example.calllang.CallRisk
import com.example.calllang.Guidance
import com.example.calllang.MainActivity
import com.example.calllang.Ui
import com.example.calllang.Ui.Tone
import org.json.JSONObject
import java.util.concurrent.Executors

/**
 * WINCH Shield: what the WINCH SDK shows inside a bank app. How the layers fit, live guidance, the caller verdict, the
 * 13 signals (Kekava call engine plus the bank's EWS), and what to do next: report, share with the risk team, recover.
 * Every share or report asks for the customer's consent first.
 */
class WinchShieldActivity : AppCompatActivity() {
    private lateinit var body: LinearLayout
    private val bg = Executors.newSingleThreadExecutor()
    private val live: () -> Unit = { render() }

    override fun onCreate(s: Bundle?) {
        super.onCreate(s)
        val sc = Ui.screen(this, "WINCH Shield", "Built into your bank app", onBack = { finish() })
        body = sc.content
        setContentView(sc.root)
    }

    override fun onStart() { super.onStart(); CallRisk.addListener(live); PaymentGate.onChange = { render() }; render() }
    override fun onStop() { CallRisk.removeListener(live); PaymentGate.onChange = null; super.onStop() }

    private fun dp(n: Int) = Ui.dp(this, n)
    private fun toneFor(conf: Int) = when { conf >= 75 -> Tone.DANGER; conf >= 45 -> Tone.WARNING; else -> Tone.SUCCESS }
    private fun friendly(label: String) = when (label) {
        "LIKELY SCAMMER" -> "Likely scammer"; "SUSPICIOUS CALLER" -> "Suspicious caller"; "NO CALL" -> "No call"; else -> "No scam signs" }

    private fun render() {
        body.removeAllViews()
        body.addView(layers())

        Guidance.now()?.let { g ->
            body.addView(Ui.band(this, when (g.level) { Guidance.Level.DANGER -> Tone.DANGER; Guidance.Level.CAUTION -> Tone.WARNING; else -> Tone.INFO }, g.headline, g.steps, 18))
        }

        // The verdict: call content and bank signals together
        val score = PaymentGate.lastScore
        val ca = score?.optJSONObject("caller_assessment")
        body.addView(Ui.heading(this, "Is the caller a scammer?"))
        if (ca != null) {
            val conf = ca.optInt("confidence"); val t = toneFor(conf)
            body.addView(Ui.serif(this, friendly(ca.optString("label")), 32f, Ui.fg(t)))
            body.addView(Ui.caption(this, "$conf% confidence").apply { setPadding(0, dp(2), 0, 0) })
            body.addView(Ui.line(this, conf, t))
            val basis = ca.optJSONArray("basis")
            if (basis != null) for (i in 0 until basis.length()) body.addView(Ui.body(this, "•  " + basis.optString(i)).apply { setPadding(0, dp(10), 0, 0) })
            body.addView(Ui.caption(this, "Call content from Kekava and the bank's own signals, taken together.").apply { setPadding(0, dp(12), 0, 0) })
        } else {
            body.addView(Ui.serif(this, CallRisk.verdict.label, 26f, Ui.INK))
            body.addView(Ui.caption(this, "That is Kekava's view so far. The bank adds its own signals when a payment is made, and the two are combined here.").apply { setPadding(0, dp(6), 0, 0) })
        }

        PaymentGate.payment?.let {
            val t = when (PaymentGate.state) {
                PaymentGate.State.FROZEN -> Tone.DANGER; PaymentGate.State.RELEASED -> Tone.SUCCESS
                PaymentGate.State.HELD, PaymentGate.State.NEEDS_CONFIRM -> Tone.WARNING; else -> Tone.NEUTRAL }
            body.addView(Ui.heading(this, "Your money"))
            body.addView(Ui.band(this, t, PaymentGate.headline, listOf(Ui.inr(it.amount) + " to " + it.payeeName, PaymentGate.detail), 0))
        }

        signals(score)
        actions()
    }

    /** Kekava inside WINCH inside the bank app, drawn as boxes inside boxes. */
    private fun layers(): View {
        val outer = Ui.sheet(this, 14, 14)
        outer.addView(Ui.text(this, "Demo Bank app", 14f, Ui.INK, true))
        outer.addView(Ui.caption(this, "Your account, payments and consents"))
        val mid = Ui.vertical(this).apply { background = Ui.box(this@WinchShieldActivity, Ui.BRAND_SOFT, 4, Ui.BRAND); setPadding(dp(14), dp(12), dp(14), dp(14)); layoutParams = Ui.lp(this@WinchShieldActivity, 12) }
        mid.addView(Ui.text(this, "WINCH SDK", 14f, Ui.BRAND, true))
        mid.addView(Ui.caption(this, "The 13 signals, the bank's checks and the decision"))
        val inner = Ui.vertical(this).apply { background = Ui.box(this@WinchShieldActivity, Ui.SURFACE, 4, Ui.GOLD); setPadding(dp(14), dp(12), dp(14), dp(12)); layoutParams = Ui.lp(this@WinchShieldActivity, 12) }
        inner.addView(Ui.text(this, "Kekava Call Engine", 14f, Ui.INK, true))
        inner.addView(Ui.caption(this, "Listens for scam signs on the call. Keeps no recording."))
        mid.addView(inner); outer.addView(mid)
        return outer
    }

    private fun signals(score: JSONObject?) {
        val board = score?.optJSONArray("signal_board")
        val hits = (0 until (board?.length() ?: 0)).count { board!!.getJSONObject(it).optString("status") == "TRIGGERED" }
        body.addView(Ui.heading(this, "The 13 signals"))
        if (board == null || board.length() == 0) {
            body.addView(Ui.body(this, "They appear when the bank checks a payment. Start a payment to see all 13, and where each one comes from."))
            return
        }
        val dec = score.optString("recommendation")
        val decWord = when (dec) { "INTERVENE" -> "frozen"; "WARN" -> "suspended"; else -> "allowed" }
        body.addView(Ui.caption(this, "$hits triggered. The bank $decWord this payment."))
        val sheet = Ui.sheet(this, 0, 10)
        for (i in 0 until board.length()) {
            val b = board.getJSONObject(i); val st = b.optString("status"); val sc = b.optInt("score")
            val on = st == "TRIGGERED"; val tone = if (on && sc >= 70) Tone.DANGER else Tone.WARNING
            if (i > 0) sheet.addView(Ui.rule(this))
            val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.TOP; setPadding(dp(14), dp(12), dp(14), dp(12)) }
            row.addView(Ui.text(this, b.optString("id"), 12.5f, Ui.FAINT, true).apply { minWidth = dp(34) })
            val mid = Ui.vertical(this)
            val nameRow = Ui.horizontal(this).apply { gravity = Gravity.TOP }
            nameRow.addView(Ui.text(this, if (on) "●" else if (st == "CLEAR") "○" else "–", 11f, if (on) Ui.fg(tone) else Ui.FAINT, true).apply { setPadding(0, 0, dp(7), 0) })
            nameRow.addView(Ui.text(this, b.optString("name"), 14.5f, if (on) Ui.INK else if (st == "CLEAR") Ui.MUTED else Ui.FAINT, on).apply { if (st == "UNAVAILABLE") setTypeface(typeface, Typeface.ITALIC) }, Ui.weight())
            mid.addView(nameRow)
            mid.addView(Ui.caption(this, b.optString("evidence")).apply { setPadding(0, dp(3), 0, 0) })
            mid.addView(Ui.text(this, b.optString("source"), 11.5f, Ui.FAINT).apply { setPadding(0, dp(3), 0, 0) })
            row.addView(mid, Ui.weight())
            val right = Ui.vertical(this).apply { gravity = Gravity.END; setPadding(dp(10), 0, 0, 0) }
            if (on) { right.addView(Ui.meter(this, sc, tone)); right.addView(Ui.text(this, "$sc", 14f, Ui.fg(tone), true).apply { gravity = Gravity.END; setPadding(0, dp(4), 0, 0) }) }
            else right.addView(Ui.text(this, if (st == "CLEAR") "Clear" else "Not available", 12f, Ui.FAINT))
            row.addView(right)
            sheet.addView(row)
        }
        body.addView(sheet)
    }

    private fun actions() {
        val hasCase = PaymentGate.caseId != null
        body.addView(Ui.heading(this, "Report it"))
        body.addView(Ui.caption(this, if (hasCase) "Both ask for your consent first. Nothing is sent without it." else "These unlock when the bank opens a case for your payment."))
        body.addView(Ui.button(this, "Report to 1930 and cybercrime.gov.in", Ui.Style.PRIMARY, 12) { reportToAuthorities() }.also { Ui.styleDisabled(it, hasCase) })
        body.addView(Ui.button(this, "Share this report with my bank's risk team", Ui.Style.SECONDARY) { shareWithRiskTeam() }.also { Ui.styleDisabled(it, hasCase) })

        body.addView(Ui.heading(this, "Protect my money"))
        val cardBlocked = Recovery.cardBlocked(this); val upiBlocked = Recovery.upiBlocked(this)
        val st = Ui.horizontal(this)
        st.addView(Ui.word(this, if (cardBlocked) "Card blocked" else "Card active", if (cardBlocked) Tone.DANGER else Tone.SUCCESS))
        st.addView(Ui.text(this, "      ", 12f))
        st.addView(Ui.word(this, if (upiBlocked) "UPI blocked" else "UPI active", if (upiBlocked) Tone.DANGER else Tone.SUCCESS))
        body.addView(st)
        body.addView(Ui.button(this, if (cardBlocked) "Card is blocked" else "Block my card", Ui.Style.DANGER, 12) {
            protect("MOCK_BLOCK_CARD", "Block your card?", "Your card will stop working until your bank issues a new one.") { Recovery.setCard(this, true) }
        }.also { Ui.styleDisabled(it, !cardBlocked) })
        body.addView(Ui.button(this, if (upiBlocked) "Unblock UPI after bank verification" else "Block my UPI", if (upiBlocked) Ui.Style.SECONDARY else Ui.Style.DANGER) {
            if (upiBlocked) protect("MOCK_UNBLOCK_UPI", "Unblock UPI?", "In real life your bank verifies you first. Only unblock if the scam is over.") { Recovery.setUpi(this, false) }
            else protect("MOCK_BLOCK_UPI", "Block your UPI?", "No UPI payment will go out until you unblock it.") { Recovery.setUpi(this, true) }
        })
        body.addView(Ui.button(this, "Ask my bank for a verified callback", Ui.Style.SECONDARY) { protect("MOCK_VERIFIED_CALLBACK", "Request a callback?", "Your bank will call you back on your registered number.") {} })
        body.addView(Ui.button(this, "Alert my trusted contact", Ui.Style.SECONDARY) { protect("MOCK_TRUSTED_CONTACT_ALERT", "Alert your trusted contact?", "They will be told you may be targeted by a scam.") {} })
        body.addView(Ui.button(this, "Open Kekava Call Engine", Ui.Style.GHOST, 20) { startActivity(Intent(this, MainActivity::class.java)) })
    }

    // ---------------------------------------------------------------- actions (each one asks first)
    private fun toast(t: String) = runOnUiThread { Toast.makeText(this, t, Toast.LENGTH_LONG).show() }

    private fun shareWithRiskTeam() {
        val caseId = PaymentGate.caseId ?: return
        AlertDialog.Builder(this).setTitle("Share with your bank's risk team?")
            .setMessage("This will be sent, and only this:\n\n" + ReportBuilder.SCOPE.joinToString("\n") { "• $it" } +
                "\n\nNo audio and no call text is ever included. You can say no.")
            .setPositiveButton("Share") { _, _ ->
                val report = ReportBuilder.build()
                bg.execute {
                    try {
                        WinchClient.shareReport(this, caseId, ReportBuilder.SCOPE, report)
                        PaymentGate.actionsTaken.add("Shared report with the risk team (customer consented)")
                        toast("Report shared with your bank's risk team")
                    } catch (e: Exception) { toast("Could not share: ${e.message}") }
                    runOnUiThread { render() }
                }
            }.setNegativeButton("Not now", null).show()
    }

    private fun reportToAuthorities() {
        val caseId = PaymentGate.caseId ?: return
        AlertDialog.Builder(this).setTitle("Report to 1930 and cybercrime.gov.in?")
            .setMessage("WINCH will prepare a report pack with the call signs and payment details. You file it yourself, by calling 1930 and on cybercrime.gov.in. Nothing is sent to the authorities automatically.")
            .setPositiveButton("Prepare report") { _, _ ->
                bg.execute {
                    try {
                        val res = WinchClient.reportAuthorities(this, caseId, "")
                        PaymentGate.actionsTaken.add("Report pack prepared for 1930 and cybercrime.gov.in: ${res.optString("reference")}")
                        runOnUiThread { showAuthorityPack(res) }
                    } catch (e: Exception) { toast("Could not prepare the report: ${e.message}") }
                    runOnUiThread { render() }
                }
            }.setNegativeButton("Not now", null).show()
    }

    private fun showAuthorityPack(res: JSONObject) {
        val steps = res.optJSONObject("pack")?.optJSONArray("how_to_file")
        val sb = StringBuilder("Reference: ${res.optString("reference")}\n\n")
        if (steps != null) for (i in 0 until steps.length()) sb.append("${i + 1}. ${steps.optString(i)}\n\n")
        sb.append(res.optString("disclaimer"))
        AlertDialog.Builder(this).setTitle("Your report is ready").setMessage(sb.toString())
            .setPositiveButton("Call 1930") { _, _ -> startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:1930"))) }
            .setNeutralButton("Open cybercrime.gov.in") { _, _ -> startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://cybercrime.gov.in"))) }
            .setNegativeButton("Close", null).show()
    }

    private fun protect(action: String, title: String, message: String, after: () -> Unit) {
        AlertDialog.Builder(this).setTitle(title).setMessage(message)
            .setPositiveButton("Yes") { _, _ ->
                val tx = PaymentGate.payment?.id ?: "REC-" + System.currentTimeMillis()
                bg.execute {
                    try {
                        WinchClient.protect(this, tx, PaymentGate.caseId, action)
                        after()
                        PaymentGate.actionsTaken.add(when (action) {
                            "MOCK_BLOCK_CARD" -> "Card blocked"; "MOCK_BLOCK_UPI" -> "UPI blocked"; "MOCK_UNBLOCK_UPI" -> "UPI unblocked"
                            "MOCK_VERIFIED_CALLBACK" -> "Verified bank callback requested"; else -> "Trusted contact alerted" })
                        toast("Done (simulated by the demo bank)")
                    } catch (e: Exception) { toast("Could not do that: ${e.message}") }
                    runOnUiThread { render() }
                }
            }.setNegativeButton("No", null).show()
    }
}
