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
import androidx.core.view.WindowCompat

/**
 * The design language shared by the bank app, WINCH Shield and the Kekava Call Engine.
 *
 * Cheque-paper grey, green-black ink, a deep blue-teal for the brand and a gold hairline for selection. Red, amber and
 * green are used only for meaning. Amounts and verdicts are set in a serif so figures read like a ledger. Content sits on
 * flat paper separated by hairlines, not boxed in a card each.
 */
object Ui {
    enum class Tone { NEUTRAL, INFO, SUCCESS, WARNING, DANGER }
    enum class Style { PRIMARY, SECONDARY, DANGER, GHOST }

    val BG = Color.parseColor("#F4F6F5")
    val SURFACE = Color.WHITE
    val BORDER = Color.parseColor("#D9DFDC")
    val RULE_SOFT = Color.parseColor("#E8ECEA")
    val INK = Color.parseColor("#16231F")
    val MUTED = Color.parseColor("#5E6B66")
    val FAINT = Color.parseColor("#93A09A")
    val BRAND = Color.parseColor("#17506E")
    val BRAND_SOFT = Color.parseColor("#E4EDF1")
    val GOLD = Color.parseColor("#B88A2E")

    fun fg(t: Tone) = when (t) {
        Tone.NEUTRAL -> MUTED; Tone.INFO -> BRAND; Tone.SUCCESS -> Color.parseColor("#1E7B52")
        Tone.WARNING -> Color.parseColor("#A8650B"); Tone.DANGER -> Color.parseColor("#B42318")
    }
    fun bgOf(t: Tone) = when (t) {
        Tone.NEUTRAL -> Color.parseColor("#ECF0EE"); Tone.INFO -> BRAND_SOFT; Tone.SUCCESS -> Color.parseColor("#E3F2EA")
        Tone.WARNING -> Color.parseColor("#FBF0DC"); Tone.DANGER -> Color.parseColor("#FBE9E7")
    }

    /** Rupees with Indian digit grouping: 120000 becomes ₹1,20,000. */
    fun inr(n: Int): String {
        val s = Math.abs(n).toString()
        val body = if (s.length <= 3) s else {
            var rest = s.dropLast(3); val parts = ArrayDeque<String>()
            while (rest.length > 2) { parts.addFirst(rest.takeLast(2)); rest = rest.dropLast(2) }
            if (rest.isNotEmpty()) parts.addFirst(rest)
            parts.joinToString(",") + "," + s.takeLast(3)
        }
        return (if (n < 0) "-" else "") + "\u20B9" + body
    }

    fun dp(ctx: Context, n: Int) = (n * ctx.resources.displayMetrics.density).toInt()
    private fun f(ctx: Context, n: Int) = n * ctx.resources.displayMetrics.density

    private fun shape(color: Int, radius: Float, stroke: Int? = null, strokeW: Int = 1) = GradientDrawable().apply {
        setColor(color); cornerRadius = radius; if (stroke != null) setStroke(strokeW, stroke)
    }
    fun box(ctx: Context, color: Int, radiusDp: Int = 6, stroke: Int? = null): GradientDrawable = shape(color, f(ctx, radiusDp), stroke)
    fun circle(color: Int, stroke: Int? = null) = GradientDrawable().apply { setShape(GradientDrawable.OVAL); setColor(color); if (stroke != null) setStroke(2, stroke) }

    // ---------------------------------------------------------------- text
    private val SANS = Typeface.create("sans-serif", Typeface.NORMAL)
    private val SANS_BOLD = Typeface.create("sans-serif-medium", Typeface.BOLD)
    private val SERIF_BOLD = Typeface.create(Typeface.SERIF, Typeface.BOLD)

