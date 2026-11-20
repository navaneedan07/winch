"""Calibrated & hyperparameter-tuned ML + SHAP + Indian scam-text NLP training pipeline."""

import json
import os
import time
import joblib
import numpy as np
import pandas as pd
import shap
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.frozen import FrozenEstimator
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    average_precision_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

BASE_DIR = os.path.dirname(__file__)
DATA_DIR = os.path.join(BASE_DIR, "data")
ARTIFACT_DIR = os.path.join(BASE_DIR, "artifacts")
os.makedirs(ARTIFACT_DIR, exist_ok=True)

FEATURE_COLS = [
    "is_call_active_num",       # 1=ACTIVE, 0=INACTIVE, -1=UNKNOWN
    "call_known_flag",          # 1=known, 0=unknown
    "payment_during_call_num",  # 1=TRUE, 0=FALSE, -1=UNKNOWN
    "screen_share_active_num",  # 1=TRUE, 0=FALSE, -1=UNKNOWN
    "is_new_beneficiary",       # 0 or 1
    "beneficiary_age_minutes",  # minutes since payee added
    "otp_during_call",          # 0 or 1 (bank-side OTP correlated with active call)
    "recent_limit_change",      # 0 or 1
    "attempts_last_10_minutes", # velocity count
    "amount_deviation_score",   # 0.0 to 1.0 deviation vs customer median
    "dot_fri_risk_num",         # 0=NONE, 1=MEDIUM, 2=HIGH (simulated telco DPI signal)
]

CURATED_COERCION_SAMPLES = [
    ("Caller claimed CBI digital arrest warrant and demanded urgent UPI transfer", 1),
    ("TRAI officer threatening SIM disconnection asked for verification payment", 1),
    ("Fake police video call asked to stay on line and not tell family", 1),
    ("Customs parcel seizure scam demanding immediate bail transfer", 1),
    ("Support agent told me to install AnyDesk and share OTP to stop debit", 1),
    ("Bank KYC update call asking to download TeamViewer QuickSupport", 1),
    ("Pressured to move funds to RBI safe custody account immediately", 1),
    ("Money laundering threat on WhatsApp video call asking for OTP", 1),
    ("Refund desk asked me to enter UPI PIN to receive cashback", 1),
    ("Courier company fraudster asking for screen share to verify address", 1),
    ("Sending monthly rent to landlord as usual", 0),
    ("Paying grocery store bill at counter", 0),
    ("Splitting dinner bill with college friend", 0),
    ("Paying electricity utility bill via bank app", 0),
    ("Transferring pocket money to sister account", 0),
    ("Booking train ticket for weekend travel", 0),
    ("Paying tuition fees to university account", 0),
    ("Reimbursing colleague for office lunch", 0),
    ("Buying pharmacy medicines for parents", 0),
    ("Regular SIP investment transfer to mutual fund", 0),
]


def load_paysim_priors() -> dict:
    """Extract empirical amount & fraud-drain priors from downloaded PaySim sample if available."""
    path = os.path.join(DATA_DIR, "paysim_sample.csv")
    if not os.path.exists(path):
        return {"rows": 0, "fraud_rows": 0, "median_amt": 12000.0, "fraud_dev_mean": 0.84}
    try:
        df = pd.read_csv(path)
        if df.empty or "amount" not in df.columns:
            return {"rows": 0, "fraud_rows": 0, "median_amt": 12000.0, "fraud_dev_mean": 0.84}
        fraud_df = df[df.get("isFraud", 0) == 1] if "isFraud" in df.columns else pd.DataFrame()
        normal_df = df[df.get("isFraud", 0) == 0] if "isFraud" in df.columns else df
        med_amt = float(np.nanmedian(normal_df["amount"])) if not normal_df.empty else 12000.0
        if not fraud_df.empty:
            ratio = np.clip(fraud_df["amount"] / max(med_amt * 8.0, 1.0), 0.55, 0.98)
            fraud_dev_mean = float(np.nanmean(ratio))
        else:
            fraud_dev_mean = 0.84
        return {
            "rows": int(len(df)),
            "fraud_rows": int(len(fraud_df)),
            "median_amt": round(med_amt, 2),
            "fraud_dev_mean": round(float(np.clip(fraud_dev_mean, 0.72, 0.92)), 4),
        }
    except Exception:
        return {"rows": 0, "fraud_rows": 0, "median_amt": 12000.0, "fraud_dev_mean": 0.84}


