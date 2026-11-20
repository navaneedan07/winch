package com.winch.companion

import android.Manifest
import android.app.Activity
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import androidx.appcompat.app.AlertDialog
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

/**
 * Notification provisioning, cooling-off alert dialogs, and 1-tap verified 1930 / cybercrime.gov.in
 * escalation helpers triggered on MEDIUM/HIGH verdicts without extra risky permissions.
 */
object ProtectionAlertHelper {

    const val WINCH_ALERT_CHANNEL_ID = "WINCH_ALERTS"
    private const val ALERT_NOTIFICATION_ID = 1930

    fun ensureAlertChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                WINCH_ALERT_CHANNEL_ID,
                "WINCH Fraud Alerts",
                NotificationManager.IMPORTANCE_HIGH
            )
            val notificationManager =
                context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            notificationManager.createNotificationChannel(channel)
        }
    }

    fun requestNotificationPermissionIfNeeded(activity: Activity, requestCode: Int = 101) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val permissionStatus =
                ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS)
            if (permissionStatus != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(
                    activity,
                    arrayOf(Manifest.permission.POST_NOTIFICATIONS),
                    requestCode
                )
            }
        }
    }

    fun showHeadsUpPauseNotification(context: Context, riskScore: Int, transactionId: String) {
        val notificationManager =
            context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val notification = NotificationCompat.Builder(context, WINCH_ALERT_CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_dialog_alert)
            .setContentTitle("WINCH Bank Pause (Simulated)")
            .setContentText(
                "High-risk signal on $transactionId (Index $riskScore). Hang up before sharing OTP or UPI PIN."
            )
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .build()
        notificationManager.notify(ALERT_NOTIFICATION_ID, notification)
    }

    fun openDial1930(context: Context) {
        val dialIntent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:1930"))
        context.startActivity(dialIntent)
    }

    fun openCybercrimePortal(context: Context) {
        val webIntent = Intent(Intent.ACTION_VIEW, Uri.parse("https://cybercrime.gov.in"))
        context.startActivity(webIntent)
    }

    fun showPauseSafetyDialog(
        context: Context,
        riskScore: Int,
        reasons: List<String>,
        onOpenGuardian: () -> Unit
    ) {
        val joinedReasons = if (reasons.isNotEmpty()) reasons.joinToString("\n• ", prefix = "• ") else "• Contextual coercion signal"
        AlertDialog.Builder(context)
            .setTitle("Payment Paused Safely — WINCH Shield")
            .setMessage(
                "Risk Index: $riskScore/100\n\nTriggered Signals:\n$joinedReasons\n\n" +
                    "Take a slow breath—your money has NOT left.\nReal CBI, Police, RBI, or banks never conduct video arrests or ask for verification transfers on calls."
            )
            .setPositiveButton("Talk to Gemma 4") { _, _ -> onOpenGuardian() }
            .setNeutralButton("Dial 1930") { _, _ -> openDial1930(context) }
            .setNegativeButton("Close", null)
            .show()
    }
}
