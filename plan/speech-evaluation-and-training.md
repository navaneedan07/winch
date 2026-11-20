# WINCH speech recognition, intent cues, and training plan

Updated 20 November 2026. This describes the speech feature now in the demo and the evidence needed to improve it. The implementation is an assistive prototype; it does not identify a scammer with certainty.

## What is implemented

### Android customer path

- The customer starts speech protection explicitly and pastes a private invitation for a supported provider audio stream. The app does not open the microphone or capture an ordinary cellular call by itself.
- Bundled Whisper Tiny runs locally on arm64. Every rolling window is language-auto-detected. The screen shows the original-language transcript; non-English speech also gets an English analysis rendering. English, Hindi, Tamil, Tanglish and code-switched phrases have shared, version-controlled high-risk phrase checks. Warning text can be selected in English, Hindi or Tamil.
- The current phrase categories are requests for OTP/PIN/password, directions to move money to a purported safe/verification account, remote-access or screen-sharing requests, threats linked to payment, and payment approval requested to receive a refund/reward. A generic payment request, familiar-sounding voice, or caller name is not enough to label a scam.
- Audio and text in this path are processed in memory on the handset. The gateway/provider still transports the authorised stream, so “on-device inference” does not mean the telephony path never handles audio. The demo does not intentionally write a speech recording.

### Consented laptop speech lab

- The separate localhost WebRTC lab uses faster-whisper locally, auto-detects language, shows a source transcript and English analysis view to both participants, and keeps the latest transcript in room memory for up to 30 seconds. Either participant can stop analysis. This lab captures the caller browser microphone and is not a live cellular-call integration.
- If explicitly enabled, local Gemma 3 1B through Ollama can review the English rendering. It receives text on the same machine, not audio. It is optional and is not the Android call-path classifier. Gemini/Vertex cloud inference is not enabled for raw call speech.
- Transcript-level regressions cover English, Hindi, Tamil and Romanized Tanglish. They verify phrase-rule behavior, not ASR correctness.

## What the system can and cannot infer

The recognizer estimates words and a language from short audio. The rules classify the *content pattern* in that excerpt. A warning such as “credential request” means a matching phrase was recognized; it does not establish that the caller is a scammer, that the phrase was spoken by the remote party, or that a transaction is fraudulent. The provider stream is mono and can contain both sides. Do not claim speaker identity, emotion, motive certainty, or 100% accuracy from this model.

Whisper supports multilingual recognition, but quality varies by language, regional accent, noise, network codec, overlap, speech rate, and code-switching. Tanglish can be transliterated inconsistently or mistaken for English. The Tamil/Hindi/Tanglish phrase patterns are a small safety net; translated text is also imperfect. Unknown or low-quality speech should lead to “could not confidently interpret,” never “safe.”

## Data required before training or accuracy claims

There is no representative labelled call corpus in this repository and no speech-model fine-tuning has been performed. Do not scrape or upload real customer calls. Build a bank-approved, consented, de-identified evaluation set with consenting speakers acting out both risky and legitimate conversations. Keep the corpus outside Git and local developer backups.

For each clip, annotate only what is necessary: sample ID, recording consent, language/locale, code-switch pattern (including Tanglish/Hinglish), reference transcript, phrase-level timestamps if needed, expected content-intent labels, whether the speech is protective/quoted/reporting, which side speaks, noise/codec condition, and adjudication status. Do not include real OTPs, UPI PINs, account numbers, caller numbers, or contact names. Use synthetic secrets in scripts. Store the consent record separately from evaluation outputs and delete clips on schedule.

Include balanced counterexamples: ordinary requests between known people, bill splitting, payment discussions, “I will send later,” warnings that quote scam language, victims reporting what a caller said, and protective statements such as “do not share your OTP.” Include clean and noisy English, Tamil, Hindi, Tanglish, code-switching, varied accents, silence, overlapping speech and short clipped requests. Have two annotators independently label high-risk examples and adjudicate disagreements.

Use a manifest copied from `partner/speech-corpus-template.csv`; keep audio local and untracked. Split train/tune/test by speaker and session, then reserve a later time period for the final test. No person's voice, room, script recording, or near-duplicate clip should leak across splits. Keep a separate regression set for phrases and negation.

## Evaluation and release gates

Run transcription and intent evaluation by language and condition before changing rules or models. Report:

1. Word error rate for English/romanized output and character error rate for Tamil/Hindi script, plus language-detection accuracy and the percentage of clips with no usable transcript.
2. Per-intent precision, recall, F1, confusion matrix and abstention rate. Report false alerts per 1,000 legitimate clips and confidence intervals; do not collapse all motives into one “scam accuracy” number.
3. End-to-end time-to-warning at p50/p95 on supported handsets, dropped/overlapping window count, battery and memory use, and effect of background noise/codec.
4. Manual review of every supported-language warning string, translated rendering, false alert and severe miss. Test quoted speech, negation, reported speech, benign requests and code-switched speech explicitly.

Set operational thresholds with the bank and participants before a pilot. Start in shadow/advisory mode; require independent review and rollback for every model or phrase-rule release. A change that increases recall while producing an unacceptable false-alert volume is not an automatic improvement.

## Model and adaptation sequence

1. Establish the above baseline with the current offline Whisper Tiny Android model and local faster-whisper laptop model. Record hashes, runtime, language settings, and the exact phrase-rule revision.
2. Improve phrase rules only from adjudicated misses and false alerts; add each finding as a paired positive/negative regression. Do not let caller reputation or transaction score rewrite a speech transcript.
3. Compare a larger multilingual Whisper checkpoint on consenting, de-identified clips. Larger weights can improve recognition but may be too slow or memory-heavy for a live phone. Measure before changing the bundled model.
4. Evaluate local Google Gemma 3 as a secondary text-only intent reviewer after transcription. Constrain its output to a schema, require an exact supporting quote, treat refusals/timeouts as unknown, and never give it authority to block a call or payment. Keep deterministic reason evidence and model suggestions separate in the audit record.
5. Only consider fine-tuning after the speaker-held-out baseline exists, consent and data governance are approved, and a model owner can maintain drift monitoring. Fine-tune ASR on permitted speech/transcription pairs; tune intent classification on adjudicated text/intent pairs. Do not train on OTPs, secrets, raw account details, or unapproved production recordings.

## Google AI and privacy boundary

The current phone transcription model is Whisper Tiny, not a Google model. The laptop lab's optional Gemma 3 1B is Google's open-weight model running locally via Ollama. This is the privacy-preserving baseline for the demo. Gemini or Vertex speech processing would transmit audio or transcript outside the device/project boundary; it remains disabled until the bank approves the vendor, region, lawful purpose, consent, retention, security, and data-transfer design. A Gemini answer must never be treated as ground truth or as authorization to move funds.

The project handover excluded original-call speech analysis. This opt-in prototype is a new capability and needs telecom/provider review, participant consent and bank/legal approval before any real customer pilot. Review the current [telephony and privacy plan](google-ai-privacy-and-telephony.md) and [carrier-call status](carrier-calls.md).
