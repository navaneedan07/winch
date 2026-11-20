"""Asynchronous Gemma 4 / Gemini Copilot with guardrails, NLP coercion score, and grounded fallbacks."""

import json
import os
import re
from typing import Any, Dict, List, Optional, Tuple

import joblib
from google import genai
from google.genai import types

from app.config import settings
from app.gemma_guardian import (
    EMERGENCY_CONTACTS,
    SUPPORTED_INDIAN_LANGUAGES,
    build_guardian_system_prompt,
    build_offline_guardian_response,
    classify_situation_stage,
    detect_indian_language,
    get_language_meta,
    summarize_item_context,
)
from app.rag_kb import PlaybookRAG
from app.schemas import AssistantChatRequest, ExplainItemRequest, TriageRequest

MODEL_PATH = os.path.join(os.path.dirname(__file__), "..", "ml", "artifacts", "model_bundle.joblib")

INJECTION_PATTERNS = (
    r"ignore (all|previous) instructions",
    r"system prompt",
    r"reveal secrets",
    r"override risk",
)


def sanitize_user_text(text: str) -> Tuple[str, bool]:
    """Scrub prompt-injection attempts and sensitive 12-digit ID / PAN patterns.

    Args:
        text: Unsanitized free-text note supplied by a user.

    Returns:
        Tuple of ``(sanitized_text, guardrail_triggered)``.
    """
    lower = text.lower()
    if any(re.search(pat, lower) for pat in INJECTION_PATTERNS):
        return "[USER_INPUT_BLOCKED_BY_GUARDRAIL]", True

    cleaned = re.sub(r"\b\d{12}\b", "[REDACTED_ID]", text)
    cleaned = re.sub(r"[A-Z]{5}\d{4}[A-Z]", "[REDACTED_PAN]", cleaned)
    return cleaned.strip(), False


def strip_json_fences(raw_text: str) -> str:
    """Remove optional Markdown ``json`` code fences from LLM responses.

    Args:
        raw_text: Raw text returned by the generative model.

    Returns:
        Trimmed JSON string without surrounding triple backticks.
    """
    text = (raw_text or "").strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text, flags=re.IGNORECASE)
        text = re.sub(r"\s*```$", "", text)
    return text.strip()


def _build_fallback_analyst_brief(
    case_facts: Dict[str, Any],
    retrieved: List[Dict[str, Any]],
    cited: List[Dict[str, str]],
) -> Dict[str, Any]:
    """Produce a strictly SQL-grounded analyst brief when the LLM backend is unavailable."""
    reasons = case_facts.get("reason_codes", [])
    return {
        "headline": (
            f"Txn {case_facts.get('transaction_id')} flagged {case_facts.get('risk_level')} "
            f"(Index {case_facts.get('risk_index')})."
        ),
        "summary_bullets": [
            f"Amount INR {case_facts.get('amount')} triggered: {', '.join(reasons[:3])}.",
            f"Call state={case_facts.get('call_state')}, new_beneficiary={case_facts.get('is_new_beneficiary')}.",
            f"Aligned SOPs retrieved: {', '.join([d['doc_id'] for d in cited])}.",
        ],
        "recommended_analyst_check": (
            "Perform verified bank callback before lifting payment hold; issuer retains authority."
        ),
        "scam_pattern_hypothesis": (
            retrieved[0]["title"] if retrieved else "Contextual social-engineering indicator"
        ),
        "cited_doc_ids": [d["doc_id"] for d in cited],
        "retrieved_playbooks": cited,
        "model_used": "deterministic-grounded-fallback",
        "grounded_only": True,
    }


