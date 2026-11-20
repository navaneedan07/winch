"""Lightweight Playbook RAG using gemini-embedding-001 with offline lexical fallback."""

import math
import re
from typing import Any, Dict, List, Optional

import numpy as np
from google.genai import types

PLAYBOOKS: List[Dict[str, str]] = [
    {
        "doc_id": "MO-DIGITAL-ARREST-2026",
        "title": "Digital Arrest / Fake Law Enforcement Coercion",
        "content": (
            "Pattern: Caller claims to be CBI, Police, TRAI, Customs, or RBI on voice/video call, "
            "alleges money laundering or parcel seizure, demands secrecy and urgent 'verification' transfer "
            "to a new beneficiary while keeping the victim on an active call. "
            "Action: Enforce cooling-off pause, instruct customer to hang up immediately, confirm no Indian "
            "agency conducts arrests or collects bail/verification via UPI/IMPS, and flag case for urgent callback."
        ),
    },
    {
        "doc_id": "MO-REMOTE-KYC-ANYDESK",
        "title": "Remote-Access / Screen-Share KYC Fraud",
        "content": (
            "Pattern: Fraudster pretends to be bank KYC support or merchant refund desk, induces installation "
            "of screen-sharing or remote-access tools (AnyDesk, TeamViewer) or virtual display capture, "
            "triggers daily limit increase and captures OTP/PIN over mirrored screen. "
            "Action: Trigger immediate channel pause, recommend disabling remote apps and resetting MPIN/UPI PIN, "
            "and preserve device screen-share evidence."
        ),
    },
    {
        "doc_id": "MO-OTP-VISHING-CALL",
        "title": "OTP Solicitation During Active Call",
        "content": (
            "Pattern: Bank generates beneficiary-addition or high-value debit OTP while customer's handset reports "
            "active cellular or VoIP call, indicating potential real-time OTP social engineering. "
            "Action: Issue prominent warning stating banks never ask for OTPs on phone calls; pause beneficiary cooling period."
        ),
    },
    {
        "doc_id": "SOP-RBI-AUTH-2026",
        "title": "RBI Risk-Based Adaptive Authentication & Issuer Authority",
        "content": (
            "Policy: Under RBI Authentication Directions (effective April 2026), issuing banks may apply AI/ML "
            "risk-based step-up challenges beyond static SMS-OTP for high-risk transactions. The issuing bank "
            "retains final authorization ownership and legal accountability; risk engines must remain explainable."
        ),
    },
    {
        "doc_id": "SOP-1930-EVIDENCE-PACK",
        "title": "India Golden-Hour Cyber Fraud Escalation (1930 / NCRP)",
        "content": (
            "Recovery SOP: Early reporting within the golden hour improves lien-marking chances along mule chains. "
            "Provide customer with transaction ID, UTC timestamp, amount, beneficiary reference, and direct guidance "
            "to dial national helpline 1930 or file on https://cybercrime.gov.in. Never claim automated official filing in PoC."
        ),
    },
    {
        "doc_id": "SOP-POST-LOSS-GOLDEN-HOUR",
        "title": "Post-Loss Immediate Fund Freeze & Recovery Workflow (1930 / Bank / RBI)",
        "content": (
            "Post-Loss Recovery: Every minute in the first 1-2 hours helps trace and lien-mark outward funds across mule accounts. "
            "Step 1: Call 1930 immediately or file at https://cybercrime.gov.in under 'Report Financial Fraud' with UTR/RRN, exact amount, timestamp, and beneficiary UPI VPA/account. "
            "Step 2: Call your issuing bank's 24x7 fraud helpline immediately to place an emergency temporary block/freeze on UPI, debit card, and netbanking, and obtain a written complaint reference number. "
            "Step 3: Save call logs, screenshots, and UTR receipts without factory-resetting until evidence is exported. "
            "Step 4: Under RBI customer protection guidelines, prompt notification within 3 working days is critical for liability protection."
        ),
    },
    {
        "doc_id": "MO-UPI-COLLECT-QR-REFUND",
        "title": "UPI Collect Request, Fake QR & Marketplace Refund Traps",
        "content": (
            "Pattern: Scammer on OLX, Quikr, or fake customer care sends a QR code or UPI Collect 'Request Money' link claiming the victim will receive a refund or advance payment, telling them to enter their UPI PIN. "
            "Rule: Entering a UPI PIN ALWAYS debits money and NEVER receives money. "
            "Action: Decline the collect request immediately, block the handle, report suspicious UPI IDs via Sanchar Saathi Chakshu (sancharsaathi.gov.in), and dial 1930 if PIN was already entered."
        ),
    },
    {
        "doc_id": "MO-TASK-INVESTMENT-SCAM",
        "title": "Telegram/WhatsApp Prepaid Task & Fake Trading App Scams",
        "content": (
            "Pattern: Victim is lured with small initial payouts for liking videos/hotels or VIP stock tips, then pressured to deposit larger 'prepaid task' or 'margin unlock' transfers into rotating mule accounts before withdrawal is allowed. "
            "Action: Stop sending further top-ups immediately—scammers never unlock withdrawals after extra deposits. Preserve chat history, bank receipts, and beneficiary VPAs, call 1930, and report on cybercrime.gov.in."
        ),
    },
    {
        "doc_id": "MO-APK-LOAN-MALWARE",
        "title": "Malicious WhatsApp APK (Fake E-Challan / KYC / Wedding Invite) & Loan Harassment",
        "content": (
            "Pattern: Fraudster sends an '.apk' installer via WhatsApp/SMS disguised as RTO e-challan, SBI/HDFC reward points, PM-Kisan, or instant loan app, gaining SMS/notification forwarding or contacts access. "
            "Containment: Turn ON Airplane Mode immediately, do NOT delete SMS receipts needed for evidence, boot cleanly or uninstall unknown apps via Settings > Apps, notify your bank to freeze channels, and reset banking/UPI PINs and Gmail password from a separate clean device."
        ),
    },
    {
        "doc_id": "MO-RECOVERY-SCAM-SHIELD",
        "title": "Secondary 'Cyber Recovery Agent / Hacker' Advance-Fee Trap",
        "content": (
            "Pattern: After a victim suffers a loss or posts online, impostors claim to be private ethical hackers, recovery lawyers, or fake cyber officers demanding an upfront fee or remote access to 'recover stuck funds'. "
            "Warning: NEVER pay any third party or share OTP/AnyDesk for fund recovery. Legitimate fund freezes ONLY happen through National Helpline 1930, cybercrime.gov.in, your issuing bank, RBI CMS (cms.rbi.org.in), and official police."
        ),
    },
    {
        "doc_id": "SOP-MULTI-DOMAIN-EMERGENCY-CONTACTS",
        "title": "Verified India Cyber, Banking & Telecom Emergency Channels",
        "content": (
            "Official verified portals and helplines: "
            "(1) National Cyber Crime Helpline: Dial 1930 (24x7 financial cyber fraud freeze). "
            "(2) National Cyber Crime Reporting Portal: https://cybercrime.gov.in. "
            "(3) DoT Sanchar Saathi Chakshu: https://sancharsaathi.gov.in (report fraud calls, SMS, WhatsApp numbers, lost phones via CEIR). "
            "(4) RBI Complaint Management System (CMS Ombudsman): https://cms.rbi.org.in (if bank fails to resolve dispute within 30 days). "
            "(5) NPCI UPI Dispute Redressal: https://npci.org.in."
        ),
    },
]


