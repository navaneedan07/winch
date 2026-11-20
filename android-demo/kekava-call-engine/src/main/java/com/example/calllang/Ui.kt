package com.example.calllang

import android.app.Activity
import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

/**
 * One small design system shared by the bank app, the WINCH Shield and the Kekava Call Engine screens, so every
 * screen looks like the same professional product: navy app bar, white cards, restrained colour used only for meaning.
 */
object Ui {
    enum class Tone { NEUTRAL, INFO, SUCCESS, WARNING, DANGER }
    enum class Style { PRIMARY, SECONDARY, DANGER, GHOST }

    // Palette
    val NAVY = Color.parseColor("#0B2A4A")
    val BLUE = Color.parseColor("#1D5FBF")
    val TEAL = Color.parseColor("#0E7C86")
    val BG = Color.parseColor("#F2F4F8")
    val SURFACE = Color.WHITE
    val BORDER = Color.parseColor("#E1E6EE")
    val INK = Color.parseColor("#0F1B2D")
    val MUTED = Color.parseColor("#5B6B82")
    val FAINT = Color.parseColor("#8A97AB")

    fun dp(ctx: Context, n: Int) = (n * ctx.resources.displayMetrics.density).toInt()
    private fun f(ctx: Context, n: Int) = n * ctx.resources.displayMetrics.density

    fun fg(t: Tone) = when (t) {
        Tone.NEUTRAL -> MUTED; Tone.INFO -> Color.parseColor("#175CD3"); Tone.SUCCESS -> Color.parseColor("#067647")
        Tone.WARNING -> Color.parseColor("#B54708"); Tone.DANGER -> Color.parseColor("#B42318")
    }
    fun bgOf(t: Tone) = when (t) {
        Tone.NEUTRAL -> Color.parseColor("#EEF1F6"); Tone.INFO -> Color.parseColor("#E3EFFE"); Tone.SUCCESS -> Color.parseColor("#DDF5E7")
        Tone.WARNING -> Color.parseColor("#FDF0CC"); Tone.DANGER -> Color.parseColor("#FDE3E1")
    }

    private fun rounded(color: Int, radius: Float, stroke: Int? = null, strokeW: Int = 1) = GradientDrawable().apply {
        setColor(color); cornerRadius = radius; if (stroke != null) setStroke(strokeW, stroke)
    }

