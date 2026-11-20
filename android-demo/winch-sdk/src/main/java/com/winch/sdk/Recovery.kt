package com.winch.sdk

import android.content.Context

/** Card and UPI block state after a scam (simulated bank side). Persisted so it survives restarts. */
object Recovery {
    private fun p(ctx: Context) = ctx.getSharedPreferences("winch_recovery", Context.MODE_PRIVATE)
    fun cardBlocked(ctx: Context) = p(ctx).getBoolean("card", false)
    fun upiBlocked(ctx: Context) = p(ctx).getBoolean("upi", false)
    fun setCard(ctx: Context, v: Boolean) = p(ctx).edit().putBoolean("card", v).apply()
    fun setUpi(ctx: Context, v: Boolean) = p(ctx).edit().putBoolean("upi", v).apply()
}
