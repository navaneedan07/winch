# Product demonstration and acceptance checks

The [full product roadmap](full-product-roadmap.md) defines the build. Use this guide to demonstrate an implemented milestone.

## Outcome

Show one complete payment story on a real Android phone. A customer about to send ₹48,000 to a new recipient during a cellular call sees a bank hold and cancels, leaving the balance unchanged. During the same call, a ₹500 payment to a familiar recipient succeeds. The laptop console shows both transaction references, the observed signals, the recommendation, the bank action, and the audit trail. The app supports English, Tamil, and Hindi.

The customer chooses a recipient and amount. The payment account, balance, beneficiaries, and transfers are fictional. Calls used to test Android call state are real cellular calls placed by the team.

## Scope and acceptance checks

| Part | Buildathon deliverable | Check before the showcase |
| --- | --- | --- |
| Customer banking app | Home, saved or new UPI recipient, amount, review, receipt, history, and demo top-up | A judge can complete a payment and reopen its receipt. Repeated taps produce one debit. The balance persists after restart. |
| Risk assessment | Call state from Android, beneficiary familiarity, amount relative to the fictional account, reason codes, optional Gemma assessment | An active call alone permits an ordinary payment. Unavailable call state remains unknown. The ₹48,000 scenario yields the expected recommendation. |
| Intervention | Allow, verification warning, and bank hold | A held or cancelled transfer never debits the account. The screen says clearly when money has not been sent. |
| Recovery and review | A short customer report, guidance, evidence export, and laptop case view | The same reference links phone and laptop. An analyst can record an outcome. |

## Three-minute showcase

| Time | What the judges see | Point to make |
| --- | --- | --- |
| 0:00–0:20 | A teammate calls the test handset. The customer answers and returns to the bank app. | A scam can happen while a customer uses their genuine bank app. |
| 0:20–1:00 | A ₹48,000 payment to a new recipient is held. The customer cancels and sees an unchanged balance. | The bank can act before this simulated payment completes. |
| 1:00–1:30 | A judge pays ₹500 to a saved recipient during the same call and opens the receipt. | The call alone does not stop an ordinary payment. |
| 1:30–2:15 | The laptop displays both cases, reasons, model source, decision, and customer action. | The fraud team can reconstruct each decision. |
| 2:15–3:00 | One closing slide asks for a shadow-mode design partner. | A bank pilot must measure earlier detection at a manageable false-alert rate. |

The [presenter guide](../showcase/SHOWCASE.md) contains the current installation, USB pairing, model, reset, and recovery steps. Keep a recorded walkthrough available if the physical demo fails.

## Current build status

The repository contains an Android APK build script, a mobile banking interface, a local ledger, rule-based scoring, a Gemma 3 connection through the laptop relay, a case console, recovery screens, and English, Tamil, and Hindi copy. The APK was installed on a CPH2381 handset. Android phone-state permission and the caller-screening role were granted there. A ₹50,000 simulated credit was confirmed on that handset. Emulator rehearsals covered the ordinary payment, hold and cancellation, verification warning, persistence, Tamil payment, and Hindi history.

Live incoming-call recognition on the physical handset still needs a completed, observed retest after the version 1.2 fix. The Gemini summary path is optional and has not been verified with a live project key. This demo has no real bank transaction data or measured fraud accuracy.
