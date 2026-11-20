# WINCH — Google Cloud Migration Guide (`asia-south1` Mumbai)

This repository is engineered for zero-rewrite migration from local development (`localhost:8080` + `localhost:5173` + SQLite) to **Google Cloud Run (`asia-south1` Mumbai)** with **Vertex AI (Gemma 4 + `gemini-embedding-001`)**, **Cloud SQL PostgreSQL**, **Cloud Pub/Sub**, and **Secret Manager**.

---

## 1. Prerequisites
1. Install the [Google Cloud CLI (`gcloud`)](https://cloud.google.com/sdk/docs/install).
2. Sign in and confirm billing is attached to your GCP Project:
   ```powershell
   gcloud auth login
   gcloud auth application-default login
   gcloud projects list
   ```
3. Ensure your Android APK is bundled before containerizing (`backend/assets/winch-companion-poc.apk` is already synced from `app-debug.apk`).

---

## 2. One-Command Deployment (`asia-south1`)
Run the PowerShell script included in `deploy/`:

```powershell
cd c:\Users\isash\Music\Winch
.\deploy\gcp_deploy.ps1 -ProjectId "YOUR_GCP_PROJECT_ID" -EnablePubSub
```

What this automates:
1. Enables `run.googleapis.com`, `aiplatform.googleapis.com`, `pubsub.googleapis.com`, `cloudbuild.googleapis.com`, `artifactregistry.googleapis.com`, and `secretmanager.googleapis.com`.
2. Creates the `winch-risk-events` Pub/Sub topic.
3. Deploys **`winch-api`** (FastAPI + calibrated `HistGradientBoostingClassifier` + SHAP + bundled APK download endpoint) to Cloud Run (`asia-south1`) with Vertex AI Gemma 4 (`gemma-4-26b-a4b-it-maas`).
4. Captures the live `https://winch-api-....a.run.app` HTTPS URL, bakes it into the Vite React/3D frontend via `VITE_API_URL`, and deploys **`winch-web`** behind Nginx on Cloud Run (`asia-south1`).
5. Verifies `/health` and prints your Frontend URL, Backend URL, and Direct APK URL.

---

## 3. Production Hardening on GCP (Optional Upgrades)

### A. Attach Cloud SQL (PostgreSQL 16 in `asia-south1`)
Instead of container-local SQLite, provision Cloud SQL PostgreSQL in `asia-south1` and pass its connection string via `-DatabaseUrl`:
```powershell
gcloud sql instances create winch-pg `
  --database-version=POSTGRES_16 `
  --tier=db-f1-micro `
  --region=asia-south1

gcloud sql databases create winch_db --instance=winch-pg
```
All 11 SQLAlchemy tables (`transactions`, `signal_events`, `risk_assessments`, `alerts`, `investigation_cases`, `analyst_feedback`, `protective_actions`, `audit_logs`, `users`, `bank_policy_config`, `customers`) auto-migrate on startup via `init_db()`. `psycopg2-binary` is already bundled in `backend/requirements.txt`.

### B. Lock Down Secrets with Secret Manager
Store your production `JWT_SECRET` in Secret Manager instead of plain env vars:
```powershell
"replace-with-64-char-random-secret" | gcloud secrets create winch-jwt-secret --data-file=-
gcloud run services update winch-api --region=asia-south1 --set-secrets="JWT_SECRET=winch-jwt-secret:latest"
```

### C. Enable Federated Google Sign-In (GCP Identity Platform)
Set `GCP_IDENTITY_PROJECT_ID=YOUR_GCP_PROJECT_ID` on `winch-api` and wire Firebase / Identity Platform client SDK credentials on the frontend to upgrade `POST /api/v1/auth/gcp-identity-verify` for bank SSO.

### D. Physical Android Phone Testing Over Cloud Run
Open the installed WINCH Companion APK on your physical handset, replace `http://10.0.2.2:8080` with your live `https://winch-api-....a.run.app` URL, and tap **Simulate INR 45,000 Transfer & Score Live**.

---

## 4. Cost Control / Hackathon Cleanup
Both Cloud Run services (`winch-api` and `winch-web`) scale to zero when idle (`min-instances = 0`). To completely delete demo services after judging:
```powershell
gcloud run services delete winch-api --region=asia-south1 --quiet
gcloud run services delete winch-web --region=asia-south1 --quiet
```