def retrieve_playbooks_lexical(
    query: str,
    playbooks: List[Dict[str, str]] = PLAYBOOKS,
    top_k: int = 2,
) -> List[Dict[str, Any]]:
    """Rank Indian scam playbooks & RBI SOPs by token overlap without network calls.

    Args:
        query: Search query string built from reason codes or customer triage note.
        playbooks: Collection of playbook dictionaries.
        top_k: Maximum number of matching documents to return.

    Returns:
        Top-k matching playbooks annotated with ``similarity`` and ``retrieval_mode``.
    """
    q_tokens = set(re.findall(r"[a-z0-9]+", query.lower()))
    scored = []
    for doc in playbooks:
        d_tokens = set(re.findall(r"[a-z0-9]+", (doc["title"] + " " + doc["content"]).lower()))
        overlap = len(q_tokens & d_tokens) / max(1.0, math.sqrt(len(d_tokens)))
        scored.append((overlap, doc))
    scored.sort(key=lambda item: item[0], reverse=True)
    return [
        {**doc, "similarity": round(float(score), 3), "retrieval_mode": "lexical-fallback"}
        for score, doc in scored[:top_k]
    ]


class PlaybookRAG:
    """In-memory vector & lexical retriever for Indian banking fraud playbooks."""

    def __init__(self, genai_client: Optional[Any] = None) -> None:
        """Initialize the retriever with an optional configured ``google-genai`` client."""
        self.client = genai_client
        self.doc_vectors: Optional[np.ndarray] = None

    def _ensure_embeddings(self) -> None:
        """Lazily embed all playbooks via ``gemini-embedding-001`` once."""
        if self.doc_vectors is not None or self.client is None:
            return
        try:
            texts = [f"{d['title']}: {d['content']}" for d in PLAYBOOKS]
            res = self.client.models.embed_content(
                model="gemini-embedding-001",
                contents=texts,
                config=types.EmbedContentConfig(output_dimensionality=768),
            )
            vecs = np.array([e.values for e in res.embeddings], dtype=np.float32)
            norms = np.linalg.norm(vecs, axis=1, keepdims=True) + 1e-10
            self.doc_vectors = vecs / norms
        except Exception:
            self.doc_vectors = None

    def retrieve(self, query: str, top_k: int = 2) -> List[Dict[str, Any]]:
        """Retrieve top-k relevant SOPs using semantic embeddings or lexical fallback.

        Args:
            query: Contextual query string.
            top_k: Number of playbook documents to return.

        Returns:
            List of ranked playbook dictionaries with retrieval metadata.
        """
        self._ensure_embeddings()

        if self.doc_vectors is not None and self.client is not None:
            try:
                q_res = self.client.models.embed_content(
                    model="gemini-embedding-001",
                    contents=query,
                    config=types.EmbedContentConfig(output_dimensionality=768),
                )
                q_vec = np.array(q_res.embeddings[0].values, dtype=np.float32)
                q_vec = q_vec / (np.linalg.norm(q_vec) + 1e-10)
                scores = self.doc_vectors @ q_vec
                top_idx = np.argsort(scores)[::-1][:top_k]
                return [
                    {
                        **PLAYBOOKS[i],
                        "similarity": round(float(scores[i]), 3),
                        "retrieval_mode": "gemini-embedding-001",
                    }
                    for i in top_idx
                ]
            except Exception:
                pass

        return retrieve_playbooks_lexical(query=query, playbooks=PLAYBOOKS, top_k=top_k)
