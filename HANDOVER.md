# WINCH — Complete Technical & AI-Agent Handover Document

> **How to use this file with Antigravity / Claude Code / Cursor:**  
> Clone the repository (`Updated` branch), place this file (`HANDOVER.md`) in the workspace root (or paste it directly into your AI assistant chat), and instruct your agent: *"Read `HANDOVER.md` and `README.md` before making any edits, running tests, or deploying."*  
> Everything implemented so far, every architectural invariant, every file map, every API route, every credential slot, every command, and every remaining task is documented below.

---

## 1. AI Agent Quick-Start & Non-Negotiable Rules

If you are an AI coding assistant picking up this codebase, **never violate these 7 invariants**:

1. **Issuing-Bank Ownership (`decision_owner = "ISSUING_BANK"`):**  
   WINCH is an issuing-bank risk infrastructure layer—NOT a standalone consumer spyware app. The issuing bank retains final authorization authority (`ALLOW` / `WARN` / `INTERVENE`), adjustable thresholds (`warn_threshold`, `intervene_threshold`), and **Shadow Mode**.
2. **Strict Zero-Spying Boundary (Android & Web):**  
   - NEVER add `RECORD_AUDIO`, `READ_SMS`, `READ_CALL_LOG`, `QUERY_ALL_PACKAGES`, `BIND_ACCESSIBILITY_SERVICE`, or `SYSTEM_ALERT_WINDOW` to [AndroidManifest.xml](android-companion/app/src/main/AndroidManifest.xml).  
   - Transaction fraud scoring uses **zero microphone access**, **zero call audio recording**, **zero SMS inbox inspection**, and **zero overlay injection over GPay/PhonePe/Paytm**.  
   - Voice chat in the web `GemmaGuardianDrawer.tsx` (Web Speech API) and Android `MainActivity.kt` (`RecognizerIntent.ACTION_RECOGNIZE_SPEECH` + `TextToSpeech`) is **100% opt-in and user-initiated** inside the post-pause / recovery assistant screen only.
3. **Zero LLMs on the `< 50 ms` Synchronous Authorization Rail:**  
   `POST /api/v1/risk/score` MUST run purely via deterministic policy rules + calibrated `HistGradientBoosting` + `TreeExplainer` SHAP (current offline p95 is `13.52 ms`, live endpoint latency ~`19–39 ms`). **Gemma 4 / Gemini & Playbook RAG MUST stay off the synchronous path** (`BackgroundTasks` / Cloud Pub/Sub).
4. **Preserve Explicit `UNKNOWN` & Stale Device Signals:**  
   Third-party UPI apps (`GPay`, `PhonePe`, `Paytm`) cannot leak victim handset audio/screen telemetry cleanly to the issuing bank—so `call_state`, `payment_started_during_call`, and `screen_share_or_remote_access` accept `"UNKNOWN"`. **NEVER coerce `UNKNOWN` to `False`**. Unknown or `signal_freshness_seconds > 60` must append explicit missing/stale flags and reduce `signal_coverage` proportionally (`0.25` when 3 of 4 are unknown/stale).
5. **Preserve the Buildathon "Same-Call Contrast" Proof:**  
   - Active call + **brand-new beneficiary (6–8 min)** + **₹45,000–₹48,000** + OTP on call → `HIGH / INTERVENE (score 99)`.  
   - **Exact same active call** + **established known payee (`BEN-FAMILY-01`)** + **₹500** → `LOW / ALLOW (score 38)`. Never weaken or break this precision boundary.
6. **PoC Truthfulness & Safety Copy:**  
   Keep clear `"SIMULATED PoC"` badges and never claim live bank, NPCI, UPI switch integration, or automated submission to `1930` / `cybercrime.gov.in`.
7. **Compatibility Across 3 Automated Acceptance Suites:**  
   Any backend edit MUST continue passing all 4 suites cleanly: `backend/tests/test_core_functions.py`, `backend/verify_poc.py` (15/15), `backend/tests/verify_upgrade_features.py` (6/6), and `backend/tests/verify_guardian_and_redesign.py` (6/6).

---

## 2. Project Identity & Current Git Split Status

- **Project Name:** **WINCH — Contextual Payment Fraud Shield** ("Pause the scam before the PIN drops.")
- **Competition:** Google Startup Buildathon India 2026
- **Team:** Navaneedan S, Hitesh Venugopalan, Atchaya Senthilkumar, Ashwin I S
- **GitHub Repository:** `https://github.com/navaneedan07/winch.git` (Private repo)
- **Branches:**
  - `main`: Original prototype repository state preserved untouched (`cb104c6`).
  - `Updated`: Upgraded full-stack WINCH v2 branch branched cleanly from `main`.

