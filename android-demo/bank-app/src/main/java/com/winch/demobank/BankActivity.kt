package com.winch.demobank

import android.Manifest
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.os.Bundle
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import `in`.winch.sdk.WinchSignals
import com.example.calllang.CallRisk
import com.example.calllang.Guidance
import com.example.calllang.MainActivity
import com.example.calllang.ScamDetector
import com.example.calllang.Settings
import com.example.calllang.Ui
import com.example.calllang.Ui.Tone
import com.winch.sdk.PaymentGate
import com.winch.sdk.Recovery
import com.winch.sdk.WinchShieldActivity
import java.util.Locale

/** A simulated bank and UPI app. No real money and no real bank. It embeds the WINCH SDK, which embeds Kekava. */
class BankActivity : AppCompatActivity() {
    private class Payee(val id: String, val name: String, val sub: String, val ageMin: Int, val isNew: Boolean)
    private val payees = listOf(
        Payee("PAY-MOM", "Mom", "Saved for years", 525600, false),
        Payee("PAY-RAHUL", "Rahul", "Saved 3 days ago", 4320, false),
        Payee("PAY-NEW", "New payee", "Added 6 minutes ago", 6, true),
        Payee("PAY-CALLER", "Account the caller gave me", "Added 2 minutes ago", 2, true))
    private var selected = 0

    private lateinit var winch: WinchSignals
    private lateinit var balance: TextView
    private lateinit var accountLine: LinearLayout
    private lateinit var protectHost: LinearLayout
    private lateinit var guidanceHost: LinearLayout
    private lateinit var statusHost: LinearLayout
    private lateinit var amount: EditText
    private lateinit var payBtn: android.widget.Button
    private val payeeRows = mutableListOf<Pair<LinearLayout, View>>()
    private val liveRender: () -> Unit = { render() }

    private fun dp(n: Int) = Ui.dp(this, n)

    override fun onCreate(s: Bundle?) {
        super.onCreate(s)
        PaymentGate.init(this)
        winch = WinchSignals(this); PaymentGate.attachSignals(winch)

        val sc = Ui.screen(this, "Demo Bank", "Savings and UPI", right = Ui.text(this, "Protected by WINCH", 12.5f, Ui.BRAND, true))
        val c = sc.content

        // The account, set like a passbook line: figures in serif, no card around it
        c.addView(Ui.caption(this, "Savings account ending 4821").apply { setPadding(0, dp(18), 0, 0) })
        balance = Ui.serif(this, "", 42f).apply { setPadding(0, dp(2), 0, dp(2)) }
        c.addView(balance)
        accountLine = Ui.horizontal(this); c.addView(accountLine)

        protectHost = Ui.vertical(this).apply { layoutParams = Ui.lp(this@BankActivity, 18) }; c.addView(protectHost)
        guidanceHost = Ui.vertical(this); c.addView(guidanceHost)

        // Send money
        c.addView(Ui.heading(this, "Send money"))
        c.addView(Ui.rule(this))
        payees.forEachIndexed { i, p -> c.addView(payeeRow(i, p)); c.addView(Ui.rule(this)) }
        c.addView(Ui.caption(this, "Amount").apply { setPadding(0, dp(22), 0, 0) })
        val amountRow = Ui.horizontal(this).apply { layoutParams = Ui.lp(this@BankActivity, 2) }
        amountRow.addView(Ui.serif(this, "\u20B9", 30f, Ui.MUTED))
        amount = EditText(this).apply {
            hint = "0"; inputType = InputType.TYPE_CLASS_NUMBER; textSize = 30f; setTextColor(Ui.INK); setHintTextColor(Ui.FAINT)
            typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD); background = null; setPadding(dp(10), dp(6), 0, dp(6))
        }
        amountRow.addView(amount, Ui.weight())
        c.addView(amountRow)
        c.addView(View(this).apply { setBackgroundColor(Ui.BORDER); layoutParams = Ui.lp(this@BankActivity, 0).apply { height = dp(1) } })
        val quick = Ui.horizontal(this).apply { layoutParams = Ui.lp(this@BankActivity, 14) }
        listOf(500, 5000, 15000, 48000).forEach { v ->
            quick.addView(Ui.tag(this, Ui.inr(v), Tone.INFO).apply {
                setOnClickListener { amount.setText(v.toString()) }
                layoutParams = LinearLayout.LayoutParams(-2, -2).apply { rightMargin = dp(10) }
            })
        }
        c.addView(quick)
        payBtn = Ui.button(this, "Pay", Ui.Style.PRIMARY, 20) { startPayment() }
        c.addView(payBtn)
        statusHost = Ui.vertical(this); c.addView(statusHost)

