/**
 * Structured company copy, dark-violet signal streams, problem contrast cards,
 * 5-step audit workflow, technology provenance cards, and 8-language Gemma 4
 * samples preserving the WINCH landing portal content enriched with live metrics.
 */

import { AssistantLanguageCode } from "../api";

export interface SignalStreamItem {
  readonly id: "communication" | "device" | "payment";
  readonly tabLabel: string;
  readonly heading: string;
  readonly badge: string;
  readonly signalIds: string;
  readonly description: string;
  readonly details: readonly string[];
}

export interface ProblemCardItem {
  readonly index: string;
  readonly title: string;
  readonly body: string;
  readonly callout: string;
  readonly chips?: readonly string[];
}

export interface PlatformPillarItem {
  readonly index: string;
  readonly tag: string;
  readonly title: string;
  readonly description: string;
  readonly bullets: readonly string[];
  readonly prototypeBadge: string;
}

export interface WorkflowStepItem {
  readonly step: string;
  readonly title: string;
  readonly description: string;
}

export interface TechnologyCardItem {
  readonly status: "Working prototype" | "By design" | "Pilot target";
  readonly title: string;
  readonly description: string;
  readonly proofTag: string;
}

export const SIGNAL_STREAMS: readonly SignalStreamItem[] = [
  {
    id: "communication",
    tabLabel: "Communication",
    heading: "Communication signals",
    badge: "Active",
    signalIds: "S01 • S02 • S03 • S10",
    description:
      "Detects whether the customer is on a live call while initiating a payment — without recording audio or reading contacts.",
    details: [
      "S01: Active cellular/VoIP call state via Android AudioManager",
      "S02: Payment screen initiated while call was live",
      "S03 & S10: Optional Kekava on-device flags (zero audio/text stored)",
    ],
  },
  {
    id: "device",
    tabLabel: "Device",
    heading: "Device signals",
    badge: "Inspect",
    signalIds: "S07 • S08 • S13",
    description:
      "Evaluates device-level indicators alongside the payment session to spot coached or pressured interaction patterns.",
    details: [
      "S07: Rapid repeat payment attempt velocity in 10 minutes",
      "S08: Server-side Bank EWS device binding age (<24h takeover signal)",
      "S13: Server-side Bank EWS recent SIM swap or port-out (<72h)",
    ],
  },
  {
    id: "payment",
    tabLabel: "Payment",
    heading: "Payment signals",
    badge: "Inspect",
    signalIds: "S05 • S06 • S09 • S11 • S12",
    description:
      "Compares recipient novelty and transfer size against the customer's established payment baseline.",
    details: [
      "S05: Newly added payee within 30 minutes (e.g. brand-new mule)",
      "S06: 32× typical amount / calibrated deviation score",
      "S11 & S12: Isotonic HistGB ML score + multi-signal convergence",
    ],
  },
];

export const PROBLEM_CARDS: readonly ProblemCardItem[] = [
  {
    index: "01",
    title: "AI-powered scam calls and impersonation",
    body: "Cloned voices and convincing scripts let fraudsters pose as bank staff, police or family. The call manufactures urgency, and urgency overrides caution.",
    callout:
      "Caller · “This is your bank's fraud desk. Your account is at risk. Transfer your balance to a protected account right now.”",
  },
  {
    index: "02",
    title: "Customers manipulated into authorising payments",
    body: "In authorised push payment scams, the customer enters their own PIN and OTP. Every traditional authentication check passes because the real customer is pressing pay.",
    callout: "Authenticated by coerced victim",
    chips: ["✓ Valid PIN", "✓ Correct OTP", "✓ Recognised device"],
  },
  {
    index: "03",
    title: "Traditional banking systems missing the context",
    body: "Transaction monitoring sees the amount, account and history. It cannot see that the customer is on an active call with a stranger coaching them through the transfer.",
    callout: "Legacy monitor · APPROVED · NO CONTEXT",
  },
];

export const PLATFORM_PILLARS: readonly PlatformPillarItem[] = [
  {
    index: "01",
    tag: "DETECT",
    title: "Identify suspicious activity early",
    description:
      "Identify suspicious activity by combining communication, device and payment signals.",
    bullets: [
      "Live call state at the moment of payment",
      "First-time and unusual recipient checks",
      "Transfer size compared against personal baseline",
    ],
    prototypeBadge: "13-Signal Board (S01–S13) + Bank EWS",
  },
  {
    index: "02",
    tag: "INTERVENE",
    title: "Pause before the money leaves",
    description:
      "Provide contextual warnings, cooling-off periods and risk-based payment restrictions.",
    bullets: [
      "Plain-language contextual warnings",
      "Cooling-off friction on high-risk transfers",
      "Bank-governed holds and payment limits",
    ],
    prototypeBadge: "< 50 ms Sync Gate • Shadow Mode Ready",
  },
  {
    index: "03",
    tag: "GUIDE",
    title: "Immediate recovery assistance",
    description:
      "Provide immediate recovery instructions and incident-reporting assistance.",
    bullets: [
      "Step-by-step post-incident guidance",
      "Direct problem reporting from the receipt",
      "Structured incident timeline for bank teams",
    ],
    prototypeBadge: "8-Language Gemma 4 + 1930 Evidence Pack",
  },
];

