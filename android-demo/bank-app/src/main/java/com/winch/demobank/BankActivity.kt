package com.winch.demobank

import android.Manifest
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.text.InputType
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import `in`.winch.sdk.WinchSignals
import com.example.calllang.CallRisk
import com.example.calllang.CaptureService
import com.example.calllang.Guidance
import com.example.calllang.MainActivity
import com.example.calllang.Notifier
import com.example.calllang.Settings
import com.example.calllang.Transcript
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
    private lateinit var heroChips: LinearLayout
    private lateinit var protectTitle: TextView
    private lateinit var protectCaption: TextView
    private lateinit var protectChip: LinearLayout
    private lateinit var guidanceHost: LinearLayout
    private lateinit var statusHost: LinearLayout
    private lateinit var amount: EditText
    private lateinit var payBtn: android.widget.Button
    private lateinit var stopListenBtn: android.widget.Button
    private val payeeRows = mutableListOf<LinearLayout>()
    private val liveRender: () -> Unit = { render() }

    override fun onCreate(s: Bundle?) {
        super.onCreate(s)
        PaymentGate.init(this)
        winch = WinchSignals(this); PaymentGate.attachSignals(winch)

        val sc = Ui.screen(this, "Demo Bank", "Savings and UPI", right = Ui.chipOnDark(this, "Protected by WINCH"))
        val c = sc.content

        // Account card
        val hero = Ui.gradientCard(this, Ui.NAVY, Ui.BLUE, top = 12)
        hero.addView(Ui.text(this, "Savings account \u2022\u2022\u2022\u2022 4821", 13f, Color.parseColor("#C9D6EA")))
        balance = Ui.text(this, "", 34f, Color.WHITE, true).apply { setPadding(0, Ui.dp(this@BankActivity, 6), 0, Ui.dp(this@BankActivity, 2)) }
        hero.addView(balance)
        hero.addView(Ui.text(this, "Available balance", 12f, Color.parseColor("#C9D6EA")))
        heroChips = Ui.horizontal(this).apply { layoutParams = Ui.lp(this@BankActivity, 14) }
        hero.addView(heroChips)
        c.addView(hero)

        // WINCH protection strip
        val strip = Ui.card(this)
        val row = Ui.horizontal(this)
        val col = Ui.vertical(this)
        protectTitle = Ui.title(this, "WINCH protection is on")
        protectCaption = Ui.caption(this, "")
        col.addView(protectTitle); col.addView(protectCaption)
        row.addView(col, LinearLayout.LayoutParams(0, -2, 1f))
        protectChip = Ui.horizontal(this)
        row.addView(protectChip)
        strip.addView(row)
        strip.addView(Ui.button(this, "Open WINCH Shield", Ui.Style.SECONDARY, 12) { startActivity(Intent(this, WinchShieldActivity::class.java)) })
        stopListenBtn = Ui.button(this, "Stop Kekava listening", Ui.Style.DANGER, 8) {
            stopService(Intent(this, CaptureService::class.java))
            CallRisk.noteStopped("Stopped by user")
            Transcript.clear()
            Notifier.cancel(this, 1)
            Notifier.cancel(this, 12)
        }
        strip.addView(stopListenBtn)
        c.addView(strip)

        guidanceHost = Ui.vertical(this); c.addView(guidanceHost)

        // Send money
        val pay = Ui.card(this)
        pay.addView(Ui.title(this, "Send money"))
        pay.addView(Ui.caption(this, "Pay to"))
        payees.forEachIndexed { i, p -> pay.addView(payeeRow(i, p)) }
        pay.addView(Ui.caption(this, "Amount").apply { setPadding(0, Ui.dp(this@BankActivity, 16), 0, 0) })
        val amountRow = Ui.horizontal(this).apply {
            background = Ui.box(this@BankActivity, Ui.BG, 12, Ui.BORDER); setPadding(Ui.dp(this@BankActivity, 14), Ui.dp(this@BankActivity, 4), Ui.dp(this@BankActivity, 14), Ui.dp(this@BankActivity, 4))
            layoutParams = Ui.lp(this@BankActivity, 6)
        }
        amountRow.addView(Ui.text(this, "\u20B9", 26f, Ui.MUTED, true))
        amount = EditText(this).apply {
            hint = "0"; inputType = InputType.TYPE_CLASS_NUMBER; textSize = 26f; setTextColor(Ui.INK); setHintTextColor(Ui.FAINT)
            background = null; setPadding(Ui.dp(this@BankActivity, 10), Ui.dp(this@BankActivity, 8), 0, Ui.dp(this@BankActivity, 8))
        }
        amountRow.addView(amount, LinearLayout.LayoutParams(0, -2, 1f))
        pay.addView(amountRow)
        val quick = Ui.horizontal(this).apply { layoutParams = Ui.lp(this@BankActivity, 10) }
        listOf(500, 5000, 15000, 48000).forEach { v ->
            quick.addView(Ui.chip(this, "\u20B9" + String.format(Locale("en", "IN"), "%,d", v), Tone.INFO).apply {
                setOnClickListener { amount.setText(v.toString()) }
                layoutParams = LinearLayout.LayoutParams(-2, -2).apply { rightMargin = Ui.dp(this@BankActivity, 8) }
            })
        }
        pay.addView(quick)
        payBtn = Ui.button(this, "Pay", Ui.Style.PRIMARY, 16) { startPayment() }
        pay.addView(payBtn)
        c.addView(pay)

        statusHost = Ui.vertical(this); c.addView(statusHost)

        // Settings and layers
        c.addView(Ui.overline(this, "Settings"))
        val set = Ui.card(this, top = 0)
        set.addView(Ui.button(this, "Consents and permissions", Ui.Style.SECONDARY, 0) { showConsent() })
        set.addView(Ui.button(this, "Bank risk server address", Ui.Style.SECONDARY) { askServer() })
        set.addView(Ui.button(this, "Kekava Call Engine", Ui.Style.GHOST) { startActivity(Intent(this, MainActivity::class.java)) })
        c.addView(set)

        setContentView(sc.root)
        refreshPayees()
        if (!Settings.setupDone(this)) showConsent()
    }

    override fun onStart() {
        super.onStart(); winch.onStart(); PaymentGate.onChange = { render() }; CallRisk.addListener(liveRender); render()
    }
    override fun onStop() { winch.onStop(); PaymentGate.onChange = null; CallRisk.removeListener(liveRender); super.onStop() }

    // ---------------------------------------------------------------- payee list
    private fun payeeRow(i: Int, p: Payee): LinearLayout {
        val row = Ui.horizontal(this).apply {
            setPadding(Ui.dp(this@BankActivity, 12), Ui.dp(this@BankActivity, 10), Ui.dp(this@BankActivity, 12), Ui.dp(this@BankActivity, 10))
            layoutParams = Ui.lp(this@BankActivity, 8); setOnClickListener { selected = i; refreshPayees() }
        }
        val initials = p.name.split(" ").take(2).joinToString("") { it.take(1) }.uppercase()
        val avatar = Ui.text(this, initials, 14f, Color.WHITE, true).apply {
            background = Ui.circle(if (p.isNew) Color.parseColor("#B54708") else Ui.BLUE); gravity = android.view.Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(Ui.dp(this@BankActivity, 40), Ui.dp(this@BankActivity, 40)).apply { rightMargin = Ui.dp(this@BankActivity, 12) }
        }
        val names = Ui.vertical(this).apply { addView(Ui.text(this@BankActivity, p.name, 15f, Ui.INK, true)); addView(Ui.caption(this@BankActivity, p.sub)) }
        row.addView(avatar); row.addView(names, LinearLayout.LayoutParams(0, -2, 1f))
        if (p.isNew) row.addView(Ui.chip(this, "New", Tone.WARNING))
        payeeRows.add(row)
        return row
    }

    private fun refreshPayees() {
        payeeRows.forEachIndexed { i, r ->
            r.background = if (i == selected) Ui.box(this, Color.parseColor("#EAF2FF"), 12, Ui.BLUE) else Ui.box(this, Ui.SURFACE, 12, Ui.BORDER)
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
        balance.text = "\u20B9" + String.format(Locale("en", "IN"), "%,d", PaymentGate.balance)

        heroChips.removeAllViews()
        heroChips.addView(Ui.chipOnDark(this, if (Recovery.cardBlocked(this)) "Card blocked" else "Card active"))
        heroChips.addView(Ui.gap(this, 0).apply { layoutParams = LinearLayout.LayoutParams(Ui.dp(this@BankActivity, 8), 1) })
        heroChips.addView(Ui.chipOnDark(this, if (Recovery.upiBlocked(this)) "UPI blocked" else "UPI active"))

        // protection strip
        val onCall = PaymentGate.callNow()
        val listening = CallRisk.listening
        protectCaption.text = when {
            onCall && listening -> "You are on a call. Kekava is transcribing and checking for scam signs."
            !onCall && listening -> "Kekava live transcription is active on this phone."
            onCall -> "You are on a call. Kekava listening is stopped."
            CallRisk.inWindow() && CallRisk.verdict != com.example.calllang.ScamDetector.Verdict.CLEAR -> "Recent call looked risky. Extra checks are on."
            else -> "No active call. Your payments are checked by the bank."
        }
        protectChip.removeAllViews()
        val (chipLabel, chipTone) = when {
            onCall && listening -> "On call · Listening" to Tone.WARNING
            listening -> "Listening" to Tone.SUCCESS
            onCall -> "On call · Stopped" to Tone.WARNING
            CallRisk.inWindow() && CallRisk.verdict != com.example.calllang.ScamDetector.Verdict.CLEAR -> "No call" to Tone.WARNING
            else -> "No call" to Tone.SUCCESS
        }
        protectChip.addView(Ui.chip(this, chipLabel, chipTone))
        stopListenBtn.visibility = if (listening) android.view.View.VISIBLE else android.view.View.GONE

        guidanceHost.removeAllViews()
        Guidance.now()?.let { g ->
            guidanceHost.addView(Ui.alert(this, when (g.level) { Guidance.Level.DANGER -> Tone.DANGER; Guidance.Level.CAUTION -> Tone.WARNING; else -> Tone.INFO }, g.headline, g.steps))
        }

        // payment outcome
        statusHost.removeAllViews()
        val st = PaymentGate.state
        val undecided = st == PaymentGate.State.HELD || st == PaymentGate.State.NEEDS_CONFIRM
        if (st != PaymentGate.State.NONE) {
            val tone = when (st) { PaymentGate.State.FROZEN -> Tone.DANGER; PaymentGate.State.RELEASED -> Tone.SUCCESS
                PaymentGate.State.HELD, PaymentGate.State.NEEDS_CONFIRM -> Tone.WARNING; else -> Tone.NEUTRAL }
            statusHost.addView(Ui.alert(this, tone, PaymentGate.headline, listOf(PaymentGate.detail)))
            if (st == PaymentGate.State.NEEDS_CONFIRM) {
                val wait = PaymentGate.confirmEnabledAt - System.currentTimeMillis()
                statusHost.addView(Ui.button(this, if (wait > 0) "Release available in ${(wait + 999) / 1000}s" else "I started this myself. Release", Ui.Style.PRIMARY, 12) { PaymentGate.confirm() }
                    .also { Ui.styleDisabled(it, wait <= 0) })
                if (wait > 0) statusHost.postDelayed({ render() }, 1000)
            }
            if (undecided) statusHost.addView(Ui.button(this, "Cancel payment", Ui.Style.SECONDARY) { PaymentGate.cancel() })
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
            .setMessage("Default is https://winch-api-ptpw3k6b6a-el.a.run.app (Cloud Run). Editable for local or custom testing.")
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