        // Settings, as a plain list
        c.addView(Ui.heading(this, "Settings"))
        c.addView(Ui.rule(this))
        c.addView(settingRow("Consents and permissions") { showConsent() })
        c.addView(settingRow("Bank risk server address") { askServer() })
        c.addView(settingRow("Kekava Call Engine") { startActivity(Intent(this, MainActivity::class.java)) })

        setContentView(sc.root)
        refreshPayees()
        if (!Settings.setupDone(this)) showConsent()
    }

    override fun onStart() {
        super.onStart(); winch.onStart(); PaymentGate.onChange = { render() }; CallRisk.addListener(liveRender); render()
    }
    override fun onStop() { winch.onStop(); PaymentGate.onChange = null; CallRisk.removeListener(liveRender); super.onStop() }

    // ---------------------------------------------------------------- rows
    private fun settingRow(label: String, onClick: () -> Unit) = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL; setOnClickListener { onClick() }
        val r = Ui.horizontal(this@BankActivity).apply { setPadding(0, dp(15), 0, dp(15)) }
        r.addView(Ui.text(this@BankActivity, label, 15f, Ui.INK), Ui.weight())
        r.addView(Ui.text(this@BankActivity, "\u203A", 22f, Ui.FAINT))
        addView(r); addView(Ui.rule(this@BankActivity))
    }

    private fun payeeRow(i: Int, p: Payee): LinearLayout {
        val row = Ui.horizontal(this).apply { setOnClickListener { selected = i; refreshPayees() } }
        val mark = View(this).apply { setBackgroundColor(Ui.GOLD); layoutParams = LinearLayout.LayoutParams(dp(3), dp(44)) }
        val initials = p.name.split(" ").take(2).joinToString("") { it.take(1) }.uppercase()
        val avatar = Ui.text(this, initials, 13f, if (p.isNew) Ui.fg(Tone.WARNING) else Ui.BRAND, true).apply {
            background = Ui.circle(Color.TRANSPARENT, if (p.isNew) Ui.fg(Tone.WARNING) else Ui.BRAND); gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(dp(40), dp(40)).apply { leftMargin = dp(14); rightMargin = dp(14) }
        }
        val names = Ui.vertical(this).apply { setPadding(0, dp(13), 0, dp(13)); addView(Ui.text(this@BankActivity, p.name, 15.5f, Ui.INK, true)); addView(Ui.caption(this@BankActivity, p.sub)) }
        row.addView(mark); row.addView(avatar); row.addView(names, Ui.weight())
        if (p.isNew) row.addView(Ui.tag(this, "New", Tone.WARNING).apply { layoutParams = LinearLayout.LayoutParams(-2, -2).apply { rightMargin = dp(8) } })
        payeeRows.add(row to mark)
        return row
    }

    private fun refreshPayees() {
        payeeRows.forEachIndexed { i, (row, mark) ->
            row.setBackgroundColor(if (i == selected) Ui.BRAND_SOFT else Color.TRANSPARENT)
            mark.visibility = if (i == selected) View.VISIBLE else View.INVISIBLE
        }
    }

    // ---------------------------------------------------------------- payment
    private fun startPayment() {
        val amt = amount.text.toString().toIntOrNull()
        if (amt == null || amt <= 0) { Toast.makeText(this, "Enter an amount", Toast.LENGTH_SHORT).show(); return }
        if (amt > PaymentGate.balance) { Toast.makeText(this, "Not enough balance", Toast.LENGTH_SHORT).show(); return }
        val p = payees[selected]
        PaymentGate.start(PaymentGate.Payment("TX-" + System.currentTimeMillis(), p.id, p.name, p.ageMin, amt, PaymentGate.callNow()))
    }

    private fun render() {
        balance.text = Ui.inr(PaymentGate.balance)

        accountLine.removeAllViews()
        val cardBlocked = Recovery.cardBlocked(this); val upiBlocked = Recovery.upiBlocked(this)
        accountLine.addView(Ui.word(this, if (cardBlocked) "Card blocked" else "Card active", if (cardBlocked) Tone.DANGER else Tone.SUCCESS))
        accountLine.addView(Ui.text(this, "      ", 12f))
        accountLine.addView(Ui.word(this, if (upiBlocked) "UPI blocked" else "UPI active", if (upiBlocked) Tone.DANGER else Tone.SUCCESS))

        // protection
        protectHost.removeAllViews()
        val onCall = PaymentGate.callNow()
        if (onCall) {
            protectHost.addView(Ui.band(this, Tone.WARNING, "You are on a call", listOf("Kekava is checking it for scam signs. The bank checks every payment before money leaves."), 0))
        } else {
            val recentRisky = CallRisk.inWindow() && CallRisk.verdict != ScamDetector.Verdict.CLEAR
            protectHost.addView(Ui.text(this, if (recentRisky) "Your last call looked risky, so extra checks are on." else "No active call. WINCH checks every payment before money leaves.", 14f, Ui.MUTED))
        }
        protectHost.addView(Ui.button(this, "Open WINCH Shield", Ui.Style.SECONDARY, 12) { startActivity(Intent(this, WinchShieldActivity::class.java)) })

        guidanceHost.removeAllViews()
        Guidance.now()?.let { g ->
            guidanceHost.addView(Ui.band(this, when (g.level) { Guidance.Level.DANGER -> Tone.DANGER; Guidance.Level.CAUTION -> Tone.WARNING; else -> Tone.INFO }, g.headline, g.steps, 14))
        }

        // payment outcome
        statusHost.removeAllViews()
        val st = PaymentGate.state
        val undecided = st == PaymentGate.State.HELD || st == PaymentGate.State.NEEDS_CONFIRM
        if (st != PaymentGate.State.NONE) {
            val tone = when (st) { PaymentGate.State.FROZEN -> Tone.DANGER; PaymentGate.State.RELEASED -> Tone.SUCCESS
                PaymentGate.State.HELD, PaymentGate.State.NEEDS_CONFIRM -> Tone.WARNING; else -> Tone.NEUTRAL }
            statusHost.addView(Ui.band(this, tone, PaymentGate.headline, listOf(PaymentGate.detail), 22))
            if (st == PaymentGate.State.NEEDS_CONFIRM) {
                val wait = PaymentGate.confirmEnabledAt - System.currentTimeMillis()
                statusHost.addView(Ui.button(this, if (wait > 0) "You can release it in ${(wait + 999) / 1000} seconds" else "I started this myself. Release it", Ui.Style.PRIMARY, 12) { PaymentGate.confirm() }
                    .also { Ui.styleDisabled(it, wait <= 0) })
                if (wait > 0) statusHost.postDelayed({ render() }, 1000)
            }
            if (undecided) statusHost.addView(Ui.button(this, "Cancel the payment", Ui.Style.SECONDARY) { PaymentGate.cancel() })
            if (st == PaymentGate.State.FROZEN) statusHost.addView(Ui.button(this, "Report it and protect my money", Ui.Style.PRIMARY, 12) {
                startActivity(Intent(this, WinchShieldActivity::class.java))
            })
        }
        Ui.styleDisabled(payBtn, !undecided)
    }

    // ---------------------------------------------------------------- consents and server
    private fun askServer() {
        val box = EditText(this).apply { setText(Settings.backend(this@BankActivity)) }
        AlertDialog.Builder(this).setTitle("Bank risk server")
            .setMessage("Test default is http://127.0.0.1:8080 (USB). A real bank would use its https:// address.")
            .setView(box)
            .setPositiveButton("Save") { _, _ -> Settings.setBackend(this, box.text.toString()) }
            .setNegativeButton("Cancel", null).show()
    }

    private fun showConsent() {
        val labels = arrayOf(
            "Read call state while I use this app",
            "Let Kekava check calls I answer (microphone; call should be on speaker). I can stop it any time from its notification",
            "Share call risk flags (no audio, no text) with my bank's risk team, so my payments can be protected",
            "Start Kekava by itself when I answer a call (otherwise I am asked during the call)")
        val on = booleanArrayOf(Settings.callState(this), Settings.optedIn(this), Settings.shareFlags(this), Settings.autoStart(this))
        AlertDialog.Builder(this).setTitle("Your consents")
            .setMultiChoiceItems(labels, on) { _, i, c -> on[i] = c }
            .setPositiveButton("Save") { _, _ ->
                Settings.setCallState(this, on[0]); Settings.setOptedIn(this, on[1])
                Settings.setShareFlags(this, on[2]); Settings.setAutoStart(this, on[3] && on[1]); Settings.setSetupDone(this)
                val need = mutableListOf(Manifest.permission.POST_NOTIFICATIONS)
                if (on[0] || on[1]) need += Manifest.permission.READ_PHONE_STATE
                if (on[1]) need += Manifest.permission.RECORD_AUDIO
                requestPermissions(need.toTypedArray(), 7)
            }
            .setNegativeButton("Not now", null).show()
    }
}
