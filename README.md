<div align="center">
  <img src="docs/images/winch-logo.svg" alt="WINCH Folded-W Shield Crest" width="88" height="88" />
  <h1>WINCH — Contextual Payment Fraud Shield</h1>
  <p><strong>Pause the scam before the PIN drops.</strong></p>
  <p>
    An issuing-bank contextual fraud defense layer built for <strong>Google Startup Buildathon India 2026</strong> — combining sub-50 ms calibrated risk scoring, interactive 3D &amp; Sakura telemetry, an 8-language Voice/Text <strong>Gemma 4 Human Guardian</strong>, and a zero-spy Android Companion APK.
  </p>
  <p>
    <code>ISSUING_BANK Authority</code> • <code>&lt; 50 ms Sync Gate (p95 13.52 ms)</code> • <code>PR-AUC 0.8102 • ECE 0.005</code> • <code>Zero Mic / Zero SMS Spying</code>
  </p>
</div>

> **Simulated PoC Notice:** This repository demonstrates the complete WINCH architecture in a local and Google Cloud PoC environment. It contains **no live core-banking, NPCI, or TPAP switch integration**, performs **zero background call recording, SMS inbox reading, Accessibility spying, or overlay hijacking**, and strictly preserves **issuing-bank final authorization ownership** (`decision_owner = "ISSUING_BANK"`).

---

## Visual Walkthrough

<p align="center">
  <img src="docs/images/winch-3d-hero-landing.png" alt="WINCH Interactive 3D Scroll Showcase Landing Page" width="100%" />
</p>
<p align="center">
  <em>Interactive 3D Scroll Showcase featuring the sculpted Folded-W Shield Prism, cursor-reactive Winchy Neon Mascot, Antigravity particle field, and floating bottom chapter scrubber dock.</em>
</p>

| Same-Call Contrast (`₹48k Held` vs `₹500 Allowed`) | Sakura Console (Midnight / Daylight + Visual Shield Map) |
| :---: | :---: |
| <img src="docs/images/winch-same-call-contrast.png" alt="WINCH Same-Call Contrast" width="100%" /> | <img src="docs/images/winch-sakura-console-midnight.png" alt="WINCH Sakura Console Visual Shield Map" width="100%" /> |

| Minimalistic Sakura Android Companion | Google Cloud India Sovereign Stack (`asia-south1`) |
| :---: | :---: |
| <img src="docs/images/winch-sakura-companion-android.jpg" alt="WINCH Android Companion Sakura Showcase" width="100%" /> | <img src="docs/images/winch-india-sovereign-cloud.png" alt="WINCH Google Cloud Sovereign India Architecture" width="100%" /> |

---

## The Story: Why WINCH Exists

### 1. The Coercion Gap in Indian Digital Payments
Legacy fraud systems assume attackers steal credentials silently from an unfamiliar IP address. Today's highest-loss Indian scams—**Digital Arrest calls** (impersonating CBI, Police, Customs, TRAI, or RBI), **AnyDesk/TeamViewer KYC takeovers**, and **UPI Collect/QR refund traps**—trick victims into authorizing transfers **from their own trusted phone, own biometrics, and own UPI PIN** while panicked on a live call.

### 2. Why Static Rules Break Everyday Banking
A naive rule like *"block every transaction during a phone call"* creates unacceptable false positives: a daughter calling her mother from a grocery store to confirm ₹500 should **never** get blocked.

**WINCH solves the Same-Call Contrast:**
- **₹45,000–₹48,000** sent on an active call to a **brand-new payee (6–8 min old)** + OTP requested on call + high DoT FRI threat → **`Risk Index 99 • HIGH / INTERVENE`** (paused cleanly before funds leave).
- **₹500** sent during the **exact same active phone call** to an **established family payee** → **`Risk Index 38 • LOW / ALLOW`** (clears seamlessly with zero friction).

