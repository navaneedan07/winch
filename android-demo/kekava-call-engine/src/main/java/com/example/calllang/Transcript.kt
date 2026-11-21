package com.example.calllang

import android.os.Handler
import android.os.Looper
import java.util.concurrent.CopyOnWriteArrayList

/** In-memory live transcript (RAM-only). Never written to disk and never sent off-device. */
object Transcript {
    private const val MAX_LINES = 12
    private val main = Handler(Looper.getMainLooper())
    private val lines = mutableListOf<String>()
    private var partial = ""
    private val listeners = CopyOnWriteArrayList<() -> Unit>()
    var onChange: (() -> Unit)? = null

    fun addListener(l: () -> Unit) {
        if (!listeners.contains(l)) listeners.add(l)
    }

    fun removeListener(l: () -> Unit) {
        listeners.remove(l)
    }

    private fun notifyChanged() {
        main.post {
            onChange?.invoke()
            listeners.forEach { it() }
        }
    }

    @Synchronized
    fun clear() {
        lines.clear()
        partial = ""
        notifyChanged()
    }

    @Synchronized
    fun add(text: String) {
        val clean = text.trim()
        if (clean.isEmpty()) return
        lines.add(clean)
        while (lines.size > MAX_LINES) lines.removeAt(0)
        partial = ""
        notifyChanged()
    }

    @Synchronized
    fun setPartial(text: String) {
        partial = text.trim()
        notifyChanged()
    }

    @Synchronized
    fun hasContent(): Boolean = lines.isNotEmpty() || partial.isNotEmpty()

    @Synchronized
    fun text(): String {
        val parts = lines.toMutableList()
        if (partial.isNotEmpty()) parts.add("$partial …")
        return parts.joinToString("\n")
    }
}
