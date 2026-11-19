# WINCH · Aster Bank

Aster Bank is a simulated mobile banking app for demonstrating payment-scam interventions during real cellular calls. The Android app supports English, Tamil and Hindi. A laptop console shows the signals, recommendation and outcome for each demo payment.

The source is grouped under `android/`, `banking/dist/`, and `showcase/`. The original project references are in `docs/`. The handover describes the intended bank integration, while this repository contains a simulated buildathon demo.

## Try the browser interface

From the repository root, run:

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory banking/dist
```

Open [the local banking interface](http://127.0.0.1:8000). The browser reports cellular call state as unknown. Use the Android app on a handset with a SIM to test real calls.

## Build the Android demo

On Windows, install a JDK with the Java compiler and signing tools, Android SDK Platform 36 and Android Build Tools 36.0.0. Run the following from PowerShell with the paths to your installations:

```powershell
.\android\build.ps1 -Sdk "C:\path\to\Android\Sdk" -Jdk "C:\path\to\jdk"
```

The build creates a locally signed test APK at `showcase/Aster-Bank-Demo.apk`. The demo signing key is generated in `android/build/`. Android requires the same key to update an existing installation in place.

## Run the laptop console

Connect the test handset over USB, authorise USB debugging, and run:

```sh
python showcase/relay.py
```

Open the console URL printed by the relay. Enter its pairing code under **AR → Laptop console** on the phone. Gemma 3 inference uses a local Ollama installation. Optional Gemini summaries use a laptop-side environment variable. The presenter guide covers model setup, Android permissions and the live-call test. [Read the presenter guide](showcase/SHOWCASE.md).