### Current Repository Split Across Two Authors (Why `frontend/` + `android-companion/` Come via ZIP First)
To let two teammates push without conflicts:
- **Half 1 (ALREADY PUSHED to `origin/Updated`):**
  - `README.md`, `HANDOVER.md`, `.gitignore`, `DESIGN.md`, `cloudbuild.yaml`
  - `docs/images/*` (7 showcase assets & SVG brand crest)
  - `backend/*` (FastAPI backend, ML/SHAP artifacts, RAG playbooks, Gemma 4 Guardian, auth/RBAC, tests, Dockerfile, `.env.example`, bundled APK `backend/assets/winch-companion-poc.apk`)
  - `deploy/*` (`gcp_deploy.ps1`, `GCP_MIGRATION_GUIDE.md`)
- **Half 2 (Included in `WINCH-Full-Project.zip` — Teammate pushes to `origin/Updated`):**
  - `frontend/*` (React 18 + Vite + Three.js 3D Landing + Daylight/Midnight Sakura Console + Visual Shield Map + Voice Gemma 4 UI)
  - `android-companion/*` (Sakura Kotlin Android Studio project + synced `frontend/public/downloads/winch-companion-poc.apk`)

#### If Teammate Has NOT Pushed Half 2 Yet, Run This First:
**(Windows PowerShell — assuming `WINCH-Full-Project.zip` is in `Downloads`):**
```powershell
$zipPath = "$HOME\Downloads\WINCH-Full-Project.zip"
$workDir = "$HOME\winch-half2-push"
if (Test-Path $workDir) { Remove-Item $workDir -Recurse -Force }
New-Item -ItemType Directory -Path "$workDir\extracted" -Force | Out-Null

Expand-Archive -Path $zipPath -DestinationPath "$workDir\extracted" -Force
git clone -b Updated https://github.com/navaneedan07/winch.git "$workDir\repo"

Copy-Item -Path "$workDir\extracted\Winch\frontend" -Destination "$workDir\repo\frontend" -Recurse -Force
Copy-Item -Path "$workDir\extracted\Winch\android-companion" -Destination "$workDir\repo\android-companion" -Recurse -Force

Set-Location "$workDir\repo"
git add frontend android-companion
git commit -m "feat: add WINCH 3D web frontend, Sakura console, Voice Gemma 4 UI & Android Companion APK"
git push origin Updated
```

---

## 3. Complete Architecture & File-by-File Inventory

### A. Architecture Split (`< 50 ms` Sync Gate vs. Off-Path Async AI)
1. **Synchronous Risk Gate (`backend/app/risk_engine.py`):** Evaluates explicit tri-state handset indicators + bank context (`amount`, `is_new_beneficiary`, `beneficiary_age_minutes`, `otp_requested_during_call`, `recent_limit_change`, `attempts_last_10_minutes`, `amount_deviation_score`, `simulated_dot_fri_risk`) against deterministic banking floors + isotonic calibrated `HistGradientBoostingClassifier` + `TreeExplainer` SHAP. Respects live `BANK_ADMIN` thresholds and `shadow_mode_enabled` (Shadow Mode logs risk + opens cases silently while returning `recommendation = "ALLOW"`).
2. **Asynchronous Analyst Copilot & Playbook RAG (`backend/app/ai_copilot.py`, `rag_kb.py`, `pubsub_service.py`):** Triggered off-path after case creation; embeds/queries 11 India fraud & post-loss SOPs via `gemini-embedding-001` (lexical TF fallback offline), then drafts strictly SQL-grounded analyst briefs via Google Gemma 4 (`gemma-4-26b-a4b-it` / `gemma-4-26b-a4b-it-maas`) with Gemini fallback and deterministic offline fallback.
3. **Human-Like Pan-India 8-Language Guardian (`backend/app/gemma_guardian.py`):** Multi-turn conversational engine auto-detecting scripts (`Devanagari`, `Tamil`, `Telugu`, `Kannada`, `Malayalam`, `Bengali`) plus Hinglish/Tanglish cues across 8 Indian languages (`en`, `hi`, `ta`, `te`, `kn`, `ml`, `mr`, `bn`), diagnosing situation stages (`MONEY_ALREADY_LOST`, `REMOTE_APP_COMPROMISE`, `ACTIVE_CALL_THREAT`, `UPI_QR_COLLECT_TRAP`, `INVESTMENT_OR_TASK_SCAM`, `SECONDARY_RECOVERY_SCAM`, `ITEM_EXPLANATION`), avoiding repetitive follow-up questions across turns, redacting PII (12-digit IDs / PANs), blocking prompt injections, scoring coercion likelihood via TF-IDF, and supplying Golden-Hour `1930` / `cybercrime.gov.in` / bank freeze guidance.

