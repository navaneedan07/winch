package com.example.calllang

/** Takes 16 kHz mono PCM, returns an ISO code like "en", "hi", "ta", or null if unsure. */
interface LanguageDetector {
    fun detect(pcm: ShortArray, length: Int): String?
}

/** Placeholder until on-device Whisper (whisper.cpp via JNI) is wired in at stage 2. */
class WhisperLanguageDetector : LanguageDetector {
    override fun detect(pcm: ShortArray, length: Int): String? = null
}
