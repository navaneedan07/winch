package com.example.calllang

import android.app.*
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat

object Notifier {
    private const val CH = "alerts"

    private fun nm(ctx: Context): NotificationManager {
        val m = ctx.getSystemService(NotificationManager::class.java)
        m.createNotificationChannel(NotificationChannel(CH, "Scam alerts", NotificationManager.IMPORTANCE_HIGH))
        return m
    }

    private fun builder(ctx: Context, title: String, text: String) =
        NotificationCompat.Builder(ctx, CH)
            .setSmallIcon(android.R.drawable.ic_dialog_alert)
            .setContentTitle(title).setContentText(text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(text))
            .setPriority(NotificationCompat.PRIORITY_HIGH).setAutoCancel(true)

    /** Shown when any call is answered (test mode). Tapping the action starts the check, so it is the user's choice. */
    fun speakerPrompt(ctx: Context) {
        val start = PendingIntent.getForegroundService(ctx, 0, Intent(ctx, CaptureService::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        nm(ctx).notify(11, builder(ctx, "Call check",
            "Turn on speaker, then tap Start check. Kekava listens on your phone and keeps no recording.")
            .addAction(0, "Start check", start).build())
    }

    fun cantHear(ctx: Context) =
        nm(ctx).notify(12, builder(ctx, "Can't hear the caller",
            "Switch to speaker. If it still fails, this phone may block the mic during calls.").build())

    fun verdict(ctx: Context, scam: Boolean, reasons: List<String>) =
        nm(ctx).notify(13, builder(ctx, if (scam) "LIKELY SCAM CALL" else "Suspicious call",
            (if (scam) "Hang up. Never share OTPs, PINs or passwords.\n" else "Be careful.\n") +
                reasons.joinToString("\n") { "• $it" }).build())

    fun frozen(ctx: Context, amount: Int) =
        nm(ctx).notify(14, builder(ctx, "Payment frozen",
            "Your bank froze a payment of ₹$amount because of risk signs on your call. Hang up and do not share any codes.").build())

    fun cancel(ctx: Context, id: Int) {
        ctx.getSystemService(NotificationManager::class.java).cancel(id)
    }

    fun cancelTransient(ctx: Context) {
        val m = ctx.getSystemService(NotificationManager::class.java)
        m.cancel(1)
        m.cancel(11)
        m.cancel(12)
    }
}