### B. Complete Inventory of Workspace Files

#### Backend (`backend/`)
| Path | Responsibility |
| :--- | :--- |
| `backend/app/main.py` | FastAPI application (30 REST routes), CORS, lifespan DB init & demo user seeding |
| `backend/app/config.py` | Pydantic `Settings` supporting local SQLite, Vertex AI, AI Studio (`aistudio_fallback_model`), Pub/Sub, JWT, APK path |
| `backend/app/storage.py` | SQLAlchemy 11-table schema (`customers`, `transactions`, `signal_events`, `risk_assessments`, `alerts`, `investigation_cases`, `analyst_feedback`, `protective_actions`, `audit_logs`, `users`, `bank_policy_config`) + `_utc_now()` helper |
| `backend/app/schemas.py` | Strict Pydantic v2 validation models (`TriStateCall`, `TriStateBool`, `SignalInput`, `RiskAssessmentResponse`, auth/policy/APK/assistant chat & item-explain schemas) |
| `backend/app/risk_engine.py` | Pure functions: `evaluate_signal_coverage`, `evaluate_deterministic_rules`, `build_feature_dataframe`, `classify_risk_policy`, `WinchRiskEngine` |
| `backend/app/services.py` | Idempotent replay lookup, DB persistence, case/alert serialization, `bank_policy_config` CRUD, Evidence Pack builder, APK SHA-256 metadata helper |
| `backend/app/auth.py` | Direct `bcrypt` hashing, PyJWT token generation/decoding, RBAC `require_roles`, seeded demo accounts |
| `backend/app/rag_kb.py` | `PLAYBOOKS` (11 India scam/recovery SOPs) + `PlaybookRAG` (`gemini-embedding-001` 768-dim cosine search + `retrieve_playbooks_lexical` offline fallback) |
| `backend/app/gemma_guardian.py` | `SUPPORTED_INDIAN_LANGUAGES` (8 languages), `detect_indian_language`, `classify_situation_stage`, `extract_known_answers`, `summarize_item_context`, `build_guardian_system_prompt`, `build_offline_guardian_response` |
| `backend/app/ai_copilot.py` | `WinchAICopilot`, prompt-injection & PII sanitizer, TF-IDF coercion scoring, analyst brief, 8-language triage, `chat_with_guardian`, `explain_visual_item` |
| `backend/app/ews.py` | Simulated server-side Bank Early Warning System store (`apply_ews`, `get_ews`, `set_ews`, `reset_ews`) preventing mobile spoofing of `S08`/`S09`/`S13` |
| `backend/app/signal_board.py` | Builds the 13-signal provenance board (`S01`–`S13`) and combined Kekava + Bank `caller_assessment` (`NO CALL`, `NO SCAM SIGNS`, `SUSPICIOUS CALLER`, `LIKELY SCAMMER`) |
| `backend/app/extras.py` | Bank EWS API (`/api/v1/ews/{customer_id}`), consented customer report (`/customer-report`), 1930 authority pack (`/report-authorities`), `/api/v1/console/cases`, `/console` |
| `backend/app/pubsub_service.py` | Optional async Google Cloud Pub/Sub event publisher (no-op locally when `PUBSUB_ENABLED=false`) |
| `backend/app/utils.py` | Shared ID generator (`generate_prefixed_id`), UTF-8 JSON helpers, append-only `write_audit_log` |
| `backend/ml/download_datasets.py` | Downloads open empirical priors (`PaySim` 1,200 rows + HuggingFace `scam-ham-india` 500 rows) |
| `backend/ml/train_and_evaluate.py` | Builds 40k customer-disjoint contextual dataset + trains & calibrates HistGB + LogReg + TreeExplainer SHAP + TF-IDF text coercion model -> writes `ml/artifacts/model_bundle.joblib` & `metrics.json` |
| `backend/ml/seed_demo_ledger.py` | Populates realistic demo alerts/transactions/cases/feedback into SQLite (`winch_poc.db`) |
| `backend/assets/winch-companion-poc.apk` | Compiled Sakura Android Companion debug APK (`6.57 MB`, SHA-256 `B7D78C64132ED1D6E35CFF30A747B17AF4B9C8449CB7857F2CB4DC4A6314E4D5`) |
| `backend/tests/test_core_functions.py` | Pure-function unit tests (utils, `UNKNOWN` coverage, policy thresholds, same-call ₹500, Shadow Mode, JWT, Tamil triage, APK meta, 8-lang Guardian) |
| `backend/tests/test_call_content_rules.py` | Scenario tests for Kekava on-device call-content rules (strict & suspended modes) |
| `backend/tests/test_signal_board.py` | Tests for 13-signal board `S01`–`S13`, caller verdict, coached transfer detection, Bank EWS anti-forgery, and multi-signal convergence `S12` |
| `backend/verify_poc.py` | 15-point live HTTP PoC acceptance test suite |
| `backend/tests/verify_upgrade_features.py` | 6-point E2E upgrade test suite (401/403 RBAC, registration, Shadow Mode toggle, Same-Call ₹500 `ALLOW`, Tamil triage, APK metadata & binary stream) |
| `backend/tests/verify_guardian_and_redesign.py` | 6-point E2E test for `/assistant/languages`, post-loss 1930 EN recovery, TA auto-detect, HI AnyDesk, TE QR trap, and `/assistant/explain-item` |

