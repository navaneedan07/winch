"""End-to-end API verification for the 8-language Gemma 4 Guardian chat and Click-to-Ask explain endpoints."""

import json
import os
import urllib.error
import urllib.request

BASE = os.environ.get("WINCH_BASE_URL", "http://127.0.0.1:8080").rstrip("/")


def http_json(path: str, method: str = "GET", body=None):
    """Send HTTP JSON request and return (status, parsed_json)."""
    data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    req = urllib.request.Request(
        f"{BASE}{path}",
        data=data,
        method=method,
        headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        return err.code, json.loads(err.read().decode("utf-8", errors="replace"))


def main() -> None:
    # 1. Verify 8 Indian languages endpoint
    code, langs = http_json("/api/v1/assistant/languages")
    assert code == 200
    codes = [item["code"] for item in langs["languages"]]
    assert codes == ["en", "hi", "ta", "te", "kn", "ml", "mr", "bn"], f"Unexpected languages: {codes}"
    print("1. PASS /api/v1/assistant/languages returns all 8 Indian languages")

    # 2. English Post-Loss Golden Hour recovery
    code, post_loss = http_json(
        "/api/v1/assistant/chat",
        method="POST",
        body={
            "message": "I already lost Rs 48,000 on a fake CBI call 20 minutes ago. How do I get my money back?",
            "language": "auto",
            "history": [],
        },
    )
    assert code == 200
    assert post_loss["situation_stage"] == "MONEY_ALREADY_LOST"
    assert "1930" in post_loss["reply"]
    assert post_loss["speech_locale"] == "en-IN"
    assert len(post_loss["follow_up_questions"]) >= 1
    assert len(post_loss["action_checklist"]) >= 2
    print("2. PASS English post-loss recovery stage + 1930 guidance verified")

    # 3. Tamil active call coercion chat (auto-detected)
    code, ta_chat = http_json(
        "/api/v1/assistant/chat",
        method="POST",
        body={
            "message": "ஒருத்தர் போலீஸ் என்று போனில் பேசி உடனே பணம் அனுப்ப சொல்கிறார்",
            "language": "auto",
            "history": [],
        },
    )
    assert code == 200
    assert ta_chat["detected_language"] == "ta"
    assert ta_chat["speech_locale"] == "ta-IN"
    print("3. PASS Tamil auto-detection + ta-IN locale verified")

    # 4. Hindi AnyDesk remote access chat
    code, hi_chat = http_json(
        "/api/v1/assistant/chat",
        method="POST",
        body={
            "message": "बैंक KYC के नाम पर AnyDesk डाउनलोड करवा रहे हैं क्या करूं?",
            "language": "auto",
            "history": [],
        },
    )
    assert code == 200
    assert hi_chat["detected_language"] == "hi"
    assert hi_chat["situation_stage"] == "REMOTE_APP_COMPROMISE"
    print("4. PASS Hindi AnyDesk compromise guidance verified")

    # 5. Telugu explicit QR/refund check
    code, te_chat = http_json(
        "/api/v1/assistant/chat",
        method="POST",
        body={
            "message": "OLX buyer sent a QR code and asked for my UPI PIN for refund",
            "language": "te",
            "history": [],
        },
    )
    assert code == 200
    assert te_chat["detected_language"] == "te"
    assert te_chat["speech_locale"] == "te-IN"
    assert te_chat["situation_stage"] == "UPI_QR_COLLECT_TRAP"
    print("5. PASS Telugu explicit UPI QR trap response verified")

    # 6. Click-to-Ask visual item explanation
    code, exp = http_json(
        "/api/v1/assistant/explain-item",
        method="POST",
        body={
            "item_type": "TRANSACTION",
            "item_label": "TXN-DEMO-99",
            "item_data": {
                "transaction_id": "TXN-DEMO-99",
                "amount": 45000,
                "risk_index": 99,
                "risk_level": "HIGH",
                "recommendation": "INTERVENE",
                "call_state": "ACTIVE",
                "reason_codes": ["CONVERGING_VISHING_COERCION_PATTERN", "ACTIVE_CALL_DURING_PAYMENT"],
            },
            "user_question": "What is this about and why was it stopped?",
            "language": "en",
        },
    )
    assert code == 200
    assert "TXN-DEMO-99" in exp["reply"]
    assert "45000" in exp["reply"]
    print("6. PASS /api/v1/assistant/explain-item verified")
    print("\nALL GUARDIAN CHAT & EXPLAIN VERIFICATIONS PASSED!")


if __name__ == "__main__":
    main()
