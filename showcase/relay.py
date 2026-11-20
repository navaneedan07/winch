"""USB-only demo relay. Start with python showcase/relay.py."""
import hmac
import json
import os
import re
import secrets
import shutil
import sqlite3
import subprocess
import threading
import time
import argparse
import urllib.request
import urllib.error
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "banking" / "dist"
DB = Path(__file__).with_name("stage-ledger.sqlite")
HOST = "127.0.0.1"
PORT = 8770
CODE = os.environ.get("WINCH_PAIR_CODE") or f"{secrets.randbelow(100_000_000):08d}"
if not re.fullmatch(r"[0-9]{8}",CODE):
    raise ValueError("Pairing code must contain eight digits.")
LOCK = threading.Lock()
FILES = {"winch.js": "application/javascript", "app.js": "application/javascript", "style.css": "text/css", "engine.js": "application/javascript",
         "ledger.js": "application/javascript", "language.js": "application/javascript", "index.html": "text/html"}
OUTCOMES = {"Suspected scam", "Legitimate"}
GEMINI_MODEL = None
GEMMA_MODEL = "gemma3:1b"


def gemma_assessment(facts,timeout=8):
    if isinstance(facts,dict) and set(facts)=={"signals"}:
        return assess_vector(facts["signals"],timeout)
    if not isinstance(facts,dict) or set(facts)!={"call","new_recipient","unusual_amount"}:
        raise ValueError("Invalid assessment fields")
    if facts["call"] not in {"Active","Idle","Ringing","Unknown"} or any(
            type(facts[k]) is not bool for k in ("new_recipient","unusual_amount")):
        raise ValueError("Invalid signal")
    bands=["low","medium","high"]
    schema={"type":"object","properties":{"band":{"type":"string","enum":bands}},"required":["band"]}
    context={"Active":"a cellular call is active","Idle":"the phone is idle",
             "Ringing":"a call is ringing","Unknown":"the call state is unavailable"}[facts["call"]]
    recipient="a new recipient" if facts["new_recipient"] else "a familiar saved recipient"
    amount="an unusually large payment" if facts["unusual_amount"] else "a routine amount"
    body={"model":GEMMA_MODEL,"stream":False,"format":schema,"keep_alive":"30m",
          "options":{"temperature":0,"num_predict":30,"num_ctx":1024},
          "system":("Evaluate payment coercion risk. Respond in JSON. An active phone call is common. "
                    "A routine amount paid to a familiar recipient is LOW even during a call. "
                    "A large payment to a familiar recipient is MEDIUM. "
                    "A large payment to a new recipient during a call is HIGH. Missing data is neutral."),
          "prompt":f"The customer pays {amount} to {recipient}; {context}. Assess this payment."}
    started=time.monotonic()
    try:
        request=urllib.request.Request("http://127.0.0.1:11434/api/generate",
            data=json.dumps(body).encode(),headers={"Content-Type":"application/json"})
        with urllib.request.urlopen(request,timeout=8) as response:
            result=json.load(response)
            band=json.loads(result["response"])["band"]
            if result.get("done") and band in bands:
                return {"model":GEMMA_MODEL,"band":band,"latencyMs":round(1000*(time.monotonic()-started)), "promptVersion":"payment-v1","inputCoverage":["S01","S05","S06"]}
    except (OSError, ValueError, KeyError, TypeError):
        pass
    return {"model":None,"band":None}


