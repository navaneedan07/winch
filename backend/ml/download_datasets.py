"""Download compact open-access samples from HuggingFace Datasets Server for WINCH ML calibration."""

import csv
import json
import os
import urllib.parse
import urllib.request
from typing import Any, Dict, List

DATA_DIR = os.path.join(os.path.dirname(__file__), "data")
os.makedirs(DATA_DIR, exist_ok=True)


def fetch_hf_rows(
    dataset: str,
    config: str = "default",
    split: str = "train",
    offsets: List[int] | None = None,
    length: int = 100,
    timeout: int = 12,
) -> List[Dict[str, Any]]:
    """Fetch bounded batches of rows from HuggingFace Datasets Server with graceful fallback."""
    if offsets is None:
        offsets = [0]
    collected: List[Dict[str, Any]] = []
    for off in offsets:
        qs = urllib.parse.urlencode(
            {
                "dataset": dataset,
                "config": config,
                "split": split,
                "offset": off,
                "length": length,
            }
        )
        url = f"https://datasets-server.huggingface.co/rows?{qs}"
        req = urllib.request.Request(url, headers={"User-Agent": "WINCH-PoC-DataLoader/1.0"})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
                rows = [item["row"] for item in payload.get("rows", []) if "row" in item]
                collected.extend(rows)
        except Exception as exc:
            print(f"[warn] Offset {off} for {dataset} skipped: {exc}")
    return collected


def write_csv(path: str, rows: List[Dict[str, Any]]) -> int:
    if not rows:
        return 0
    fieldnames = list(rows[0].keys())
    with open(path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)
    return len(rows)


def main():
    print("Downloading open payment fraud & Indian scam SMS samples...")

    # Sample across varied offsets in PaySim to capture diverse transaction types and fraud instances
    paysim_offsets = [0, 500, 1000, 2000, 4000, 8000, 12000, 18000, 25000, 35000, 50000, 75000, 100000, 150000, 200000]
    paysim_rows = fetch_hf_rows(
        "RehanIshfaq/online-payment-fraud-detection",
        offsets=paysim_offsets,
        length=100,
    )
    paysim_path = os.path.join(DATA_DIR, "paysim_sample.csv")
    n_paysim = write_csv(paysim_path, paysim_rows)
    n_paysim_fraud = sum(1 for r in paysim_rows if int(r.get("isFraud", 0) or 0) == 1)
    print(f"Saved {n_paysim} rows ({n_paysim_fraud} fraud) -> {paysim_path}")

    # Sample Indian SMS spam/ham dataset
    scam_offsets = [0, 100, 200, 300, 400]
    scam_rows = fetch_hf_rows(
        "anmolshrivastav/scam-ham-india",
        offsets=scam_offsets,
        length=100,
    )
    scam_path = os.path.join(DATA_DIR, "india_scam_texts.csv")
    n_scam = write_csv(scam_path, scam_rows)
    print(f"Saved {n_scam} rows -> {scam_path}")

    manifest = {
        "paysim_sample_rows": n_paysim,
        "paysim_sample_fraud_rows": n_paysim_fraud,
        "india_scam_texts_rows": n_scam,
        "sources": [
            "RehanIshfaq/online-payment-fraud-detection (HuggingFace)",
            "anmolshrivastav/scam-ham-india (HuggingFace)",
        ],
    }
    with open(os.path.join(DATA_DIR, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print("Dataset download complete.")


if __name__ == "__main__":
    main()