#### Frontend (`frontend/`)
| Path | Responsibility |
| :--- | :--- |
| `frontend/index.html` | Metadata, SVG favicon (`/winch-logo.svg`), Google Fonts (`Space Grotesk`, `Instrument Serif`, `Plus Jakarta Sans`, `IBM Plex Mono`) |
| `frontend/src/index.css` | Tailwind v4 `@theme` + `[data-sakura-theme="sakura-day"]` & `sakura-night` CSS custom properties, frosted glass cards, adaptive tier badges (`.badge-high`/`.badge-medium`/`.badge-low`), WebGL HUD pill, and sakura petal fall keyframes |
| `frontend/src/api.ts` | Shared HTTP client (`apiCall` with auto JWT Bearer injection) + full TypeScript contracts (`SignalPayload`, `RiskAssessmentResponse`, `AssistantChatRequest`/`Response`, `InspectedContextItem`, etc.) |
| `frontend/src/App.tsx` | Top router between `LandingPage`, `AuthModal`, and authenticated Sakura Console tabs (`3D War Room`, `Queue`, `ML Eval`, `Policy`), wiring `VisualInspectorModal` & `GemmaGuardianDrawer` |
| `frontend/src/hooks/useAuth.ts` | Login, register, 1-click demo-login, token persistence & `/api/v1/auth/me` session hydration |
| `frontend/src/hooks/useTheme.ts` | Persistent `sakura-day` (default) vs `sakura-night` toggle hook |
| `frontend/src/hooks/useVoiceAssistant.ts` | Opt-in browser `SpeechRecognition` + `SpeechSynthesis` hook across Indian BCP-47 locales (`*-IN`) |
| `frontend/src/hooks/useWinchWorkbench.ts` | Live polling (`/alerts`, `/analytics/overview`, `/admin/policy`, `/transactions`), synchronous scoring, replay, triage, mock protective actions, policy updates, and click-to-ask modal/drawer state |
| `frontend/src/utils/heroSceneBuilders.ts` | Original Three.js builders for landing hero: `buildFoldedWShieldPrism`, `buildNeonGuardianMascot` ("Winchy"), `buildAntigravityNeonParticles` |
| `frontend/src/utils/threeBuilders.ts` | Interactive War Room 3D PBR builders: phone OLED canvas renderer, shield gyroscope rings, bank vault, AI cluster, animated particle conduits |
| `frontend/src/utils/formatters.ts` | `formatInr`, theme-adaptive risk tier classes, risk colors, transaction/idempotency ID generators, JSON artifact download helper |
| `frontend/src/config/site.ts` | Centralized links, `winch.startup@gmail.com` team contact, and `Ap7Ifdl1SdY` live phone demo YouTube embed config |
| `frontend/src/data/presets.ts` | 7 demo presets: `A` (Digital Arrest ₹45k HIGH), `B` (Screen-Share KYC HIGH), `KEKAVA_SCAM` (Kekava ₹48k Coached HIGH), `D_CALL` (Same-Call ₹500 LOW), `C` (High Velocity MEDIUM), `D` (Normal Payee LOW), `EDGE_UNKNOWN` (Unknown Phone Signals EDGE) |
| `frontend/src/data/landingContent.ts` | Official dark-violet company portal narrative (`SIGNAL_STREAMS`, `PROBLEM_CARDS`, `PLATFORM_PILLARS`, `HOW_IT_WORKS_STEPS`, `TECHNOLOGY_CARDS`, `LANDING_LANGUAGE_SAMPLES`) |
| `frontend/src/components/LandingPage.tsx` | Unified dark-indigo & violet company showcase uniting all 9 portal sections, `HeroEmblem3D`, `SIGNAL_STREAMS` + Same-Call toggle, 8-language Voice preview, Sovereign GCP + APK QR, and 1-click Sakura Console entry |
| `frontend/src/components/HeroEmblem3D.tsx` | Interactive 3D beveled WINCH W Folded-W emblem inside luminous halo ring (`MOVE CURSOR TO INSPECT`) with cursor tilt & WebGL fallback |
| `frontend/src/components/DemoVideoModal.tsx` | Accessible dark-violet modal supporting both WINCH overview & live real-handset ₹48,000 prototype YouTube embed (`Ap7Ifdl1SdY`) |
| `frontend/src/components/SignalBoard13.tsx` | Interactive 13-Signal Provenance Board (`S01`–`S13`) + Combined Caller Assessment banner with 1-click Gemma 4 inspection |
| `frontend/src/components/BankEwsControlCard.tsx` | Server-side Bank EWS quick toggle card demonstrating anti-forgery (`S08` new device, `S13` SIM swap, `S09` limit reset) |
| `frontend/src/components/ScrollHero3D.tsx` | Full-viewport transparent Three.js WebGL stage driven smoothly by scroll depth, chapter mood, cursor parallax, and drag orbit |
| `frontend/src/components/AuthModal.tsx` | Sakura frosted-glass sign-in/signup modal with `sakura-blossom-header.jpg`, drifting petals, theme switch, and 1-click persona cards |
| `frontend/src/components/VisualContextBoard.tsx` | 5 clickable visual shield tiles (`Transaction`, `Beneficiary`, `Devices & Signals`, `Why & Metrics`, `Communication & Help`) + clickable `Recent Checks` strip |
| `frontend/src/components/VisualInspectorModal.tsx` | Pop-up inspector displaying plain-English explanation + raw telemetry metrics + 1-click handoff to Gemma 4 |
| `frontend/src/components/GemmaGuardianDrawer.tsx` | Slide-over 8-language conversational Gemma 4 panel with mic/TTS voice toggle, clickable follow-up interrogation chips, checklist, and verified India emergency contacts |
| `frontend/src/components/Winch3DScene.tsx` | Interactive War Room 3D telemetry pipeline (`Device -> WINCH Sync Core -> Bank Vault / Gemma 4`) with camera presets, OrbitControls, Theater mode & Stage Trigger dock |
| `frontend/src/components/PhoneSimulator.tsx` | Presenter scenario controls (`1A`) + Sakura Customer Bank App preview (`1B`) with 8-language post-pause triage & voice button |
| `frontend/src/components/SyncTelemetry.tsx` | RiskGauge + Coverage meter + clickable Reason Codes & clickable SHAP attribution bar chart |
| `frontend/src/components/AnalystCopilot.tsx` | Async Gemma 4 brief + SOP citations + isolated outcome feedback buttons + downloadable 1930 Evidence Pack |
| `frontend/src/components/AnalystQueueTab.tsx` | Alert KPI cards, severity filters, interactive table, case detail panel, feedback submission |
| `frontend/src/components/EvaluationTab.tsx` | Recharts 3-model classification benchmark, isotonic calibration curve, PaySim/scam-ham provenance |
| `frontend/src/components/BankAdminTab.tsx` | `BANK_ADMIN` Shadow Mode switch, threshold sliders, user directory, immutable audit log table, GCP & APK panel |
| `frontend/src/components/GuidedDemoBar.tsx`, `RiskGauge.tsx`, `ApiConnectionPill.tsx`, `SakuraPetals.tsx`, `WinchLogo.tsx` | Reusable compact Sakura navigation, SVG gauge, endpoint switcher, drifting petal overlay, and vector crest |

