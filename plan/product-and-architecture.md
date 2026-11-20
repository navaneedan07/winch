# Product and architecture

For the partner SDK contract, customer and administrator interfaces, and implementation tests for all 13 signals, see the [embedded WINCH specification](embedded-winch.md). The [AI and governance plan](google-ai-privacy-and-telephony.md) defines model responsibilities, three-party call options and pilot approvals.

## Product boundary

WINCH scores a payment before the issuing bank authorises it. WINCH returns a recommendation and reason codes. The bank's own system decides whether to allow, ask for verification, hold, or decline. WINCH does not connect to UPI rails or NPCI's switch.

The proposed bank-app SDK may collect permission-based call state and device risk indicators. The bank supplies payment and account events such as new beneficiary, amount, device registration, limit change, and OTP timing where available. A separate, opt-in speech prototype can analyse provider-supplied call windows; ordinary Android apps do not gain direct cellular-call audio capture. The speech extension is not yet part of the approved production SDK. Unknown or unavailable signals remain unknown.

The app channel matters. A bank's own app can display a WINCH warning. For payments initiated in another UPI app, the issuing bank can use bank-side signals at authorisation and may send an out-of-band alert. The bank cannot inject a prompt into another provider's app through this design.

## Four modules

1. **Customer banking interface.** The fictional Aster Bank account supports choosing saved beneficiaries or entering a UPI ID, entering an amount and note, reviewing details, and receiving a receipt. Transaction history and demo funds persist locally. A presenter sets up the scenario through ordinary payment inputs. The customer app displays WINCH only when a decision needs attention.
2. **Intelligent risk detection.** Combine observed cellular call state, any available caller risk indicator, recipient age, amount relative to the customer's normal activity, recent risky actions, and bank events. Return a score, reason codes, signal source, and missing-signal markers. Evaluate against legitimate payments that resemble fraud as well as confirmed fraud cases.
3. **Real-time intervention.** A bank policy maps the recommendation to allow, contextual verification, a cooling-off hold, or decline. The customer must always understand whether money moved. A held or cancelled payment does not debit the ledger. A genuine payment has a clear path to resolution under bank policy.
4. **Guided recovery and bank review.** Ask a short question about what happened, show the next protective action in the customer's language, and create a case with transaction reference and evidence. Analysts review the same case and label fraud or false positive. Later integration should feed those outcomes into the bank's existing early-warning and case workflow.

## Demo risk policy

The baseline adds 20 points for an active cellular call, 30 for a new recipient, and 45 for an amount at least five times the fictional account's ₹1,500 typical payment. Gemma 3 can assess the three observed categories through the paired laptop. A medium band adds 5 points and a high band adds 10 when the baseline is at least 30. This limits the model's influence. A score below 40 allows the payment, 40 or more warns, and a score of at least 85 with an active call holds. The score is a rule total, not a fraud probability.

| Scenario | Expected result |
| --- | --- |
| ₹500 to a saved recipient during a call | Allow |
| ₹8,000 to a saved recipient | Warn and require confirmation |
| ₹48,000 to a new recipient during a call | Hold and keep balance unchanged |
| Risk reported after a payment | Open recovery, evidence, and analyst review |

The caller-ID view reports a real Android ring and any caller identity verification Android supplies. It can mark a number reported earlier on that device. A ring or an unfamiliar caller does not establish that the caller is a scammer. Caller-ID delivery depends on Android permissions, contact status, carrier, and handset support.

## Google AI and deployment

Gemma 3 runs locally on the laptop through Ollama for the buildathon. Its result is visible in the case record, with a rule-based fallback. Gemini Flash can produce a short analyst summary from decision facts if a project API key and model access are configured. The key stays on the laptop. Gemini Live voice triage is a possible later opt-in recovery feature and is never part of detection.

For a bank pilot, assess whether the scorer can run inside bank infrastructure or an approved Indian cloud environment. The handover proposes Cloud Run, Pub/Sub, Cloud SQL, BigQuery, Vertex AI, and private Gemma deployment. These are architecture options to validate with a bank, not deployed components of this demo. Record model versions, rule versions, signal availability, timing, the bank's action, and analyst outcome for audit.

The proposed integration pieces are a mobile signal SDK, a real-time feed of bank events, a scoring and decision API, and a connection to the existing fraud case queue. Agree on latency, behaviour during outages, permissions, retention, access controls, and final bank authority before a live pilot.