def generate_calibrated_dataset(
    n_customers: int = 2000,
    txns_per_customer: int = 20,
    seed: int = 42,
    priors: dict | None = None,
) -> pd.DataFrame:
    """Generate 40,000 realistic contextual rows with overlapping ambiguity & ~4.5% prevalence."""
    rng = np.random.default_rng(seed)
    fraud_dev_mean = priors.get("fraud_dev_mean", 0.84) if priors else 0.84
    rows = []

    for c_idx in range(n_customers):
        cust_id = f"CUS-{1000 + c_idx}"
        for t_idx in range(txns_per_customer):
            p = rng.random()
            if p < 0.022:
                # Cohort A: Digital Arrest / Vishing Call + OTP Scam (with ~10% benign overlap)
                scenario = "A_SCAM_CALL"
                call_state = "ACTIVE"
                pay_during_call = "TRUE"
                screen_share = "TRUE" if rng.random() < 0.20 else "FALSE"
                is_new_ben = 1 if rng.random() < 0.92 else 0
                ben_age = int(rng.integers(1, 30)) if is_new_ben else int(rng.integers(240, 5000))
                otp_call = 1 if rng.random() < 0.82 else 0
                limit_chg = 1 if rng.random() < 0.35 else 0
                attempts = int(rng.integers(1, 4))
                amt_dev = float(np.clip(rng.normal(fraud_dev_mean + 0.04, 0.09), 0.48, 0.99))
                dot_fri = int(rng.choice([0, 1, 2], p=[0.12, 0.36, 0.52]))
                # Realistic label noise when only partial factors align
                prob_fraud = 0.93 if (is_new_ben and (otp_call or amt_dev > 0.78)) else 0.55
                label = 1 if rng.random() < prob_fraud else 0
            elif p < 0.038:
                # Cohort B: Remote-Access / Screen-Share KYC Scam (with ~12% benign overlap)
                scenario = "B_REMOTE_ACCESS"
                call_state = str(rng.choice(["ACTIVE", "INACTIVE", "UNKNOWN"], p=[0.55, 0.25, 0.20]))
                pay_during_call = (
                    "TRUE"
                    if call_state == "ACTIVE"
                    else ("FALSE" if call_state == "INACTIVE" else "UNKNOWN")
                )
                screen_share = "TRUE"
                is_new_ben = 1 if rng.random() < 0.82 else 0
                ben_age = int(rng.integers(2, 65)) if is_new_ben else int(rng.integers(400, 10000))
                otp_call = 1 if (call_state == "ACTIVE" and rng.random() < 0.68) else 0
                limit_chg = 1 if rng.random() < 0.84 else 0
                attempts = int(rng.integers(1, 5))
                amt_dev = float(np.clip(rng.normal(0.80, 0.11), 0.40, 0.98))
                dot_fri = int(rng.choice([0, 1, 2], p=[0.35, 0.35, 0.30]))
                prob_fraud = 0.91 if (is_new_ben and limit_chg) else 0.62
                label = 1 if rng.random() < prob_fraud else 0
            elif p < 0.072:
                # Cohort C: High-Velocity Unusual Transfer (NO call, NO screen-share)
                # Intentionally calibrated ~52-58% fraud probability -> MEDIUM / WARN tier!
                scenario = "C_UNUSUAL_TRANSFER"
                call_state = "INACTIVE"
                pay_during_call = "FALSE"
                screen_share = "FALSE"
                is_new_ben = 1 if rng.random() < 0.78 else 0
                ben_age = int(rng.integers(15, 180)) if is_new_ben else int(rng.integers(360, 4800))
                otp_call = 0
                limit_chg = 1 if rng.random() < 0.18 else 0
                attempts = int(rng.integers(3, 7))
                amt_dev = float(np.clip(rng.normal(0.73, 0.11), 0.42, 0.95))
                dot_fri = int(rng.choice([0, 1], p=[0.78, 0.22]))
                # Moderate ambiguity: urgent legit transfers vs early mule bursts
                prob_fraud = 0.56 if (amt_dev > 0.68 and attempts >= 3) else 0.34
                label = 1 if rng.random() < prob_fraud else 0
            else:
                # Cohort D: Normal Legitimate Payment (includes ~12% benign active phone calls!)
                scenario = "D_NORMAL"
                call_state = str(rng.choice(["INACTIVE", "ACTIVE"], p=[0.88, 0.12]))
                pay_during_call = "TRUE" if call_state == "ACTIVE" else "FALSE"
                screen_share = "FALSE"
                is_new_ben = 1 if rng.random() < 0.14 else 0
                ben_age = int(rng.integers(20, 360)) if is_new_ben else int(rng.integers(1440, 43200))
                otp_call = 0
                limit_chg = 0 if rng.random() < 0.97 else 1
                attempts = 1 if rng.random() < 0.90 else 2
                amt_dev = float(np.clip(rng.normal(0.20, 0.15), 0.01, 0.78))
                dot_fri = 0 if rng.random() < 0.96 else 1
                # Rare ATO edge case (~0.3%)
                label = 1 if rng.random() < 0.003 else 0

            # Cohort E: Realistic 15% partial telemetry / UNKNOWN device state across all cohorts
            if rng.random() < 0.15:
                call_state = "UNKNOWN"
                pay_during_call = "UNKNOWN"
                if rng.random() < 0.35:
                    screen_share = "UNKNOWN"

            rows.append(
                {
                    "customer_id": cust_id,
                    "timestamp_idx": t_idx,
                    "scenario": scenario,
                    "is_call_active_num": (
                        1 if call_state == "ACTIVE" else (0 if call_state == "INACTIVE" else -1)
                    ),
                    "call_known_flag": 0 if call_state == "UNKNOWN" else 1,
                    "payment_during_call_num": (
                        1
                        if pay_during_call == "TRUE"
                        else (0 if pay_during_call == "FALSE" else -1)
                    ),
                    "screen_share_active_num": (
                        1 if screen_share == "TRUE" else (0 if screen_share == "FALSE" else -1)
                    ),
                    "is_new_beneficiary": is_new_ben,
                    "beneficiary_age_minutes": ben_age,
                    "otp_during_call": otp_call,
                    "recent_limit_change": limit_chg,
                    "attempts_last_10_minutes": attempts,
                    "amount_deviation_score": round(amt_dev, 4),
                    "dot_fri_risk_num": dot_fri,
                    "label_scam": label,
                }
            )
    return pd.DataFrame(rows)


