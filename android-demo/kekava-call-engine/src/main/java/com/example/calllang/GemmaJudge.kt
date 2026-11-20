package com.example.calllang

import android.content.Context
import android.util.Log
import com.google.mediapipe.tasks.genai.llminference.LlmInference
import java.io.File

/** On-device Gemma that reads recent call speech and says SCAM / SUSPICIOUS / SAFE. Nothing leaves the phone. */
class GemmaJudge private constructor(private val llm: LlmInference) {
    class Result(val verdict: ScamDetector.Verdict, val reason: String)

    fun judge(callText: String): Result {
        val prompt = "<start_of_turn>user\n" +
            "You check phone calls for scams (common in India: fake bank or KYC calls, OTP theft, digital arrest threats by fake police or CBI, " +
            "remote-access apps like AnyDesk, lottery or refund bait). Below is noisy speech-to-text of what the caller said. " +
            "It may mix English, Hindi, Tamil or Telugu.\n" +
            "Reply in exactly two lines:\nVERDICT: SCAM or SUSPICIOUS or SAFE\nREASON: one short sentence.\n\n" +
            "Call text:\n$callText<end_of_turn>\n<start_of_turn>model\n"
        val out = llm.generateResponse(prompt).uppercase()
        val v = when {
            "SUSPICIOUS" in out.substringBefore("REASON") -> ScamDetector.Verdict.SUSPICIOUS
            "SCAM" in out.substringBefore("REASON") && "NOT" !in out.substringBefore("REASON") -> ScamDetector.Verdict.SCAM
            else -> ScamDetector.Verdict.CLEAR
        }
        val reason = out.substringAfter("REASON:", "").trim().lowercase().replaceFirstChar { it.uppercase() }
        return Result(v, reason)
    }

    fun close() = llm.close()

    companion object {
        fun modelFile(ctx: Context) = File(File(ctx.filesDir, "gemma"), "gemma3-1b-it-int4.task")

        fun load(ctx: Context): GemmaJudge? {
            val f = modelFile(ctx)
            if (!f.exists()) return null
            return try {
                GemmaJudge(LlmInference.createFromOptions(ctx,
                    LlmInference.LlmInferenceOptions.builder().setModelPath(f.path).setMaxTokens(1024).build()))
            } catch (e: Throwable) { Log.e("Kekava", "Gemma load failed", e); null }
        }
    }
}
