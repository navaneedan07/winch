# City Buildathon feasibility and jury plan

## Decision for 20–21 November

Proceed with one proposition. **An issuing bank can use WINCH to pause a suspicious transfer, explain its decision in the customer's language and let a routine payment through during the same call.** Aster Bank demonstrates what a partner's customer would see. The product to sell is the embedded integration, decision service and fraud-team console.

The most consequential open questions are whether the physical handset reliably observes the call, how much Google AI contributes beyond the bank's rules, and how readily a second host could integrate WINCH. Winning depends on the other entries and the jury. The team can control the quality of its evidence.

The organiser lists 20–21 November for the City Buildathon, with design and mentoring on day one and a working product presented to technical and non-technical jurors on day two. Its FAQ lists founder profile, product potential, market viability, architecture and Google AI/cloud use for shortlisting. Use those as preparation themes. Numerical City jury weights and the team's actual presentation slot still need confirmation at kickoff. Declare existing work and confirm the event's rules for pre-existing prototypes. [Official programme and FAQ](https://startupbuildathon.com/)

## What the evidence supports today

| Jury question | Evidence available | Work that would change the answer |
|---|---|---|
| Does it work for a customer? | Installable Android host, receipts, persistent demo balance, English, Tamil and Hindi. Emulator tests exercised warning, hold, cancellation and ordinary payment. | On the competition handset, have someone outside the team cancel the held payment and explain whether money moved. Then let them complete a routine payment unaided. |
| Can it observe a real call? | Android integration and caller-screening role exist. The documented version 1.2 physical-device incoming-ring retest is open. A ring, caller ID and an answered call are three different observations. | Capture a fresh ring timestamp and an **Active** reading on the receipt's underlying decision during an answered cellular call. Repeat after hang-up. A ring timestamp alone cannot pass this check. |
| Is it a bank plugin? | The sample host, scoring code and relay demonstrate the boundary. Distribution as a production SDK and integration with an independent issuer still need proof. | Build a minimal second host or integration harness. It supplies a payment attempt and device evidence to the same adapter and receives a recommendation with the same schema. Keep account balances and authorisation inside the host. Show the integration diff and the matching decision ID. Label a harness as a harness. |
| What does Google AI do? | Local Gemma 3 inference was exercised on fixtures. Policy records the model band and applies bounded points. Gemini Flash summaries have a fallback. The existing record does not establish a successful live-key Flash run. | Measure inference time and behaviour against rules alone. Produce one validated multilingual analyst explanation using the approved Google project, or demonstrate the verified Gemma path with the actual source label. |
| Who buys it? | Two individual banking perspectives in the deck and a defined issuing-bank buyer. Accuracy, avoided losses and willingness to pay remain unmeasured. | Ask a fraud lead what new alert they would investigate, which data they can supply before authorisation, and their daily review capacity. With permission, show a dated answer and the product decision it changed. |

## Google AI proof the technical jury can inspect

I checked the current policy across **12 combinations** of call state (active, idle, unknown), payee (saved, new), and amount (₹500, ₹48,000). For each, I compared rules alone with supplied low, medium and high model bands. These were offline policy checks, independent of handset and model inference.

| Payment | Rules alone | Effect of the supplied model band |
|---|---|---|
| Active call, new payee, ₹48,000 | Hold | All three bands still hold. |
| Same call, saved payee, ₹500 | Allow | All three bands still allow. |
| Idle or unknown call state, new payee, ₹500 | Allow | A high band changes the recommendation to warn. Low and medium still allow. |

The headline demonstration proves the bank policy works. **It cannot establish that Gemma detected something the rules missed.** The only changes in this matrix occur when high bands add friction to small, new-payee transfers. Whether those warnings help customers is an empirical question. Do not hard-code a high band for the stage.

1. **Atchaya** prepares a small evaluation pack before looking at model outputs. Include the 12 combinations, a legitimate large transfer, an unavailable signal, and a late-changing call. Keep policy expectations separate from any independently supported fraud label. Different caller intentions can produce identical observed features.
2. **Ashwin** runs the installed Gemma model on the same inputs, saves its actual bands, the no-model policy, final policy, fallback reason and elapsed time. Print the model tag and prompt version. Repeat the headline pair after warm-up and once with the service disconnected. Report counts and observed latency ranges with sample size. A tiny fixture set cannot estimate bank-wide accuracy.
3. **Hitesh** asks bilingual reviewers to inspect held, cancelled and paid explanations in Tamil and Hindi. A generated summary passes only if amount status, reason and next action agree with bank evidence. Use fixed reviewed customer text if the summary fails. Keep keys on the laptop and use synthetic cases for a cloud demonstration.
4. **Navaneedan** shows one complete decision on the console. Point to signal source, model actually used, bounded model contribution, final bank action and customer outcome. If rules and Gemma agree on every observed case, report the agreement. Demonstrate explanation quality or local inference as the delivered AI capability and present detection lift as a pilot question.

## Choosing what to demonstrate

Select the most advanced verified integration available at presentation time. Prefer a second host, live phone evidence, an actual Google model result, and a customer-to-analyst case trail. Show pending partner feeds in the coverage register. The [full product roadmap](full-product-roadmap.md) owns development priorities and acceptance milestones.

## Three-minute jury sequence

| Time | Show | Say or ask |
|---|---|---|
| 0:00–0:20 | A teammate calls a real handset. The customer answers and opens the host app. | “The person paying is authenticated. The question is whether someone is pressuring them to pay.” |
| 0:20–0:55 | Review ₹48,000 to a new recipient, show the hold, cancel and return to the balance. | “WINCH supplied these reasons. The host bank held the transfer. How much left the account?” Give the judge time to read the status. |
| 0:55–1:25 | Keep the call connected and hand the judge the phone. Ask them to pay ₹500 to Meera. Show the receipt in their preferred supported language. | “The same customer is still on the same call. Here is what changes for a familiar recipient and routine amount.” |
| 1:25–2:10 | Open the matching references in the bank console. Show the actual Gemma result, fallback if applicable, and rules-only comparison. | “The analyst can see the evidence available before authorisation and what the customer did afterward.” |
| 2:10–2:35 | Show the adapter contract or second-host harness alongside the 13-signal coverage table. | “Aster is our reference host. This is the part a bank integrates, and these feeds need its permission and engineering support.” |
| 2:35–3:00 | Closing slide with buyer, pilot and one measurable question. | “We want one issuing bank to replay confirmed cases. At the alert volume its analysts can handle, how many cases could WINCH identify earlier than its current controls?” |

## Hard questions and release decision

* **“Can you hear the scam?”** Show the actual payload. It includes permitted call metadata and payment context. Calls with identical observed signals can have different intent. Only an authorised investigation can label the outcome.
* **“Will this work in every UPI app?”** Walk through one participating host and one unintegrated third-party app. The latter has bank-side evidence only and cannot show an injected WINCH screen. Name the integration owner required for each channel.
* **“Why would a bank buy another alert?”** Compare timely incremental cases with its present early-warning system at the same analyst capacity. Count legitimate interruptions, abandoned genuine payments and support load alongside cases found.
* **“What if AI, the handset signal or the network fails?”** Demonstrate unknown state, a model timeout and the documented bank fallback. Show that a retry preserves one debit. A cloud explanation can arrive after the bank decision.
* **“Is it compliant?”** Show the data-flow and retention proposal, permissions and access boundary. Ask the partner to validate legal basis, hosting, outsourcing, audit and retention before processing its data. Make a compliance claim only after the relevant assessment.

**Go live** when an independent tester can complete both payments, the real source of the call signal is visible, the phone and laptop agree on reference and outcome, and the speaker can identify the model that actually ran. **Use a disclosed fallback** if one component fails. With USB down, show the on-device decision history. With call state unknown, show the genuine unknown-state result. With Flash unavailable, use the labelled local summary. Use recorded footage only for features visible in that recording. The existing language walkthrough can support the UI demonstration. A real-call claim needs its own verified evidence.
