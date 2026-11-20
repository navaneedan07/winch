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
