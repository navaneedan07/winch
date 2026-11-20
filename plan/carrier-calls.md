# Carrier audio and speech protection

Updated 20 November 2026. This file separates the working Android speech component from the provider-dependent path needed to feed it a real call. The user reports that Exotel has enabled the Stream Applet. The Account SID was read from API Settings and saved only in the ignored local `partner/gateway.env`; no API key or token was read or copied. The public gateway URL and a live stream session are still missing.

## The boundary

An ordinary Android app cannot reliably capture both sides of an unrelated SIM call. WINCH does not silently turn on the handset microphone. Real-call speech analysis requires an approved telephony provider or bank-managed call path to stream a specifically authorised audio leg to a WINCH gateway. Exotel is the provider under exploration; its trial account, Stream Applet access, KYC, Mumbai eligibility, authentication support and media format must be confirmed for this account.

The intended flow is: both participants consent → provider routes the call and sends one authorised audio stream over WSS → gateway keeps only short windows in memory → customer's Android app fetches a private short-lived window over HTTPS → Whisper transcribes locally and the screen shows speech plus a cautious content indicator. Provider routing necessarily handles the audio. “Local inference” does not mean the audio never leaves the handset or provider path. The demo does not intentionally create a recording.

## Current implementation

- Android includes Whisper Tiny and `arm64-v8a` JNI code. It auto-detects each window's language, renders source-language transcript, and translates non-English speech to English for high-signal content rules. Tamil/Hindi native-script and Tanglish romanized rules supplement the English rendering. Warnings can display in English, Tamil or Hindi.
- Aster has an explicit **Call speech protection** screen that accepts a private HTTPS listener invitation. It shows the latest recognized words and language. The app uses no `RECORD_AUDIO` permission for this feature and does not capture a direct cellular call.
- `partner/carrier_gateway.py` and `partner/DEPLOYMENT.md` implement the consented, in-memory stream relay. The local synthetic gateway contract test passes for consent gating, resolver binding, 8 kHz PCM forwarding and cleanup. There is no deployed public host, no bank/admin session broker, no verified Exotel account integration and no end-to-end cellular stream test. The public `/resolve` URL is therefore not yet available to paste into Exotel.
- The separate `partner/voice-lab.html` is a localhost WebRTC/browser-microphone lab for consenting participants. It uses local faster-whisper and displays transcript plus English analysis rendering. It is not a simulated substitute for a real SIM test, and it does not connect to Exotel.

## Exotel setup when access is approved

Ask Exotel support/account management to confirm AgentStream/Stream Applet enablement, tenant instance and KYC, allowed WSS/resolver authentication, caller-leg semantics, exact audio encoding, current trial usage/charges, recording defaults and which dynamic resolver parameters are passed for a **Stream Applet**. Do not assume Voicebot Applet behavior is identical to unidirectional Stream behavior. [Exotel Stream/Voicebot guide](https://support.exotel.com/support/solutions/articles/3000108630-working-with-the-stream-and-voicebot-applet) · [Exotel streaming onboarding](https://support.exotel.com/support/solutions/articles/3000132268-quick-guide-to-get-started-with-exotel-streaming-services)

After an approved HTTPS/WSS deployment exists, the planned Stream URL field is:

```text
https://<approved-public-host>/resolve
```

The resolver must return HTTP 200 and `{"url":"wss://<approved-public-host>/media?..."}` for an active consented session; otherwise it should fail closed. The service currently binds an armed consent grant to the call ID and refuses concurrent ambiguous grants. The Exotel request's CallSid, caller and destination parameter names and timing must be verified against the actual Stream Applet before a live test. Choose **Once the second leg is connected** where the applet offers it, so ringing audio is not treated as conversation speech.

`partner/DEPLOYMENT.md` lists host requirements, secret variables, local container build and the current session API contract. Keep the admin secret in a trusted backend, never in the Android app. The bank/admin service must collect and record consent before issuing a customer invitation. Avoid access logs containing short-lived media grants. Do not turn on provider-side recording for this prototype.

## Accuracy, identity and safety

A transcribed request for money can be legitimate. An ordinary payment request, saying “I am your friend,” or a saved caller name is not sufficient to call someone a scammer. WINCH reports speech content indicators and combines them with separate transaction, device and bank signals. Mono call audio may mix both participants; the current model cannot reliably tell who said a phrase. It cannot infer the caller's real-world identity or motive with certainty. No 100% prediction claim is supportable.

Transcription may miss or alter speech, especially for accents, regional language variants, low-quality PSTN audio, overlap, clipped windows and Tanglish/Hinglish. A missing indicator is not evidence that a call is safe. A speech warning alone does not block a call or payment. Use advisory/shadow mode and evaluate false alerts per language before any bank action.

## Verification still needed

1. Re-run the phone self-test on the rebuilt APK and measure inference time, battery and memory on each supported Android device.
2. Create independently labelled, consented English, Hindi, Tamil, Tanglish and code-switching recordings, with benign and protective counterexamples. Keep raw recordings out of Git. See [speech evaluation and training](speech-evaluation-and-training.md).
3. Connect the gateway to an approved public TLS host and integrate its admin session endpoint into an authenticated consent UI.
4. Have Exotel confirm and exercise the actual Stream resolver request, account SID, caller leg, codec, WSS access and end-of-call behavior using synthetic speech and test numbers.
5. Test withdrawals, network failures, multiple calls, transcript deletion, proxy logs, low-confidence fallback and a bank/legal review before considering a pilot.

The project handover excluded original-call speech analysis. This prototype is an opt-in exploratory change and must not be represented as approved by a bank, Exotel, RBI, NPCI or counsel. Review the [Google AI and privacy plan](google-ai-privacy-and-telephony.md) before exposing audio or transcripts to a remote service.
