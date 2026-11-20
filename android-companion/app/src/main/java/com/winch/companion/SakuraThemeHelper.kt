package com.winch.companion

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.drawable.GradientDrawable
import android.view.MotionEvent
import android.view.View

/**
 * Sakura Daylight and Midnight color tokens matching the WINCH web experience cleanly.
 */
data class SakuraPalette(
    val canvas: Int,
    val card: Int,
    val subtle: Int,
    val ink: Int,
    val muted: Int,
    val rose: Int,
    val violet: Int,
    val border: Int,
    val emerald: Int,
    val danger: Int,
    val amber: Int
)

/**
 * Reusable Sakura UI geometry builders and subtle 3D card-tilt motion helpers.
 */
object SakuraThemeHelper {

    val DAYLIGHT = SakuraPalette(
        canvas = 0xFFFFF7FA.toInt(),
        card = 0xFFFFFFFF.toInt(),
        subtle = 0xFFFCEEF4.toInt(),
        ink = 0xFF1E1624.toInt(),
        muted = 0xFF67586C.toInt(),
        rose = 0xFFE04F7B.toInt(),
        violet = 0xFF5B28EE.toInt(),
        border = 0x2CE04F7B,
        emerald = 0xFF059669.toInt(),
        danger = 0xFFE11D48.toInt(),
        amber = 0xFFD97706.toInt()
    )

    val MIDNIGHT = SakuraPalette(
        canvas = 0xFF120B18.toInt(),
        card = 0xFF1D1128.toInt(),
        subtle = 0xFF281736.toInt(),
        ink = 0xFFFDF2F8.toInt(),
        muted = 0xFFC4B5CD.toInt(),
        rose = 0xFFF472B6.toInt(),
        violet = 0xFF8B5CF6.toInt(),
        border = 0x3DF472B6,
        emerald = 0xFF34D399.toInt(),
        danger = 0xFFF87171.toInt(),
        amber = 0xFFFBBF24.toInt()
    )

    fun dp(context: Context, value: Int): Int =
        (value * context.resources.displayMetrics.density).toInt()

    fun roundedCard(
        context: Context,
        fillColor: Int,
        strokeColor: Int,
        radiusDp: Int = 20,
        strokeDp: Int = 1
    ): GradientDrawable = GradientDrawable().apply {
        shape = GradientDrawable.RECTANGLE
        cornerRadius = dp(context, radiusDp).toFloat()
        setColor(fillColor)
        setStroke(dp(context, strokeDp).coerceAtLeast(1), strokeColor)
    }

    fun gradientCard(
        context: Context,
        startColor: Int,
        endColor: Int,
        radiusDp: Int = 24
    ): GradientDrawable = GradientDrawable(
        GradientDrawable.Orientation.TL_BR,
        intArrayOf(startColor, endColor)
    ).apply {
        shape = GradientDrawable.RECTANGLE
        cornerRadius = dp(context, radiusDp).toFloat()
    }

    /**
     * Add subtle tactile 3D tilt rotation when a user presses or drags across the featured shield card.
     */
    @SuppressLint("ClickableViewAccessibility")
    fun attach3DTiltTouch(view: View) {
        view.cameraDistance = 6000f * view.resources.displayMetrics.density
        view.setOnTouchListener { v, event ->
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN, MotionEvent.ACTION_MOVE -> {
                    val nx = ((event.x / v.width.coerceAtLeast(1)) - 0.5f) * 2f
                    val ny = ((event.y / v.height.coerceAtLeast(1)) - 0.5f) * 2f
                    v.animate()
                        .rotationY(nx * 7f)
                        .rotationX(-ny * 6f)
                        .scaleX(0.985f)
                        .scaleY(0.985f)
                        .setDuration(70)
                        .start()
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    v.animate()
                        .rotationY(0f)
                        .rotationX(0f)
                        .scaleX(1f)
                        .scaleY(1f)
                        .setDuration(240)
                        .start()
                }
            }
            false
        }
    }
}
