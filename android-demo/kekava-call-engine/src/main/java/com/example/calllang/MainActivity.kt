package com.example.calllang

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.view.View
import android.widget.AdapterView
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.LinearLayout
import android.widget.Spinner
import android.widget.Switch
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity

/** Kekava Call Engine screen: live RAM-only transcription, scam-sign detection, and Start/Stop/Clear controls. */
class MainActivity : AppCompatActivity() {
    private lateinit var dynamic: LinearLayout
    private lateinit var startBtn: Button
    private lateinit var stopBtn: Button
    private lateinit var clearBtn: Button
    private val live: () -> Unit = { render() }

    override fun onCreate(s: Bundle?) {
        super.onCreate(s)
        CallRisk.attach(this)
        requestPermissions(
            arrayOf(
                Manifest.permission.RECORD_AUDIO,
                Manifest.permission.READ_PHONE_STATE,
                Manifest.permission.POST_NOTIFICATIONS,
            ),
            1,
        )
        val sc = Ui.screen(this, "Kekava Call Engine", "On-device scam-sign detection. Keeps no recording.", onBack = { finish() })
        val c = sc.content
        dynamic = Ui.vertical(this)
        c.addView(dynamic)

        // Controls
        val controls = Ui.card(this)
        controls.addView(Ui.title(this, "Call & speech check"))
        controls.addView(Ui.caption(this, "Speak directly or put the caller on speaker. Speech appears below in RAM only and clears when stopped."))
        startBtn = Ui.button(this, "Start watching & transcribing", Ui.Style.PRIMARY, 12) {
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(
                    arrayOf(
                        Manifest.permission.RECORD_AUDIO,
                        Manifest.permission.READ_PHONE_STATE,
                        Manifest.permission.POST_NOTIFICATIONS,
                    ),
                    1,
                )
                Toast.makeText(this, "Allow Microphone permission, then tap Start again", Toast.LENGTH_LONG).show()
            } else {
                startForegroundService(Intent(this, CaptureService::class.java).setAction(CaptureService.ACTION_START))
            }
        }
        stopBtn = Ui.button(this, "Stop detection", Ui.Style.DANGER, 8) {
            stopService(Intent(this, CaptureService::class.java))
            CallRisk.noteStopped("Stopped by user")
            Transcript.clear()
            Notifier.cancel(this, 1)
            Notifier.cancel(this, 12)
        }
        clearBtn = Ui.button(this, "Clear alerts & reset", Ui.Style.SECONDARY, 8) {
            stopService(Intent(this, CaptureService::class.java))
            CallRisk.clearFindings()
            Notifier.cancelTransient(this)
            Notifier.cancel(this, 13)
        }
        controls.addView(startBtn)
        controls.addView(stopBtn)
        controls.addView(clearBtn)
        c.addView(controls)

