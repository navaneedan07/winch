# WINCH Android host integration

`android/sdk/WinchSignals.java` is the Android reference adapter used by Aster. The build creates `android/build/winch-sdk-1.0.aar`; `BankActivity` demonstrates the JavaScript bridge. The AAR includes consumer keep rules for bridge methods when the bank host minifies its release. This SDK observes device call-state metadata and host-window recording visibility. It does not record calls, read phone numbers or contacts, inspect other apps, or claim to detect remote-control software.

## Lifecycle and payment boundaries

Create one `WinchSignals` instance for the host Activity. Forward `onStart()` and `onStop()` so call and recording callbacks are registered only while the Activity is visible. The bank host owns its permission rationale and requests `READ_PHONE_STATE` only after the customer chooses the feature. Missing permission, telephony hardware, subscription information or OS support must remain `Unknown`/unavailable.

At the instant the host opens a payment flow, call `beginPayment(attemptId)`. Keep that returned JSON with the draft; beneficiary selection must not replace the entry snapshot. Immediately before the host's payment authorization, call `observeBeforeSubmit(attemptId)`. Persist its result alongside the decision reference. Attempt IDs are limited to 64 ASCII letters, digits, `_` and `-`; snapshots expire after 20 minutes and are bounded in memory.

The entry result reports S02 at entry. The pre-submit result reports S01, repeats S02, includes a separate D01 diagnostic if Android reports capture of the host app's own window, and includes state transitions observed between entry and submit. D01 is not the remote-access/screen-sharing risk signal: S03 remains unavailable until a bank-approved device-security provider supplies a verified event. S04–S13 likewise remain unavailable until the bank or an approved provider supplies a verified event. `capabilities()` reports OS and permission availability for the same stable signal identifiers. Snapshot JSON uses contract version 2. These observations are metadata, not proof of intent or fraud.

## Signals and ownership

| Signal | Android reference adapter | Required production source |
|---|---|---|
| S01 active call at submit | Telephony state (`Active`, `Ringing`, `Idle`, or `Unknown`) | Bank-approved device integration and coverage validation |
| S02 payment opened during call | Independent call-state sample at payment entry | Same host SDK and transaction-bound event |
| S03 remote access or screen sharing | Not inferred from Android host recording callback; callback is D01 diagnostic shown in the analyst evidence | Bank-approved device-security/provider event that detects the relevant session |
| S04 reported caller | Not collected by this adapter | Licensed/approved reputation source with lawful use and freshness metadata |
| S05–S07 payee, amount, velocity | Not collected by this adapter | Issuer's own payee and transaction history |
| S08–S13 device, security, OTP and behavior | Not collected by this adapter | Authenticated issuer/device/authentication events |

Do not put bank API secrets in the Android package. Keep decision ownership, authorization, money movement, customer account controls and final payment outcome in the bank host. Aster's ledger is a demo only. Review `plan/embedded-winch.md` and `plan/google-ai-privacy-and-telephony.md` before any partner integration.

## WebView boundary

The JavaScript bridge is attached only to the app's bundled WebView. The WebView serves a fixed asset allowlist at the exact `https://app.winch.invalid` origin (default HTTPS port, no user-info, query or fragment). Lookalike hosts and unknown paths do not receive app assets. Keep the asset list narrow and do not add untrusted remote navigation while the `WinchDevice` bridge is attached.

## Build

From the repository root in PowerShell, run `android/build.ps1` with the local Android SDK/JDK paths. The script compiles the SDK and host, bundles the local multilingual speech prototype, creates `android/build/winch-sdk-1.0.aar`, and signs the test APK. The AAR contains `AndroidManifest.xml`, `classes.jar`, `assets/winch.js` and `proguard.txt`. The included demo key is for local testing only. The current build was signature-verified, and the AAR contents were inspected on 20 November 2026; the newer call-transition path still needs a physical handset regression.
# One-tap SIM conference prototype

On Android 10 or later, open **Call speech protection**, paste a fresh private test invitation and tap **Set up one-tap conference test**. Choose Aster Bank Demo in the system default phone app picker and allow phone calls. The dialer is packaged with the demo host. Keep the app process alive between setup and testing. To restore the original phone app, use Android Settings → Apps → Default apps → Phone app.

Provision the existing gateway session for the customer's outgoing SIM number and the configured Exophone (08047291454). Use a pre-agreed test and the existing two-participant consent workflow. The Exotel flow must answer and keep the monitoring leg connected with streaming active. A flow that calls the customer's SIM back can create another incoming call. Verify the provider flow before spending trial credits.

Answer the incoming SIM call, then tap **Protect this call** once. The dialer places the monitoring leg using the original SIM account. It requests a merge only when Android marks those specific legs conferenceable. Both calls must acquire the same conference parent before the speech monitor starts. The device can require additional system confirmation. The grant is single-use after merge and must be renewed per test. Setup or carrier failures can preclude monitoring.

For acceptance, have the remote tester speak a unique Tamil or Tanglish phrase after merge and check the recognized words in Call speech protection. A connected call or a conference icon alone does not verify audio delivery. The prototype uses the existing on-device Whisper and rules pipeline. It has no automatic bank-side invitation broker.