    fun text(ctx: Context, t: CharSequence, size: Float = 14f, color: Int = INK, bold: Boolean = false) = TextView(ctx).apply {
        text = t; textSize = size; setTextColor(color); typeface = if (bold) SANS_BOLD else SANS; setLineSpacing(0f, 1.15f)
    }
    /** Serif figures: amounts, verdicts and big headlines. */
    fun serif(ctx: Context, t: CharSequence, size: Float, color: Int = INK) = TextView(ctx).apply {
        text = t; textSize = size; setTextColor(color); typeface = SERIF_BOLD; letterSpacing = -0.01f
    }
    fun title(ctx: Context, t: String) = text(ctx, t, 16f, INK, true)
    fun body(ctx: Context, t: CharSequence) = text(ctx, t, 14f, INK)
    fun caption(ctx: Context, t: CharSequence) = text(ctx, t, 12.5f, MUTED)
    /** A section heading in plain sentence case. */
    fun heading(ctx: Context, t: String) = text(ctx, t, 15f, BRAND, true).apply { setPadding(0, dp(ctx, 26), 0, dp(ctx, 8)) }
    /** Coloured bold words, used instead of pills for status. */
    fun word(ctx: Context, t: String, tone: Tone) = text(ctx, t, 13.5f, fg(tone), true)

