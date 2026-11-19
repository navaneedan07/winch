# WINCH City Buildathon · Aster Bank 1.2

## Set up the real handset

Install Aster-Bank-Demo.apk on an Android test phone with a working SIM. The account and money are fictional. The Android app reads the phone's current cellular call state when the customer authorises a demo transfer. English, தமிழ் and हिन्दी are available in the header.

1. Open **AR → Read phone state** and grant the Android permission. **Unknown** means the signal is unavailable. The browser edition always reports **Unknown**.
2. For optional incoming caller checks on supported Android versions, select **Enable caller ID screening** and choose Aster Bank in the Android system prompt. Android decides which eligible calls to deliver to the chosen service. For a saved caller, tap Include saved callers and grant the optional Android contacts permission. Aster never reads the address book. A separate phone-state receiver records the latest incoming ring even when Android withholds caller ID. Open **View call details** to check the timestamp, carrier verification and device-local report. Caller-ID verification is a carrier signal, and a local report reflects this phone’s user. Neither determines what a caller said. No call is blocked or recorded. There is no public spam-directory lookup.
3. Connect USB and authorise USB debugging for the laptop. Start the local laptop relay with `python showcase/relay.py` from the unpacked kit's top folder. With multiple devices, set `ANDROID_SERIAL` to the test handset first. Open the printed laptop console URL. In the Aster app, enter the displayed eight-digit code and tap **Pair and sync**. Look for **Laptop synced via USB**.
4. The laptop runs Google Gemma 3 through Ollama. Have `gemma3:1b` installed and Ollama running before the event. Use `--gemma-model gemma3:4b` to select an installed 4B model. The payment request sends the call-state category and two bank-context flags over the paired connection. The assessment contains no phone number or audio. Each decision shows the actual model and band, or the rule-based fallback when the model was unavailable.
5. The optional **Generate summary** button in the laptop case view uses Gemini Flash when configured. Set `GEMINI_API_KEY` on the laptop and start the relay with `--gemini-model gemini-2.5-flash` if that model is enabled for your Google project. Only decision facts are sent. The response identifies its source. Offline summaries are available in all three languages.

## Three-minute demonstration

* **First 20 seconds** — Have a teammate call the test handset using a real cellular call. Answer, keep the call connected, and return to Aster Bank. Under **AR**, show **Cellular call: Active**.
* **Next 45 seconds** — Open the ₹48,000 new-recipient bank test payment, review and pay. A first-time recipient, unusually large transfer and live call trigger a bank hold. Show the message that money has not been sent. Cancel, then show the original ₹48,500 balance.
* **Next 35 seconds** — Keep the same call connected. Let the judge select Meera and send ₹500. The app produces a receipt. The balance becomes ₹48,000. Switch to Tamil or Hindi and reopen the receipt.
* **Next 50 seconds** — On the laptop, compare the two references, call evidence, scores, Gemma assessment and bank decisions. Mark the held case as a suspected scam. Show **Report a problem** inside a receipt and the matching incident timeline.
* **Final 30 seconds** — Open closing-slide.html. Ask for an issuing bank willing to measure earlier detection at a false-alert volume its analyst team can handle.

For the control run, end the real call and repeat from a reset account. A large first-time payment can still receive a warning. An active call alone adds 20 points and cannot hold an ordinary transfer. **Unknown** never contributes call points. Test calls from known and unknown people and record the handset, permissions, observed state and actual outcome. A caller can be legitimate while the payment pattern is unusual.

## Rules and model behaviour

The baseline uses active cellular call (+20), new recipient (+30) and amount at least five times the demo account’s ₹1,500 typical payment (+45). On a paired laptop Gemma assesses the observed combination. For an existing baseline of at least 30, a medium model band adds 5 and a high band adds 10, capped at 100. The bank holds only with an active call and score of at least 85. Otherwise a score of 40 or more asks the customer to verify. The number is a demo policy score, not a probability of fraud. If the phone state changes while the model runs, the bank discards that model result and evaluates the latest state.

For caller checks, the phone stores a keyed identifier locally so that a number explicitly reported on this device can be recognised on a later eligible incoming call. The carrier and local-report details refer to the timestamped incoming call, independent of the payment score. Country-code formatting and carrier/device support can affect matching.

## Recovery, reset and backup

Use **Add ₹50,000 demo funds** on Home to top up without losing receipts. Use **AR → Reset demo account** between rehearsals. It clears the simulated ledger after confirmation. If USB disconnects, payments stay on the phone and use rules. Reconnect and tap **Pair and sync** to resend the ledger. On relay restart, pair using the newly printed code. Android call state works independently of laptop pairing. The same-phone analyst console remains accessible under **AR**.

Use the browser edition or the recorded phone walkthrough to demonstrate the bank UI when a handset is unavailable. Only the installed Android app can exercise real cellular call detection.

