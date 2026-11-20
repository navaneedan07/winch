# WINCH plan

The [carrier call setup](carrier-calls.md) covers provider-dependent audio access, consent, and the Exotel integration boundary. The [speech evaluation and training plan](speech-evaluation-and-training.md) documents supported language handling, the current recognizer and motive rules, and the labelled-data work needed before making accuracy claims.

The [implementation and verification record](implementation-status.md) records the current implementation and which checks have actually been run.

WINCH is a proposed fraud-prevention layer inside an issuing bank's authorisation flow and mobile app. The bank makes the final payment decision. The buildathon product uses a fictional bank account and simulated payments to demonstrate that flow.

WINCH is delivered to each participating bank or UPI provider as an SDK, decision service, customer UI components and a bank administration console. Start with the [partner integration specification and 13-signal register](embedded-winch.md) and the [Google AI, telephony and privacy plan](google-ai-privacy-and-telephony.md). Aster Bank is the demonstration host.

The [full product roadmap](full-product-roadmap.md) governs scope and implementation order. It covers twelve capability areas, the four parallel engineering and product tracks, external dependencies and evidence required at each milestone.

* [Product architecture](product-and-architecture.md) explains the current reference implementation and its speech boundary.
* [Startup and pilot](startup-and-pilot.md) covers buyer discovery, pricing and bank evaluation.
* [Demonstration guide](city-buildathon.md) and [jury readiness](jury-readiness.md) cover how to present verified capabilities.

The source references are [the project handover](../docs/Winch-Handover-Document.pdf) and [the idea submission deck](../docs/Startup%20Buildathon%20-%20Idea%20Submission%20Deck.pdf). They describe a proposed product. The implementation and verification status in these plans reflects the current repository as of 20 November 2026. Speech analysis is an opt-in prototype extension and is not yet an approved bank production capability.
