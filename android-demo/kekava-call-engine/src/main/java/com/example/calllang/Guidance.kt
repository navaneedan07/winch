package com.example.calllang

/**
 * Live guidance for the customer while a call is on, and for 30 minutes after a risky one.
 * Built only from Kekava's flags (which signs were heard), never from call text. Shown on screen and in the
 * notification only. It is never spoken aloud, because the caller could hear it on speaker.
 */
object Guidance {
    enum class Level { CALM, CAUTION, DANGER }
    class Card(val level: Level, val headline: String, val steps: List<String>, val canCallHelpline: Boolean)

    private val tips = listOf(
        "Asks for OTP" to "Do NOT read out any OTP or code. No bank, police or company ever needs it from you.",
        "Asks for PIN" to "Never share your PIN, CVV or password with anyone, on a call or in a message.",
        "Asks for card, account" to "Do not give card, account, Aadhaar or PAN numbers on a call.",
        "Asks to install remote" to "Do NOT install AnyDesk, TeamViewer or any app they name, and do not share your screen.",
        "Threatens arrest" to "There is no \"digital arrest\" in India. Hang up.",
        "Claims to be police" to "Real police, CBI or customs never settle a case or take money over a call. Hang up and call the official number yourself.",
        "Asks to send / transfer" to "Do not move money to a \"safe account\". No bank or police ever asks for this.",
        "Demands secrecy" to "Anyone who says to keep a call secret is a scammer. Tell a family member right now.",
        "Pushes KYC" to "Banks do not update KYC over the phone. Use the bank's official app or visit the branch.",
        "Creates urgency" to "Scammers rush you. Slow down. You can hang up at any time.",
        "Prize, lottery" to "You have not won anything. Prize and refund calls are a common trap.",
    )
    private const val BASELINE = "Never share an OTP, PIN or password on a call."

    private fun tipFor(reason: String) = tips.firstOrNull { reason.startsWith(it.first) }?.second

    /** The card to show right now, or null when there is nothing worth showing. */
    fun now(): Card? {
        val v = CallRisk.verdict
        val reasons = CallRisk.reasons
        val newestFirst = reasons.asReversed().mapNotNull { tipFor(it) }.distinct()

        if (CallRisk.callActive) {
            return when {
                v == ScamDetector.Verdict.SCAM -> Card(Level.DANGER, "This looks like a scam. Hang up now.",
                    listOf("Hang up. You do not have to be polite or explain.") + newestFirst.take(3) +
                        "Any payment you start now will be suspended or frozen by your bank.", false)
                v == ScamDetector.Verdict.SUSPICIOUS -> Card(Level.CAUTION, "Be careful. This call has scam signs.",
                    newestFirst.take(3) + BASELINE + "If you feel pressured, hang up.", false)
                !CallRisk.listening && !CallRisk.everRan -> Card(Level.CALM, "Kekava is not checking this call.",
                    listOf(BASELINE, "Turn on speaker and start the check if you want Kekava to listen."), false)
                !CallRisk.listening -> Card(Level.CALM, "Kekava listening is stopped.",
                    listOf(BASELINE, "Open Kekava Call Engine and tap Start if you want to resume."), false)
                !CallRisk.heard -> Card(Level.CALM, "Kekava is listening — waiting for speech.",
                    listOf("Put the call on speaker so Kekava can hear clearly.", BASELINE), false)
                else -> Card(Level.CALM, "Kekava is watching this call. No scam signs so far.",
                    listOf(BASELINE, "If anything feels wrong, hang up and call back on an official number."), false)
            }
        }
        if (!CallRisk.inWindow()) return null
        return when (v) {
            ScamDetector.Verdict.SCAM -> Card(Level.DANGER, "That call looked like a scam.", buildList {
                add("Do not send money or share any code, even if they call back.")
                add("Call 1930 (national cyber crime helpline) now, and report at cybercrime.gov.in.")
                add("Call your bank on the number on your card. Block your card if you shared card details.")
                if (reasons.any { it.startsWith("Asks to install remote") }) add("If you installed AnyDesk or TeamViewer, uninstall it now.")
                if (newestFirst.isNotEmpty()) add(newestFirst.first())
            }, true)
            ScamDetector.Verdict.SUSPICIOUS -> Card(Level.CAUTION, "That call had scam signs.",
                listOf("Do not act on anything they asked.", "If you are unsure, call your bank on the number on your card.",
                    "You can report suspicious numbers at cybercrime.gov.in or on 1930."), true)
            else -> null
        }
    }
}