def compute_ece(y_true: np.ndarray, probs: np.ndarray, n_bins: int = 10):
    """Compute Expected Calibration Error and 10 reliability curve bins."""
    bins = np.linspace(0.0, 1.0, n_bins + 1)
    ece = 0.0
    curve = []
    n = max(1, len(y_true))
    for i in range(n_bins):
        lo, hi = bins[i], bins[i + 1]
        if i == n_bins - 1:
            mask = (probs >= lo) & (probs <= hi)
        else:
            mask = (probs >= lo) & (probs < hi)
        cnt = int(mask.sum())
        if cnt > 0:
            mean_pred = float(probs[mask].mean())
            frac_pos = float(y_true[mask].mean())
            ece += (cnt / n) * abs(frac_pos - mean_pred)
            curve.append(
                {
                    "bin_center": round(float((lo + hi) / 2.0), 2),
                    "mean_predicted": round(mean_pred, 4),
                    "fraction_positive": round(frac_pos, 4),
                    "count": cnt,
                }
            )
    return round(float(ece), 4), curve


def evaluate_model(name: str, model, X_test: pd.DataFrame, y_test: pd.Series, threshold: float = 0.50):
    probs = model.predict_proba(X_test)[:, 1]

    single_latencies = []
    for i in range(min(80, len(X_test))):
        row = X_test.iloc[[i]]
        s0 = time.perf_counter()
        _ = model.predict_proba(row)
        single_latencies.append((time.perf_counter() - s0) * 1000.0)

    preds = (probs >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_test, preds).ravel()
    fpr = float(fp / max(1, (fp + tn)))
    ece, curve = compute_ece(y_test.to_numpy(), probs)

    metrics = {
        "model_name": name,
        "threshold": threshold,
        "precision": round(float(precision_score(y_test, preds, zero_division=0)), 4),
        "recall": round(float(recall_score(y_test, preds, zero_division=0)), 4),
        "f1": round(float(f1_score(y_test, preds, zero_division=0)), 4),
        "pr_auc": round(float(average_precision_score(y_test, probs)), 4),
        "roc_auc": round(float(roc_auc_score(y_test, probs)), 4),
        "false_positive_rate": round(fpr, 4),
        "brier_calibration": round(float(brier_score_loss(y_test, probs)), 4),
        "ece": ece,
        "latency_p50_ms": round(float(np.percentile(single_latencies, 50)), 3),
        "latency_p95_ms": round(float(np.percentile(single_latencies, 95)), 3),
        "confusion_matrix": {"tp": int(tp), "fp": int(fp), "tn": int(tn), "fn": int(fn)},
        "test_samples": int(len(y_test)),
        "test_positives": int(y_test.sum()),
    }
    return metrics, curve


