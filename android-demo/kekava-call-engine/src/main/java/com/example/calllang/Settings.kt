package com.example.calllang

import android.content.Context

/** The customer's consents and local settings. Nothing about callers is stored here. */
object Settings {
    private fun p(ctx: Context) = ctx.getSharedPreferences("settings", Context.MODE_PRIVATE)
    private fun get(ctx: Context, k: String) = p(ctx).getBoolean(k, false)
    private fun put(ctx: Context, k: String, v: Boolean) = p(ctx).edit().putBoolean(k, v).apply()

    /** Consent: Kekava may check calls I answer. */
    fun optedIn(ctx: Context) = get(ctx, "opted_in")
    fun setOptedIn(ctx: Context, v: Boolean) = put(ctx, "opted_in", v)
    /** Consent: the app may read call state (active or not) while I use it. */
    fun callState(ctx: Context) = get(ctx, "call_state")
    fun setCallState(ctx: Context, v: Boolean) = put(ctx, "call_state", v)
    /** Consent: share call risk flags (no audio, no text) with my bank's risk team. */
    fun shareFlags(ctx: Context) = get(ctx, "share_flags")
    fun setShareFlags(ctx: Context, v: Boolean) = put(ctx, "share_flags", v)
    /** Consent: start Kekava's mic by itself when I answer a call. Off means I am asked during each call. */
    fun autoStart(ctx: Context) = get(ctx, "auto_start")
    fun setAutoStart(ctx: Context, v: Boolean) = put(ctx, "auto_start", v)
    fun setupDone(ctx: Context) = get(ctx, "setup_done")
    fun setSetupDone(ctx: Context) = put(ctx, "setup_done", true)

    fun lang(ctx: Context) = p(ctx).getString("lang", "en-IN") ?: "en-IN"
    fun setLang(ctx: Context, v: String) = p(ctx).edit().putString("lang", v).apply()
    /** Bank risk backend address. Defaults to live GCP Cloud Run API; editable in Demo Bank Settings. */
    fun backend(ctx: Context) = p(ctx).getString("backend", "https://winch-api-ptpw3k6b6a-el.a.run.app") ?: "https://winch-api-ptpw3k6b6a-el.a.run.app"
    fun setBackend(ctx: Context, v: String) = p(ctx).edit().putString("backend", v.trim().trimEnd('/')).apply()
}