def assess_vector(signals,timeout):
    ids=[f"S{i:02}" for i in range(1,14)]
    states={"match","clear","unknown","fixture-match","fixture-clear"}
    if not isinstance(signals,dict) or set(signals)!=set(ids) or any(
            not isinstance(v,str) or v not in states for v in signals.values()):
        raise ValueError("Invalid WINCH vector")
    allowed={k for k,v in signals.items() if v in {"match","fixture-match"}}
    names=["call active","call active at entry","window being recorded","reputation match",
           "new beneficiary","unusual amount","rapid attempts","recent binding","security change",
           "related challenge","unusual behaviour","ordered sequence","recent SIM event"]
    schema={"type":"object","properties":{"band":{"type":"string","enum":["low","medium","high"] if allowed else ["low"]},
            "reasons":{"type":"array","maxItems":min(3,len(allowed)),
                       "items":{"type":"string","enum":sorted(allowed) or ids}}},"required":["band","reasons"]}
    body={"model":GEMMA_MODEL,"stream":False,"format":schema,"keep_alive":"30m",
          "options":{"temperature":0,"num_predict":50,"num_ctx":1024},
          "system":"Assess synthetic payment risk. Unknown evidence is neutral. A call alone is common and low risk. An unusually large transfer to a new payee during a call is high risk. Cite at most three matched IDs. Without matches return low and [].",
          "prompt":json.dumps({i:[label,signals[i]] for i,label in zip(ids,names)})}
    start=time.monotonic()
    result={"model":None,"band":None,"promptVersion":"vector-2","candidate":GEMMA_MODEL}
    try:
        req=urllib.request.Request("http://127.0.0.1:11434/api/generate",data=json.dumps(body).encode(),headers={"Content-Type":"application/json"})
        with urllib.request.urlopen(req,timeout=timeout) as reply:
            generated=json.load(reply)
        raw=json.loads(generated["response"])
        if (generated.get("done") and raw["band"] in {"low","medium","high"} and isinstance(raw["reasons"],list)
                and all(isinstance(r,str) and r in allowed for r in raw["reasons"])
                and (raw["band"]=="low" or raw["reasons"])):
            result.update(model=GEMMA_MODEL,band=raw["band"],reasons=sorted(set(raw["reasons"])),status="accepted")
        else:
            result["status"]="invalid evidence"
    except (OSError,ValueError,TypeError,KeyError):
        result["status"]="unavailable or invalid"
    return dict(result,latencyMs=round(1000*(time.monotonic()-start)))


def decision_summary(entry,language="en"):
    labels={
        "S01":("Active cellular call","செயலில் உள்ள அழைப்பு","चालू कॉल"),
        "S02":("Call at payment entry","பணம் செலுத்தத் தொடங்கியபோது அழைப்பு","भुगतान शुरू करते समय कॉल"),
        "S03":("Recorded app window","செயலித் திரை பதிவு","ऐप स्क्रीन की रिकॉर्डिंग"),
        "S04":("Caller reputation match","புகாரளிக்கப்பட்ட அழைப்பாளர்","कॉलर रिपोर्ट का मिलान"),
        "S05":("New beneficiary","புதிய பயனாளி","नया लाभार्थी"),
        "S06":("Unusual amount","வழக்கத்திற்கு மாறான தொகை","असामान्य राशि"),
        "S07":("Repeated attempts","தொடர் முயற்சிகள்","बार-बार प्रयास"),
        "S08":("Recent device binding","சமீபத்திய சாதனப் பதிவு","हाल का डिवाइस पंजीकरण"),
        "S09":("Security change","பாதுகாப்பு மாற்றம்","सुरक्षा सेटिंग में बदलाव"),
        "S10":("Related challenge","தொடர்புடைய சரிபார்ப்பு","संबंधित सत्यापन"),
        "S11":("Unusual behaviour","வழக்கத்திற்கு மாறான செயல்பாடு","असामान्य गतिविधि"),
        "S12":("Related sequence","தொடர்புடைய நிகழ்வுகள்","संबंधित घटनाक्रम"),
        "S13":("Recent SIM or device event","சமீபத்திய சிம் அல்லது சாதன நிகழ்வு","हाल की सिम या डिवाइस घटना")}
    eligible={s["id"]:s["points"] for s in entry["signals"] if s.get("id") in labels and s.get("points",0)>0}
    reasons = [s["label"] for s in entry["signals"] if s["points"]]
    fallback = (f"The bank applied its {entry['policy'].lower()} policy at a demo score of "
                f"{entry['score']}/100. Contributing signals: {', '.join(reasons) or 'none'}. "
                f"The recorded payment status is {entry['status'].lower()}.")
    if language=="ta":
        policies={"Allow":"அனுமதி","Warn":"எச்சரிக்கை","Hold":"நிறுத்தி வை"}
        statuses={"Paid":"செலுத்தப்பட்டது","Cancelled":"ரத்து செய்யப்பட்டது","Held":"நிறுத்தி வைக்கப்பட்டது","Needs confirmation":"உறுதிப்படுத்த வேண்டும்"}
        fallback=f"மதிப்பெண் {entry['score']}/100. வங்கியின் முடிவு: {policies.get(entry['policy'],entry['policy'])}. பரிவர்த்தனையின் நிலை: {statuses.get(entry['status'],entry['status'])}."
    if language=="hi":
        policies={"Allow":"अनुमति","Warn":"चेतावनी","Hold":"रोक"}
        statuses={"Paid":"भुगतान हुआ","Cancelled":"रद्द","Held":"रुका हुआ","Needs confirmation":"पुष्टि आवश्यक"}
        fallback=f"स्कोर {entry['score']}/100 है। बैंक का निर्णय: {policies.get(entry['policy'],entry['policy'])}। भुगतान की स्थिति: {statuses.get(entry['status'],entry['status'])}।"
    if not eligible or not GEMINI_MODEL or not os.getenv("GEMINI_API_KEY"):
        return {"source": "Rule-based summary", "text": fallback}
    body = {"contents": [{"parts": [{"text": "Choose up to three supplied synthetic reason IDs in order of importance. "+json.dumps(eligible)}]}],
            "generationConfig": {"temperature":0,"maxOutputTokens":256,"responseMimeType":"application/json",
                "responseSchema":{"type":"ARRAY","items":{"type":"STRING","enum":sorted(eligible)}}}}
    request = urllib.request.Request(
        f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent",
        data=json.dumps(body).encode(), headers={"Content-Type":"application/json",
        "x-goog-api-key":os.environ["GEMINI_API_KEY"]})
    try:
        with urllib.request.urlopen(request, timeout=5) as response:
            parts=json.load(response)["candidates"][0]["content"]["parts"]
            summary=" ".join(p.get("text","") for p in parts if not p.get("thought")).strip()
            selected=json.loads(summary)
            if isinstance(selected,list) and 1<=len(selected)<=3 and all(isinstance(i,str) and i in eligible for i in selected) and len(set(selected))==len(selected):
                index={"en":0,"ta":1,"hi":2}.get(language,0)
                explanation=", ".join(labels[i][index] for i in selected)
                return {"source":"Gemini-selected reasons · "+GEMINI_MODEL,"text":fallback+" "+explanation+".","reasonIds":selected}
    except (OSError, ValueError, KeyError, IndexError, TypeError):
        pass
    return {"source":"Rule-based summary · Gemini unavailable","text":fallback}