#### Android Companion (`android-companion/`) & Deploy (`deploy/`)
- `android-companion/app/src/main/java/com/winch/companion/MainActivity.kt` — Minimalistic 4-tab Sakura Bank app (`Home`, `Pay`, `Guardian`, `Settings`) with `FLAG_SECURE`, 3D-tilting WINCH Shield card, 1-tap `₹45,000 Hold` vs `₹500 Same-Call Allow`, and 8-language `RecognizerIntent` + `TextToSpeech` Gemma 4 Guardian.
- `android-companion/app/src/main/java/com/winch/companion/SakuraThemeHelper.kt` — Daylight/Midnight Sakura palettes, rounded/gradient drawables, tactile 3D card tilt (`attach3DTiltTouch`).
- `android-companion/app/src/main/java/com/winch/companion/DeviceContextSensor.kt` — Privacy-safe `AudioManager` mode (`IN_CALL` / `IN_COMMUNICATION`) + `DisplayManager` virtual displays + explicit `<queries>` check (`com.anydesk.anydeskandroid`, TeamViewer).
- `android-companion/app/src/main/java/com/winch/companion/WinchApiClient.kt` — Sync risk scoring client (`/api/v1/risk/score`) + Guardian chat client (`/api/v1/assistant/chat`) with offline fallback.
- `android-companion/app/src/main/java/com/winch/companion/ProtectionAlertHelper.kt` — High-importance notification channel, pause dialog, permission-free `tel:1930` dialer intent, and `cybercrime.gov.in` intent.
- `android-companion/app/src/main/res/drawable/ic_winch_logo.xml` — Original Folded-W vector launcher icon.
- `deploy/gcp_deploy.ps1`, `deploy/GCP_MIGRATION_GUIDE.md`, `cloudbuild.yaml`, `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `landing/` — Production Google Cloud Run (`asia-south1`) deployment kit + Vercel company landing (`https://winch-landing-khaki.vercel.app/`) wired to Cloud Run & APK.

