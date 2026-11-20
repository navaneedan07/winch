package com.example.calllang

/** In-memory live transcript, main thread only. Never written to disk. */
object Transcript {
    private val lines = mutableListOf<String>()
    private var partial = ""
    var onChange: (() -> Unit)? = null
    var header = ""
    fun showHeader(h: String) { header = h; onChange?.invoke() }

    fun clear() { lines.clear(); partial = ""; header = ""; onChange?.invoke() }
    fun add(text: String) { lines.add(text); partial = ""; onChange?.invoke() }
    fun setPartial(text: String) { partial = text; onChange?.invoke() }
    fun text(): String = (listOf(header).filter { it.isNotBlank() } + lines + listOfNotNull(partial.ifBlank { null }.let { it?.plus(" …") })).joinToString("\n\n")
}