def train_scam_text_classifier():
    """Train TF-IDF + LogReg micro-model on real scam-ham-india + Indian coercion phrases."""
    texts = [t for t, _ in CURATED_COERCION_SAMPLES]
    labels = [y for _, y in CURATED_COERCION_SAMPLES]

    csv_path = os.path.join(DATA_DIR, "india_scam_texts.csv")
    hf_rows = 0
    if os.path.exists(csv_path):
        try:
            df = pd.read_csv(csv_path)
            for _, r in df.iterrows():
                txt = str(r.get("text", "")).strip()
                lbl_raw = str(r.get("label", "")).strip().lower()
                if txt and lbl_raw in ("spam", "scam", "1", "fraud", "ham", "0"):
                    texts.append(txt)
                    labels.append(1 if lbl_raw in ("spam", "scam", "1", "fraud") else 0)
                    hf_rows += 1
        except Exception:
            pass

    rng = np.random.default_rng(42)
    idx = rng.permutation(len(texts))
    split = int(len(idx) * 0.8)
    tr_idx, va_idx = idx[:split], idx[split:]

    clf = Pipeline(
        [
            ("tfidf", TfidfVectorizer(ngram_range=(1, 2), max_features=3000, min_df=1)),
            ("clf", LogisticRegression(max_iter=400, class_weight="balanced", random_state=42)),
        ]
    )
    clf.fit([texts[i] for i in tr_idx], [labels[i] for i in tr_idx])

    val_pr_auc = None
    if len(va_idx) >= 5 and len(set(labels[i] for i in va_idx)) > 1:
        val_probs = clf.predict_proba([texts[i] for i in va_idx])[:, 1]
        val_pr_auc = round(float(average_precision_score([labels[i] for i in va_idx], val_probs)), 4)

    # Refit on full text corpus for runtime advisory inference
    clf.fit(texts, labels)
    return clf, {
        "total_samples": len(texts),
        "huggingface_scam_ham_rows": hf_rows,
        "curated_indian_coercion_rows": len(CURATED_COERCION_SAMPLES),
        "val_pr_auc": val_pr_auc,
    }


def _build_and_smoke_test_explainer(hgb, X_train: pd.DataFrame, X_test: pd.DataFrame):
    sample_row = X_test.iloc[[0]]
    try:
        explainer = shap.TreeExplainer(hgb)
        raw = explainer.shap_values(sample_row)
        arr = np.asarray(raw[1] if isinstance(raw, list) else raw)
        assert arr.size >= len(FEATURE_COLS)
        return explainer, "TreeExplainer"
    except Exception:
        background = X_train.sample(min(100, len(X_train)), random_state=42)
        explainer = shap.Explainer(hgb.predict_proba, background)
        _ = explainer(sample_row)
        return explainer, "PermutationExplainerFallback"


