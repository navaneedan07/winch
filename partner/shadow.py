"""Offline shadow evaluation of adjudicated, de-identified partner exports.

CSV columns: subject,at,label,incumbent,rules,gemma,latency_ms,S01,...,S13.
Use at as integer epoch milliseconds, binary labels and features (blank = unknown).
All scores must be point-in-time outputs. No customer IDs or free text are needed.
"""
import argparse
import csv
import hashlib
import json
import math
from pathlib import Path
from statistics import median

IDS=[f"S{i:02}" for i in range(1,14)]
def number(s):
    v=float(s)
    if not math.isfinite(v):
        raise ValueError("Non-finite score")
    return v

def read(path):
    with path.open(encoding="utf-8-sig",newline="") as stream:
        rows=[]
        for r in csv.DictReader(stream):
            values=[r[i] for i in IDS]
            if r["label"] not in ("0","1") or not r["subject"] or any(v not in ("","0","1") for v in values):
                raise ValueError("Invalid adjudication, subject or feature")
            rows.append(dict(subject=r["subject"],at=int(r["at"]),label=int(r["label"]),
                incumbent=number(r["incumbent"]),rules=number(r["rules"]),gemma=number(r["gemma"]),
                latency=number(r["latency_ms"]),x=[1]+[int(v=="1") for v in values]+[int(v=="") for v in values]))
    return sorted(rows,key=lambda r:r["at"])

def evaluate(rows,budget):
    if len(rows)<4 or not 0<budget<=1:
        raise ValueError("At least four records and a budget fraction in (0,1] are required")
    cutoff=rows[int(len(rows)*.7)]["at"]
    train=[r for r in rows if r["at"]<cutoff]
    known={r["subject"] for r in train}
    test=[r for r in rows if r["at"]>=cutoff and r["subject"] not in known]
    if {r["label"] for r in train}!={0,1} or {r["label"] for r in test}!={0,1}:
        raise ValueError("Both chronological, customer-disjoint cohorts require positive and negative labels")
    weights=[0.0]*len(train[0]["x"])
    def dot(r):return sum(w*x for w,x in zip(weights,r["x"]))
    for _ in range(120):
        gradient=[0.0]*len(weights)
        for r in train:
            err=1/(1+math.exp(-max(-30,min(30,dot(r)))))-r["label"]
            for i,x in enumerate(r["x"]):gradient[i]+=err*x
        for i,g in enumerate(gradient):weights[i]-=.25*(g/len(train)+(.01*weights[i] if i else 0))
    capacity=math.floor(budget*len(test))
    if not capacity:
        raise ValueError("Alert budget permits zero alerts on the test set")
    models={}; fraud=sum(r["label"] for r in test)
    for name,score in [("incumbent",lambda r:r["incumbent"]),("rules",lambda r:r["rules"]),
                       ("rules_plus_gemma",lambda r:r["gemma"]),("tabular_logistic",dot)]:
        selected=sorted(test,key=score,reverse=True)[:capacity]
        hits=sum(r["label"] for r in selected)
        models[name]={"alerts":capacity,"true_positives":hits,"false_alerts_per_1000_legitimate":round((capacity-hits)*1000/(len(test)-fraud),2),
                      "precision":round(hits/capacity,4),"recall":round(hits/fraud,4)}
    for m in models.values():m["incremental_hits_vs_incumbent"]=m["true_positives"]-models["incumbent"]["true_positives"]
    latencies=sorted(r["latency"] for r in test)
    return {"cutoff":cutoff,"train":len(train),"test":len(test),"repeated_subject_rows_excluded":len(rows)-len(train)-len(test),
        "test_prevalence":fraud/len(test),"alert_budget_fraction":budget,"models":models,"latency_ms_p50":median(latencies),
        "latency_ms_p95":latencies[math.ceil(.95*len(test))-1],
        "missing_fraction":{key:sum(r["x"][14+i] for r in test)/len(test) for i,key in enumerate(IDS)}}

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("csv",type=Path)
    p.add_argument("--budget",type=float,required=True)
    args=p.parse_args()
    result=evaluate(read(args.csv),args.budget)
    result.update(dataset_sha256=hashlib.sha256(args.csv.read_bytes()).hexdigest(),evaluation_version="shadow-1")
    print(json.dumps(result,indent=2))
