package com.winch.sdk

import android.app.AlertDialog
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.widget.LinearLayout
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import com.example.calllang.CallRisk
import com.example.calllang.Guidance
import com.example.calllang.MainActivity
import com.example.calllang.Ui
import com.example.calllang.Ui.Tone
import java.util.concurrent.Executors

/**
 * WINCH Shield: what the WINCH SDK shows inside a bank app. The layers, live guidance, the caller verdict, the 13 signals
 * (Kekava call engine plus the bank's EWS), and what to do next: report, share with the risk team, recover.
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

    private fun tone(conf: Int) = when { conf >= 75 -> Tone.DANGER; conf >= 45 -> Tone.WARNING; else -> Tone.SUCCESS }

    private fun render() {
        body.removeAllViews()

        // The layers: Kekava inside WINCH inside the bank app
        val layers = Ui.card(this)
        layers.addView(Ui.title(this, "How your protection fits together"))
        fun layer(name: String, role: String, tone: Tone) {
            val r = Ui.horizontal(this).apply { layoutParams = Ui.lp(this@WinchShieldActivity, 10) }
            r.addView(Ui.chip(this, name, tone))
            r.addView(Ui.caption(this, "  $role"), LinearLayout.LayoutParams(0, -2, 1f))
            layers.addView(r)
        }
        layer("Demo Bank app", "your account, payments and consents", Tone.NEUTRAL)
        layer("WINCH SDK", "13 signals, bank EWS, decisions", Tone.INFO)
        layer("Kekava Call Engine", "listens for scam signs on the call", Tone.SUCCESS)
        body.addView(layers)

        // Live guidance
        Guidance.now()?.let { g ->
            body.addView(Ui.alert(this, when (g.level) { Guidance.Level.DANGER -> Tone.DANGER; Guidance.Level.CAUTION -> Tone.WARNING; else -> Tone.INFO }, g.headline, g.steps))
        }

        // Caller verdict
        val score = PaymentGate.lastScore
        val ca = score?.optJSONObject("caller_assessment")
        body.addView(Ui.overline(this, "Is the caller a scammer?"))
        if (ca != null) {
            val conf = ca.optInt("confidence"); val t = tone(conf)
            val card = Ui.card(this, top = 0)
            val h = Ui.horizontal(this)
            h.addView(Ui.text(this, ca.optString("label"), 22f, Ui.fg(t), true), LinearLayout.LayoutParams(0, -2, 1f))
            h.addView(Ui.chip(this, "$conf% confidence", t))
            card.addView(h); card.addView(Ui.bar(this, conf, t))
            val basis = ca.optJSONArray("basis")
            if (basis != null) for (i in 0 until basis.length()) card.addView(Ui.body(this, "•  " + basis.optString(i)).apply { setPadding(0, Ui.dp(this@WinchShieldActivity, 6), 0, 0) })
            card.addView(Ui.caption(this, "Call content from Kekava and the bank's own signals, together.").apply { setPadding(0, Ui.dp(this@WinchShieldActivity, 8), 0, 0) })
            body.addView(card)
        } else {
            val card = Ui.card(this, top = 0)
            card.addView(Ui.title(this, "Kekava says: " + CallRisk.verdict.label))
            card.addView(Ui.caption(this, "The bank adds its own signals when a payment is made. Then both are combined here.").apply { setPadding(0, Ui.dp(this@WinchShieldActivity, 4), 0, 0) })
            body.addView(card)
        }

        // Money
        PaymentGate.payment?.let {
            val t = when (PaymentGate.state) {
                PaymentGate.State.FROZEN -> Tone.DANGER; PaymentGate.State.RELEASED -> Tone.SUCCESS
                PaymentGate.State.HELD, PaymentGate.State.NEEDS_CONFIRM -> Tone.WARNING; else -> Tone.NEUTRAL }
            body.addView(Ui.overline(this, "Your money"))
            body.addView(Ui.alert(this, t, PaymentGate.headline, listOf("INR ${"%,d".format(it.amount)} to ${it.payeeName}", PaymentGate.detail), top = 0))
        }

        // 13 signals
        val board = score?.optJSONArray("signal_board")
        val hits = (0 until (board?.length() ?: 0)).count { board!!.getJSONObject(it).optString("status") == "TRIGGERED" }
        body.addView(Ui.overline(this, "The 13 signals: Kekava call engine and bank EWS"))
        val sig = Ui.card(this, top = 0)
        if (board == null || board.length() == 0) {
            sig.addView(Ui.body(this, "Shown when the bank checks a payment. Start a payment to see all 13."))
        } else {
            val h = Ui.horizontal(this)
            h.addView(Ui.title(this, "$hits of 13 triggered"), LinearLayout.LayoutParams(0, -2, 1f))
            h.addView(Ui.chip(this, "bank decision: " + (score.optString("recommendation")), if (score.optString("recommendation") == "INTERVENE") Tone.DANGER else if (score.optString("recommendation") == "WARN") Tone.WARNING else Tone.SUCCESS))
            sig.addView(h)
            for (i in 0 until board.length()) {
                val b = board.getJSONObject(i); val st = b.optString("status"); val sc = b.optInt("score")
                val t = when (st) { "TRIGGERED" -> if (sc >= 70) Tone.DANGER else Tone.WARNING; "CLEAR" -> Tone.SUCCESS; else -> Tone.NEUTRAL }
                sig.addView(Ui.divider(this))
                val top = Ui.horizontal(this).apply { layoutParams = Ui.lp(this@WinchShieldActivity, 8) }
                top.addView(Ui.text(this, b.optString("id"), 12f, Ui.FAINT, true).apply { setPadding(0, 0, Ui.dp(this@WinchShieldActivity, 8), 0) })
                top.addView(Ui.text(this, b.optString("name"), 14f, Ui.INK, true), LinearLayout.LayoutParams(0, -2, 1f))
                top.addView(Ui.chip(this, st.lowercase().replaceFirstChar { it.uppercase() }, t))
                sig.addView(top)
                sig.addView(Ui.caption(this, b.optString("evidence")).apply { setPadding(0, Ui.dp(this@WinchShieldActivity, 3), 0, 0) })
                val src = Ui.horizontal(this)
                src.addView(Ui.text(this, b.optString("source"), 11f, Ui.FAINT), LinearLayout.LayoutParams(0, -2, 1f))
                src.addView(Ui.text(this, "score $sc", 11f, Ui.FAINT))
                sig.addView(src); if (st == "TRIGGERED") sig.addView(Ui.bar(this, sc, t))
            }
        }
        body.addView(sig)

        // Report
        val hasCase = PaymentGate.caseId != null
        body.addView(Ui.overline(this, "Report"))
        val rep = Ui.card(this, top = 0)
        rep.addView(Ui.caption(this, if (hasCase) "Both ask for your consent first. Nothing is sent without it." else "These unlock when the bank opens a case for your payment."))
        rep.addView(Ui.button(this, "Report to 1930 and cybercrime.gov.in", Ui.Style.PRIMARY, 12) { reportToAuthorities() }.also { Ui.styleDisabled(it, hasCase) })
        rep.addView(Ui.button(this, "Share this report with my bank's risk team", Ui.Style.SECONDARY) { shareWithRiskTeam() }.also { Ui.styleDisabled(it, hasCase) })
        body.addView(rep)

        // Recovery
        body.addView(Ui.overline(this, "Recovery: protect my money"))
        val rec = Ui.card(this, top = 0)
        val cardBlocked = Recovery.cardBlocked(this); val upiBlocked = Recovery.upiBlocked(this)
        val st = Ui.horizontal(this)
        st.addView(Ui.chip(this, if (cardBlocked) "Card blocked" else "Card active", if (cardBlocked) Tone.DANGER else Tone.SUCCESS))
        st.addView(Ui.gap(this, 0).apply { layoutParams = LinearLayout.LayoutParams(Ui.dp(this@WinchShieldActivity, 8), 1) })
        st.addView(Ui.chip(this, if (upiBlocked) "UPI blocked" else "UPI active", if (upiBlocked) Tone.DANGER else Tone.SUCCESS))
        rec.addView(st)
        rec.addView(Ui.button(this, if (cardBlocked) "Card is blocked" else "Block my card", Ui.Style.DANGER, 12) {
            protect("MOCK_BLOCK_CARD", "Block your card?", "Your card will stop working until your bank issues a new one.") { Recovery.setCard(this, true) }
        }.also { Ui.styleDisabled(it, !cardBlocked) })
        rec.addView(Ui.button(this, if (upiBlocked) "Unblock UPI (after bank verification)" else "Block my UPI", if (upiBlocked) Ui.Style.SECONDARY else Ui.Style.DANGER) {
            if (upiBlocked) protect("MOCK_UNBLOCK_UPI", "Unblock UPI?", "In real life your bank verifies you first. Only unblock if the scam is over.") { Recovery.setUpi(this, false) }
            else protect("MOCK_BLOCK_UPI", "Block your UPI?", "No UPI payment will go out until you unblock it.") { Recovery.setUpi(this, true) }
        })
        rec.addView(Ui.button(this, "Ask my bank for a verified callback", Ui.Style.SECONDARY) { protect("MOCK_VERIFIED_CALLBACK", "Request a callback?", "Your bank will call you back on your registered number.") {} })
        rec.addView(Ui.button(this, "Alert my trusted contact", Ui.Style.SECONDARY) { protect("MOCK_TRUSTED_CONTACT_ALERT", "Alert your trusted contact?", "They will be told you may be targeted by a scam.") {} })
        body.addView(rec)

        body.addView(Ui.button(this, "Open Kekava Call Engine", Ui.Style.GHOST, 16) { startActivity(Intent(this, MainActivity::class.java)) })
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

    private fun showAuthorityPack(res: org.json.JSONObject) {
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