export const HOW_IT_WORKS_STEPS: readonly WorkflowStepItem[] = [
  {
    step: "Step 01",
    title: "Signal Collection",
    description:
      "Communication context, device indicators and payment details are gathered at the payment moment.",
  },
  {
    step: "Step 02",
    title: "Contextual Risk Analysis",
    description:
      "Independent signals are weighed together so a single anomaly never causes an unnecessary block.",
  },
  {
    step: "Step 03",
    title: "AI-Powered Explanation",
    description:
      "Language models translate the combined evidence into a clear reason for customers and analysts.",
  },
  {
    step: "Step 04",
    title: "Real-Time Intervention",
    description:
      "The bank displays a contextual warning, cooling-off prompt or hold before any funds move.",
  },
  {
    step: "Step 05",
    title: "Guided Recovery",
    description:
      "If a customer still needs help, WINCH guides reporting and recovery in the same workflow.",
  },
];

export const TECHNOLOGY_CARDS: readonly TechnologyCardItem[] = [
  {
    status: "Working prototype",
    title: "Multisignal fraud intelligence",
    description:
      "Call state, device cues and payment behaviour are evaluated together across signals S01–S13, so no single signal triggers an unnecessary block.",
    proofTag: "Same-Call Proof: ₹48k Hold vs ₹500 Allow",
  },
  {
    status: "Working prototype",
    title: "Machine learning risk scoring",
    description:
      "Transparent banking policy floors paired with isotonic calibrated HistGradientBoosting and TreeExplainer SHAP — validated on PaySim + Scam-Ham India benchmarks and expandable with bank pilot data.",
    proofTag: "PR-AUC 0.8102 • ECE 0.005 • p95 13.5 ms",
  },
  {
    status: "Working prototype",
    title: "Google Gemini and Gemma integration",
    description:
      "Vertex AI Gemma 4 (gemma-4-26b-a4b-it-maas) + Playbook RAG run off-path for grounded analyst briefs and 8-language guidance. Every decision logs the model or offline fallback used.",
    proofTag: "Zero LLMs on < 50 ms sync payment path",
  },
  {
    status: "Working prototype",
    title: "Explainable AI",
    description:
      "Each assessment outputs structured reason codes, signed SHAP contributions, 13-signal provenance and plain-language explanations for customers and fraud teams.",
    proofTag: "Interactive Visual Inspector + Gemma 4 Chat",
  },
  {
    status: "By design",
    title: "Privacy-conscious architecture",
    description:
      "Risk evaluations operate strictly on signal categories — never recording calls, reading SMS inboxes, abusing Accessibility, or storing transcripts on server.",
    proofTag: "Explicit UNKNOWN preservation • Zero banned APK perms",
  },
  {
    status: "Pilot target",
    title: "Bank-integrated intervention workflows",
    description:
      "Architected to run inside a bank's own mobile app and payment rails under bank-controlled WARN/INTERVENE cutoffs and silent Shadow Mode.",
    proofTag: "decision_owner = ISSUING_BANK • asia-south1",
  },
];

export const LANDING_LANGUAGE_SAMPLES: Record<
  Exclude<AssistantLanguageCode, "auto">,
  { readonly label: string; readonly locale: string; readonly text: string }
> = {
  en: {
    label: "English",
    locale: "en-IN",
    text: "Take a slow breath — WINCH paused this transfer safely before money left. No real police or CBI officer ever asks for UPI verification.",
  },
  hi: {
    label: "हिंदी",
    locale: "hi-IN",
    text: "घबराएं नहीं — आपका पैसा निकलने से पहले रोक लिया गया है। असली पुलिस या बैंक कभी कॉल पर वेरिफिकेशन पैसे नहीं मांगते।",
  },
  ta: {
    label: "தமிழ்",
    locale: "ta-IN",
    text: "பதற்றப்பட வேண்டாம் — உங்கள் பணம் பாதுகாப்பாக நிறுத்தப்பட்டுள்ளது. உண்மையான காவல்துறை போனில் பணம் கேட்க மாட்டார்கள்.",
  },
  te: {
    label: "తెలుగు",
    locale: "te-IN",
    text: "భయపడకండి — మీ డబ్బు బయటకు వెళ్ళకముందే సురక్షితంగా ఆపబడింది. నిజమైన పోలీసులు కాల్‌లో డబ్బు అడగరు.",
  },
  kn: {
    label: "ಕನ್ನಡ",
    locale: "kn-IN",
    text: "ಗಾಬರಿಯಾಗಬೇಡಿ — ಹಣ ಕಡಿತವಾಗುವ ಮುನ್ನವೇ ಸುರక్షిಿತವಾಗಿ ತಡೆಯಲಾಗಿದೆ. ನಿಜವಾದ ಪೊಲೀಸರು ಕರೆಯಲ್ಲಿ ಹಣ ಕೇಳುವುದಿಲ್ಲ.",
  },
  ml: {
    label: "മലയാളം",
    locale: "ml-IN",
    text: "പേടിക്കേണ്ടതില്ല — പണം നഷ്ടമാകുന്നതിന് മുമ്പ് സുരക്ഷിതമായി തടഞ്ഞിട്ടുണ്ട്. യഥാർത്ഥ പോലീസ് ഫോണിൽ പണം ആവശ്യപ്പെടില്ല.",
  },
  mr: {
    label: "मराठी",
    locale: "mr-IN",
    text: "घाबरू नका — पैसे जाण्यापूर्वीच सुरक्षितपणे थांबवले आहेत. खरे पोलीस कधीही फोनवर पैसे मागत नाहीत.",
  },
  bn: {
    label: "বাংলা",
    locale: "bn-IN",
    text: "ভয় পাবেন না — টাকা কাটার আগেই নিরাপদে থামানো হয়েছে। আসল পুলিশ বা ব্যাংক ফোনে টাকা চায় না।",
  },
};