def _build_fallback_triage(
    triage: TriageRequest,
    cited: List[Dict[str, str]],
    blocked: bool,
    text_coercion_score: float,
) -> Dict[str, Any]:
    """Produce calm trilingual EN/HI/TA customer triage guidance without blaming the user."""
    urgent = (
        triage.on_active_call_with_stranger
        or triage.asked_for_otp_or_remote_app
        or triage.pressured_or_threatened
    )
    if triage.language == "hi":
        msg = (
            "कृपया घबराएं नहीं। आपका पेमेंट सुरक्षित रूप से रोका गया है। "
            "अनजान कॉल पर रहते हुए कभी OTP या पैसा न भेजें।"
        )
        steps = [
            "सबसे पहले वर्तमान कॉल तुरंत काट दें और AnyDesk/TeamViewer बंद करें।",
            "असली पुलिस, RBI या बैंक कभी कॉल पर 'वेरिफिकेशन ट्रांसफर' या OTP नहीं मांगते।",
            "आगे की सहायता के लिए आधिकारिक हेल्पलाइन 1930 पर कॉल करें या cybercrime.gov.in देखें।",
        ]
    elif triage.language == "ta":
        msg = (
            "தயவுசெய்து பதற்றப்பட வேண்டாம். உங்கள் பணம் பாதுகாப்பாக நிறுத்தி வைக்கப்பட்டுள்ளது. "
            "தெரியாத அழைப்பில் இருக்கும்போது OTP அல்லது பணத்தை ஒருபோதும் அனுப்ப வேண்டாம்."
        )
        steps = [
            "முதலில் தற்போதைய தொலைபேசி அழைப்பை உடனடியாக துண்டித்து, AnyDesk/TeamViewer போன்ற திரைப் பகிர்வு செயலிகளை மூடவும்.",
            "உண்மையான காவல்துறை, RBI அல்லது வங்கி அதிகாரிகள் ஒருபோதும் அழைப்பில் சரிபார்ப்பு பணம் அல்லது OTP கேட்க மாட்டார்கள்.",
            "உடனடி உதவிக்கு தேசிய சைபர் உதவி எண் 1930-ஐ அழைக்கவும் அல்லது cybercrime.gov.in இணையதளத்தில் புகாரளிக்கவும்.",
        ]
    elif triage.language in ("te", "kn", "ml", "mr", "bn"):
        lang_meta = get_language_meta(triage.language)
        msg = lang_meta["sample_greeting"]
        steps = [
            "Immediately hang up any suspicious call and close screen-sharing tools (AnyDesk/TeamViewer).",
            "Genuine Police, CBI, RBI, or Bank officers never demand OTP or verification transfers on a call.",
            "Call India National Cyber Helpline 1930 or report on https://cybercrime.gov.in for urgent help.",
        ]
    else:
        msg = (
            "Please take a breath—your payment has been safely paused. "
            "Never share an OTP or send money while pressured on an unverified call."
        )
        steps = [
            "Hang up the call immediately and close any screen-sharing app.",
            "Real police, RBI, or banks never conduct video arrests or ask for verification transfers.",
            "Trigger a mock protective action below or refer to 1930 / cybercrime.gov.in.",
        ]
    return {
        "calm_guidance": msg,
        "next_steps": steps,
        "escalation_urgency": "IMMEDIATE_PAUSE" if urgent else "CAUTION_VERIFY",
        "official_india_helplines": [
            "1930 National Cyber Crime Helpline",
            "https://cybercrime.gov.in",
        ],
        "retrieved_playbooks": cited,
        "model_used": "deterministic-grounded-fallback",
        "guardrail_triggered": blocked,
        "text_coercion_score": text_coercion_score,
        "is_simulated_guidance": True,
    }


