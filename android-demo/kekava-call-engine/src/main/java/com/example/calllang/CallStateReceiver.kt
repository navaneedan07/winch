package com.example.calllang

import android.content.*
import android.telephony.TelephonyManager

class CallStateReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        CallRisk.attach(ctx)
        when (intent.getStringExtra(TelephonyManager.EXTRA_STATE)) {
            TelephonyManager.EXTRA_STATE_OFFHOOK -> {
                if (Settings.callState(ctx) || Settings.optedIn(ctx)) CallRisk.setCall(true)
                if (Settings.optedIn(ctx)) {
                    // Auto-start only with the customer's standing consent. If Android refuses a microphone service
                    // started from the background, ask for consent during the call instead (one tap).
                    val started = Settings.autoStart(ctx) && try {
                        ctx.startForegroundService(Intent(ctx, CaptureService::class.java)); true
                    } catch (e: Exception) { false }
                    if (!started) Notifier.speakerPrompt(ctx)
                }
            }
            TelephonyManager.EXTRA_STATE_IDLE -> {
                CallRisk.setCall(false)
                ctx.stopService(Intent(ctx, CaptureService::class.java))
                CallRisk.noteStopped("Call ended")
                Transcript.clear()
                Notifier.cancel(ctx, 11)
            }
        }
    }
}