def setup():
    with sqlite3.connect(DB) as db:
        db.execute("CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, snapshot TEXT)")
        db.execute("CREATE TABLE IF NOT EXISTS reviews (ref TEXT, outcome TEXT, stamp TEXT)")


def maintain_usb(adb,serial=None):
    """Restore only the selected demo handset's loopback port after USB reconnects."""
    while True:
        try:
            output=subprocess.check_output([adb,"devices"],text=True,timeout=5)
            devices=dict(line.split()[:2] for line in output.splitlines()[1:] if len(line.split())>=2)
            physical=[device for device in devices if not device.startswith("emulator-")]
            selected=serial or (physical[0] if len(physical)==1 else None)
            if selected and devices.get(selected)=="device":
                mapped=subprocess.check_output([adb,"-s",selected,"reverse","--list"],text=True,timeout=5)
                if f"tcp:{PORT} tcp:{PORT}" not in mapped:
                    subprocess.run([adb,"-s",selected,"reverse",f"tcp:{PORT}",f"tcp:{PORT}"],timeout=5,capture_output=True)
            elif selected and devices.get(selected)=="offline":
                subprocess.run([adb,"-s",selected,"reconnect"],timeout=5,capture_output=True)
        except (OSError,subprocess.SubprocessError):
            pass
        time.sleep(8)


def records(db):
    row = db.execute("SELECT snapshot FROM state WHERE id=1").fetchone()
    entries = json.loads(row[0]) if row else []
    by_ref = {entry["ref"]: entry for entry in entries}
    for ref, outcome, stamp in db.execute("SELECT ref,outcome,stamp FROM reviews ORDER BY rowid"):
        if ref in by_ref:
            by_ref[ref]["outcome"] = outcome
            by_ref[ref]["events"].append({"date": stamp, "text": "Analyst review: " + outcome})
    for entry in entries:
        entry["events"].sort(key=lambda event: event["date"])
    return entries


def valid_entry(r):
    if not isinstance(r,dict) or not re.fullmatch(r"W-[A-Fa-f0-9]{8,16}",str(r.get("ref",""))):
        return False
    if not all(isinstance(r.get(key),str) for key in ("name","id","date","status","policy")):
        return False
    if type(r.get("paise")) is not int or not 0 < r["paise"] <= 99999999999 or type(r.get("score")) is not int:
        return False
    signals, events = r.get("signals"), r.get("events")
    return (isinstance(signals,list) and all(isinstance(s,dict) and type(s.get("points")) is int and
            all(isinstance(s.get(k),str) for k in ("label","source","value")) for s in signals)
            and isinstance(events,list) and all(isinstance(e,dict) and all(isinstance(e.get(k),str)
            for k in ("date","text")) for e in events))