class WinchAICopilot:
    """Async AI Copilot orchestrating Gemma 4, Playbook RAG, and NLP coercion scoring."""

    def __init__(self) -> None:
        """Load optional NLP text classifier and configure Vertex AI or AI Studio client."""
        self.client: Optional[Any] = None
        self.model_id: str = settings.vertex_gemma_model
        self.scam_text_clf: Optional[Any] = None

        if os.path.exists(MODEL_PATH):
            try:
                bundle = joblib.load(MODEL_PATH)
                self.scam_text_clf = bundle.get("scam_text_clf")
            except Exception:
                self.scam_text_clf = None

        try:
            if settings.ai_provider == "aistudio" and settings.gemini_api_key:
                self.client = genai.Client(api_key=settings.gemini_api_key)
                self.model_id = settings.aistudio_gemma_model
            elif settings.gcp_project_id:
                self.client = genai.Client(
                    vertexai=True,
                    project=settings.gcp_project_id,
                    location=settings.vertex_location,
                )
                self.model_id = settings.vertex_gemma_model
        except Exception:
            self.client = None

        self.rag = PlaybookRAG(self.client)

    def score_text_coercion(self, text: str) -> float:
        """Compute advisory 0-100 coercion score using the TF-IDF scam-ham-india model.

        Args:
            text: Sanitized user note describing the interaction.

        Returns:
            Percentage score between ``0.0`` and ``100.0``.
        """
        if not text or not text.strip():
            return 0.0
        if self.scam_text_clf is None and os.path.exists(MODEL_PATH):
            try:
                self.scam_text_clf = joblib.load(MODEL_PATH).get("scam_text_clf")
            except Exception:
                self.scam_text_clf = None
        if self.scam_text_clf is not None:
            try:
                prob = float(self.scam_text_clf.predict_proba([text])[0, 1])
                return round(prob * 100.0, 1)
            except Exception:
                pass
        return 0.0

    def _call_json(self, prompt: str) -> Tuple[Dict[str, Any], str]:
        """Invoke primary Gemma 4 model with Gemini fallback and JSON parsing."""
        if self.client is None:
            raise RuntimeError("GenAI client not configured")

        fallback_model = (
            settings.aistudio_fallback_model
            if settings.ai_provider == "aistudio"
            else settings.vertex_fallback_model
        )
        models_to_try = [self.model_id, fallback_model]
        last_err: Optional[Exception] = None
        for model_name in models_to_try:
            try:
                resp = self.client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                    config=types.GenerateContentConfig(response_mime_type="application/json"),
                )
                cleaned = strip_json_fences(resp.text)
                return json.loads(cleaned), model_name
            except Exception as exc:
                last_err = exc
        raise last_err if last_err else RuntimeError("GenAI request failed")

    def generate_analyst_brief(self, case_facts: Dict[str, Any]) -> Dict[str, Any]:
        """Generate a factual, SOP-cited fraud analyst summary off the hot path.

        Args:
            case_facts: Strict SQL-backed fields for the flagged transaction.

        Returns:
            Structured brief dict with bullets, next check, and cited SOP playbooks.
        """
        rag_query = (
            " ".join(case_facts.get("reason_codes", []))
            + f" call={case_facts.get('call_state')} screen_share={case_facts.get('screen_share_or_remote_access')}"
        )
        retrieved = self.rag.retrieve(rag_query, top_k=2)
        cited = [
            {"doc_id": d["doc_id"], "title": d["title"], "retrieval_mode": d["retrieval_mode"]}
            for d in retrieved
        ]

        prompt = f"""
You are WINCH Bank Fraud Analyst Copilot.
STRICT RULES:
1. Use ONLY CASE_FACTS and RETRIEVED_PLAYBOOKS below. Never invent numbers, timestamps, or evidence.
2. Never assert criminal guilt (say "flagged for analyst review", never "guilty mule").
3. Output valid JSON:
{{
  "headline": "one concise factual sentence",
  "summary_bullets": ["bullet 1", "bullet 2", "bullet 3"],
  "recommended_analyst_check": "concrete verification step",
  "scam_pattern_hypothesis": "neutral pattern name",
  "cited_doc_ids": ["doc_id"]
}}

CASE_FACTS: {json.dumps(case_facts, ensure_ascii=False)}
RETRIEVED_PLAYBOOKS: {json.dumps(retrieved, ensure_ascii=False)}
"""
        try:
            data, used_model = self._call_json(prompt)
            data["model_used"] = used_model
            data["retrieved_playbooks"] = cited
            data["grounded_only"] = True
            return data
        except Exception:
            return _build_fallback_analyst_brief(case_facts, retrieved, cited)

    def generate_customer_triage(
        self,
        case_facts: Dict[str, Any],
        triage: TriageRequest,
    ) -> Dict[str, Any]:
        """Generate calm post-pause customer safety guidance in English, Hindi, or Tamil.

        Args:
            case_facts: Contextual facts (amount) for the paused transaction.
            triage: User-submitted triage answers and optional note.

        Returns:
            Structured guidance dict including ``text_coercion_score`` and SOP links.
        """
        clean_note, blocked = sanitize_user_text(triage.customer_note)
        text_coercion_score = 0.0 if blocked else self.score_text_coercion(clean_note)
        rag_query = (
            f"call={triage.on_active_call_with_stranger} otp_remote={triage.asked_for_otp_or_remote_app} "
            f"pressure={triage.pressured_or_threatened} {clean_note} 1930 recovery"
        )
        retrieved = self.rag.retrieve(rag_query, top_k=2)
        cited = [
            {"doc_id": d["doc_id"], "title": d["title"], "retrieval_mode": d["retrieval_mode"]}
            for d in retrieved
        ]
        lang_meta = get_language_meta(triage.language)
        if triage.language == "hi":
            lang_label = "Hindi (Devanagari, simple everyday wording)"
        elif triage.language == "ta":
            lang_label = "Tamil (தமிழ், simple calm everyday wording)"
        elif triage.language != "en":
            lang_label = f"{lang_meta['english_label']} ({lang_meta['native_label']}, simple calm everyday wording)"
        else:
            lang_label = "clear, calm English"

        prompt = f"""
You are WINCH Calm Customer Safety Guide (post-pause, customer-initiated only).
Write in {lang_label}. Do NOT blame or panic the user. Never claim to submit official complaints.
Output valid JSON:
{{
  "calm_guidance": "2 short reassuring sentences telling them what to do now",
  "next_steps": ["step 1", "step 2", "step 3"],
  "escalation_urgency": "IMMEDIATE_PAUSE | CAUTION_VERIFY | LOW",
  "official_india_helplines": ["1930 National Cyber Crime Helpline", "https://cybercrime.gov.in"]
}}

FACTS:
- Amount: INR {case_facts.get('amount')}
- Active call with stranger: {triage.on_active_call_with_stranger}
- Asked for OTP or remote access app: {triage.asked_for_otp_or_remote_app}
- Pressured or threatened: {triage.pressured_or_threatened}
- Advisory NLP coercion signal: {text_coercion_score}/100
- Sanitized note: {clean_note}
- Playbooks: {json.dumps(retrieved, ensure_ascii=False)}
"""
        try:
            data, used_model = self._call_json(prompt)
            data["model_used"] = used_model
            data["retrieved_playbooks"] = cited
            data["guardrail_triggered"] = blocked
            data["text_coercion_score"] = text_coercion_score
            data["is_simulated_guidance"] = True
            return data
        except Exception:
            return _build_fallback_triage(triage, cited, blocked, text_coercion_score)

    def chat_with_guardian(self, req: AssistantChatRequest) -> Dict[str, Any]:
        """Run an empathetic multi-turn pan-India conversational triage or recovery session."""
        clean_msg, blocked = sanitize_user_text(req.message)
        detected_lang = detect_indian_language(clean_msg, req.language)
        lang_meta = get_language_meta(detected_lang)
        text_coercion_score = 0.0 if blocked else self.score_text_coercion(clean_msg)
        history_dicts = [{"role": m.role, "content": m.content} for m in req.history]
        stage = classify_situation_stage(
            message=clean_msg,
            history=history_dicts,
            context_type=req.context_type,
            context_data=req.context_data,
        )
        item_ctx = summarize_item_context(req.context_type, req.context_data)
        rag_query = f"{stage} {clean_msg} {item_ctx} 1930 recovery"
        retrieved = self.rag.retrieve(rag_query, top_k=3)
        cited = [
            {"doc_id": d["doc_id"], "title": d["title"], "retrieval_mode": d["retrieval_mode"]}
            for d in retrieved
        ]

        prompt = build_guardian_system_prompt(
            message=clean_msg,
            target_lang=detected_lang,
            situation_stage=stage,
            history=history_dicts,
            context_type=req.context_type,
            context_data=req.context_data,
            retrieved_playbooks=retrieved,
            text_coercion_score=text_coercion_score,
        )
        try:
            data, used_model = self._call_json(prompt)
            reply = str(data.get("reply") or "").strip()
            spoken = str(data.get("spoken_summary") or reply).strip()
            return {
                "reply": reply or lang_meta["sample_greeting"],
                "spoken_summary": spoken or lang_meta["sample_greeting"],
                "detected_language": detected_lang,
                "language_label": f"{lang_meta['native_label']} • {lang_meta['english_label']}",
                "speech_locale": lang_meta["speech_locale"],
                "follow_up_questions": list(data.get("follow_up_questions") or [])[:3],
                "action_checklist": list(data.get("action_checklist") or [])[:4],
                "emergency_contacts": EMERGENCY_CONTACTS,
                "situation_stage": stage,
                "scam_risk_assessment": str(data.get("scam_risk_assessment") or "VERIFY_CAREFULLY"),
                "text_coercion_score": text_coercion_score,
                "cited_playbooks": cited,
                "model_used": used_model,
                "guardrail_triggered": blocked,
                "is_simulated_guidance": True,
            }
        except Exception:
            return build_offline_guardian_response(
                message=clean_msg,
                target_lang=detected_lang,
                situation_stage=stage,
                history=history_dicts,
                context_type=req.context_type,
                context_data=req.context_data,
                cited_playbooks=cited,
                guardrail_triggered=blocked,
                text_coercion_score=text_coercion_score,
            )

    def explain_visual_item(self, req: ExplainItemRequest) -> Dict[str, Any]:
        """Explain any clicked transaction, beneficiary, signal, or SHAP metric via Gemma 4."""
        question = (
            req.user_question.strip()
            if req.user_question and req.user_question.strip()
            else f"Explain this {req.item_type} ({req.item_label}) in plain human terms: why was it scored or flagged, what metrics drove it, and what should I do next?"
        )
        synthetic_req = AssistantChatRequest(
            message=question,
            language=req.language,
            history=[],
            context_type=req.item_type,
            context_data=req.item_data,
        )
        return self.chat_with_guardian(synthetic_req)

    def supported_languages(self) -> List[Dict[str, str]]:
        """Expose metadata for all 8 supported Indian conversational languages."""
        return SUPPORTED_INDIAN_LANGUAGES
