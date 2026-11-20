package com.winch.companion

import android.content.Context
import android.hardware.display.DisplayManager
import android.media.AudioManager
import android.view.Display

/**
 * Snapshot of privacy-preserving device telemetry captured strictly inside the app process.
 */
data class DeviceSignalSnapshot(
    val callState: String,
    val screenShareDetected: Boolean
)

/**
 * Privacy-safe Android contextual signal collectors using standard system managers without
 * microphone recording, SMS inspection, or overlay permissions.
 */
object DeviceContextSensor {

    private val REMOTE_ACCESS_PACKAGES = listOf(
        "com.anydesk.anydeskandroid",
        "com.teamviewer.quicksupport.market",
        "com.teamviewer.teamviewer.market"
    )

    /**
     * Detect whether an active telephony or VoIP audio session is underway via [AudioManager].
     */
    fun detectCallState(context: Context): String {
        val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        return when (audioManager.mode) {
            AudioManager.MODE_IN_CALL -> "ACTIVE"
            AudioManager.MODE_IN_COMMUNICATION -> "ACTIVE"
            AudioManager.MODE_NORMAL, AudioManager.MODE_RINGTONE -> "INACTIVE"
            else -> "UNKNOWN"
        }
    }

    /**
     * Detect secondary virtual displays (screen casting) or installed remote-control companion tools
     * declared explicitly in AndroidManifest `<queries>`.
     */
    @Suppress("DEPRECATION")
    fun detectScreenShareOrRemoteApp(context: Context): Boolean {
        val displayManager = context.getSystemService(Context.DISPLAY_SERVICE) as DisplayManager
        val hasExtraDisplay = displayManager.displays.any { it.displayId != Display.DEFAULT_DISPLAY }
        val hasRemoteApp = REMOTE_ACCESS_PACKAGES.any { pkg ->
            try {
                context.packageManager.getPackageInfo(pkg, 0)
                true
            } catch (_: Exception) {
                false
            }
        }
        return hasExtraDisplay || hasRemoteApp
    }

    /**
     * Capture a combined snapshot of live call and screen-mirroring indicators.
     */
    fun captureDeviceSnapshot(context: Context): DeviceSignalSnapshot {
        return DeviceSignalSnapshot(
            callState = detectCallState(context),
            screenShareDetected = detectScreenShareOrRemoteApp(context)
        )
    }
}