### 3. Honest Channel & Privacy Boundaries
WINCH rejects surveillance-style consumer apps (no `RECORD_AUDIO` wiretapping, no `READ_SMS` inbox scraping, no `BIND_ACCESSIBILITY_SERVICE`, no third-party GPay overlay injection):
- **Inside the Issuing Bank's Own App (Embedded SDK):** Reads in-session hardware indicators via `AudioManager` (active voice/VoIP mode) and `DisplayManager` (virtual/mirrored display) plus explicit `FLAG_SECURE` window protection.
- **Across 3rd-Party UPI Apps (GPay / PhonePe / Paytm):** Handset telephony signals remain honestly marked `UNKNOWN` (lowering `signal_coverage` instead of coercing `UNKNOWN → FALSE`), while WINCH scores bank-side context (beneficiary age, OTP timing, amount deviation, limit change, velocity) at authorization time.

---

## System Architecture

WINCH isolates **deterministic real-time payment authorization (`< 50 ms`, zero LLMs)** from **off-path asynchronous AI explanation, investigation, and multilingual recovery**:

```mermaid
flowchart LR
  subgraph Device["Handset & Bank Channel Layer"]
    APP["Android Companion / Bank App\nFLAG_SECURE • AudioManager • DisplayManager"]
    TPAP["3rd-Party UPI Switch\nphone signals stay UNKNOWN"]
  end

  subgraph SyncGate["Synchronous Auth Path (< 50 ms, Zero LLMs)"]
    ING["POST /api/v1/risk/score\nTri-State Preserve + Freshness Check"]
    ML["Banking Policy Floors +\nIsotonic Calibrated HistGB + SHAP"]
    POLICY{"Shadow Mode\nor Thresholds"}
  end

  subgraph AsyncPath["Asynchronous Off-Path AI & Recovery"]
    PUB["Cloud Pub/Sub / Background Worker"]
    RAG["Playbook RAG (11 India SOPs)\ngemini-embedding-001 + Lexical Fallback"]
    GEMMA["Gemma 4 / Gemini\nAnalyst Brief + 8-Lang Human Guardian"]
    NCRP["1930 / cybercrime.gov.in\nEvidence Pack & Freeze Checklist"]
  end

  APP -->|in-session telemetry| ING
  TPAP -->|bank-side context| ING
  ING --> ML --> POLICY
  POLICY -->|ALLOW / WARN / INTERVENE| DB[("SQLite PoC /\nCloud SQL PG 16")]
  POLICY -->|case created off-path| PUB --> RAG --> GEMMA --> NCRP
```

---

## Key Capabilities Built

### 1. Interactive 3D Scroll Showcase (`/`)
- **Three.js Centerpiece (`ScrollHero3D.tsx` + `heroSceneBuilders.ts`):** Sculpted **Folded-W Shield Prism**, cursor-tracking **Neon Guardian Mascot (`"Winchy"`)**, and Antigravity-style interactive neon particle physics layered in front of giant chapter display typography (`WINCH`, `COERCION`, `PRECISION`, `CONTRAST`, `GUARDIAN`, `SOVEREIGN`).
- **Interactive Pitch Tools:** Live **Real-Handset ₹48,000 Demo Video modal** (`Ap7Ifdl1SdY`), **Same-Call Contrast** toggle (`₹48k` vs `₹500`), **8-language Voice Preview** (`SpeechSynthesis`), Google Cloud `asia-south1` topology, live **Android APK QR code**, team contact (`winch.startup@gmail.com`), and direct links matching the official Vercel landing (`landing/`).

### 2. 13-Signal Provenance Board, Kekava Call Engine & Server-Side Bank EWS
- **13-Signal Matrix (`S01`–`S13`, `SignalBoard13.tsx` + `backend/app/signal_board.py`):** Every transaction assessment renders all 13 signals across `Device (WINCH SDK)`, `Kekava engine` (optional on-device flags only — zero audio/text), `Bank EWS`, and `Derived` convergence (`S12`), plus the combined **Caller Verdict** (`NO CALL`, `NO SCAM SIGNS`, `SUSPICIOUS CALLER`, `LIKELY SCAMMER`).
- **Server-Side Bank EWS Anti-Forgery (`BankEwsControlCard.tsx` + `backend/app/ews.py`):** Live demo simulator for `S08` (new device binding `<24h`), `S13` (recent SIM swap `<72h`), and `S09` (limit/security reset) enforced server-side inside `apply_ews()` so mobile clients cannot forge EWS facts.
- **Consented Risk-Team Share & 1930 Authority Pack (`backend/app/extras.py`):** Explicit opt-in customer flow that shares flags/timings only (strictly refusing any `audio`, `transcript`, `call_text`, `recording`, `speech`, or `text` keys) and prepares `SIM-RPT-...` 1930 / `cybercrime.gov.in` packs.

