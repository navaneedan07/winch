# WINCH: Master Technical Specification & Complete System Inventory
**Autonomous Issuing-Bank Contextual Payment Fraud Shield for India**  
*Google Startup Buildathon India 2026 · Production-Grade Architecture Document*

---

## 1. Executive Summary & Core Invariants

### 1.1 What WINCH Is
**WINCH** is an issuing-bank risk infrastructure platform and embedded mobile SDK designed to eradicate authorized push payment (APP) fraud, social engineering coercion, and "digital arrest" scams across India's Unified Payments Interface (UPI) and Immediate Payment Service (IMPS) ecosystems.

In conventional payment systems, once a victim is emotionally manipulated into typing their 4- or 6-digit NPCI UPI PIN, the transaction is cryptographically authorized and irreversible. WINCH solves this by introducing a **sub-50ms pre-PIN contextual evaluation layer** inside the issuing bank's core authorization stream, cross-referencing on-device telemetry, carrier-level telephony state, and machine-learning fraud scoring **before** the user can enter their PIN.

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                                 CORE WINCH PHILOSOPHY                                   │
│                                                                                         │
│  "WINCH is NOT a consumer banking application. It is an enterprise Issuing-Bank         │
│   Fraud Shield SDK embedded inside standard banking applications (e.g., Aster Bank,      │
│   SBI, HDFC, ICICI, Axis) and payment apps (e.g., PhonePe, Google Pay), paired with     │
│   an ultra-low-latency (<50ms) central risk engine and asynchronous AI Guardian."      │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

---

### 1.2 Core Architectural Invariants

| Invariant | Implementation Principle | Strict Technical Guarantee |
| :--- | :--- | :--- |
| **1. Decision Owner** | `decision_owner = "ISSUING_BANK"` | Fraud decisions are owned strictly by the bank's core risk engine, never delegated to the consumer, telecom, or mobile OS. |
| **2. Zero-Spying Boundary** | No ambient microphone surveillance | The banking app requests **zero** microphone permissions. Telephony audio is accessed **only** when the user explicitly taps *"Protect This Call"* in the dialer, initiating an operator-level carrier conference bridge via Exotel (`08047291454`). |
| **3. Synchronous Rail SLA** | Sub-50ms payment authorization path | The real-time blocking path executes in **13.52ms p95** using Histogram Gradient Boosting (HistGB) + TreeExplainer SHAP. **Zero LLM or Generative AI on the synchronous path.** |
| **4. Asynchronous AI Guardian** | Post-decision intelligence | Gemma 4 and Gemini 2.5 Flash run out-of-band for deep multi-lingual motive analysis (8 Indic languages), regulatory report drafting (MHA 1930 / I4C), and analyst co-pilot supervision. |
| **5. Same-Call Contrast** | Contextual distinction | A genuine friend or family member asking for money during an active phone call (e.g., ₹500 to Meera) is **ALLOWED** without friction. Only high-risk coercion, unfamiliar payees, and scam motive cues trigger a **HOLD**. |
| **6. Zero Relay Dependency** | Standalone Android hardware | The mobile app and embedded SDK run 100% standalone on native Android hardware without requiring USB debugging, laptop relays, or tethered host machines. |

---

## 2. System Architecture & The Dual-Track Ecosystem

The WINCH codebase is structured into two complementary, production-grade tracks:

```mermaid
flowchart TD
    subgraph Track2 ["Track 2: Embedded SDK, Carrier Telephony & Aster Bank Demo"]
        SIM[Incoming SIM Call from Scammer] --> Dialer[WinchDialer In-Call UI]
        Dialer -- "1-Tap 'Protect This Call'" --> Conf[ConferenceCalls.java]
        Conf -- "Carrier Conference Merge" --> Exotel[Exotel Exophone: 08047291454]
        Exotel -- "Bidirectional WSS Media Stream" --> CF[Cloudflare Quick Tunnel]
        CF --> Gateway[carrier_gateway.py :8772]
        Gateway -- "PCM Linear Audio" --> Transcribe[On-Device Whisper Tiny / voice.cpp]
        Transcribe -- "Keyword & Motive Matches" --> Motives[payment-language.json]
        Motives --> VoiceSvc[CallVoiceService.java]
        
        BankApp[Aster Bank App / BankActivity.java] --> SDK[WinchSignals SDK / engine.js]
        VoiceSvc -. "Threat State (S04)" .-> SDK
        SDK -- "Transaction Evaluation (<15ms)" --> PrePinDecision{Decision}
        PrePinDecision -- "HOLD / Threat" --> Intercept[Pre-PIN Safety Intercept Modal]
        PrePinDecision -- "ALLOW / Genuine" --> UpiPin[NPCI UPI PIN Keypad 1-9]
    end

    subgraph Track1 ["Track 1: WINCH v2 Enterprise Platform"]
        FastAPI[FastAPI Backend :8080] --> RiskEngine[Calibrated HistGB + SHAP]
        FastAPI --> Gemma[Gemma 4 Indic Guardian]
        FastAPI --> RAG[Indian Cybercrime RAG KB]
        FastAPI --> Copilot[Supervisor AI Copilot]
        
        Console[Sakura Bank Console :5173] --> FastAPI
        Companion[Android Companion App] --> FastAPI
        Landing[Three.js 3D Interactive Hero] --> Console
    end
```

### Track 1: WINCH v2 Enterprise Platform (`backend/`, `frontend/`, `android-companion/`, `deploy/`)
- **FastAPI Core (`:8080`)**: High-throughput REST API with 30 production routes, token authentication, and strict Pydantic v2 validation.
- **Sub-50ms Risk Engine (`backend/app/risk_engine.py`)**: Calibrated Histogram Gradient Boosting Classifier with TreeExplainer SHAP attribution.
- **Gemma 4 Guardian (`backend/app/gemma_guardian.py`)**: Asynchronous multi-lingual contextual agent covering 8 Indic languages (Hindi, Tamil, Telugu, Kannada, Bengali, Marathi, Gujarati, English).
- **Three.js 3D Landing & Sakura Console (`frontend/`)**: Modern React 18 dashboard with real-time risk gauges, analyst queue, supervisor co-pilot, and phone simulator.
- **Native Android Companion (`android-companion/`)**: Kotlin app gathering on-device sensor context (accessibility services, screen share detection, call state).