---

## 4. Complete API Endpoints & Pre-Seeded Demo Accounts

### Pre-Seeded JWT Demo Accounts (Seeded automatically on startup)
| Email | Password | Role | Access Scope |
| :--- | :--- | :--- | :--- |
| `analyst@winch.bank` | `WinchAnalyst2026!` | `ANALYST` | War Room, Queue, Gemma 4 Briefs, Feedback, 1930 Pack |
| `admin@winch.bank` | `WinchAdmin2026!` | `BANK_ADMIN` | Full Admin: Shadow Mode toggle, cutoffs, user list, audit logs |
| `judge@winch.demo` | `WinchDemo2026!` | `DEMO_USER` | War Room, Simulator, Same-Call Counterexample, Guardian, ML Eval |

*(All 3 also work via 1-click Demo Login `POST /api/v1/auth/demo-login` with `{"role": "..."}`.)*

### Complete 30 REST Routes (`backend/app/main.py`)
- **System / Meta:** `GET /health`
- **Auth & Identity:** `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/demo-login`, `GET /api/v1/auth/me`, `POST /api/v1/auth/gcp-identity-verify`
- **Policy & Admin:** `GET /api/v1/admin/policy`, `PATCH /api/v1/admin/policy` (`BANK_ADMIN` only), `GET /api/v1/admin/users` (`BANK_ADMIN` only), `GET /api/v1/audit-logs`
- **APK Distribution:** `GET /api/v1/downloads/apk/metadata`, `GET /api/v1/downloads/winch-companion.apk`
- **Sync Risk & Telemetry:** `POST /api/v1/risk/score`, `POST /api/v1/transactions`, `GET /api/v1/transactions`, `POST /api/v1/signals`, `GET /api/v1/alerts`, `GET /api/v1/analytics/overview`, `GET /api/v1/evaluation`
- **Cases & Triage:** `GET /api/v1/cases`, `POST /api/v1/cases`, `GET /api/v1/cases/{case_id}`, `PATCH /api/v1/cases/{case_id}`, `POST /api/v1/cases/{case_id}/triage`, `GET /api/v1/cases/{case_id}/evidence-pack`, `POST /api/v1/cases/{case_id}/feedback`, `POST /api/v1/protective-actions`
- **Pan-India Gemma 4 Guardian:** `GET /api/v1/assistant/languages`, `POST /api/v1/assistant/chat`, `POST /api/v1/assistant/explain-item`

---

## 5. Observed Verification Metrics & Passing Test Evidence

Measured locally on **Python 3.11.14**, **Node/Vite 6.4.6**, **Android Gradle 8.7 (`compileSdk 35`)**:
- **ML Offline Held-Out Test (`8,000` unseen txns / `400` unseen customers):**
  - `calibrated_hist_gb_isotonic`: `PR-AUC = 0.8102`, `ROC-AUC = 0.9665`, `F1 = 0.8060`, `Precision = 0.7611`, `Recall = 0.8565`, `FPR = 0.0156`, `Brier = 0.0162`, `ECE = 0.0050`, `p50 = 8.61 ms`, `p95 = 13.52 ms` (TP `376`, FP `118`, TN `7,443`, FN `63`).
  - `hist_gradient_boosting_tuned`: `PR-AUC = 0.8191`, `ROC-AUC = 0.9663`, `ECE = 0.0046`.
  - `logistic_regression_l2_tuned`: `PR-AUC = 0.7849`, `ROC-AUC = 0.9723`, `ECE = 0.0771`.
  - TF-IDF NLP coercion classifier: `520` rows (`500` HuggingFace `scam-ham-india` + `20` Indian coercion prompts), `Val PR-AUC = 0.9902`.
- **Unit & Integration Tests (All Verified Exiting `0`):**
  - `tests/test_core_functions.py` -> Same-Call INR 500 Known Payee `score=38 level=LOW rec=ALLOW`; `ALL CORE FUNCTION UNIT TESTS PASSED!`
  - `verify_poc.py` -> `15/15` passed (Scenario A `99` in `38.88 ms`, Idempotency, `UNKNOWN` coverage `0.25`, Async Brief + RAG, Guardrails, Negative Amount `422`)
  - `tests/verify_upgrade_features.py` -> `6/6` passed (`401`/`403`/`200` RBAC, Shadow Mode reset, Same-Call `38 ALLOW`, Tamil triage, `6.57 MB` APK stream)
  - `tests/verify_guardian_and_redesign.py` -> `6/6` passed (`8` languages endpoint, English `MONEY_ALREADY_LOST` 1930 recovery, Tamil auto-detect, Hindi AnyDesk compromise, Telugu UPI QR trap, `/assistant/explain-item`)