    /** A rounded box background for custom rows. */
    fun box(ctx: Context, color: Int, radiusDp: Int = 12, stroke: Int? = null): GradientDrawable = rounded(color, f(ctx, radiusDp), stroke)
    fun circle(color: Int) = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(color) }

    // ---------------------------------------------------------------- text
    fun text(ctx: Context, t: CharSequence, size: Float = 14f, color: Int = INK, bold: Boolean = false) = TextView(ctx).apply {
        text = t; textSize = size; setTextColor(color)
        typeface = if (bold) Typeface.create("sans-serif-medium", Typeface.BOLD) else Typeface.create("sans-serif", Typeface.NORMAL)
        setLineSpacing(0f, 1.12f)
    }
    fun title(ctx: Context, t: String) = text(ctx, t, 17f, INK, true)
    fun body(ctx: Context, t: CharSequence) = text(ctx, t, 14f, INK)
    fun caption(ctx: Context, t: CharSequence) = text(ctx, t, 12f, MUTED)
    fun overline(ctx: Context, t: String) = text(ctx, t.uppercase(), 11f, FAINT, true).apply {
        letterSpacing = 0.08f; setPadding(0, dp(ctx, 18), 0, dp(ctx, 6))
    }

    // ---------------------------------------------------------------- containers
    fun vertical(ctx: Context) = LinearLayout(ctx).apply { orientation = LinearLayout.VERTICAL }
    fun horizontal(ctx: Context) = LinearLayout(ctx).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }

    fun gap(ctx: Context, h: Int) = View(ctx).apply { layoutParams = LinearLayout.LayoutParams(1, dp(ctx, h)) }
    fun lp(ctx: Context, top: Int = 0, w: Int = ViewGroup.LayoutParams.MATCH_PARENT) =
        LinearLayout.LayoutParams(w, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(ctx, top) }

    fun card(ctx: Context, pad: Int = 16, top: Int = 10) = vertical(ctx).apply {
        background = rounded(SURFACE, f(ctx, 14), BORDER); elevation = f(ctx, 1)
        setPadding(dp(ctx, pad), dp(ctx, pad), dp(ctx, pad), dp(ctx, pad)); layoutParams = lp(ctx, top)
    }

    /** A coloured message box: used for guidance, verdicts and payment outcomes. */
    fun alert(ctx: Context, tone: Tone, headline: String, lines: List<String> = emptyList(), top: Int = 10) = vertical(ctx).apply {
        background = rounded(bgOf(tone), f(ctx, 14)); setPadding(dp(ctx, 16), dp(ctx, 14), dp(ctx, 16), dp(ctx, 14)); layoutParams = lp(ctx, top)
        addView(text(ctx, headline, 16f, fg(tone), true))
        lines.forEach { addView(text(ctx, "•  $it", 13.5f, INK).apply { setPadding(0, dp(ctx, 5), 0, 0) }) }
    }

    fun gradientCard(ctx: Context, from: Int, to: Int, top: Int = 10) = vertical(ctx).apply {
        background = GradientDrawable(GradientDrawable.Orientation.TL_BR, intArrayOf(from, to)).apply { cornerRadius = f(ctx, 16) }
        elevation = f(ctx, 2); setPadding(dp(ctx, 20), dp(ctx, 18), dp(ctx, 20), dp(ctx, 18)); layoutParams = lp(ctx, top)
    }

    // ---------------------------------------------------------------- chips, buttons, bars
    fun chip(ctx: Context, t: String, tone: Tone = Tone.NEUTRAL) = text(ctx, t, 11.5f, fg(tone), true).apply {
        background = rounded(bgOf(tone), f(ctx, 20)); setPadding(dp(ctx, 10), dp(ctx, 3), dp(ctx, 10), dp(ctx, 3))
    }
    fun chipOnDark(ctx: Context, t: String) = text(ctx, t, 11.5f, Color.WHITE, true).apply {
        background = rounded(Color.parseColor("#33FFFFFF"), f(ctx, 20)); setPadding(dp(ctx, 10), dp(ctx, 3), dp(ctx, 10), dp(ctx, 3))
    }

    fun button(ctx: Context, t: String, style: Style = Style.PRIMARY, top: Int = 8, onClick: () -> Unit) = Button(ctx).apply {
        text = t; isAllCaps = false; textSize = 15f; stateListAnimator = null; elevation = 0f
        typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
        val (bgc, fgc, stroke) = when (style) {
            Style.PRIMARY -> Triple(BLUE, Color.WHITE, null)
            Style.SECONDARY -> Triple(SURFACE, BLUE, BORDER)
            Style.DANGER -> Triple(Color.parseColor("#C0392B"), Color.WHITE, null)
            Style.GHOST -> Triple(Color.TRANSPARENT, MUTED, null)
        }
        setTextColor(fgc); background = rounded(bgc, f(ctx, 12), stroke)
        minHeight = dp(ctx, 48); minimumHeight = dp(ctx, 48)
        layoutParams = lp(ctx, top); setOnClickListener { onClick() }
    }
    fun styleDisabled(b: Button, on: Boolean) { b.isEnabled = on; b.alpha = if (on) 1f else 0.45f }

    /** A thin progress bar for scores and confidence. */
    fun bar(ctx: Context, percent: Int, tone: Tone): View {
        val track = LinearLayout(ctx).apply { background = rounded(Color.parseColor("#E8ECF3"), f(ctx, 4)); layoutParams = lp(ctx, 6).apply { height = dp(ctx, 6) } }
        track.addView(View(ctx).apply {
            background = rounded(fg(tone), f(ctx, 4)); layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, percent.coerceIn(0, 100).toFloat())
        })
        track.addView(View(ctx).apply { layoutParams = LinearLayout.LayoutParams(0, 1, (100 - percent.coerceIn(0, 100)).toFloat()) })
        track.weightSum = 100f
        return track
    }

    fun divider(ctx: Context) = View(ctx).apply { setBackgroundColor(BORDER); layoutParams = lp(ctx, 10).apply { height = 1 } }

    // ---------------------------------------------------------------- screen scaffold
    class Screen(val root: LinearLayout, val content: LinearLayout)

    /** App bar plus a scrolling content column. Pass [onBack] to show a back arrow. */
    fun screen(a: Activity, title: String, subtitle: String? = null, onBack: (() -> Unit)? = null, right: View? = null): Screen {
        a.window.statusBarColor = NAVY
        val root = vertical(a).apply { setBackgroundColor(BG) }
        val bar = horizontal(a).apply {
            setBackgroundColor(NAVY); setPadding(dp(a, 8), dp(a, 14), dp(a, 16), dp(a, 14)); elevation = f(a, 4)
            if (onBack != null) addView(text(a, "‹", 30f, Color.WHITE).apply { setPadding(dp(a, 10), 0, dp(a, 12), dp(a, 4)); setOnClickListener { onBack() } })
            else setPadding(dp(a, 20), dp(a, 14), dp(a, 16), dp(a, 14))
            val col = vertical(a).apply {
                addView(text(a, title, 19f, Color.WHITE, true))
                if (subtitle != null) addView(text(a, subtitle, 12f, Color.parseColor("#B9C7DB")))
            }
            addView(col, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            if (right != null) addView(right)
        }
        val content = vertical(a).apply { setPadding(dp(a, 16), dp(a, 6), dp(a, 16), dp(a, 28)) }
        root.addView(bar, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        root.addView(ScrollView(a).apply { isFillViewport = true; addView(content) },
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        return Screen(root, content)
    }
}
