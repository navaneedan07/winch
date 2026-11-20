package com.winch.companion

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognizerIntent
import android.speech.tts.TextToSpeech
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import org.json.JSONObject
import java.util.Locale
import kotlin.concurrent.thread

/**
 * Minimalistic Sakura WINCH Companion PoC Bank App with `FLAG_SECURE`, 3D-tilting Shield card,
 * Saved vs. New Payee live `/api/v1/risk/score` testing, and an opt-in 8-language Voice/Text
 * Gemma 4 Guardian built cleanly without RECORD_AUDIO or SMS permissions.
 */
class MainActivity : AppCompatActivity(), TextToSpeech.OnInitListener {

    private var activeTab = TabId.HOME
    private var isMidnightSakura = false
    private var selectedLangCode = "en"
    private var selectedLangLocale = "en-IN"
    private var lastContextJson: JSONObject? = null
    private var tts: TextToSpeech? = null
    private var ttsReady = false

    private lateinit var rootContainer: LinearLayout
    private lateinit var tabContentHost: LinearLayout
    private lateinit var navButtons: Map<TabId, Button>
    private lateinit var tvLiveSensorPill: TextView

    // Shared Pay & Guardian views
    private lateinit var etApiUrl: EditText
    private lateinit var etPayAmount: EditText
    private lateinit var etBeneficiary: EditText
    private lateinit var cbOtpDuringCall: CheckBox
    private lateinit var cbNewPayee: CheckBox
    private lateinit var tvPayResult: TextView
    private lateinit var etGuardianInput: EditText
    private lateinit var tvGuardianReply: TextView
    private lateinit var guardianFollowupsContainer: LinearLayout

    private var lastResultText = "Tap a preset above or go to Pay to score live against WINCH."
    private var lastGuardianMessage =
        "Namaste! Tell me what happened in any Indian language. Tap 'Speak (Mic)' to use Android voice input safely, or type below."
    private var lastFollowups = listOf(
        "I already lost money — help me call 1930",
        "Someone is threatening me on a CBI/Police call"
    )

    private val handler = Handler(Looper.getMainLooper())
    private val sensorPoller = object : Runnable {
        override fun run() {
            refreshLiveSensorBanner()
            handler.postDelayed(this, SENSOR_POLL_MS)
        }
    }