- **Builds & Live Visual QA:**
  - `npm run build` (`tsc -b && vite build`): `0` errors (`2025` modules).
  - `.\gradlew.bat assembleDebug --no-daemon`: `BUILD SUCCESSFUL` (`6.57 MB` APK, SHA-256 `B7D78C64132ED1D6E35CFF30A747B17AF4B9C8449CB7857F2CB4DC4A6314E4D5`).
  - Live `1280×800` browser QA across Landing 3D showcase, Sakura Portal, Daylight/Midnight Console, Visual Inspector, and Gemma 4 drawer: `0` console errors, `0` failed network requests.

---

## 6. Local Runbook & Verification Commands

### Step 1: Backend Setup & Launch (Windows PowerShell)
```powershell
cd backend
python -m venv .venv   # IMPORTANT: Use Python 3.11 (or uv venv --python 3.11 .venv)
.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env

# Run unit tests directly
.venv\Scripts\python.exe tests\test_core_functions.py

# Start backend on :8080
.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8080 --reload
```
*(Mac/Linux equivalent: replace `.venv\Scripts\python.exe` with `.venv/bin/python`.)*

### Step 2: Run All 3 Live Server Acceptance Suites (in a 2nd terminal while backend runs)
```powershell
cd backend
.venv\Scripts\python.exe verify_poc.py
.venv\Scripts\python.exe tests\verify_upgrade_features.py
.venv\Scripts\python.exe tests\verify_guardian_and_redesign.py
```

### Step 3: Frontend Launch
```powershell
cd frontend
npm install
npm run dev -- --port 5173
```
Open `http://127.0.0.1:5173`. Production build check: `npm run build`.

### Step 4: Android APK Rebuild (Optional if Kotlin code changes)
```powershell
cd android-companion
.\gradlew.bat assembleDebug --no-daemon
Copy-Item app\build\outputs\apk\debug\app-debug.apk ..\backend\assets\winch-companion-poc.apk -Force
Copy-Item app\build\outputs\apk\debug\app-debug.apk ..\frontend\public\downloads\winch-companion-poc.apk -Force
.\gradlew.bat --stop
```

---

## 7. Enabling Live Google Gemma 4 / Gemini Pro & GCP Cloud Run Deployment

### Switch Off Deterministic Offline Mode -> Live Google Gemma 4
Edit `backend/.env`:
- **Using Google AI Studio / Gemini Pro key:**
  ```env
  AI_PROVIDER=aistudio
  GEMINI_API_KEY=AIzaSy...
  AISTUDIO_GEMMA_MODEL=gemma-4-26b-a4b-it
  AISTUDIO_FALLBACK_MODEL=gemini-2.5-flash
  ```
- **Using Google Cloud Vertex AI:**
  ```env
  AI_PROVIDER=vertex
  GCP_PROJECT_ID=your-gcp-project-id
  VERTEX_LOCATION=global
  VERTEX_GEMMA_MODEL=gemma-4-26b-a4b-it-maas
  VERTEX_FALLBACK_MODEL=gemini-3.5-flash-lite
  ```
Restart `uvicorn` and test `POST /api/v1/assistant/chat`; inspect `model_used` in the JSON response (should switch from `gemma4-pan-india-offline-guardian` to live `gemma-4-*`).

### Deploy to Google Cloud Platform (`asia-south1` Mumbai)
See [`deploy/GCP_MIGRATION_GUIDE.md`](deploy/GCP_MIGRATION_GUIDE.md), [`deploy/gcp_deploy.ps1`](deploy/gcp_deploy.ps1), and [`cloudbuild.yaml`](cloudbuild.yaml). Point the live frontend endpoint via either the **API ONLINE** popover pill in the UI or `VITE_API_URL=https://winch-api-...run.app`.

---

## 8. Critical Engineering Gotchas (Read Before Debugging)

