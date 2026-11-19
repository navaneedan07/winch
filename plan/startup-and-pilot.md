# Startup and bank pilot

## Buyer and problem to validate

Start with the fraud-risk lead at an issuing bank that has its own mobile app. Include the mobile banking lead and the team responsible for existing early-warning signals. Ask them to reconstruct anonymised scam cases from payment initiation through complaint. Identify what the bank knew before authorisation, what arrived afterward, which signal could have been acted on, and who controls a hold.

The buildathon claim is a working simulation. It does not establish that WINCH detects real fraud or reduces losses. The submission deck describes encouraging feedback from individual banking professionals. Confirm current contacts, formal interview count, and any design-partner commitments before presenting traction externally.

## Commercial milestones

| Milestone | Product work | Commercial evidence |
| --- | --- | --- |
| Days 1–30 | Finish and test the mobile demo. Rehearse four scenarios and test the warning with at least five people, including a less-confident banking-app user. | Hold the first 15 fraud-team interviews. Record accessible signals, action channels, labels, and an initial fraud-domain advisor candidate. |
| Days 31–60 | Replay partner-approved historical cases. Compare WINCH recommendations with the bank's existing alerts on the same transactions. | Seek one design partner with a named sponsor, technical contact, agreed data fields, and procurement route. Three is a stretch target. Review sponsor commitment, data access and procurement evidence together. |
| Days 61–90 | Prepare a silent shadow pilot with an agreed audit record, latency budget, and outage response. | Submit a paid proof-of-concept proposal with price, data terms, success criteria, owners, and a decision date. |

The longer sales funnel proposed in the handover is 100 institutions approached, about 30 conversations, 10 design partners, and 3 paid shadow pilots. Treat those counts as targets to revise from actual outreach. For the buildathon, lead with a concrete first partner ask.

## Shadow pilot

Run WINCH silently on bank-approved transaction metadata. No customer-facing action occurs in shadow mode. The primary buying question is whether WINCH flags confirmed scam payments before authorisation earlier than the bank's existing process, at an alert volume analysts can handle.

Agree on a fraud label and review window before measuring. Report confirmed fraud caught before authorisation, false alerts per 1,000 legitimate payments, additional cases beyond existing alerts, analyst workload, and scoring latency. Keep comparisons by payment channel and by signal availability. A shadow pilot can measure detection and timing. A later bank-approved intervention trial is needed to estimate customer behaviour and prevented loss.

## Pricing and market hypotheses

The handover and deck propose a fixed 8–12 week pilot around ₹10–25 lakh, a core tier around ₹2–4 per protected user per month, and a premium tier around ₹4–7. They also present a roughly ₹400 crore India market estimate and a 70% gross-margin goal. These are team planning estimates. Validate buyer budget, what counts as a protected user, deployment and support cost, and the threshold for a production contract before quoting them as facts.

## Proposed team ownership

| Person | Proposed responsibility |
| --- | --- |
| Hitesh | Customer experience, warning wording, phone tests, showcase narrative, and founder-led interviews. |
| Navaneedan | Transaction correctness, bank policy, risk service, security boundary, and partner integration. |
| Atchaya | Signal definitions, risk rules, counterexamples, and evaluation baseline. |
| Ashwin | Model and relay deployment, case console, replay pipeline, latency, and pilot reporting. |

These assignments are a working proposal. Give the mobile app to the teammate best placed to ship the APK on the buildathon handset.