    // ---------------------------------------------------------------- layout helpers
    fun vertical(ctx: Context) = LinearLayout(ctx).apply { orientation = LinearLayout.VERTICAL }
    fun horizontal(ctx: Context) = LinearLayout(ctx).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
    fun gap(ctx: Context, h: Int) = View(ctx).apply { layoutParams = LinearLayout.LayoutParams(1, dp(ctx, h)) }
    fun lp(ctx: Context, top: Int = 0, w: Int = ViewGroup.LayoutParams.MATCH_PARENT) =
        LinearLayout.LayoutParams(w, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(ctx, top) }
    fun weight(w: Float = 1f) = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, w)

    /** A hairline. */
    fun rule(ctx: Context, top: Int = 0) = View(ctx).apply { setBackgroundColor(RULE_SOFT); layoutParams = lp(ctx, top).apply { height = 1 } }

    /** White paper with a hairline border and square-ish corners. Used sparingly, for a sheet that holds a list. */
    fun sheet(ctx: Context, pad: Int = 16, top: Int = 10) = vertical(ctx).apply {
        background = box(ctx, SURFACE, 4, BORDER); setPadding(dp(ctx, pad), dp(ctx, pad), dp(ctx, pad), dp(ctx, pad)); layoutParams = lp(ctx, top)
    }

    /** A message with a coloured rule on the left: guidance, verdicts and payment outcomes. */
    fun band(ctx: Context, tone: Tone, headline: String, lines: List<String> = emptyList(), top: Int = 12): LinearLayout {
        val outer = LinearLayout(ctx).apply { orientation = LinearLayout.HORIZONTAL; layoutParams = lp(ctx, top); background = box(ctx, bgOf(tone), 2) }
        outer.addView(View(ctx).apply { setBackgroundColor(fg(tone)); layoutParams = LinearLayout.LayoutParams(dp(ctx, 4), ViewGroup.LayoutParams.MATCH_PARENT) })
        val col = vertical(ctx).apply { setPadding(dp(ctx, 16), dp(ctx, 14), dp(ctx, 16), dp(ctx, 14)) }
        col.addView(serif(ctx, headline, 19f, fg(tone)))
        lines.filter { it.isNotBlank() }.forEach { col.addView(text(ctx, it, 14f, INK).apply { setPadding(0, dp(ctx, 6), 0, 0) }) }
        outer.addView(col, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        return outer
    }

    /** A small outlined label, for things like "New payee". */
    fun tag(ctx: Context, t: String, tone: Tone = Tone.NEUTRAL) = text(ctx, t, 11.5f, fg(tone), true).apply {
        background = box(ctx, Color.TRANSPARENT, 3, fg(tone)); setPadding(dp(ctx, 7), dp(ctx, 2), dp(ctx, 7), dp(ctx, 2))
    }

    fun button(ctx: Context, t: String, style: Style = Style.PRIMARY, top: Int = 10, onClick: () -> Unit) = Button(ctx).apply {
        text = t; isAllCaps = false; textSize = 15f; stateListAnimator = null; elevation = 0f; typeface = SANS_BOLD
        val (bgc, fgc, stroke) = when (style) {
            Style.PRIMARY -> Triple(BRAND, Color.WHITE, null)
            Style.SECONDARY -> Triple(Color.TRANSPARENT, BRAND, BRAND)
            Style.DANGER -> Triple(Color.TRANSPARENT, fg(Tone.DANGER), fg(Tone.DANGER))
            Style.GHOST -> Triple(Color.TRANSPARENT, BRAND, null)
        }
        setTextColor(fgc); background = box(ctx, bgc, 6, stroke); minHeight = dp(ctx, 48); minimumHeight = dp(ctx, 48)
        layoutParams = lp(ctx, top); setOnClickListener { onClick() }
    }
    fun styleDisabled(b: Button, on: Boolean) { b.isEnabled = on; b.alpha = if (on) 1f else 0.4f }

    /** Five notches filled in proportion to a 0 to 100 score. */
    fun meter(ctx: Context, score: Int, tone: Tone): LinearLayout {
        val filled = if (score <= 0) 0 else ((score + 19) / 20).coerceIn(1, 5)
        return horizontal(ctx).also { m ->
            for (i in 1..5) m.addView(View(ctx).apply {
                background = box(ctx, if (i <= filled) fg(tone) else RULE_SOFT, 1)
                layoutParams = LinearLayout.LayoutParams(dp(ctx, 7), dp(ctx, 12)).apply { rightMargin = dp(ctx, 3) }
            })
        }
    }

    /** A thin measure line, for confidence. */
    fun line(ctx: Context, percent: Int, tone: Tone, top: Int = 10): View {
        val track = LinearLayout(ctx).apply { setBackgroundColor(RULE_SOFT); layoutParams = lp(ctx, top).apply { height = dp(ctx, 3) }; weightSum = 100f }
        track.addView(View(ctx).apply { setBackgroundColor(fg(tone)); layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, percent.coerceIn(0, 100).toFloat()) })
        track.addView(View(ctx).apply { layoutParams = LinearLayout.LayoutParams(0, 1, (100 - percent.coerceIn(0, 100)).toFloat()) })
        return track
    }

    // ---------------------------------------------------------------- screen scaffold
    class Screen(val root: LinearLayout, val content: LinearLayout)

    /** Paper app bar with a gold hairline, then a scrolling column. Pass [onBack] for a back arrow. */
    fun screen(a: Activity, title: String, subtitle: String? = null, onBack: (() -> Unit)? = null, right: View? = null): Screen {
        a.window.statusBarColor = BG
        WindowCompat.getInsetsController(a.window, a.window.decorView).isAppearanceLightStatusBars = true
        val root = vertical(a).apply { setBackgroundColor(BG) }
        val bar = horizontal(a).apply {
            setPadding(dp(a, if (onBack != null) 6 else 20), dp(a, 12), dp(a, 20), dp(a, 12))
            if (onBack != null) addView(text(a, "‹", 32f, INK).apply { setPadding(dp(a, 12), 0, dp(a, 10), dp(a, 4)); setOnClickListener { onBack() } })
            val col = vertical(a).apply {
                addView(serif(a, title, 22f, INK))
                if (subtitle != null) addView(text(a, subtitle, 12.5f, MUTED))
            }
            addView(col, weight())
            if (right != null) addView(right)
        }
        root.addView(bar, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        root.addView(View(a).apply { setBackgroundColor(GOLD) }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(a, 2)))
        val content = vertical(a).apply { setPadding(dp(a, 20), dp(a, 8), dp(a, 20), dp(a, 32)) }
        root.addView(ScrollView(a).apply { isFillViewport = true; addView(content) }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        return Screen(root, content)
    }
}