### Track 2: Embedded Shield SDK & Carrier Telephony (`android/`, `banking/dist/`, `partner/`)
- **Carrier Audio Gateway (`partner/carrier_gateway.py`)**: High-performance Python WebSocket server interfacing with Exotel Voice Media Streams over Cloudflare tunnels.
- **Embedded Winch SDK (`android/sdk/` & `banking/dist/engine.js`)**: Zero-permission client-side evaluation engine calculating 13 behavioral signals (S01–S13).
- **Aster Bank Reference Implementation (`android/` & `banking/dist/`)**: Full-featured banking application demonstrating in-call transaction defense, live safety banners, and an authentic NPCI-style UPI PIN pad.
- **Native C++ Whisper Engine (`android/voice/voice.cpp`)**: Zero-network local transcription engine matching high-risk cybercrime speech motifs.

---

## 3. Comprehensive File-by-File Inventory

Every single file in the `c:\git\winch` repository is categorized, inspected, and documented below.

### 3.1 Root Configuration & Documentation Files
- [README.md](file:///c:/git/winch/README.md): Primary repository overview, jury quick-start, architecture summary, and hackathon project statement.
- [DESIGN.md](file:///c:/git/winch/DESIGN.md): Foundational design document detailing the 13 feature signals, bank issuing invariants, and mathematical formulation of the risk scoring engine.
- [HANDOVER.md](file:///c:/git/winch/HANDOVER.md): Detailed development handover manual describing execution steps, environment setup, and system components.
- [cloudbuild.yaml](file:///c:/git/winch/cloudbuild.yaml): Google Cloud Build CI/CD automation pipeline for building and deploying backend and frontend containers to Google Cloud Run.
- [.gitignore](file:///c:/git/winch/.gitignore): Git ignore rules excluding Python bytecode, virtual environments, node_modules, build outputs, and Android build artifacts.

---

### 3.2 Backend Service (`backend/`)
The backend provides enterprise-grade transaction authorization, machine learning risk assessment, and generative AI incident response.

#### Application Core (`backend/app/`)
- [backend/app/main.py](file:///c:/git/winch/backend/app/main.py): FastAPI application root. Initializes middleware, CORS policies, authentication hooks, and mounts 30 REST endpoints (`/api/v1/evaluate`, `/api/v1/auth`, `/api/v1/copilot`, `/api/v1/guardian`, `/api/v1/transactions`, `/health`).
- [backend/app/risk_engine.py](file:///c:/git/winch/backend/app/risk_engine.py): The core sub-50ms authorization engine. Loads `model_bundle.joblib`, computes 13 feature signals, generates SHAP feature attributions, and returns tri-state decisions (`ALLOW`, `WARN`, `HOLD`).
- [backend/app/gemma_guardian.py](file:///c:/git/winch/backend/app/gemma_guardian.py): Asynchronous AI Guardian powered by Gemma 4 and Gemini 2.5 Flash. Analyzes transcripts across 8 Indic languages for psychological coercion patterns (digital arrest, customs extortion, courier narcotics).
- [backend/app/ai_copilot.py](file:///c:/git/winch/backend/app/ai_copilot.py): Bank supervisor copilot assisting tier-2 fraud analysts with step-by-step incident resolution, caller-id spoof checks, and regulatory disclosure generation.
- [backend/app/rag_kb.py](file:///c:/git/winch/backend/app/rag_kb.py): Indian cybercrime knowledge base containing MHA 1930 advisories, I4C modus operandi catalogs, and RBI Master Directions on digital payment security.
- [backend/app/schemas.py](file:///c:/git/winch/backend/app/schemas.py): Pydantic v2 data models for incoming payment payloads, risk assessments, carrier telemetry, and guardian requests.
- [backend/app/services.py](file:///c:/git/winch/backend/app/services.py): Business logic layer coordinating transaction persistence, audit logging, and asynchronous event triggers.
- [backend/app/storage.py](file:///c:/git/winch/backend/app/storage.py): Thread-safe in-memory and persistent transaction store supporting demo resets, seed ledgers, and analyst queue queries.
- [backend/app/auth.py](file:///c:/git/winch/backend/app/auth.py): Role-based access control (RBAC) supporting Bank Admin, Fraud Analyst, and Auditing roles with secure token validation.
- [backend/app/config.py](file:///c:/git/winch/backend/app/config.py): Environment settings parser loading API keys, model paths, port numbers, and latency budgets.
- [backend/app/pubsub_service.py](file:///c:/git/winch/backend/app/pubsub_service.py): Google Cloud Pub/Sub integration for asynchronous event publishing to downstream bank ledgers.
- [backend/app/utils.py](file:///c:/git/winch/backend/app/utils.py): Cryptographic helpers, timestamp formatters, and telemetry sanitizers.

#### Machine Learning Pipeline (`backend/ml/`)
- [backend/ml/train_and_evaluate.py](file:///c:/git/winch/backend/ml/train_and_evaluate.py): ML training script that trains a Histogram Gradient Boosting Classifier on calibrated synthetic and PaySim financial transaction datasets, achieving sub-15ms inference latency.
- [backend/ml/download_datasets.py](file:///c:/git/winch/backend/ml/download_datasets.py): Utility for downloading open-source financial fraud datasets and synthetic scam corpuses.
- [backend/ml/seed_demo_ledger.py](file:///c:/git/winch/backend/ml/seed_demo_ledger.py): Script generating 50+ realistic Indian payment records with diverse profiles (e.g., student, pensioner, merchant) for live demonstrations.
- [backend/ml/artifacts/model_bundle.joblib](file:///c:/git/winch/backend/ml/artifacts/model_bundle.joblib): Serialized model bundle containing the trained HistGB model, feature scaler, and label encoders.
- [backend/ml/artifacts/metrics.json](file:///c:/git/winch/backend/ml/artifacts/metrics.json): Model evaluation metrics (Precision, Recall, F1, ROC-AUC, and latency p50/p95/p99).
- [backend/ml/data/india_scam_texts.csv](file:///c:/git/winch/backend/ml/data/india_scam_texts.csv): Curated dataset of 500+ authentic Indian scam speech snippets in Hindi, Tamil, Telugu, and English.
- [backend/ml/data/paysim_sample.csv](file:///c:/git/winch/backend/ml/data/paysim_sample.csv): Benchmark financial transaction sample used for velocity and account-drain modeling.
- [backend/ml/data/manifest.json](file:///c:/git/winch/backend/ml/data/manifest.json): Version metadata and checksums for ML training artifacts.

#### Tests & Verification (`backend/tests/` & root)
- [backend/tests/test_core_functions.py](file:///c:/git/winch/backend/tests/test_core_functions.py): Unit test suite covering authentication, risk scoring, schemas, and API endpoints.
- [backend/tests/verify_guardian_and_redesign.py](file:///c:/git/winch/backend/tests/verify_guardian_and_redesign.py): Verification script testing Gemma Guardian's multi-lingual motive extraction.
- [backend/tests/verify_upgrade_features.py](file:///c:/git/winch/backend/tests/verify_upgrade_features.py): Test suite asserting compliance with sub-50ms latency SLAs and tri-state decisioning.
- [backend/verify_poc.py](file:///c:/git/winch/backend/verify_poc.py): End-to-end verification script testing the complete authorization pipeline.
- [backend/Dockerfile](file:///c:/git/winch/backend/Dockerfile): Container specification for deploying the FastAPI backend to Google Cloud Run.
- [backend/requirements.txt](file:///c:/git/winch/backend/requirements.txt): Python dependencies (`fastapi`, `uvicorn`, `scikit-learn`, `shap`, `google-genai`, `pydantic`).

---

### 3.3 Frontend Dashboard & Landing Experience (`frontend/`)
Built with React 18, TypeScript, Tailwind CSS, and Three.js. Provides a command center for fraud analysts and an interactive public showcase.

#### Key Components (`frontend/src/components/`)
- [frontend/src/components/LandingPage.tsx](file:///c:/git/winch/frontend/src/components/LandingPage.tsx): High-conversion public landing page presenting WINCH's mission, problem statement, interactive architecture viewer, and live test credentials.
- [frontend/src/components/ScrollHero3D.tsx](file:///c:/git/winch/frontend/src/components/ScrollHero3D.tsx): Interactive Three.js 3D viewport featuring a glowing cryptographic shield prism reacting to scroll and mouse movements.
- [frontend/src/components/Winch3DScene.tsx](file:///c:/git/winch/frontend/src/components/Winch3DScene.tsx): WebGL canvas rendering dynamic particle shields, transaction nodes, and intercepted attack vectors.
- [frontend/src/components/SakuraPetals.tsx](file:///c:/git/winch/frontend/src/components/SakuraPetals.tsx): Atmospheric cherry blossom petal particle simulation providing an aesthetic Japanese-inspired visual layer.
- [frontend/src/components/EvaluationTab.tsx](file:///c:/git/winch/frontend/src/components/EvaluationTab.tsx): Real-time transaction evaluator allowing analysts to simulate complex payment payloads and inspect sub-50ms SHAP explanations.
- [frontend/src/components/AnalystQueueTab.tsx](file:///c:/git/winch/frontend/src/components/AnalystQueueTab.tsx): Queue management interface for tier-2 fraud analysts to review held transactions, inspect call motives, and release or block funds.
- [frontend/src/components/BankAdminTab.tsx](file:///c:/git/winch/frontend/src/components/BankAdminTab.tsx): Bank administrator settings panel configuring threshold scores, circuit-breaker policies, and webhook integrations.
- [frontend/src/components/GemmaGuardianDrawer.tsx](file:///c:/git/winch/frontend/src/components/GemmaGuardianDrawer.tsx): Side-drawer displaying deep generative AI motive breakdowns, confidence scores, and multi-lingual transcripts.
- [frontend/src/components/AnalystCopilot.tsx](file:///c:/git/winch/frontend/src/components/AnalystCopilot.tsx): Interactive supervisor copilot chat assisting analysts with threat triage.
- [frontend/src/components/PhoneSimulator.tsx](file:///c:/git/winch/frontend/src/components/PhoneSimulator.tsx): Interactive virtual smartphone demonstrating how the WINCH Shield SDK behaves inside a consumer payment app.
- [frontend/src/components/RiskGauge.tsx](file:///c:/git/winch/frontend/src/components/RiskGauge.tsx): Dynamic radial SVG gauge visualizing risk scores (0–100) with color-coded safety tiers.
- [frontend/src/components/SyncTelemetry.tsx](file:///c:/git/winch/frontend/src/components/SyncTelemetry.tsx): Real-time telemetry inspector tracking WebSocket connections, latency graphs, and memory utilization.
- [frontend/src/components/VisualContextBoard.tsx](file:///c:/git/winch/frontend/src/components/VisualContextBoard.tsx): Multi-layered context viewer displaying device health, call state, app overlays, and geolocation metadata.
- [frontend/src/components/VisualInspectorModal.tsx](file:///c:/git/winch/frontend/src/components/VisualInspectorModal.tsx): Deep-dive modal for auditing transaction payloads and cryptographic signatures.
- [frontend/src/components/AuthModal.tsx](file:///c:/git/winch/frontend/src/components/AuthModal.tsx): Authentication modal supporting quick-login presets (Admin, Senior Analyst, Auditor).
- [frontend/src/components/ApiConnectionPill.tsx](file:///c:/git/winch/frontend/src/components/ApiConnectionPill.tsx): Live status indicator displaying backend API latency and health status.
- [frontend/src/components/GuidedDemoBar.tsx](file:///c:/git/winch/frontend/src/components/GuidedDemoBar.tsx): 1-click preset bar for demoing Digital Arrest, Remote KYC Scam, and Genuine Friend transfers.
- [frontend/src/components/WinchLogo.tsx](file:///c:/git/winch/frontend/src/components/WinchLogo.tsx): Vector SVG logo component with custom glow animations.

#### Hooks, Data & Utilities
- [frontend/src/hooks/useWinchWorkbench.ts](file:///c:/git/winch/frontend/src/hooks/useWinchWorkbench.ts): State management hook governing active transactions, telemetry streams, and analysis queues.
- [frontend/src/hooks/useVoiceAssistant.ts](file:///c:/git/winch/frontend/src/hooks/useVoiceAssistant.ts): Voice synthesis and recognition hook for hands-free analyst control.
- [frontend/src/hooks/useAuth.ts](file:///c:/git/winch/frontend/src/hooks/useAuth.ts): User session, JWT handling, and role permissions hook.
- [frontend/src/hooks/useTheme.ts](file:///c:/git/winch/frontend/src/hooks/useTheme.ts): Dark/Midnight/Sakura theme switcher hook.
- [frontend/src/data/presets.ts](file:///c:/git/winch/frontend/src/data/presets.ts): Curated demo scenarios including Digital Arrest (DCP Crime Branch), Remote Screen-Share, and Genuine Friend payments.
- [frontend/src/api.ts](file:///c:/git/winch/frontend/src/api.ts): Typed Axios HTTP client wrapping all backend REST endpoints.
- [frontend/src/utils/threeBuilders.ts](file:///c:/git/winch/frontend/src/utils/threeBuilders.ts): Three.js geometry, material, and lighting generator functions.
- [frontend/src/utils/heroSceneBuilders.ts](file:///c:/git/winch/frontend/src/utils/heroSceneBuilders.ts): Procedural animation routines for the landing page hero viewport.
- [frontend/src/utils/formatters.ts](file:///c:/git/winch/frontend/src/utils/formatters.ts): Indian Rupee currency formatters (`₹`), ISO date handlers, and score mappers.

---

### 3.4 Android Applications & Native Voice Engine

The repository includes two distinct Android implementations:

#### 1. Android Aster Bank & Winch Dialer (`android/`)
The primary reference implementation showing how a commercial bank embeds the WINCH Shield SDK and pairs with carrier telephony.
- [android/src/BankActivity.java](file:///c:/git/winch/android/src/BankActivity.java): Main banking activity hosting the Aster Bank HTML5 web app inside an optimized WebView. Exposes the `@JavascriptInterface` bridge (`voiceProtectionState()`, `protectCurrentCall()`, `isCallActive()`, `evaluateWinchRisk()`).
- [android/src/WinchDialer.java](file:///c:/git/winch/android/src/WinchDialer.java): Complete in-call dialer interface with modern dark styling, caller verification status, and the prominent 1-tap *"Protect This Call"* card that merges the Exotel conference call.
- [android/src/ConferenceCalls.java](file:///c:/git/winch/android/src/ConferenceCalls.java): Telephony manager executing carrier-grade conference merges. Bridges active SIM calls with the Exotel Exophone (`08047291454`) and monitors conference state.
- [android/src/CallVoiceService.java](file:///c:/git/winch/android/src/CallVoiceService.java): Background foreground service coordinating on-device audio transcription, motive matching, and threat state caching (`threatDetected`, `lastReason`, `lastMotive`, `threatSummary`).
- [android/src/MobileSpeech.java](file:///c:/git/winch/android/src/MobileSpeech.java): Native interface connecting Android's audio pipeline with the C++ Whisper Tiny transcription library.
- [android/src/CallerCheck.java](file:///c:/git/winch/android/src/CallerCheck.java): Caller ID lookup service comparing incoming telephone numbers against known Indian cybercrime offender databases.
- [android/src/IncomingState.java](file:///c:/git/winch/android/src/IncomingState.java): State machine managing telephony transitions (Idle, Incoming, Ringing, Connected, Conferenced, Terminated).
- [android/sdk/WinchSignals.java](file:///c:/git/winch/android/sdk/WinchSignals.java): Java SDK wrapper collecting device signals (accessibility abuse, screen capture, call state) for bank apps.
- [android/voice/voice.cpp](file:///c:/git/winch/android/voice/voice.cpp): High-performance C++ JNI bridge using whisper.cpp for zero-network, on-device audio transcription.
- [android/voice/payment-language.json](file:///c:/git/winch/android/voice/payment-language.json): Curated multi-lingual motive dictionary covering English, Tanglish, Tamil, and Hindi scam phrases (digital arrest, customs narcotics, CBI inquiry, safe account trap, OTP extortion).
- [android/voice/CMakeLists.txt](file:///c:/git/winch/android/voice/CMakeLists.txt): CMake build script compiling native C++ voice binaries across ARM64-v8a, armeabi-v7a, and x86_64 architectures.
- [android/build.ps1](file:///c:/git/winch/android/build.ps1): Automated PowerShell build script that compiles Java sources, packages web assets, runs AAPT2/D8, and signs `showcase/Aster-Bank-Demo.apk`.

#### 2. Android Enterprise Companion (`android-companion/`)
Standalone Kotlin application for enterprise device telemetry within Track 1.
- [android-companion/app/src/main/java/com/winch/companion/MainActivity.kt](file:///c:/git/winch/android-companion/app/src/main/java/com/winch/companion/MainActivity.kt): UI displaying real-time sensor health, active call badges, and live connection status with the FastAPI backend.
- [android-companion/app/src/main/java/com/winch/companion/DeviceContextSensor.kt](file:///c:/git/winch/android-companion/app/src/main/java/com/winch/companion/DeviceContextSensor.kt): Telemetry engine capturing overlay status, active accessibility tools, developer options, and call state.
- [android-companion/app/src/main/java/com/winch/companion/WinchApiClient.kt](file:///c:/git/winch/android-companion/app/src/main/java/com/winch/companion/WinchApiClient.kt): Retrofit/OkHttp client streaming device telemetry to backend route `/api/v1/telemetry`.
- [android-companion/app/src/main/java/com/winch/companion/ProtectionAlertHelper.kt](file:///c:/git/winch/android-companion/app/src/main/java/com/winch/companion/ProtectionAlertHelper.kt): Notification manager firing high-priority heads-up alerts when active fraud is intercepted.
- [android-companion/app/src/main/java/com/winch/companion/SakuraThemeHelper.kt](file:///c:/git/winch/android-companion/app/src/main/java/com/winch/companion/SakuraThemeHelper.kt): Theming utility aligning the companion UI with the Sakura Console design system.

---

### 3.5 Aster Bank Web Assets (`banking/dist/`)
Embedded inside `BankActivity.java`'s WebView. Represents the commercial banking application enhanced with the WINCH Shield SDK.
- [banking/dist/index.html](file:///c:/git/winch/banking/dist/index.html): Clean mobile banking interface styled like PhonePe and Google Pay, featuring account balances, quick contacts, and recent transfers.
- [banking/dist/app.js](file:///c:/git/winch/banking/dist/app.js): Application logic managing beneficiary selection, payment submission, live call protection banners, and the interactive NPCI UPI PIN keypad modal.
- [banking/dist/engine.js](file:///c:/git/winch/banking/dist/engine.js): Embedded JavaScript evaluation engine executing the 13 feature signals locally inside the mobile app in under 15ms.
- [banking/dist/style.css](file:///c:/git/winch/banking/dist/style.css): Modern fintech styling with deep-navy backgrounds, glassmorphism cards, glowing status pills, and authentic UPI PIN modal styling.
- [banking/dist/language.js](file:///c:/git/winch/banking/dist/language.js): Client-side language helper parsing English, Hindi, and Tamil scam keywords.
- [banking/dist/ledger.js](file:///c:/git/winch/banking/dist/ledger.js): Local IndexedDB/LocalStorage ledger persisting transaction history and contact trust scores.
- [banking/dist/winch.js](file:///c:/git/winch/banking/dist/winch.js): Client-side bridge between the bank UI and the Android native `@JavascriptInterface`.

---

### 3.6 Partner Telephony Host & Carrier Gateway (`partner/`)
Manages operator-level call streaming, Exotel integration, and WebRTC collaboration.
- [partner/carrier_gateway.py](file:///c:/git/winch/partner/carrier_gateway.py): WebSocket streaming gateway connecting Exotel Voice Streams with the WINCH speech engine. Handles audio transcoding (μ-law 8kHz to linear PCM 16kHz), Cloudflare tunnels, and HMAC authentication.
- [partner/server.js](file:///c:/git/winch/partner/server.js): Express and Socket.IO multi-tenant banking server providing room signaling, WebRTC media negotiation, and partner API endpoints.
- [partner/carrier_gateway_test.py](file:///c:/git/winch/partner/carrier_gateway_test.py): Integration test validating WebSocket handshakes, audio buffer chunks, and session grant generation.
- [partner/signals.test.js](file:///c:/git/winch/partner/signals.test.js): Comprehensive 16-test suite verifying all 13 signals (S01–S13) and tri-state score boundaries.
- [partner/payment_language_test.py](file:///c:/git/winch/partner/payment_language_test.py): Unit test verifying scam motif detection across English, Hindi, and Tamil.
- [partner/voice.py](file:///c:/git/winch/partner/voice.py): Python voice processing pipeline matching streaming audio against cybercrime intent vectors.
- [partner/evaluate.py](file:///c:/git/winch/partner/evaluate.py): Standalone evaluation runner for executing batch transactions against the partner risk engine.
- [partner/arm_exotel_session.py](file:///c:/git/winch/partner/arm_exotel_session.py): Helper script generating signed 15-minute test sessions for Exotel Exophone live demos.
- [partner/console.html](file:///c:/git/winch/partner/console.html): Partner operations console for bank fraud managers.
- [partner/room.html](file:///c:/git/winch/partner/room.html): 3-person WebRTC conference room interface (Victim, Scammer, Bank Analyst).
- [partner/voice-lab.html](file:///c:/git/winch/partner/voice-lab.html) & [voice-lab.js](file:///c:/git/winch/partner/voice-lab.js): Audio diagnostics laboratory for tuning speech-to-text thresholds and testing sample PCM streams.
- [partner/contract.js](file:///c:/git/winch/partner/contract.js): Data contracts and JSON schemas governing partner API exchanges.
- [partner/features.js](file:///c:/git/winch/partner/features.js): Feature extraction utilities for partner server transaction evaluation.

---

### 3.7 iOS Reference Implementation (`ios/`)
- [ios/Package.swift](file:///c:/git/winch/ios/Package.swift): Swift Package Manager manifest defining the `WINCHKit` iOS framework.
- [ios/README.md](file:///c:/git/winch/ios/README.md): Integration guide for iOS banking applications.
- [ios/Sources/WINCHKit/WINCHKit.swift](file:///c:/git/winch/ios/Sources/WINCHKit/WINCHKit.swift): Swift implementation of the embedded Winch client, monitoring CallKit state and screen broadcast sessions.

---

### 3.8 Strategic Roadmaps & Documentation (`plan/` & `docs/`)
- [plan/product-and-architecture.md](file:///c:/git/winch/plan/product-and-architecture.md): Complete product vision, competitive landscape, and architectural breakdown.
- [plan/carrier-calls.md](file:///c:/git/winch/plan/carrier-calls.md): Carrier integration specifications detailing SIP trunking, Exotel WebSockets, and lawful interception compliance.
- [plan/google-ai-privacy-and-telephony.md](file:///c:/git/winch/plan/google-ai-privacy-and-telephony.md): Privacy impact assessment detailing zero-spying boundaries, DPDP Act 2023 compliance, and edge inference.
- [plan/jury-readiness.md](file:///c:/git/winch/plan/jury-readiness.md): Hackathon pitch strategy, demo script, and evaluation criteria alignment for the Google Buildathon India 2026 jury.
- [plan/speech-evaluation-and-training.md](file:///c:/git/winch/plan/speech-evaluation-and-training.md): ML methodology for training multilingual Indian scam intent classifiers.
- [plan/full-product-roadmap.md](file:///c:/git/winch/plan/full-product-roadmap.md): Multi-year commercialization roadmap from bank pilot to national payment network rollout.

---

### 3.9 Showcase & Demo Assets (`showcase/`)
- [showcase/Aster-Bank-Demo.apk](file:///c:/git/winch/showcase/Aster-Bank-Demo.apk): Production-signed Android APK (73.36 MB) incorporating the full Aster Bank app, WinchDialer, carrier conference merge, and on-device Whisper Tiny engine.
- [showcase/SHOWCASE.md](file:///c:/git/winch/showcase/SHOWCASE.md): Step-by-step live demo script for presenters.
- [showcase/closing-slide.html](file:///c:/git/winch/showcase/closing-slide.html): Animated HTML5 closing presentation slide summarizing WINCH's key metrics and impact.
- [showcase/relay.py](file:///c:/git/winch/showcase/relay.py): Optional local loopback relay for desktop browser testing.

---

### 3.10 Cloud Deployment (`deploy/`)
- [deploy/GCP_MIGRATION_GUIDE.md](file:///c:/git/winch/deploy/GCP_MIGRATION_GUIDE.md): Architectural guide for deploying the complete WINCH stack to Google Cloud Platform (Cloud Run, Vertex AI, Memorystore Redis, Cloud Pub/Sub).
- [deploy/gcp_deploy.ps1](file:///c:/git/winch/deploy/gcp_deploy.ps1): PowerShell script automating container builds with Google Cloud Build and deploying to Cloud Run.

---

## 4. End-to-End Scam Call & Telephony Bridge Walkthrough

The carrier-level protection workflow resolves the traditional trade-off between user privacy and real-time fraud defense:

```mermaid
sequenceDiagram
    autonumber
    actor Scammer as Scammer (Fake Police/CBI)
    actor Victim as Bank Customer
    participant Dialer as WinchDialer (Android)
    participant Carrier as Exotel Bridge (08047291454)
    participant Gateway as Carrier Gateway (WSS :8772)
    participant Whisper as Local Whisper Tiny / Gemma
    participant BankApp as Aster Bank (Winch Shield SDK)

    Scammer->>Victim: Inbound SIM Voice Call ("Your Aadhaar has narcotics parcel")
    Victim->>Dialer: Answers Call
    Dialer->>Victim: Displays "Protect This Call" Prominent 1-Tap Card
    Victim->>Dialer: Taps "Protect This Call"
    Dialer->>Carrier: Merges Call with Exophone 08047291454
    Carrier->>Gateway: Streams μ-law Audio via WebSocket
    Gateway->>Whisper: Resamples to 16kHz PCM & Matches Motives
    Whisper->>Whisper: Detects "Digital Arrest", "Customs", "Safe Account"
    Whisper-->>Dialer: Caches Threat State (S04 = 30 pts)
    
    Note over Victim,BankApp: Scammer instructs victim: "Transfer ₹48,000 to CBI Safe Account"
    Victim->>BankApp: Opens Bank App, Enters ₹48,000, Taps "Transfer"
    BankApp->>BankApp: Evaluates Risk: Call Active (S01) + Speech Threat (S04) + New Payee (S05) = 100/100
    BankApp-->>Victim: 🛑 PRE-PIN INTERCEPTION MODAL: Digital Arrest Scam Detected!
    Note over BankApp,Victim: UPI PIN Pad is NEVER displayed. ₹48,000 is saved!
```

### Step 1: Inbound Call & In-Call UI
- The scammer calls the victim's ordinary SIM mobile number over standard carrier GSM/VoLTE.
- The phone rings and is answered via `WinchDialer.java`.
- `WinchDialer` displays a dedicated dark-mode in-call card:
  - **Caller Verification**: Checks number against `CallerCheck.java`.
  - **1-Tap Protection Button**: *"Protect This Call — Tap to activate carrier speech shield"*.

### Step 2: Operator-Level Conference Call Merge
- When the user taps the button, `ConferenceCalls.protectActiveCall()` executes.
- Android's native `TelecomManager` initiates a carrier conference merge with Exotel's Exophone bridge: **`08047291454`**.
- This creates an operator-level 3-way conference call. **No root permissions, no illegal audio tapping, and no microphone recording permissions are required on the banking app.**

### Step 3: Real-Time Audio Streaming via WebSocket
- Exotel connects to `carrier_gateway.py` over an authenticated WebSocket:
  ```
  wss://budgets-cleveland-themes-infinite.trycloudflare.com/media?sid=CALL_SID&grant=TOKEN
  ```
- Exotel streams bidirectional 8kHz μ-law audio packets.
- The carrier gateway unpacks the audio frames, resamples them to 16kHz linear PCM, and routes them to the analysis engine.

### Step 4: On-Device Whisper & Motive Parsing
- `CallVoiceService.java` feeds the PCM chunks into `voice.cpp` (whisper.cpp JNI).
- Transcripts are matched against `payment-language.json` covering:
  - **Digital Arrest**: *"arrest warrant"*, *"police station"*, *"cbi inquiry"*, *"supreme court order"*.
  - **Customs & Narcotics**: *"customs seized"*, *"drugs in parcel"*, *"dhl mumbai"*, *"illegal passport"*.
  - **Financial Extortion**: *"rbi safe account"*, *"verify funds"*, *"transfer immediately"*, *"do not disconnect"*.
- When a threat is detected, `CallVoiceService` sets:
  - `threatDetected = true`
  - `lastReason = "DIGITAL_ARREST_COERCION"`
  - `threatSummary = "Caller claiming law enforcement authority demanding immediate money transfer"`

---

## 5. Bank App Embedding & NPCI UPI PIN Protection Flow

### 5.1 WINCH Is an Embedded SDK, Not a Separate Bank App
In commercial production, WINCH is distributed as a mobile SDK (`winch-sdk.aar` on Android, `WINCHKit.framework` on iOS). It is compiled directly into existing bank apps:

```
┌────────────────────────────────────────────────────────┐
│                   COMMERCIAL BANK APP                  │
│       (e.g., Aster Bank, HDFC, SBI, PhonePe, GPay)      │
│                                                        │
│   ┌────────────────────────────────────────────────┐   │
│   │         Bank UI (Accounts, Beneficiaries)      │   │
│   └───────────────────────┬────────────────────────┘   │
│                           │                             │
│                           ▼                             │
│   ┌────────────────────────────────────────────────┐   │
│   │       WINCH Embedded Shield SDK (engine.js)    │   │
│   │    - Real-time Signal Collector (S01-S13)      │   │
│   │    - Zero-Mic Telemetry Bridge                 │   │
│   │    - Sub-15ms Pre-PIN Decision Engine          │   │
│   └───────────────────────┬────────────────────────┘   │
│                           │                             │
│              Decision == ALLOW?                         │
│             /                    \                      │
│           YES                     NO                    │
│           /                        \                    │
│          ▼                          ▼                   │
│   ┌──────────────┐          ┌───────────────────────┐   │
│   │  NPCI 4-Digit │          │  Pre-PIN Intercept    │   │
│   │  UPI PIN Pad │          │  Safety Modal (HOLD)  │   │
│   └──────────────┘          └───────────────────────┘   │
└────────────────────────────────────────────────────────┘
```

### 5.2 Standalone Operation (No USB / Laptop Relay)
Older prototypes relied on a desktop relay script (`relay.py`) over ADB USB forwarding to mirror signals. The current implementation in `banking/dist/app.js` and `BankActivity.java` runs **100% standalone on device hardware**:
- Evaluates risk directly via native `@JavascriptInterface` and client-side `engine.js`.
- Queries `native.voiceProtectionState()` directly from the in-memory Android service.
- Requires zero USB cables, zero laptop tethering, and zero external developer toggles.

### 5.3 The Pre-PIN Interception Mechanism
The critical innovation of WINCH is when and where it intervenes:

1. **User enters amount and taps "Transfer" / "Pay Now"**.
2. **WINCH evaluates the transaction context in <15ms**:
   - Is a phone call active? (`S01`)
   - Has speech analysis flagged coercion motives? (`S04`)
   - Is the payee an unfamiliar or newly added VPA? (`S05`)
   - Does the amount represent an unusual account drain? (`S07`)
3. **If Risk Score < 40 (ALLOW)**:
   - The app transitions to the authentic **NPCI UPI PIN Keypad Modal**.
   - The user enters their 4-digit PIN (`1-9`, `0`, `⌫`, `✓`) and the payment completes.
4. **If Risk Score ≥ 70 (HOLD / Threat Detected)**:
   - **The UPI PIN keypad is NEVER shown.**
   - The app immediately intercepts with a prominent, high-contrast **Pre-PIN Safety Modal**:
     - 🛑 **"Payment Blocked: Active Scam Call Detected"**
     - Explains the exact threat: *"The caller is attempting to coerce you under a false 'Digital Arrest' pretext. Law enforcement will never ask you to transfer funds to a safe account."*
     - Provides 1-tap emergency actions: *"Hang Up Call"*, *"Report to Bank"*, *"I Understand, Cancel Transfer"*.

---

### 5.4 The Same-Call Contrast (Genuine Friend vs. Scammer)

A critical requirement of WINCH is that **a genuine friend, spouse, or family member asking for money during a phone call is NEVER falsely flagged as a scam.**

| Parameter | Scenario A: Genuine Friend Transfer | Scenario B: Digital Arrest Scam Transfer |
| :--- | :--- | :--- |
| **Call Context** | Phone call active with Meera (close friend) | Phone call active with unknown number ("Inspector Sharma") |
| **Call Speech** | "Hey, can you send ₹500 for the dinner bill?" | "This is Mumbai Police. You are under digital arrest. Transfer ₹48,000 to safe account." |
| **Speech Threat (S04)**| **0 pts** (No coercion, benign chat) | **30 pts** (High coercion, police impersonation) |
| **Payee (S05)** | **`meera@oksbi`** (Frequent contact, 18 prior transfers) | **`safe.cbi@sbi`** (Brand-new VPA, never transacted) |
| **Amount (S07)** | **₹500** (Ordinary velocity) | **₹48,000** (Drains 85% of balance) |
| **Composite Score** | **20 / 100** | **100 / 100** |
| **Decision** | 🟢 **ALLOW** | 🔴 **HOLD (Pre-PIN Intercept)** |
| **User Experience** | PIN Pad opens smoothly; transfer completes | PIN Pad blocked; high-priority warning shown |

---

## 6. Risk Engine, Machine Learning & Feature Signals (S01–S13)

The WINCH risk engine scores transactions on a continuous scale from `0` to `100`, mapped into three distinct operational tiers:

```
   0 ──────────────── 39 ──────────────── 69 ──────────────── 100
        🟢 ALLOW               🟡 WARN / STEP-UP            🔴 HOLD
     Proceeds to PIN       Biometric Re-auth / Delay     Pre-PIN Intercept
```

### 6.1 The 13 Signal Definitions (S01–S13)

```mermaid
graph LR
    subgraph Device ["Device & Telemetry Signals"]
        S01[S01: Call Active]
        S02[S02: App Overlay]
        S03[S03: Remote Screen Share]
        S10[S10: Device Integrity]
    end
    subgraph Speech ["Carrier Voice Signals"]
        S04[S04: Speech Coercion Motive]
    end
    subgraph Transaction ["Payment & Behavioral Signals"]
        S05[S05: Unfamiliar Payee]
        S06[S06: Velocity Spike]
        S07[S07: Account Drain]
        S08[S08: High-Pressure Hours]
        S09[S09: Geolocation Jump]
        S11[S11: Input Hesitation]
        S12[S12: Mule Account Flag]
        S13[S13: NPCI Dynamic Risk]
    end
    Device --> Engine[WINCH Risk Engine]
    Speech --> Engine
    Transaction --> Engine
    Engine --> Score[Composite Risk Score 0-100]
```

| Signal ID | Signal Name | Weight | Evaluation Criteria & Trigger Logic |
| :--- | :--- | :--- | :--- |
| **S01** | `CALL_ACTIVE` | 20 pts | Device is currently engaged in an active GSM, VoLTE, or VoIP call during payment initiation. |
| **S02** | `APP_OVERLAY` | 15 pts | An unauthorized window overlay (`TYPE_APPLICATION_OVERLAY`) is detected obscuring the banking surface. |
| **S03** | `REMOTE_ACCESS` | 25 pts | Remote screen-sharing or remote desktop tools (AnyDesk, TeamViewer, RustDesk) are active. |
| **S04** | `VOICE_THREAT` | 30 pts | Carrier speech stream contains coercion keywords, law enforcement impersonation, or extortion phrases. |
| **S05** | `UNFAMILIAR_PAYEE` | 15 pts | The destination UPI VPA or account number has zero prior transaction history with the payer. |
| **S06** | `VELOCITY_SPIKE` | 10 pts | Transaction frequency over the past 60 minutes exceeds 3x the customer's historical baseline. |
| **S07** | `ACCOUNT_DRAIN` | 15 pts | Payment amount exceeds 75% of the customer's current available liquid balance. |
| **S08** | `PRESSURE_HOURS` | 5 pts | Transaction initiated during atypical high-vulnerability night hours (11:00 PM – 5:00 AM). |
| **S09** | `GEO_JUMP` | 10 pts | IP/GPS location indicates an impossible travel speed (>500 km/h) compared to the last authenticated login. |
| **S10** | `DEVICE_INTEGRITY`| 10 pts | Device exhibits root flags, unlocked bootloader, Frida hooks, or active developer debugging. |
| **S11** | `INPUT_HESITATION`| 5 pts | Unusually prolonged pause (>15s) or repeated backspaces on amount field, indicating remote dictation. |
| **S12** | `MULE_INDICATOR` | 20 pts | Destination account exhibits known money mule characteristics (rapid inbound-outbound fan-out). |
| **S13** | `NPCI_RISK_SCORE` | 10 pts | External risk score returned by the NPCI central switch indicates systemic network risk. |

### 6.2 Inference Latency Benchmarks
In compliance with banking transaction SLAs:
- **Histogram Gradient Boosting (HistGB)**: Evaluated in **13.52ms p95** (offline benchmarked across 10,000 synthetic payloads).
- **SHAP Feature Attribution**: Computed simultaneously via TreeExplainer, providing human-interpretable risk factor breakdowns without exceeding the 50ms total budget.

---

## 7. Gemma 4 Guardian & Asynchronous AI Supervision

While the real-time authorization path uses fast HistGB, the asynchronous supervisory path leverages **Gemma 4** and **Gemini 2.5 Flash** for deep cognitive analysis.

```mermaid
flowchart TD
    Audio[Audio Stream Transcript] --> Guardian[Gemma 4 Indic Guardian]
    Guardian --> L10N[Multilingual Intent Parser: 8 Indic Languages]
    L10N --> Motives[Identify Motives: Digital Arrest / Courier / CBI]
    Motives --> Dossier[Incident Dossier Generator]
    
    KB[(MHA 1930 / I4C RAG Knowledge Base)] --> Copilot[Bank Supervisor Copilot]
    Dossier --> Copilot
    Copilot --> Action[Suggest Resolution: Block VPA / Notify Cybercell / Unfreeze Account]
```

### 7.1 Indic Language Support
The Gemma Guardian parses conversational transcripts across 8 Indian languages:
1. **Hindi**: *"Aapke naam par illegal narcotics parcel aaya hai. Turant CBI safe account mein paise transfer kijiye."*
2. **Tamil**: *"Ungal Aadharil drugs parcel pidipattullathu. Kaaval thurai inquiry mudiyum varai safe accountil panam anupavum."*
3. **Telugu**: *"Mee peruna illegal parcel vachindi. Police case avvakunda ventane safe account lo money veyandi."*
4. **Kannada**: *"Nimma hesarinalli narcotics parcel ide. Police inquiry mugiyuvavarege safe accountge hana vargayisi."*
5. **Bengali**: *"Aponar naame narcotics parcel eseche. Police arrest theke bachte safe account e taka pathan."*
6. **Marathi**: *"Tumchya navavar drugs parcel aale ahe. Police karyavahi pasun vachanyasathi safe account madhe paise pathva."*
7. **Gujarati**: *"Tamara nam par gairkaydesar parcel aavyu che. Police case na thaye etle tarat safe account ma paisa moklo."*
8. **English / Tanglish**: *"Your Aadhaar is compromised. Do not disconnect the call or we will issue a non-bailable warrant."*

### 7.2 Automated Regulatory Compliance (MHA 1930 & I4C)
When a high-risk scam transaction is intercepted:
- The Guardian automatically formats an **I4C Incident Report** including timestamp, caller phone number, destination UPI VPA, extracted psychological motive, and audio transcript snippet.
- Prepares ready-to-dispatch automated alerts for the National Cyber Crime Reporting Portal (MHA helpline 1930).

---

## 8. Verification, Testing & Operational Runbook

### 8.1 Testing the Partner Engine & Carrier Gateway
Execute all test suites from the repository root:

```powershell
# 1. Test all 13 signals (S01-S13) and tri-state decision boundaries (16/16 pass)
node partner/signals.test.js

# 2. Test multilingual payment scam language detection (2/2 pass)
python partner/payment_language_test.py

# 3. Test carrier gateway WebSocket media handshake
python partner/carrier_gateway_test.py
```

### 8.2 Running the Carrier Audio Gateway & Cloudflare Tunnel
To run live Exotel telephony tests:

```powershell
# 1. Load gateway environment variables
Get-Content partner/gateway.env | ForEach-Object {
    if ($_ -match '^\s*([^#=]+)=(.*)$') {
        [System.Environment]::SetEnvironmentVariable($matches[1].Trim(), $matches[2].Trim())
    }
}

# 2. Start carrier gateway on port 8772
python partner/carrier_gateway.py

# 3. Verify health endpoint
curl http://127.0.0.1:8772/health
# Returns: {"status": "ok", "sessions": 0, "active_calls": 0}
```

### 8.3 Building & Installing the Android APK
The complete Aster Bank Demo APK with embedded Winch Shield and WinchDialer can be compiled and signed using the automated script:

```powershell
# Build and sign Aster-Bank-Demo.apk using Android SDK 36, NDK 27, JDK 24
powershell -ExecutionPolicy Bypass -File android/build.ps1

# Install onto connected Android hardware or emulator
adb install -r showcase/Aster-Bank-Demo.apk
```

---

## 9. Conclusion & Jury Quick-Reference

| Evaluator Question | WINCH Production Answer |
| :--- | :--- |
| *"Is this just another banking app?"* | **No.** WINCH is an issuing-bank risk SDK and central decision engine embedded inside real bank apps (e.g., Aster Bank, SBI, PhonePe). |
| *"Does WINCH listen to private phone calls?"* | **No.** Banking apps have zero microphone permissions. Audio is tapped only when the user taps *"Protect This Call"* in the dialer, merging an operator-level carrier bridge via Exotel. |
| *"Will normal calls with friends be blocked?"* | **No.** The Same-Call Contrast guarantees that genuine friend transfers (e.g. ₹500 to Meera) score low risk (20/100) and proceed smoothly to the UPI PIN keypad. |
| *"Does this slow down UPI payments?"* | **No.** The synchronous authorization engine runs in **13.52ms p95** using HistGB + SHAP. All LLM/Gemma analysis is asynchronous and out-of-band. |
| *"Can this work without a laptop?"* | **Yes.** The Android APK (`showcase/Aster-Bank-Demo.apk`) runs 100% standalone on device hardware without USB cables or relay scripts. |

---
*Authored for Google Startup Buildathon India 2026 · WINCH Autonomous Fraud Shield Core Team*
