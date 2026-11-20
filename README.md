# WINCH · Aster Bank

WINCH now includes an embeddable Android library and two reference hosts. Aster demonstrates real Android metadata alongside its simulated bank ledger. The independent PSP sandbox demonstrates the versioned decision API, issuer outcomes, analyst case handling and policy approvals. [Implementation and verification record](plan/implementation-status.md)

With Node.js 25, run `node partner/server.js` and open [the partner workspace](http://127.0.0.1:8771/). Choose a role and paste its key from the terminal. Use issuer and analyst keys from the same tenant to follow one case across both views. The fraud analyst gets queue filters and claim-once assignment; the supervisor can inspect SLA age, reassign, search audit history and escalate. See the [sandbox operations guide](partner/OPERATIONS.md). [OpenAPI contract](http://127.0.0.1:8771/openapi.json)

Run `node partner/replay.js` for the isolated conformance suite and `python partner/evaluate.py` for the local Gemma policy-alignment suite. It compares ten synthetic scenarios across Gemma 3 1B and 4B, records citation and latency checks, and can write JSON with `--output report.json`. This is prompt regression evidence only, not fraud-accuracy evidence. The Android build below also generates `android/build/winch-sdk-1.0.aar`.

Aster Bank is a simulated mobile banking app for demonstrating payment-scam interventions during real cellular calls. The Android app supports English, Tamil and Hindi. A laptop console shows the signals, recommendation and outcome for each demo payment.

The Android demo now also includes an **opt-in speech protection screen**. When an approved call provider supplies an authorised audio stream, bundled multilingual Whisper runs on the phone, auto-detects each audio window's language, displays the recognized words, and shows an English analysis rendering for motive checks. English, Tamil, Hindi and Tanglish phrase checks look for high-risk requests such as OTP/PIN disclosure, remote-control installation, threats tied to payment, so-called safe-account transfers, and pay-to-receive tricks. Speech findings are advisory evidence; they do not prove who spoke or whether a caller is a scammer. Direct cellular calls do not automatically expose their audio to ordinary Android apps. Android host-window recording visibility is not treated as remote-access evidence.

The source is grouped under `android/`, `banking/dist/`, and `showcase/`. The original project references are in `docs/`. The handover describes the intended bank integration, while this repository contains a simulated buildathon demo.

## Try the browser interface

From the repository root, run:

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory banking/dist
```

Open [the local banking interface](http://127.0.0.1:8000). The browser reports cellular call state as unknown. Use the Android app on a handset with a SIM to test real calls.

## Build the Android demo

On Windows, install a JDK with the Java compiler and signing tools, Android SDK Platform 36 and Android Build Tools 36.0.0, NDK 27.1.12297006 and CMake 3.22.1. The arm64 handset build verifies and bundles the multilingual whisper.cpp model. The first build downloads its pinned source archive and model weights. Run the following from PowerShell with the paths to your installations:

```powershell
.\android\build.ps1 -Sdk "C:\path\to\Android\Sdk" -Jdk "C:\path\to\jdk"
```

The build creates a locally signed test APK at `showcase/Aster-Bank-Demo.apk` and a reusable `android/build/winch-sdk-1.0.aar`. The demo signing key is generated in `android/build/`. Android requires the same key to update an existing installation in place. The Android SDK v2 snapshots call state independently at payment entry and immediately before authorization, retains observed intermediate call-state transitions with that payment, and exposes the evidence in the analyst case and evidence export. The AAR includes a manifest, shared decision contract and consumer keep rules. See [Android host integration](android/README.md). Physical regression on the handset is still needed for call-start-after-entry, call-end-before-submit and Android 15 recording visibility.

## Run the laptop console

Connect the test handset over USB, authorise USB debugging, and run:

```sh
python showcase/relay.py
```

Open the console URL printed by the relay. Enter its pairing code under **AR → Laptop console** on the phone. Gemma 3 inference uses a local Ollama installation. Optional Gemini summaries use a laptop-side environment variable. The presenter guide covers model setup, Android permissions and the live-call test. [Read the presenter guide](showcase/SHOWCASE.md).

The [carrier call setup](plan/carrier-calls.md) covers Exotel trial access, phone-side processing and the remaining live checks.

## Speech recognition, motive cues, and evaluation

- **Android:** Whisper Tiny runs locally on an authorized provider stream. It auto-detects language, retains a source-language transcript, and translates non-English windows to English for shared reason-code rules. The customer can select English, Tamil or Hindi for warning text. Only the latest rolling window is shown; raw audio and transcripts are not written to app files by this path.
- **Tanglish and code-switching:** Auto language detection is the default. Romanized Tamil phrase patterns supplement the translated view. Recognition can still miss or alter slang, accents, mixed speech and short phrases; evaluate on independently labelled examples before relying on it.
- **Laptop speech lab:** The separate consented WebRTC lab uses local faster-whisper, can show the transcript to both participants, and keeps the latest transcript in memory for at most 30 seconds. Optional local Gemma 3 1B review can be enabled with `WINCH_VOICE_GEMMA=1` and Ollama. This lab uses a browser microphone; it is not the real cellular-call path.
- **Scope:** The current reason checks are deliberately narrow. A payment request or familiar-sounding voice alone is not a scam finding. The transcript and any translated wording can be wrong, and mono audio cannot reliably attribute a phrase to one caller. There is no defensible 100% speech-based scam prediction.
- **Checks:** Run `python -m unittest partner.payment_language_test -v` from the repository root for transcript-level English, Tamil, Hindi, and Tanglish phrase regressions. These are rule checks, not model-accuracy evidence. See [speech evaluation and data plan](plan/speech-evaluation-and-training.md) for a consented dataset and measurement process.