class Handler(BaseHTTPRequestHandler):
    def reply(self,status,data,mime="application/json"):
        self.send_response(status)
        self.send_header("Content-Type",mime+"; charset=utf-8")
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Content-Length",str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def permitted_host(self):
        return self.headers.get("Host") in {f"localhost:{PORT}",f"127.0.0.1:{PORT}"}

    def do_GET(self):
        if not self.permitted_host():
            return self.reply(403,b"{}")
        path=urlsplit(self.path).path
        if path=="/api/records":
            with LOCK,sqlite3.connect(DB) as db:
                return self.reply(200,json.dumps(records(db)).encode())
        name=path.removeprefix("/") or "index.html"
        if name in FILES:
            return self.reply(200,(ASSETS/name).read_bytes(),FILES[name])
        self.reply(404,b"{}")

    def do_POST(self):
        if not self.permitted_host() or self.headers.get_content_type()!="application/json":
            return self.reply(403,b"{}")
        path=urlsplit(self.path).path
        if path in {"/api/sync","/api/assess"}:
            if not hmac.compare_digest(self.headers.get("X-Winch-Pair",""),CODE):
                return self.reply(403,b"{}")
        elif path in {"/api/label","/api/summary"}:
            if self.headers.get("Origin")!="http://"+self.headers.get("Host",""):
                return self.reply(403,b"{}")
        else:
            return self.reply(404,b"{}")
        try:
            length=int(self.headers.get("Content-Length","0"))
            if not 0 < length <= 1_000_000:
                return self.reply(413,b"{}")
            data=json.loads(self.rfile.read(length))
            if path=="/api/assess":
                return self.reply(200,json.dumps(gemma_assessment(data)).encode())
            if path=="/api/summary":
                if not isinstance(data,dict):
                    return self.reply(400,b"{}")
                with LOCK,sqlite3.connect(DB) as db:
                    entry=next((r for r in records(db) if r["ref"]==data.get("ref")),None)
                if not entry:
                    return self.reply(404,b"{}")
                return self.reply(200,json.dumps(decision_summary(entry,data.get("language","en"))).encode())
            with LOCK,sqlite3.connect(DB) as db:
                if path=="/api/sync":
                    if not isinstance(data,list) or not all(valid_entry(r) for r in data):
                        return self.reply(400,b"{}")
                    db.execute("INSERT OR REPLACE INTO state VALUES(1,?)",(json.dumps(data),))
                else:
                    if not isinstance(data,dict) or data.get("outcome") not in OUTCOMES:
                        return self.reply(400,b"{}")
                    entry=next((r for r in records(db) if r["ref"]==data.get("ref")),None)
                    if not entry:
                        return self.reply(404,b"{}")
                    if entry.get("outcome")!=data["outcome"]:
                        db.execute("INSERT INTO reviews VALUES(?,?,?)",(entry["ref"],data["outcome"],datetime.now(timezone.utc).isoformat()))
        except (ValueError,TypeError,UnicodeError):
            return self.reply(400,b"{}")
        self.reply(200,b"{}")

    def log_message(self,*args):
        pass


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--gemini-model",help="Optional Gemini model ID for synthetic decision summaries")
    parser.add_argument("--gemma-model",choices=["gemma3:1b","gemma3:4b"],default=GEMMA_MODEL)
    args=parser.parse_args()
    GEMINI_MODEL=args.gemini_model
    GEMMA_MODEL=args.gemma_model
    if GEMINI_MODEL and not re.fullmatch(r"[a-zA-Z0-9.-]{1,80}",GEMINI_MODEL):
        parser.error("Use a model ID without a path.")
    setup()
    server=ThreadingHTTPServer((HOST,PORT),Handler)
    threading.Thread(target=gemma_assessment,args=({"call":"Unknown","new_recipient":False,"unusual_amount":False},),daemon=True).start()
    adb=shutil.which("adb") or str(Path(os.environ.get("LOCALAPPDATA",""))/"Android/Sdk/platform-tools/adb.exe")
    if Path(adb).is_file():
        threading.Thread(target=maintain_usb,args=(adb,os.getenv("ANDROID_SERIAL")),daemon=True).start()
    print(f"Analyst console: http://{HOST}:{PORT}/?relay=1\nUSB pairing code: {CODE}",flush=True)
    server.serve_forever()