### 3. Daylight & Midnight Sakura Console + Click-to-Ask Visual Shield Map
- **Sakura Portal (`AuthModal.tsx`) & Dual Polarity (`useTheme.ts`):** Airy Daylight Sakura default (`#FFF7FA` porcelain blush with drifting SVG cherry blossom petals) plus instant **Midnight Sakura** dark switch (`#120B18` deep plum), persistent in `localStorage`.
- **Visual Shield Map (`VisualContextBoard.tsx`) & Pop-Up Inspector (`VisualInspectorModal.tsx`):** Condenses **Transaction**, **Beneficiary**, **Devices & Signals**, **Why & Metrics**, **Communication & Help**, recent transaction pills, reason codes, and SHAP driver bars into clickable cards—tap any element to inspect numbers in plain English or ask Gemma 4 *"what is this about?"* in one click.

### 3. Human-Like Pan-India 8-Language Gemma 4 Guardian & Post-Loss Recovery
- **Backend Engine (`backend/app/gemma_guardian.py` + `rag_kb.py` + `ai_copilot.py`):**
  - Supports **Auto + 8 Indian Languages:** English (`en-IN`), Hindi (`hi-IN`), Tamil (`ta-IN`), Telugu (`te-IN`), Kannada (`kn-IN`), Malayalam (`ml-IN`), Marathi (`mr-IN`), Bengali (`bn-IN`), plus Hinglish & Tanglish script/cue auto-detection.
  - **11 India Fraud & Recovery SOP Playbooks:** Covers Digital Arrest, Remote-Access KYC (`AnyDesk`/`TeamViewer`), OTP Vishing, RBI Risk-Based Authentication, UPI Collect/QR PIN traps, Prepaid Task/Investment scams, Malicious `.apk` malware containment, **Golden-Hour Post-Loss Recovery** (`1930` lien freeze, `cybercrime.gov.in`, 24x7 bank block, RBI 3-day liability notice), and Secondary Recovery-Scam warnings (`Sanchar Saathi Chakshu` `sancharsaathi.gov.in`, `RBI CMS` `cms.rbi.org.in`).
  - **Conversational Intelligence:** Investigates empathetically with 2 non-repetitive follow-up questions instead of canned alerts, runs TF-IDF NLP coercion scoring (`Val PR-AUC 0.9902`), strips prompt injections, and redacts 12-digit IDs / PANs before persistence.
  - **Opt-In Customer Support Voice (`useVoiceAssistant.ts`):** Push-to-talk Web Speech mic input and spoken voice summaries strictly on customer demand inside `GemmaGuardianDrawer.tsx`.

### 4. Minimalistic Sakura Android Companion APK (`android-companion/`)
- Pure Kotlin Android app built cleanly with `FLAG_SECURE`, live `AudioManager` + `DisplayManager` sensing, explicit `<queries>` for AnyDesk/TeamViewer (**no `READ_SMS`, no `READ_CALL_LOG`, no `RECORD_AUDIO`, no `SYSTEM_ALERT_WINDOW`**).
- **4 Tabs:** `Home` (3D-tilting WINCH Shield card + 1-tap `₹45,000 Hold` vs `₹500 Same-Call Allow`), `Pay` (live customizable scoring + pause alerts with 1-tap `Dial 1930` / `cybercrime.gov.in`), `Guardian` (8-language Gemma 4 chat + permission-free `RecognizerIntent` voice input + `TextToSpeech`), and `Settings`.
- Pre-built verified debug APK (`6.57 MB`, SHA-256 `B7D78C64132ED1D6E35CFF30A747B17AF4B9C8449CB7857F2CB4DC4A6314E4D5`) synced to both `backend/assets/winch-companion-poc.apk` and `frontend/public/downloads/winch-companion-poc.apk`.