    private val speechLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            if (result.resultCode == Activity.RESULT_OK) {
                val matches = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
                val spokenText = matches?.firstOrNull()?.trim()
                if (!spokenText.isNullOrEmpty() && ::etGuardianInput.isInitialized) {
                    etGuardianInput.setText(spokenText)
                    askGuardian(spokenText)
                }
            }
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.setFlags(
            WindowManager.LayoutParams.FLAG_SECURE,
            WindowManager.LayoutParams.FLAG_SECURE
        )
        ProtectionAlertHelper.ensureAlertChannel(this)
        ProtectionAlertHelper.requestNotificationPermissionIfNeeded(this)
        tts = TextToSpeech(this, this)
        renderAppShell()
    }

    override fun onInit(status: Int) {
        ttsReady = status == TextToSpeech.SUCCESS
    }

    override fun onResume() {
        super.onResume()
        handler.post(sensorPoller)
    }

    override fun onPause() {
        super.onPause()
        handler.removeCallbacks(sensorPoller)
    }

    override fun onDestroy() {
        tts?.stop()
        tts?.shutdown()
        super.onDestroy()
    }

    private fun palette(): SakuraPalette =
        if (isMidnightSakura) SakuraThemeHelper.MIDNIGHT else SakuraThemeHelper.DAYLIGHT

    /**
     * Construct the Sakura minimalist shell header, dynamic content container, and 4-tab bottom bar.
     */
    private fun renderAppShell() {
        val p = palette()
        val pad = SakuraThemeHelper.dp(this, 16)

        rootContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(p.canvas)
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.MATCH_PARENT
            )
        }

        // Top Bar
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(pad, SakuraThemeHelper.dp(this@MainActivity, 14), pad, SakuraThemeHelper.dp(this@MainActivity, 10))
        }
        val logo = ImageView(this).apply {
            setImageResource(R.drawable.ic_winch_logo)
            val sz = SakuraThemeHelper.dp(this@MainActivity, 36)
            layoutParams = LinearLayout.LayoutParams(sz, sz)
        }
        val titleCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(SakuraThemeHelper.dp(this@MainActivity, 10), 0, 0, 0)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val tvTitle = TextView(this).apply {
            text = "WINCH Sakura Shield"
            textSize = 17f
            setTypeface(typeface, android.graphics.Typeface.BOLD)
            setTextColor(p.ink)
        }
        tvLiveSensorPill = TextView(this).apply {
            textSize = 11f
            setTextColor(p.emerald)
        }
        titleCol.addView(tvTitle)
        titleCol.addView(tvLiveSensorPill)

        val btnTheme = Button(this).apply {
            text = if (isMidnightSakura) "Daylight" else "Midnight"
            textSize = 11f
            isAllCaps = false
            setTextColor(p.violet)
            background = SakuraThemeHelper.roundedCard(this@MainActivity, p.subtle, p.border, 16)
            setOnClickListener {
                isMidnightSakura = !isMidnightSakura
                renderAppShell()
            }
        }
        header.addView(logo)
        header.addView(titleCol)
        header.addView(btnTheme)
        rootContainer.addView(header)

        // Pre-bind reusable state inputs silently so state persists smoothly across tab switches
        ensurePersistentInputs()

        val scroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
        }
        tabContentHost = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(pad, SakuraThemeHelper.dp(this@MainActivity, 4), pad, pad)
        }
        scroll.addView(tabContentHost)
        rootContainer.addView(scroll)

        // Bottom 4-Tab Bar
        val bottomBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setBackgroundColor(p.card)
            setPadding(
                SakuraThemeHelper.dp(this@MainActivity, 8),
                SakuraThemeHelper.dp(this@MainActivity, 8),
                SakuraThemeHelper.dp(this@MainActivity, 8),
                SakuraThemeHelper.dp(this@MainActivity, 10)
            )
        }
        val btns = mutableMapOf<TabId, Button>()
        TabId.entries.forEach { tab ->
            val btn = Button(this).apply {
                text = tab.label
                textSize = 11f
                isAllCaps = false
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                    marginStart = SakuraThemeHelper.dp(this@MainActivity, 4)
                    marginEnd = SakuraThemeHelper.dp(this@MainActivity, 4)
                }
                setOnClickListener {
                    activeTab = tab
                    renderActiveTab()
                }
            }
            btns[tab] = btn
            bottomBar.addView(btn)
        }
        navButtons = btns
        rootContainer.addView(bottomBar)

        setContentView(rootContainer)
        refreshLiveSensorBanner()
        renderActiveTab()
    }

    private fun ensurePersistentInputs() {
        val p = palette()
        if (!::etApiUrl.isInitialized) {
            etApiUrl = EditText(this).apply {
                hint = "Backend URL (e.g. http://10.0.2.2:8080)"
                setText(DEFAULT_BACKEND_URL)
            }
            etPayAmount = EditText(this).apply {
                hint = "Amount (INR)"
                inputType = android.text.InputType.TYPE_CLASS_NUMBER
                setText("45000")
            }
            etBeneficiary = EditText(this).apply {
                hint = "Beneficiary UPI / ID"
                setText("BEN-NEW-888")
            }
            cbOtpDuringCall = CheckBox(this).apply {
                text = "Bank Context: OTP Requested During Call"
                isChecked = true
            }
            cbNewPayee = CheckBox(this).apply {
                text = "Bank Context: Brand-New Payee (<10 min)"
                isChecked = true
            }
            etGuardianInput = EditText(this).apply {
                hint = "Type or speak in any Indian language..."
            }
        }
        listOf(etApiUrl, etPayAmount, etBeneficiary, etGuardianInput).forEach { edit ->
            edit.setTextColor(p.ink)
            edit.setHintTextColor(p.muted)
            edit.background = SakuraThemeHelper.roundedCard(this, p.card, p.border, 14)
            val dp12 = SakuraThemeHelper.dp(this, 12)
            edit.setPadding(dp12, dp12, dp12, dp12)
        }
        cbOtpDuringCall.setTextColor(p.ink)
        cbNewPayee.setTextColor(p.ink)
    }

    private fun renderActiveTab() {
        val p = palette()
        tabContentHost.removeAllViews()
        navButtons.forEach { (tab, btn) ->
            val selected = tab == activeTab
            btn.background = SakuraThemeHelper.roundedCard(
                this,
                if (selected) p.violet else p.subtle,
                p.border,
                14
            )
            btn.setTextColor(if (selected) 0xFFFFFFFF.toInt() else p.ink)
        }

        when (activeTab) {
            TabId.HOME -> buildHomeTab()
            TabId.PAY -> buildPayTab()
            TabId.GUARDIAN -> buildGuardianTab()
            TabId.SETTINGS -> buildSettingsTab()
        }
    }

    private fun buildHomeTab() {
        val p = palette()
        val dp16 = SakuraThemeHelper.dp(this, 16)

        // Subtle 3D-Tilting WINCH Sakura Shield Account Card
        val heroCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = SakuraThemeHelper.gradientCard(this@MainActivity, p.violet, p.rose, 24)
            setPadding(dp16, dp16, dp16, dp16)
        }
        SakuraThemeHelper.attach3DTiltTouch(heroCard)

        heroCard.addView(TextView(this).apply {
            text = "DEMO SAVINGS • SIMULATED ACCOUNT"
            textSize = 11f
            setTextColor(0xFFEFE8FF.toInt())
        })
        heroCard.addView(TextView(this).apply {
            text = "INR 1,42,850.00"
            textSize = 28f
            setTypeface(typeface, android.graphics.Typeface.BOLD)
            setTextColor(0xFFFFFFFF.toInt())
            setPadding(0, SakuraThemeHelper.dp(this@MainActivity, 6), 0, SakuraThemeHelper.dp(this@MainActivity, 6))
        })
        heroCard.addView(TextView(this).apply {
            text = "FLAG_SECURE Protected • Zero Mic / Zero SMS Spying • Touch card for 3D tilt"
            textSize = 11f
            setTextColor(0xFFFDF2F8.toInt())
        })
        tabContentHost.addView(heroCard)

        tabContentHost.addView(spacer(14))

        // Quick 1-Tap Contrast Demo Section
        val cardContrast = sakuraContainerCard()
        cardContrast.addView(TextView(this).apply {
            text = "Instant Live Fraud Shield Demos"
            textSize = 15f
            setTypeface(typeface, android.graphics.Typeface.BOLD)
            setTextColor(p.ink)
        })
        cardContrast.addView(TextView(this).apply {
            text = "Test both high-risk scam protection & frictionless family UPI in one tap:"
            textSize = 12f
            setTextColor(p.muted)
            setPadding(0, 4, 0, SakuraThemeHelper.dp(this@MainActivity, 10))
        })

        val btnScam = Button(this).apply {
            text = "Test INR 45,000 New Payee (Hold)"
            isAllCaps = false
            setTextColor(0xFFFFFFFF.toInt())
            background = SakuraThemeHelper.roundedCard(this@MainActivity, p.danger, p.danger, 14)
            setOnClickListener {
                etPayAmount.setText("45000")
                etBeneficiary.setText("BEN-NEW-888")
                cbNewPayee.isChecked = true
                cbOtpDuringCall.isChecked = true
                activeTab = TabId.PAY
                renderActiveTab()
                sendLiveRiskCheck()
            }
        }
        val btnFamily = Button(this).apply {
            text = "Test INR 500 Family Payee (Same-Call Allow)"
            isAllCaps = false
            setTextColor(0xFFFFFFFF.toInt())
            background = SakuraThemeHelper.roundedCard(this@MainActivity, p.emerald, p.emerald, 14)
            setOnClickListener {
                etPayAmount.setText("500")
                etBeneficiary.setText("BEN-FAMILY-01")
                cbNewPayee.isChecked = false
                cbOtpDuringCall.isChecked = false
                activeTab = TabId.PAY
                renderActiveTab()
                sendLiveRiskCheck()
            }
        }
        cardContrast.addView(btnScam)
        cardContrast.addView(spacer(8))
        cardContrast.addView(btnFamily)
        tabContentHost.addView(cardContrast)

        tabContentHost.addView(spacer(14))

        // 1-Tap India 1930 Emergency Strip
        val cardHelp = sakuraContainerCard()
        cardHelp.addView(TextView(this).apply {
            text = "Golden-Hour India Escalation"
            textSize = 14f
            setTypeface(typeface, android.graphics.Typeface.BOLD)
            setTextColor(p.ink)
        })
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, SakuraThemeHelper.dp(this@MainActivity, 8), 0, 0)
        }
        val btn1930 = Button(this).apply {
            text = "Dial 1930"
            isAllCaps = false
            setTextColor(0xFFFFFFFF.toInt())
            background = SakuraThemeHelper.roundedCard(this@MainActivity, p.violet, p.violet, 12)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            setOnClickListener { ProtectionAlertHelper.openDial1930(this@MainActivity) }
        }
        val btnPortal = Button(this).apply {
            text = "cybercrime.gov.in"
            isAllCaps = false
            setTextColor(p.ink)
            background = SakuraThemeHelper.roundedCard(this@MainActivity, p.subtle, p.border, 12)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginStart = SakuraThemeHelper.dp(this@MainActivity, 8)
            }
            setOnClickListener { ProtectionAlertHelper.openCybercrimePortal(this@MainActivity) }
        }
        row.addView(btn1930)
        row.addView(btnPortal)
        cardHelp.addView(row)
        tabContentHost.addView(cardHelp)
    }

    private fun buildPayTab() {
        val p = palette()
        val card = sakuraContainerCard()
        card.addView(TextView(this).apply {
            text = "Authorize & Context-Score Transfer"
            textSize = 15f
            setTypeface(typeface, android.graphics.Typeface.BOLD)
            setTextColor(p.ink)
            setPadding(0, 0, 0, SakuraThemeHelper.dp(this@MainActivity, 10))
        })

        card.addView(TextView(this).apply {
            text = "Amount (INR)"
            textSize = 11f
            setTextColor(p.muted)
        })
        detachFromParent(etPayAmount)
        card.addView(etPayAmount)
        card.addView(spacer(10))

        card.addView(TextView(this).apply {
            text = "Beneficiary Reference"
            textSize = 11f
            setTextColor(p.muted)
        })
        detachFromParent(etBeneficiary)
        card.addView(etBeneficiary)
        card.addView(spacer(8))

        detachFromParent(cbOtpDuringCall)
        detachFromParent(cbNewPayee)
        card.addView(cbOtpDuringCall)
        card.addView(cbNewPayee)
        card.addView(spacer(10))

        val btnPay = Button(this).apply {
            text = "Authorize with WINCH Shield"
            isAllCaps = false
            setTextColor(0xFFFFFFFF.toInt())
            background = SakuraThemeHelper.gradientCard(this@MainActivity, p.violet, p.rose, 16)
            setOnClickListener { sendLiveRiskCheck() }
        }
        card.addView(btnPay)
        tabContentHost.addView(card)

        tabContentHost.addView(spacer(12))

        val resCard = sakuraContainerCard()
        tvPayResult = TextView(this).apply {
            text = lastResultText
            textSize = 13f
            setTextColor(p.ink)
        }
        resCard.addView(tvPayResult)
        tabContentHost.addView(resCard)
    }

    private fun buildGuardianTab() {
        val p = palette()
        val langCard = sakuraContainerCard()
        langCard.addView(TextView(this).apply {
            text = "Gemma 4 Human Guardian (8 Indian Languages)"
            textSize = 15f
            setTypeface(typeface, android.graphics.Typeface.BOLD)
            setTextColor(p.ink)
        })
        langCard.addView(TextView(this).apply {
            text = "Opt-in customer support voice • Zero background mic spying"
            textSize = 11f
            setTextColor(p.muted)
            setPadding(0, 4, 0, SakuraThemeHelper.dp(this@MainActivity, 8))
        })

        val langScroll = HorizontalScrollView(this)
        val langRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        INDIA_LANGUAGES.forEach { (code, label, locale) ->
            val selected = code == selectedLangCode
            val pill = Button(this).apply {
                text = label
                textSize = 11f
                isAllCaps = false
                setTextColor(if (selected) 0xFFFFFFFF.toInt() else p.ink)
                background = SakuraThemeHelper.roundedCard(
                    this@MainActivity,
                    if (selected) p.rose else p.subtle,
                    p.border,
                    12
                )
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply {
                    marginEnd = SakuraThemeHelper.dp(this@MainActivity, 6)
                }
                setOnClickListener {
                    selectedLangCode = code
                    selectedLangLocale = locale
                    renderActiveTab()
                }
            }
            langRow.addView(pill)
        }
        langScroll.addView(langRow)
        langCard.addView(langScroll)
        tabContentHost.addView(langCard)

        tabContentHost.addView(spacer(12))

        // Reply & Followup Card
        val replyCard = sakuraContainerCard()
        tvGuardianReply = TextView(this).apply {
            text = lastGuardianMessage
            textSize = 13f
            setTextColor(p.ink)
        }
        replyCard.addView(tvGuardianReply)

        val btnSpeakOut = Button(this).apply {
            text = "Listen Aloud"
            isAllCaps = false
            textSize = 11f
            setTextColor(p.violet)
            background = SakuraThemeHelper.roundedCard(this@MainActivity, p.subtle, p.border, 12)
            setOnClickListener { speakOut(lastGuardianMessage, selectedLangLocale) }
        }
        replyCard.addView(spacer(8))
        replyCard.addView(btnSpeakOut)

        guardianFollowupsContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, SakuraThemeHelper.dp(this@MainActivity, 10), 0, 0)
        }
        renderFollowupChips()
        replyCard.addView(guardianFollowupsContainer)
        tabContentHost.addView(replyCard)

        tabContentHost.addView(spacer(12))

        // Composer + Android RecognizerIntent Voice Input
        val composerCard = sakuraContainerCard()
        detachFromParent(etGuardianInput)
        composerCard.addView(etGuardianInput)
        composerCard.addView(spacer(8))

        val actionsRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        val btnVoice = Button(this).apply {
            text = "Speak (Mic)"
            isAllCaps = false
            setTextColor(0xFFFFFFFF.toInt())
            background = SakuraThemeHelper.roundedCard(this@MainActivity, p.rose, p.rose, 14)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            setOnClickListener { launchAndroidVoicePrompt() }
        }
        val btnAsk = Button(this).apply {
            text = "Ask Gemma 4"
            isAllCaps = false
            setTextColor(0xFFFFFFFF.toInt())
            background = SakuraThemeHelper.roundedCard(this@MainActivity, p.violet, p.violet, 14)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginStart = SakuraThemeHelper.dp(this@MainActivity, 8)
            }
            setOnClickListener { askGuardian(etGuardianInput.text.toString()) }
        }
        actionsRow.addView(btnVoice)
        actionsRow.addView(btnAsk)
        composerCard.addView(actionsRow)
        tabContentHost.addView(composerCard)
    }

    private fun renderFollowupChips() {
        if (!::guardianFollowupsContainer.isInitialized) return
        val p = palette()
        guardianFollowupsContainer.removeAllViews()
        lastFollowups.forEach { q ->
            val chip = Button(this).apply {
                text = q
                textSize = 11f
                isAllCaps = false
                setTextColor(p.ink)
                background = SakuraThemeHelper.roundedCard(this@MainActivity, p.subtle, p.border, 12)
                setOnClickListener { askGuardian(q) }
            }
            guardianFollowupsContainer.addView(chip)
            guardianFollowupsContainer.addView(spacer(6))
        }
    }

    private fun buildSettingsTab() {
        val p = palette()
        val card = sakuraContainerCard()
        card.addView(TextView(this).apply {
            text = "WINCH Backend Connection"
            textSize = 15f
            setTypeface(typeface, android.graphics.Typeface.BOLD)
            setTextColor(p.ink)
            setPadding(0, 0, 0, SakuraThemeHelper.dp(this@MainActivity, 6))
        })
        card.addView(TextView(this).apply {
            text = "Use http://10.0.2.2:8080 inside Android Emulator, or your PC's LAN IP / Cloud Run URL on a physical phone."
            textSize = 12f
            setTextColor(p.muted)
            setPadding(0, 0, 0, SakuraThemeHelper.dp(this@MainActivity, 10))
        })
        detachFromParent(etApiUrl)
        card.addView(etApiUrl)
        card.addView(spacer(12))

        card.addView(TextView(this).apply {
            text = "Privacy & Security Boundaries Verified:\n" +
                "• Window FLAG_SECURE enabled (blocks remote screen mirroring)\n" +
                "• NO READ_SMS, NO READ_CALL_LOG, NO RECORD_AUDIO\n" +
                "• AudioManager & DisplayManager read strictly inside bank session\n" +
                "• Speech input uses opt-in Android RecognizerIntent only when tapped"
            textSize = 12f
            setTextColor(p.ink)
        })
        tabContentHost.addView(card)
    }

    private fun refreshLiveSensorBanner() {
        if (!::tvLiveSensorPill.isInitialized) return
        val p = palette()
        val snap = DeviceContextSensor.captureDeviceSnapshot(this)
        val mirrorText = if (snap.screenShareDetected) "MIRROR DETECTED" else "Screen Clear"
        tvLiveSensorPill.text = "Call: ${snap.callState} • $mirrorText"
        tvLiveSensorPill.setTextColor(
            if (snap.callState == "ACTIVE" || snap.screenShareDetected) p.danger else p.emerald
        )
    }

    private fun sendLiveRiskCheck() {
        val baseUrl = etApiUrl.text.toString()
        val amount = etPayAmount.text.toString().toIntOrNull() ?: 45000
        val beneficiary = etBeneficiary.text.toString().ifBlank { "BEN-NEW-888" }
        val snap = DeviceContextSensor.captureDeviceSnapshot(this)
        val transactionId = "APK-${(10000..99999).random()}"
        val payload = WinchApiClient.buildRiskScorePayload(
            transactionId = transactionId,
            amount = amount,
            beneficiaryId = beneficiary,
            callState = snap.callState,
            screenShareDetected = snap.screenShareDetected,
            otpDuringCallChecked = cbOtpDuringCall.isChecked,
            newPayeeChecked = cbNewPayee.isChecked
        )
        lastResultText = "Scoring $transactionId (INR $amount)..."
        if (::tvPayResult.isInitialized) tvPayResult.text = lastResultText

        thread {
            val result = WinchApiClient.submitRiskScore(baseUrl, transactionId, payload)
            runOnUiThread {
                when (result) {
                    is RiskScoreResult.Success -> {
                        lastContextJson = JSONObject().apply {
                            put("transaction_id", result.transactionId)
                            put("amount", amount)
                            put("risk_index", result.riskIndex)
                            put("risk_level", result.riskLevel)
                            put("recommendation", result.recommendation)
                            put("call_state", snap.callState)
                        }
                        lastResultText =
                            "Txn: ${result.transactionId}\n" +
                            "Verdict: ${result.riskLevel} (${result.riskIndex}/100) -> ${result.recommendation}\n" +
                            "Latency: ${result.latencyMs} ms • Owner: ${result.decisionOwner}\n" +
                            "Reasons: ${result.reasonCodesList.joinToString(", ")}"
                        if (::tvPayResult.isInitialized) tvPayResult.text = lastResultText

                        if (result.riskLevel == "HIGH" || result.riskLevel == "MEDIUM") {
                            ProtectionAlertHelper.showHeadsUpPauseNotification(
                                this,
                                result.riskIndex,
                                result.transactionId
                            )
                            ProtectionAlertHelper.showPauseSafetyDialog(
                                context = this,
                                riskScore = result.riskIndex,
                                reasons = result.reasonCodesList
                            ) {
                                activeTab = TabId.GUARDIAN
                                renderActiveTab()
                                askGuardian("Why was ${result.transactionId} paused and what should I do next?")
                            }
                        }
                    }

                    is RiskScoreResult.HttpFailure -> {
                        lastResultText = "HTTP ${result.statusCode}: ${result.responseBody}"
                        if (::tvPayResult.isInitialized) tvPayResult.text = lastResultText
                    }

                    is RiskScoreResult.NetworkFailure -> {
                        lastResultText = "Connection failed: ${result.message}\nCheck URL in Settings."
                        if (::tvPayResult.isInitialized) tvPayResult.text = lastResultText
                    }
                }
            }
        }
    }

    private fun launchAndroidVoicePrompt() {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, selectedLangLocale)
            putExtra(RecognizerIntent.EXTRA_PROMPT, "Speak calmly to WINCH Gemma 4 Guardian")
        }
        try {
            speechLauncher.launch(intent)
        } catch (_: Exception) {
            lastGuardianMessage = "Voice recognizer unavailable on this device—type your question below cleanly."
            if (::tvGuardianReply.isInitialized) tvGuardianReply.text = lastGuardianMessage
        }
    }

    private fun askGuardian(query: String) {
        val clean = query.trim()
        if (clean.isEmpty()) return
        val baseUrl = etApiUrl.text.toString()
        lastGuardianMessage = "WINCH Gemma 4 Guardian is thinking..."
        if (::tvGuardianReply.isInitialized) tvGuardianReply.text = lastGuardianMessage

        thread {
            val reply = WinchApiClient.submitGuardianChat(
                baseUrl = baseUrl,
                message = clean,
                language = selectedLangCode,
                contextJson = lastContextJson
            )
            runOnUiThread {
                val checklistStr = if (reply.actionChecklist.isNotEmpty()) {
                    "\n\nSteps:\n• " + reply.actionChecklist.joinToString("\n• ")
                } else ""
                lastGuardianMessage = "${reply.reply}$checklistStr\n\n[${reply.modelUsed}]"
                lastFollowups = reply.followUpQuestions
                if (::tvGuardianReply.isInitialized) tvGuardianReply.text = lastGuardianMessage
                renderFollowupChips()
            }
        }
    }

    private fun speakOut(text: String, localeTag: String) {
        if (!ttsReady) return
        val locale = Locale.forLanguageTag(localeTag)
        tts?.language = locale
        tts?.speak(text.take(280), TextToSpeech.QUEUE_FLUSH, null, "winch_tts")
    }

    private fun sakuraContainerCard(): LinearLayout {
        val p = palette()
        val pad = SakuraThemeHelper.dp(this, 16)
        return LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = SakuraThemeHelper.roundedCard(this@MainActivity, p.card, p.border, 20)
            setPadding(pad, pad, pad, pad)
        }
    }

    private fun spacer(dpHeight: Int): View = View(this).apply {
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            SakuraThemeHelper.dp(this@MainActivity, dpHeight)
        )
    }

    private fun detachFromParent(view: View) {
        (view.parent as? android.view.ViewGroup)?.removeView(view)
    }

    private enum class TabId(val label: String) {
        HOME("Home"),
        PAY("Pay"),
        GUARDIAN("Guardian"),
        SETTINGS("Settings")
    }

    companion object {
        private const val SENSOR_POLL_MS = 1500L
        private const val DEFAULT_BACKEND_URL = "http://10.0.2.2:8080"

        private val INDIA_LANGUAGES = listOf(
            Triple("en", "EN", "en-IN"),
            Triple("hi", "हिंदी", "hi-IN"),
            Triple("ta", "தமிழ்", "ta-IN"),
            Triple("te", "తెలుగు", "te-IN"),
            Triple("kn", "ಕನ್ನಡ", "kn-IN"),
            Triple("ml", "മലയാളം", "ml-IN"),
            Triple("mr", "मराठी", "mr-IN"),
            Triple("bn", "বাংলা", "bn-IN")
        )
    }
}
