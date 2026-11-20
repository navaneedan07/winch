package com.example.calllang

/**
 * Rule-based scam analysis of what the caller says. Each signal counts once per call and has a weight;
 * the call's score is the sum. Phrases cover English, Hindi, Tamil and Telugu. Extend freely.
 */
object ScamDetector {
    class Signal(val reason: String, val weight: Int, vararg words: String) {
        // Latin phrases match as whole words on normalised text; native-script phrases match on text with spaces removed
        // (recognisers split native words unpredictably, for example "ओ टी पी" for "ओटीपी").
        private val latin: List<Regex> = words.filter { w -> w.all { it.code < 128 } }
            .map { Regex("\\b${Regex.escape(it.lowercase())}\\b") }
        private val native: List<Regex> = words.filter { w -> !w.all { it.code < 128 } }
            .map { Regex(Regex.escape(it.replace(" ", ""))) }
        fun matches(normalised: String, squashed: String) =
            latin.any { it.containsMatchIn(normalised) } || native.any { it.containsMatchIn(squashed) }
    }

    /** Lower-case, drop punctuation and join spelled-out letters, so "O.T.P", "o-t-p" and "o t p" all become "otp". */
    fun normalise(text: String): String {
        var t = text.lowercase().replace(Regex("[.,;:!?()\"\\-_/]"), " ")
        t = Regex("\\b[a-z](?:\\s+[a-z]\\b)+").replace(t) { it.value.replace(" ", "") }
        return t.replace(Regex("\\s+"), " ").trim()
    }

    val signals = listOf(
        Signal("Asks for OTP / verification code", 4, "otp", "o t p", "oh tp", "oh tee pee", "o tee pee", "oh tea pea", "one time password", "one time pin", "verification code", "security code",
            "ओटीपी", "वन टाइम पासवर्ड", "ஓடிபி", "ஓ.டி.பி", "ఓటీపీ", "ఓ టి పి"),
        Signal("Asks for PIN / CVV / password", 4, "pin", "cvv", "see vee vee", "password", "atm pin", "upi pin", "secret number",
            "पिन", "सीवीवी", "पासवर्ड", "பின்", "கடவுச்சொல்", "పిన్", "పాస్‌వర్డ్", "పాస్వర్డ్"),
        Signal("Asks for card, account or ID numbers", 3, "card number", "account number", "bank account", "aadhaar", "aadhar", "pan card", "pan number",
            "कार्ड नंबर", "खाता नंबर", "आधार", "பான் கார்டு", "ஆதார்", "கார்டு எண்", "கணக்கு எண்", "ఆధార్", "కార్డ్ నంబర్", "ఖాతా నంబర్"),
        Signal("Pushes KYC / account update", 2, "kyc", "kay why see", "update your account", "account will be blocked", "account will be suspended", "account is blocked",
            "केवाईसी", "खाता बंद", "खाता ब्लॉक", "கேஒய்சி", "கணக்கு முடக்க", "కెవైసి", "ఖాతా బ్లాక్"),
        Signal("Asks to install remote-access app", 4, "anydesk", "any desk", "teamviewer", "team viewer", "screen share", "screen sharing", "share your screen", "remote access", "quicksupport", "install this app",
            "एनीडेस्क", "ஏனிடெஸ்க்", "ఎనీడెస్క్"),
        Signal("Claims to be police / CBI / customs", 3, "cbi", "police", "customs", "narcotics", "cyber crime", "income tax department",
            "पुलिस", "सीबीआई", "காவல்", "போலீஸ்", "పోలీస్", "సీబీఐ"),
        Signal("Threatens arrest / digital arrest", 4, "digital arrest", "arrest warrant", "you will be arrested", "legal action",
            "डिजिटल अरेस्ट", "गिरफ्तार", "கைது", "అరెస్ట్"),
        Signal("Creates urgency", 2, "immediately", "right now", "urgent", "within one hour", "last warning", "do not hang up", "stay on the line",
            "तुरंत", "अभी", "फोन मत काटो", "உடனடியாக", "அவசரம்", "వెంటనే", "ఇప్పుడే"),
        Signal("Demands secrecy", 3, "don't tell anyone", "dont tell anyone", "do not tell anyone", "keep this secret", "do not tell your family", "confidential",
            "किसी को मत बताना", "किसी को न बताएं", "யாரிடமும் சொல்ல", "ఎవరికీ చెప్పవద్దు"),
        Signal("Asks to send / transfer money", 3, "send money", "transfer money", "transfer the amount", "pay immediately", "safe account",
            "पैसे भेजो", "पैसे ट्रांसफर", "பணம் அனுப்ப", "డబ్బు పంపండి"),
        Signal("Prize, lottery or refund bait", 2, "lottery", "lucky draw", "you have won", "prize", "gift card", "refund",
            "लॉटरी", "इनाम", "रिफंड", "லாட்டரி", "లాటరీ"),
    )

    enum class Verdict(val label: String) {
        CLEAR("No scam signs yet"), SUSPICIOUS("Suspicious call"), SCAM("LIKELY SCAM")
    }

    fun verdict(score: Int) = when {
        score >= 6 -> Verdict.SCAM
        score >= 3 -> Verdict.SUSPICIOUS
        else -> Verdict.CLEAR
    }

    fun find(text: String): List<Signal> {
        val n = normalise(text)
        val squashed = n.replace(" ", "")
        return signals.filter { it.matches(n, squashed) }
    }
}
