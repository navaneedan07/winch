# WINCH Android demo: bank app, WINCH SDK and Kekava call engine

Kekava is inside WINCH, and WINCH is inside the bank app.

| Module | What it is |
|---|---|
| `bank-app` | A simulated bank and UPI app (no real money). Asks for the customer's consents, takes payments, and opens WINCH Shield. |
| `winch-sdk` | The WINCH SDK embedded in the bank app. Holds payments back until the bank's risk engine decides, shows the 13 signals and the caller verdict, prepares the 1930 and cybercrime.gov.in report pack, and runs recovery (block card, block UPI, callback, trusted contact). Reuses `WinchSignals.java` from `android/sdk` for call-state signals. |
| `kekava-call-engine` | On-device call engine. Listens through the microphone (only with the customer's consent, call on speaker), looks for scam signs, keeps no recording and no call text, and gives live guidance. Includes the shared UI components. |

## How a payment is decided

1. The payment is held the moment it starts.
2. The app sends the bank's risk engine the payment, the call state and Kekava's flags (never audio or text).
3. The backend adds the bank's own early-warning (EWS) facts, scores the 13 signals, and combines call content and bank signals into one caller verdict.
4. The payment is released, suspended or frozen. If the bank cannot be reached it stays held.
5. With the customer's consent, a report (flags, scores and timings only) can be shared with the bank's risk analysis team. A report pack for 1930 and cybercrime.gov.in is prepared for the customer to file; nothing is submitted automatically.

## Build and run

Requires JDK 17 or newer, the Android SDK (platform 34) and a phone with USB debugging on.

```bash
# backend (Python 3.12), from /backend
python3.12 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8080

# risk analysis console: http://127.0.0.1:8080/console

# app, from /android-demo
./gradlew :bank-app:assembleDebug
adb install -r bank-app/build/outputs/apk/debug/bank-app-debug.apk
adb reverse tcp:8080 tcp:8080     # test setup only: the phone reaches the backend over USB
```

The bank server address can be changed in the app (Settings). A real deployment would use the bank's `https://` address; cleartext is allowed only for `127.0.0.1` and `localhost`.

The Gemma model support in the engine is optional and off unless a model file is placed on the phone.
