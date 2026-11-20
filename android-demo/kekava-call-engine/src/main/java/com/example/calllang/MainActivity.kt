package com.example.calllang

import android.Manifest
import android.content.Intent
import android.os.Bundle
import android.view.Gravity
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
        val sc = Ui.screen(this, "Kekava Call Engine", "Looks for scam signs on a call. Keeps no recording.", onBack = { finish() })
        val c = sc.content
        dynamic = Ui.vertical(this)
        c.addView(dynamic)

        c.addView(Ui.heading(this, "Call check"))
        c.addView(Ui.caption(this, "Put the call on speaker so Kekava can hear the caller."))
        c.addView(Ui.button(this, "Start watching this call", Ui.Style.PRIMARY, 12) { startForegroundService(Intent(this, CaptureService::class.java)) })
        c.addView(Ui.button(this, "Stop", Ui.Style.SECONDARY) { stopService(Intent(this, CaptureService::class.java)) })

        c.addView(Ui.heading(this, "Settings"))
        c.addView(Switch(this).apply {
            text = "Let Kekava check calls I answer"; textSize = 15f; setTextColor(Ui.INK)
            isChecked = Settings.optedIn(this@MainActivity)
            setOnCheckedChangeListener { _, on -> Settings.setOptedIn(this@MainActivity, on) }
            setPadding(0, Ui.dp(this@MainActivity, 6), 0, Ui.dp(this@MainActivity, 6))
        })
        c.addView(Ui.rule(this, 8))
        c.addView(Ui.caption(this, "Language of the call").apply { setPadding(0, Ui.dp(this@MainActivity, 14), 0, 0) })
        val langs = listOf("English (India)" to "en-IN", "Hindi" to "hi-IN", "Tamil" to "ta-IN", "Telugu" to "te-IN")
        c.addView(Spinner(this).apply {
            adapter = ArrayAdapter(this@MainActivity, android.R.layout.simple_spinner_dropdown_item, langs.map { it.first })
            setSelection(langs.indexOfFirst { it.second == Settings.lang(this@MainActivity) }.coerceAtLeast(0))
            onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
                override fun onItemSelected(p: AdapterView<*>?, v: View?, pos: Int, id: Long) { Settings.setLang(this@MainActivity, langs[pos].second) }
                override fun onNothingSelected(p: AdapterView<*>?) {}
            }
        })

        c.addView(Ui.heading(this, "What Kekava keeps"))
        c.addView(Ui.body(this, "Speech is checked on this phone for scam signs and then thrown away. Kekava keeps only the names of the signs and when they happened. Nothing leaves the phone unless you choose to share a report."))
        setContentView(sc.root)
    }

    override fun onStart() { super.onStart(); CallRisk.addListener(live); render() }
    override fun onStop() { CallRisk.removeListener(live); super.onStop() }

    private fun render() {
        dynamic.removeAllViews()
        val v = CallRisk.verdict
        val tone = when (v) { ScamDetector.Verdict.SCAM -> Ui.Tone.DANGER; ScamDetector.Verdict.SUSPICIOUS -> Ui.Tone.WARNING; else -> Ui.Tone.SUCCESS }
        val listening = CallRisk.callActive && CallRisk.everRan
        val onOrRecent = CallRisk.callActive || CallRisk.inWindow()

        dynamic.addView(Ui.heading(this, "This call").apply { setPadding(0, Ui.dp(this@MainActivity, 14), 0, Ui.dp(this@MainActivity, 4)) })
        val state = if (listening) "Listening" else if (CallRisk.callActive) "On a call, not listening" else "No call right now"
        dynamic.addView(Ui.word(this, state, if (listening) Ui.Tone.SUCCESS else Ui.Tone.NEUTRAL))
        if (onOrRecent) {
            dynamic.addView(Ui.caption(this, when (CallRisk.contentStatus()) {
                "HEARD" -> "Kekava can hear the caller."; "NO_AUDIO" -> "Kekava cannot hear the caller yet."; else -> "Kekava is not listening to this call." }))
            dynamic.addView(Ui.band(this, tone, if (v == ScamDetector.Verdict.CLEAR) "No scam signs so far" else v.label, CallRisk.reasons.asReversed()))
        }
        Guidance.now()?.let { g ->
            dynamic.addView(Ui.band(this, when (g.level) { Guidance.Level.DANGER -> Ui.Tone.DANGER; Guidance.Level.CAUTION -> Ui.Tone.WARNING; else -> Ui.Tone.INFO }, g.headline, g.steps))
        }
    }
}