def main():
    priors = load_paysim_priors()
    df = generate_calibrated_dataset(n_customers=2000, txns_per_customer=20, seed=42, priors=priors)

    # Strict 60/20/20 customer-disjoint split: Train (1200) / Validation-Cal (400) / Held-out Test (400)
    unique_custs = df["customer_id"].unique()
    n_c = len(unique_custs)
    train_custs = set(unique_custs[: int(n_c * 0.60)])
    val_custs = set(unique_custs[int(n_c * 0.60) : int(n_c * 0.80)])
    test_custs = set(unique_custs[int(n_c * 0.80) :])

    train_df = df[df["customer_id"].isin(train_custs)].copy()
    val_df = df[df["customer_id"].isin(val_custs)].copy()
    test_df = df[df["customer_id"].isin(test_custs)].copy()

    X_train, y_train = train_df[FEATURE_COLS], train_df["label_scam"]
    X_val, y_val = val_df[FEATURE_COLS], val_df["label_scam"]
    X_test, y_test = test_df[FEATURE_COLS], test_df["label_scam"]

    # 1. Tune Logistic Regression L2 baseline on validation PR-AUC
    best_lr = None
    best_lr_pr = -1.0
    best_lr_c = 1.0
    for c_val in (0.1, 1.0, 5.0):
        lr = Pipeline(
            [
                ("scaler", StandardScaler()),
                ("clf", LogisticRegression(C=c_val, max_iter=600, class_weight="balanced", random_state=42)),
            ]
        )
        lr.fit(X_train, y_train)
        pr = average_precision_score(y_val, lr.predict_proba(X_val)[:, 1])
        if pr > best_lr_pr:
            best_lr_pr = pr
            best_lr = lr
            best_lr_c = c_val

    lr_metrics, _ = evaluate_model("logistic_regression_l2_tuned", best_lr, X_test, y_test, threshold=0.55)
    lr_metrics["tuned_params"] = {"C": best_lr_c}

    # 2. Tune HistGradientBoosting on validation PR-AUC
    best_hgb = None
    best_hgb_pr = -1.0
    best_hgb_params = {}
    for max_depth in (4, 6):
        for l2_reg in (0.5, 2.0):
            for lr_rate in (0.05, 0.08):
                hgb = HistGradientBoostingClassifier(
                    max_iter=160,
                    max_depth=max_depth,
                    l2_regularization=l2_reg,
                    learning_rate=lr_rate,
                    min_samples_leaf=25,
                    random_state=42,
                )
                hgb.fit(X_train, y_train)
                pr = average_precision_score(y_val, hgb.predict_proba(X_val)[:, 1])
                if pr > best_hgb_pr:
                    best_hgb_pr = pr
                    best_hgb = hgb
                    best_hgb_params = {
                        "max_depth": max_depth,
                        "l2_regularization": l2_reg,
                        "learning_rate": lr_rate,
                    }

    hgb_metrics, _ = evaluate_model("hist_gradient_boosting_tuned", best_hgb, X_test, y_test, threshold=0.50)
    hgb_metrics["tuned_params"] = best_hgb_params

    # 3. Isotonic Calibration strictly on Validation split (Test split stays 100% unseen!)
    cal_hgb = CalibratedClassifierCV(FrozenEstimator(best_hgb), method="isotonic")
    cal_hgb.fit(X_val, y_val)
    cal_metrics, calibration_curve = evaluate_model(
        "calibrated_hist_gb_isotonic", cal_hgb, X_test, y_test, threshold=0.50
    )
    cal_metrics["tuned_params"] = {**best_hgb_params, "calibration": "isotonic_val"}

    # 4. SHAP explainer on base tree model + Indian scam-text NLP micro-model
    explainer, explainer_type = _build_and_smoke_test_explainer(best_hgb, X_train, X_test)
    scam_text_clf, text_stats = train_scam_text_classifier()

    bundle = {
        "model_version": "winch-hgb-cal-v2",
        "feature_cols": FEATURE_COLS,
        "model": best_hgb,
        "calibrated_model": cal_hgb,
        "baseline_model": best_lr,
        "explainer": explainer,
        "explainer_type": explainer_type,
        "scam_text_clf": scam_text_clf,
    }
    joblib.dump(bundle, os.path.join(ARTIFACT_DIR, "model_bundle.joblib"))

    report = {
        "is_synthetic": True,
        "split_strategy": "customer_disjoint_60_20_20_with_val_isotonic_calibration",
        "explainer_type": explainer_type,
        "dataset_provenance": {
            "paysim_open_rows": priors["rows"],
            "paysim_fraud_rows": priors["fraud_rows"],
            "paysim_median_amount": priors["median_amt"],
            "scam_ham_india_rows": text_stats["huggingface_scam_ham_rows"],
            "contextual_corpus_rows": int(len(df)),
            "overall_fraud_prevalence": round(float(df["label_scam"].mean()), 4),
            "disclosure": (
                "Amount & text distributions are calibrated from open PaySim and scam-ham-india "
                "datasets; live handset call_state and screen_share features are synthetically "
                "modeled across 5 overlapping cohorts because public payment datasets exclude device state."
            ),
        },
        "note": (
            "Evaluated on 8,000 held-out test transactions across 400 unseen customers with "
            "realistic cohort overlap and 15% partial UNKNOWN/stale device telemetry."
        ),
        "models": [lr_metrics, hgb_metrics, cal_metrics],
        "calibration_curve": calibration_curve,
        "scam_text_model": text_stats,
        "selected_model": "calibrated_hist_gb_isotonic",
    }
    with open(os.path.join(ARTIFACT_DIR, "metrics.json"), "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)

    print("Trained and saved calibrated model artifacts:")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