### 5. Security, RBAC, Shadow Mode & Audit Trail
- Bcrypt password hashing (`bcrypt==4.2.1`) + PyJWT bearer tokens across `ANALYST`, `BANK_ADMIN`, and `DEMO_USER` roles (`analyst@winch.bank`, `admin@winch.bank`, `judge@winch.demo`).
- `BANK_ADMIN` policy controls for adjusting `WARN` / `INTERVENE` thresholds and toggling **Silent Shadow Mode** (logs risk silently without adding customer friction during bank pilots) with immutable audit logs.

---

## ML Benchmarks & Calibration Proof

Evaluated on a **customer-disjoint 60/20/20 split** (`8,000` held-out unseen test transactions across `400` unseen customers with `15%` partial `UNKNOWN`/stale device signals), calibrated using empirical priors from **PaySim** (`1,200` open rows) and **scam-ham-india** (`500` SMS/text rows):

| Model | PR-AUC | ROC-AUC | F1 | Precision | Recall | Brier Score | ECE | Latency p50 / p95 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Logistic Regression (L2 Tuned) | 0.7849 | 0.9723 | 0.7992 | 0.6863 | 0.9567 | 0.0301 | 0.0771 | 1.45 / 2.26 ms |
| HistGradientBoosting (Tuned) | 0.8191 | 0.9663 | 0.7964 | 0.7783 | 0.8155 | 0.0159 | 0.0046 | 5.82 / 8.91 ms |
| **`calibrated_hist_gb_isotonic` (Active)** | **0.8102** | **0.9665** | **0.8060** | **0.7611** | **0.8565** | **0.0162** | **0.0050** | **8.61 / 13.52 ms** |

- **Advisory NLP Coercion Micro-Model:** TF-IDF calibrated classifier trained on `520` India scam/ham texts (`500` `scam-ham-india` + `20` curated Digital Arrest/KYC prompts) achieves **`Val PR-AUC = 0.9902`**.
- **TreeExplainer SHAP:** Every scored transaction returns top signed feature attributions off zero runtime heuristics.

---

## API Surface (30 FastAPI Routes)

| Domain | Endpoints |
| :--- | :--- |
| **Health & Evaluation** | `GET /health` • `GET /api/v1/evaluation` • `GET /api/v1/analytics/overview` |
| **Synchronous Risk & Signals** | `POST /api/v1/risk/score` (returns 13-signal `signal_board` & `caller_assessment`) • `POST /api/v1/transactions` • `GET /api/v1/transactions` • `POST /api/v1/signals` |
| **Bank EWS & Risk Console** | `GET/PUT/DELETE /api/v1/ews/{customer_id}` • `GET /api/v1/console/cases` • `GET /console` |
| **Cases, Triage & Escalation** | `GET /api/v1/alerts` • `GET/POST /api/v1/cases` • `GET/PATCH /api/v1/cases/{case_id}` • `POST /api/v1/cases/{case_id}/triage` • `GET /api/v1/cases/{case_id}/evidence-pack` • `POST /api/v1/cases/{case_id}/customer-report` • `POST /api/v1/cases/{case_id}/report-authorities` • `POST /api/v1/cases/{case_id}/feedback` • `POST /api/v1/protective-actions` |
| **Gemma 4 Guardian (8 Languages)** | `GET /api/v1/assistant/languages` • `POST /api/v1/assistant/chat` • `POST /api/v1/assistant/explain-item` |
| **Auth, RBAC & Admin Policy** | `POST /api/v1/auth/register` • `POST /api/v1/auth/login` • `POST /api/v1/auth/demo-login` • `GET /api/v1/auth/me` • `POST /api/v1/auth/gcp-identity-verify` • `GET/PATCH /api/v1/admin/policy` • `GET /api/v1/admin/users` • `GET /api/v1/audit-logs` |
| **Android APK Distribution** | `GET /api/v1/downloads/apk/metadata` • `GET /api/v1/downloads/winch-companion.apk` |

