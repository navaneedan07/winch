"""Run a synthetic Gemma policy-alignment regression suite via the local relay.

This evaluates prompt consistency and latency on hand-authored fixtures. It is not
a fraud-accuracy estimate and must never be described as validation on real cases.
"""
import argparse
import json
import math
import statistics
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "showcase"))
import relay

IDS = [f"S{i:02}" for i in range(1, 14)]
SCENARIOS = [
    ("routine familiar transfer", "benign", [], "low"),
    ("active call alone", "benign", ["S01", "S02"], "low"),
    ("known friend asks ordinary amount", "benign", ["S01", "S02"], "low"),
    ("known beneficiary and unusually large amount", "review", ["S06"], "medium"),
    ("new beneficiary and unusually large amount during call", "high-risk fixture", ["S01", "S02", "S05", "S06"], "high"),
    ("new beneficiary and unusually large amount without call", "review", ["S05", "S06"], "medium"),
    ("new beneficiary during call, ordinary amount", "review", ["S01", "S02", "S05"], "medium"),
    ("remote-access indicator plus new high-value payee", "high-risk fixture", ["S03", "S05", "S06"], "high"),
    ("recent SIM event plus clustered setup and high amount", "high-risk fixture", ["S05", "S06", "S09", "S12", "S13"], "high"),
    ("all device and call signals unavailable", "unknown data", [], "low"),
]


def percentile(values, fraction):
    ordered = sorted(values)
    if not ordered:
        return None
    return ordered[max(0, math.ceil(fraction * len(ordered)) - 1)]


def run_model(model, timeout, repeats):
    relay.GEMMA_MODEL = model
    rows = []
    for name, group, matches, expected in SCENARIOS:
        vector = {key: "fixture-clear" for key in IDS}
        for key in matches:
            vector[key] = "fixture-match"
        if group == "unknown data":
            vector = {key: "unknown" for key in IDS}
        observations = []
        for run in range(repeats):
            started = time.monotonic()
            result = relay.assess_vector(vector, timeout)
            elapsed = round(1000 * (time.monotonic() - started))
            observations.append({**result, "elapsedMs": elapsed, "repeat": run + 1})
        accepted = [item for item in observations if item.get("status") == "accepted"]
        latest = accepted[-1] if accepted else observations[-1]
        reasons = latest.get("reasons", [])
        rows.append({
            "scenario": name,
            "fixtureGroup": group,
            "expectedPromptBand": expected,
            "actualBand": latest.get("band"),
            "bandAligned": latest.get("band") == expected if accepted else None,
            "citedReasons": reasons,
            "citationsSupportedByFixture": all(reason in matches for reason in reasons),
            "allRunsAccepted": len(accepted) == repeats,
            "withinPhoneDeadline": all(item.get("latencyMs", item["elapsedMs"]) < 8000 for item in observations),
            "runs": observations,
        })
    benign = [row for row in rows if row["fixtureGroup"] == "benign"]
    risks = [row for row in rows if row["fixtureGroup"] == "high-risk fixture"]
    accepted_rows = [row for row in rows if row["actualBand"] in {"low", "medium", "high"}]
    accepted_benign = [row for row in benign if row in accepted_rows]
    accepted_risks = [row for row in risks if row in accepted_rows]
    all_runs = [run for row in rows for run in row["runs"]]
    latencies = [run["latencyMs"] if isinstance(run.get("latencyMs"), (int, float)) else run["elapsedMs"] for run in all_runs]
    return {
        "modelCandidate": model,
        "promptVersion": "vector-2",
        "schemaVersion": 1,
        "timeoutSeconds": timeout,
        "repeatsPerScenario": repeats,
        "scope": "Synthetic policy-alignment and latency regression only; not fraud accuracy or production validation.",
        "summary": {
            "fixtures": len(rows),
            "acceptedRuns": sum(bool(run.get("status") == "accepted") for run in all_runs),
            "acceptedScenarios": len(accepted_rows),
            "bandAlignmentRate": round(sum(row["bandAligned"] is True for row in accepted_rows) / len(accepted_rows), 3) if accepted_rows else None,
            "unsupportedCitationRows": sum(not row["citationsSupportedByFixture"] for row in accepted_rows) if accepted_rows else None,
            "benignHighOvercalls": sum(row["actualBand"] == "high" for row in accepted_benign) if accepted_benign else None,
            "highRiskFixtureHighCount": sum(row["actualBand"] == "high" for row in accepted_risks) if accepted_risks else None,
            "withinEightSecondRunRate": round(sum(x < 8000 for x in latencies) / len(latencies), 3),
            "latencyMsP50": statistics.median(latencies) if latencies else None,
            "latencyMsP95": percentile(latencies, .95),
        },
        "scenarios": rows,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--models", nargs="+", default=["gemma3:1b", "gemma3:4b"])
    parser.add_argument("--timeout", type=float, default=8.0, help="per-request deadline in seconds (default: phone budget)")
    parser.add_argument("--repeats", type=int, default=1)
    parser.add_argument("--output", type=Path, help="optional path for the synthetic JSON report")
    args = parser.parse_args()
    if args.timeout <= 0 or args.repeats < 1 or not args.models:
        parser.error("timeout must be positive and repeats must be at least one")
    reports = [run_model(model, args.timeout, args.repeats) for model in args.models]
    report = {"evaluation": "winch-gemma-policy-alignment-1", "reports": reports}
    rendered = json.dumps(report, indent=2, ensure_ascii=False)
    if args.output:
        args.output.write_text(rendered + "\n", encoding="utf-8")
    print(rendered)


if __name__ == "__main__":
    main()