1. **Python 3.11 vs. Python 3.14:** Backend dependencies (`scikit-learn==1.6.1`, `shap==0.46.0`, `numpy==2.2.1`) run cleanly on **Python 3.11**. Always create `.venv` with Python 3.11 rather than host Python 3.14.
2. **Use `bcrypt` Directly, NOT `passlib`:** `backend/app/auth.py` uses `bcrypt==4.2.1` directly (`bcrypt.hashpw`) because `passlib` breaks on modern `bcrypt >= 4.1`. Do not reintroduce `passlib`.
3. **PowerShell 5.1 Compatibility:** Never chain commands with `&&` in older Windows PowerShell 5.1; use newline-separated statements or `;`. For `py_compile`, expand files via `(Get-ChildItem ... -Filter *.py).FullName`.
4. **`_utc_now()` Circular Import Prevention:** `backend/app/storage.py` intentionally defines a local `_utc_now()` helper instead of importing `app.utils.utc_now`, breaking the `storage <-> utils` import cycle. Do not change that import direction.
5. **`.gitignore` APK & `.env.example` Exceptions:** `.gitignore` ignores `.env` and `*.apk` globally EXCEPT `!.env.example`, `!backend/.env.example`, `!backend/assets/winch-companion-poc.apk`, and `!frontend/public/downloads/winch-companion-poc.apk`. Verify with `git status` before committing changes.
6. **Android Physical Phone Testing (`CPH2381` / LAN):** Emulator uses `http://10.0.2.2:8080`. On a physical phone over Wi-Fi, change the URL in the Android app's **Settings** tab to `http://<YOUR_PC_LAN_IP>:8080` and bind `uvicorn` with `--host 0.0.0.0`, OR point to your Cloud Run HTTPS URL.
7. **Always Stop Gradle Daemon on Windows:** Run `.\gradlew.bat --stop` after builds so Java doesn't lock APK/build folders on disk.

---

## 9. Next Actions & Remaining Backlog

### Immediate Handoff Tasks
1. **Complete Half 2 Push:** Teammate runs Section 2 commands to push `frontend/` + `android-companion/` onto `origin/Updated`, then open & merge a PR from `Updated -> main` once reviewed.
2. **Activate Live Google Credentials:** Set `GEMINI_API_KEY` (`AI_PROVIDER=aistudio`) or `GCP_PROJECT_ID` (`AI_PROVIDER=vertex`) inside `backend/.env` and re-run `tests/verify_guardian_and_redesign.py` to confirm live Gemma 4 generation end-to-end.
3. **Deploy to Cloud Run (`asia-south1`) & Bind UI:** Run `deploy/gcp_deploy.ps1`, paste the Cloud Run HTTPS URL into the UI `ApiConnectionPill` (and Android `Settings` tab), and rebuild APK if baking in the permanent Cloud Run default URL.

### Optional Post-Buildathon Engineering Enhancements
- Wire **S08** (device registration / binding history), **S11** (decoupled behavioral baseline velocity per customer), and **S13** (SIM-swap telecom signal) into `schemas.py`, `risk_engine.py`, and retrain `train_and_evaluate.py`.
- Replace local SQLite + `BackgroundTasks` with Cloud SQL PostgreSQL 16 + real Cloud Pub/Sub push subscription when deploying multi-instance on Cloud Run.
- Configure Firebase / Google Identity Platform (`GCP_IDENTITY_PROJECT_ID`) to activate `POST /api/v1/auth/gcp-identity-verify` with Google Sign-In alongside JWT RBAC.
- Run live physical Android device QA (Active phone/WhatsApp call via `AudioManager` + TeamViewer/AnyDesk mirror detection via `DisplayManager`).

---

## 10. Google Buildathon Jury Q&A Cheat Sheet

- **"Is this a consumer blocker or GPay wrapper?"**  
  Neither. WINCH is **issuing-bank embedded fraud infrastructure**. The bank app collects strictly in-session `AudioManager`/`DisplayManager` signals with `FLAG_SECURE`; 3rd-party UPI apps pass honestly as `UNKNOWN`, preserving bank authorization authority.
- **"Won't calling my family trigger annoying false holds?"**  
  Click **"2. Same-Call ₹500 Allow"**: on the *exact same active phone call*, `₹45,000` to a brand-new 8-minute payee scores **`99 / INTERVENE`**, while `₹500` to `BEN-FAMILY-01` scores **`38 / ALLOW`** cleanly.
- **"What happens if a victim calls Gemma 4 AFTER already losing money?"**  
  Gemma 4 detects `MONEY_ALREADY_LOST` across 8 Indian languages, calms them without blame, skips repeating questions they already answered, walks them through India's **Golden-Hour Recovery Checklist** (**Dial 1930**, **cybercrime.gov.in** with UTR + timestamp, bank 24x7 freeze + RBI 3-day reporting protection), and warns against secondary "paid recovery agent" scams.
- **"Does Gemma 4 slow down UPI checkout?"**  
  No—**zero LLMs run on the synchronous authorization path**. `Calibrated HistGB + SHAP` scores in `~13.5 ms` p95 (`<50 ms` budget), and Gemma 4 + RAG run asynchronously after an intervention or user request.
