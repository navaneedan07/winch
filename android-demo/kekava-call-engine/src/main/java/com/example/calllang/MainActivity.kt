package com.example.calllang

import android.Manifest
import android.content.Intent
import android.os.Bundle
import android.view.View
import android.widget.*
import androidx.appcompat.app.AppCompatActivity

/** Kekava Call Engine screen: the engine's own view of the call, its controls and what it keeps. */
class MainActivity : AppCompatActivity() {
    private lateinit var dynamic: LinearLayout
    private val live: () -> Unit = { render() }

    override fun onCreate(s: Bundle?) {
        super.onCreate(s)
        CallRisk.attach(this)
        requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO, Manifest.permission.READ_PHONE_STATE, Manifest.permission.POST_NOTIFICATIONS), 1)
        val sc = Ui.screen(this, "Kekava Call Engine", "On-device scam-sign detection. Keeps no recording.", onBack = { finish() })
        val c = sc.content
        dynamic = Ui.vertical(this)
        c.addView(dynamic)

        // Controls
        val controls = Ui.card(this)
        controls.addView(Ui.title(this, "Call check"))
        controls.addView(Ui.caption(this, "Put the call on speaker so Kekava can hear the caller."))
        controls.addView(Ui.button(this, "Start watching this call", Ui.Style.PRIMARY, 12) {
            startForegroundService(Intent(this, CaptureService::class.java))
        })
        controls.addView(Ui.button(this, "Stop", Ui.Style.SECONDARY) { stopService(Intent(this, CaptureService::class.java)) })
        c.addView(controls)

        // Settings
        val settings = Ui.card(this)
        settings.addView(Ui.title(this, "Settings"))
        val sw = Switch(this).apply {
            text = "Let Kekava check calls I answer"; textSize = 14f; setTextColor(Ui.INK)
            isChecked = Settings.optedIn(this@MainActivity)
            setOnCheckedChangeListener { _, on -> Settings.setOptedIn(this@MainActivity, on) }
            layoutParams = Ui.lp(this@MainActivity, 12)
        }
        settings.addView(sw)
        settings.addView(Ui.text(this, "Language of the call", 12f, Ui.MUTED).apply { setPadding(0, Ui.dp(this@MainActivity, 14), 0, Ui.dp(this@MainActivity, 2)) })
        val langs = listOf("English (India)" to "en-IN", "Hindi" to "hi-IN", "Tamil" to "ta-IN", "Telugu" to "te-IN")
        settings.addView(Spinner(this).apply {
            adapter = ArrayAdapter(this@MainActivity, android.R.layout.simple_spinner_dropdown_item, langs.map { it.first })
            setSelection(langs.indexOfFirst { it.second == Settings.lang(this@MainActivity) }.coerceAtLeast(0))
            onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
                override fun onItemSelected(p: AdapterView<*>?, v: View?, pos: Int, id: Long) { Settings.setLang(this@MainActivity, langs[pos].second) }
                override fun onNothingSelected(p: AdapterView<*>?) {}
            }
        })
        c.addView(settings)

        val privacy = Ui.card(this)
        privacy.addView(Ui.title(this, "What Kekava keeps"))
        privacy.addView(Ui.body(this, "Speech is analysed on this phone for scam signs and then thrown away. Only the names of the signs and their timings are kept, and nothing leaves the phone unless you choose to share a report.").apply { setPadding(0, Ui.dp(this@MainActivity, 6), 0, 0) })
        c.addView(privacy)
        setContentView(sc.root)
    }

    override fun onStart() { super.onStart(); CallRisk.addListener(live); render() }
    override fun onStop() { CallRisk.removeListener(live); super.onStop() }

    private fun render() {
        dynamic.removeAllViews()
        val v = CallRisk.verdict
        val tone = when (v) { ScamDetector.Verdict.SCAM -> Ui.Tone.DANGER; ScamDetector.Verdict.SUSPICIOUS -> Ui.Tone.WARNING; else -> Ui.Tone.SUCCESS }
        val listening = CallRisk.callActive && CallRisk.everRan

        val status = Ui.card(this)
        val head = Ui.horizontal(this)
        head.addView(Ui.title(this, "Live call analysis"), LinearLayout.LayoutParams(0, -2, 1f))
        head.addView(Ui.chip(this, if (listening) "Listening" else if (CallRisk.callActive) "On a call, not listening" else "Idle", if (listening) Ui.Tone.SUCCESS else Ui.Tone.NEUTRAL))
        status.addView(head)
        val heard = when (CallRisk.contentStatus()) { "HEARD" -> "Kekava can hear the caller"; "NO_AUDIO" -> "Kekava cannot hear the caller yet"; else -> "Not listening to this call" }
        status.addView(Ui.caption(this, if (CallRisk.callActive || CallRisk.inWindow()) heard else "No call right now").apply { setPadding(0, Ui.dp(this@MainActivity, 4), 0, 0) })
        dynamic.addView(status)

        val reasons = CallRisk.reasons
        if (CallRisk.callActive || CallRisk.inWindow()) {
            dynamic.addView(Ui.alert(this, tone, if (v == ScamDetector.Verdict.CLEAR) "No scam signs so far" else v.label,
                if (reasons.isEmpty()) emptyList() else reasons.asReversed()))
        }
        Guidance.now()?.let { g ->
            dynamic.addView(Ui.alert(this, when (g.level) { Guidance.Level.DANGER -> Ui.Tone.DANGER; Guidance.Level.CAUTION -> Ui.Tone.WARNING; else -> Ui.Tone.INFO }, g.headline, g.steps))
        }
    }
}