---

## Repository Structure (`Updated` Branch)

To support clean multi-author collaboration across our team:

```text
winch/
├── README.md                 # Complete architecture, story, visual walkthrough & runbook
├── .gitignore                # Merged root ignore rules (preserves .env.example & release PoC APKs)
├── DESIGN.md                 # Visual design specification
├── cloudbuild.yaml           # Multi-service Cloud Build pipeline (asia-south1)
├── docs/images/              # 7 project screenshots & vector brand crest
├── deploy/                   # Cloud Run & Cloud SQL migration scripts + handbook
├── backend/                  # FastAPI + ML/SHAP + RAG + 8-Lang Gemma 4 Guardian + tests + APK asset
├── frontend/                 # React 18 + Vite + Three.js 3D Landing + Sakura Console (Part 2 push)
└── android-companion/        # Kotlin Material 3 Sakura Companion Android Studio project (Part 2 push)
```

---

## Quickstart: Run Everything Locally

### 1. Backend API (Python 3.11)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env

# Seed database / run ML training if artifacts need regeneration
.venv\Scripts\python.exe ml\train_and_evaluate.py
.venv\Scripts\python.exe ml\seed_demo_ledger.py

# Start FastAPI on :8080
.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8080 --reload
```

### 2. Run All Automated Verification Suites

```powershell
cd backend
.venv\Scripts\python.exe tests\test_core_functions.py
.venv\Scripts\python.exe tests\test_call_content_rules.py
.venv\Scripts\python.exe tests\test_signal_board.py
.venv\Scripts\python.exe verify_poc.py
.venv\Scripts\python.exe tests\verify_upgrade_features.py
.venv\Scripts\python.exe tests\verify_guardian_and_redesign.py
```

### 3. Frontend Web Experience (React + Three.js + Sakura UI)

```powershell
cd frontend
npm install
npm run dev -- --port 5173
```

Open `http://127.0.0.1:5173`. Demo credentials pre-configured in the Sakura Login Portal:
- **Bank Fraud Analyst:** `analyst@winch.bank` / `WinchAnalyst2026!`
- **Bank Policy Admin:** `admin@winch.bank` / `WinchAdmin2026!`
- **Judge / Customer Sandbox:** `judge@winch.demo` / `WinchDemo2026!`

### 4. Activate Live Google Gemma 4 / Gemini Pro (`backend/.env`)

Offline grounded pan-India responses work out of the box. To switch on live Google AI models:

```env
# Option A: Google AI Studio / Gemini Pro key
AI_PROVIDER=aistudio
GEMINI_API_KEY=YOUR_AI_STUDIO_KEY
AISTUDIO_GEMMA_MODEL=gemma-4-26b-a4b-it
AISTUDIO_FALLBACK_MODEL=gemini-2.5-flash

# Option B: Google Cloud Vertex AI
# AI_PROVIDER=vertex
# GCP_PROJECT_ID=YOUR_GCP_PROJECT_ID
# VERTEX_LOCATION=global
```

### 5. Build & Install the Android Companion APK

```powershell
cd android-companion
.\gradlew.bat assembleDebug --no-daemon
```

Inside the app: use `http://10.0.2.2:8080` on Android Emulator, or your computer's LAN / Cloud Run HTTPS URL on a physical handset.

---

## Google Cloud Deployment (`asia-south1` Mumbai)

Full step-by-step deployment templates live in [`deploy/gcp_deploy.ps1`](deploy/gcp_deploy.ps1), [`deploy/GCP_MIGRATION_GUIDE.md`](deploy/GCP_MIGRATION_GUIDE.md), and [`cloudbuild.yaml`](cloudbuild.yaml):

```powershell
.\deploy\gcp_deploy.ps1 -ProjectId "YOUR_GCP_PROJECT_ID" -Region "asia-south1"
```

---

## Buildathon Team — India 2026

- **Navaneedan S**
- **Hitesh Venugopalan**
- **Atchaya Senthilkumar**
- **Ashwin I S**