        // Settings
        val settings = Ui.card(this)
        settings.addView(Ui.title(this, "Settings"))
        val sw = Switch(this).apply {
            text = "Let Kekava check calls I answer"
            textSize = 14f
            setTextColor(Ui.INK)
            isChecked = Settings.optedIn(this@MainActivity)
            setOnCheckedChangeListener { _, on -> Settings.setOptedIn(this@MainActivity, on) }
            layoutParams = Ui.lp(this@MainActivity, 12)
        }
        settings.addView(sw)
        settings.addView(
            Ui.text(this, "Language of the call", 12f, Ui.MUTED).apply {
                setPadding(0, Ui.dp(this@MainActivity, 14), 0, Ui.dp(this@MainActivity, 2))
            },
        )
        val langs = listOf("English (India)" to "en-IN", "Hindi" to "hi-IN", "Tamil" to "ta-IN", "Telugu" to "te-IN")
        var langReady = false
        settings.addView(
            Spinner(this).apply {
                adapter = ArrayAdapter(this@MainActivity, android.R.layout.simple_spinner_dropdown_item, langs.map { it.first })
                setSelection(langs.indexOfFirst { it.second == Settings.lang(this@MainActivity) }.coerceAtLeast(0))
                onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
                    override fun onItemSelected(p: AdapterView<*>?, v: View?, pos: Int, id: Long) {
                        if (!langReady) {
                            langReady = true
                            return
                        }
                        val nextLang = langs[pos].second
                        if (nextLang != Settings.lang(this@MainActivity)) {
                            Settings.setLang(this@MainActivity, nextLang)
                            if (CallRisk.listening) {
                                startForegroundService(
                                    Intent(this@MainActivity, CaptureService::class.java)
                                        .setAction(CaptureService.ACTION_RESTART),
                                )
                            }
                        }
                    }

                    override fun onNothingSelected(p: AdapterView<*>?) {}
                }
            },
        )
        c.addView(settings)

        val privacy = Ui.card(this)
        privacy.addView(Ui.title(this, "What Kekava keeps"))
        privacy.addView(
            Ui.body(
                this,
                "Speech is transcribed in memory (RAM) on this phone, scanned for scam signs, and discarded when you tap Stop or hang up. Only sign names and timings stay unless you clear them, and nothing leaves the phone without your consent.",
            ).apply { setPadding(0, Ui.dp(this@MainActivity, 6), 0, 0) },
        )
        c.addView(privacy)
        setContentView(sc.root)
    }

    override fun onStart() {
        super.onStart()
        CallRisk.addListener(live)
        Transcript.addListener(live)
        render()
    }

    override fun onStop() {
        CallRisk.removeListener(live)
        Transcript.removeListener(live)
        super.onStop()
    }

    private fun render() {
        dynamic.removeAllViews()
        val v = CallRisk.verdict
        val tone = when (v) {
            ScamDetector.Verdict.SCAM -> Ui.Tone.DANGER
            ScamDetector.Verdict.SUSPICIOUS -> Ui.Tone.WARNING
            else -> Ui.Tone.SUCCESS
        }

        val status = Ui.card(this)
        val head = Ui.horizontal(this)
        head.addView(Ui.title(this, "Live call & speech analysis"), LinearLayout.LayoutParams(0, -2, 1f))
        val chipText = when {
            CallRisk.listening -> "Listening"
            CallRisk.callActive -> "On call · Stopped"
            else -> "Stopped"
        }
        val chipTone = when {
            CallRisk.listening -> Ui.Tone.SUCCESS
            CallRisk.callActive -> Ui.Tone.WARNING
            else -> Ui.Tone.NEUTRAL
        }
        head.addView(Ui.chip(this, chipText, chipTone))
        status.addView(head)
        status.addView(
            Ui.caption(this, CallRisk.engineStatus).apply {
                setPadding(0, Ui.dp(this@MainActivity, 4), 0, 0)
            },
        )
        dynamic.addView(status)

        if (CallRisk.listening || Transcript.hasContent()) {
            val transcriptCard = Ui.card(this)
            transcriptCard.addView(Ui.title(this, "Live transcription (RAM-only)"))
            val liveText = Transcript.text().ifBlank {
                "Listening… speak into the mic (or put caller on speaker) to see live transcription."
            }
            val box = Ui.text(this, liveText, 14f, Ui.INK).apply {
                background = Ui.box(this@MainActivity, Ui.BG, 10, Ui.BORDER)
                setPadding(
                    Ui.dp(this@MainActivity, 12),
                    Ui.dp(this@MainActivity, 10),
                    Ui.dp(this@MainActivity, 12),
                    Ui.dp(this@MainActivity, 10),
                )
                layoutParams = Ui.lp(this@MainActivity, 8)
            }
            transcriptCard.addView(box)
            transcriptCard.addView(
                Ui.caption(this, "Never recorded, never saved to disk, never sent to any server — cleared automatically when you tap Stop.")
                    .apply { setPadding(0, Ui.dp(this@MainActivity, 6), 0, 0) },
            )
            dynamic.addView(transcriptCard)
        }

        val reasons = CallRisk.reasons
        if (CallRisk.listening || CallRisk.callActive || CallRisk.inWindow() || reasons.isNotEmpty()) {
            dynamic.addView(
                Ui.alert(
                    this,
                    tone,
                    if (v == ScamDetector.Verdict.CLEAR) "No scam signs so far" else v.label,
                    if (reasons.isEmpty()) emptyList() else reasons.asReversed(),
                ),
            )
        }

        Guidance.now()?.let { g ->
            dynamic.addView(
                Ui.alert(
                    this,
                    when (g.level) {
                        Guidance.Level.DANGER -> Ui.Tone.DANGER
                        Guidance.Level.CAUTION -> Ui.Tone.WARNING
                        else -> Ui.Tone.INFO
                    },
                    g.headline,
                    g.steps,
                ),
            )
        }

        Ui.styleDisabled(startBtn, !CallRisk.listening)
        Ui.styleDisabled(stopBtn, CallRisk.listening)
        clearBtn.visibility = if (
            !CallRisk.listening && (reasons.isNotEmpty() || CallRisk.everRan || v != ScamDetector.Verdict.CLEAR)
        ) View.VISIBLE else View.GONE
    }
}
