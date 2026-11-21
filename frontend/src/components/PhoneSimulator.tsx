/**
 * Minimalistic Sakura Presenter Controls & Customer Bank App Preview supporting
 * tri-state signals, idempotent replay, Shadow Mode clarity, 8-language post-pause triage,
 * and 1-tap handoff to the Voice/Chat Gemma 4 Guardian.
 */

import { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileCheck2,
  Lock,
  MessageCircleHeart,
  PhoneCall,
  Radio,
  Share2,
  ShieldAlert,
  SlidersHorizontal,
  Smartphone,
  Volume2,
  Zap,
} from "lucide-react";
import {
  AuthorityReportResponse,
  CallContentStatus,
  CallVerdict,
  CustomerReportResponse,
  RiskAssessmentResponse,
  TriageLang,
  TriageResponse,
} from "../api";
import { FormPayload, PRESET_LIST } from "../data/presets";
import {
  downloadJsonArtifact,
  formatInr,
  formatModelDisplayName,
  getRiskBadgeClasses,
} from "../utils/formatters";

export interface PhoneSimulatorProps {
  /** Active scenario preset identifier. */
  readonly selectedPreset: string;
  /** Callback invoked when the operator selects a scenario card. */
  readonly onSelectPreset: (key: string) => void;
  /** Current editable simulated signal payload. */
  readonly form: FormPayload;
  /** Callback invoked when any contextual signal input changes. */
  readonly onChangeForm: (next: FormPayload) => void;
  /** Submit a new payment scoring attempt or idempotent replay. */
  readonly onSubmitPayment: (replay: boolean) => void;
  /** True while `/api/v1/risk/score` is in flight. */
  readonly scoring: boolean;
  /** Whether an idempotency key from a previous attempt is available for replay. */
  readonly hasIdemKey: boolean;
  /** Latest synchronous assessment returned by the scoring API. */
  readonly assessment: RiskAssessmentResponse | null;
  /** Whether the post-pause customer triage card is expanded. */
  readonly triageOpen: boolean;
  /** Active customer triage language (supports 8 Indian languages). */
  readonly triageLang: TriageLang;
  /** Callback to switch triage language. */
  readonly onChangeTriageLang: (lang: TriageLang) => void;
  /** Triage question: active call with unverified person. */
  readonly qCall: boolean;
  readonly onChangeQCall: (value: boolean) => void;
  /** Triage question: OTP or remote-access app requested. */
  readonly qOtp: boolean;
  readonly onChangeQOtp: (value: boolean) => void;
  /** Triage question: coercion/pressure via arrest, fine, or KYC cutoff threat. */
  readonly qPressure: boolean;
  readonly onChangeQPressure: (value: boolean) => void;
  /** Free-text caller narrative note analyzed by TF-IDF + Gemma 4. */
  readonly qNote: string;
  readonly onChangeQNote: (value: string) => void;
  /** Execute pan-India post-pause triage for the active case ID. */
  readonly onRunTriage: (caseId: string) => void;
  /** Latest triage response payload, if generated. */
  readonly triageResult: TriageResponse | null;
  /** Record a simulated protective action on the active case. */
  readonly onTriggerMockAction: (action: string) => void;
  /** Download the 1930 Evidence Pack JSON artifact for the active case. */
  readonly onFetchEvidencePack: (caseId: string) => void;
  /** Latest consented risk-flag report receipt shared by the customer. */
  readonly customerReportReceipt?: CustomerReportResponse | null;
  /** Latest prepared 1930 / cybercrime.gov.in customer report pack. */
  readonly authorityReportResult?: AuthorityReportResponse | null;
  /** Share consented risk flags & timings (no audio/text) to the bank's risk team. */
  readonly onShareConsentedReport?: (caseId: string) => void;
  /** Prepare the simulated 1930 / cybercrime.gov.in authority report pack. */
  readonly onPrepareAuthorityReport?: (caseId: string, note: string) => void;
  /** Open the conversational Voice/Text Gemma 4 Guardian drawer for deeper human help. */
  readonly onOpenVoiceGuardian?: () => void;
}

interface DeviceStatusPill {
  readonly text: string;
  readonly tone: string;
  readonly dot: string;
}

interface CustomerVerdictPresentation {
  readonly title: string;
  readonly detail: string;
  readonly containerClass: string;
  readonly isSafe: boolean;
}

const CALL_STATE_OPTIONS: readonly FormPayload["call_state"][] = ["ACTIVE", "INACTIVE", "UNKNOWN"];

const TRIAGE_LANGUAGE_BUTTONS: readonly {
  readonly code: TriageLang;
  readonly label: string;
  readonly locale: string;
}[] = [
  { code: "en", label: "EN", locale: "en-IN" },
  { code: "hi", label: "हिंदी", locale: "hi-IN" },
  { code: "ta", label: "தமிழ்", locale: "ta-IN" },
  { code: "te", label: "తెలుగు", locale: "te-IN" },
  { code: "kn", label: "ಕನ್ನಡ", locale: "kn-IN" },
  { code: "ml", label: "മലയാളം", locale: "ml-IN" },
  { code: "mr", label: "मराठी", locale: "mr-IN" },
  { code: "bn", label: "বাংলা", locale: "bn-IN" },
];

function resolveDeviceStatusPill(form: FormPayload): DeviceStatusPill {
  if (form.screen_share_or_remote_access === "TRUE") {
    return {
      text: "REMOTE MIRROR ACTIVE",
      tone: "badge-high",
      dot: "bg-[#E11D48]",
    };
  }
  if (form.call_state === "ACTIVE") {
    return {
      text: "LIVE VOIP / CELL CALL",
      tone: "badge-high",
      dot: "bg-[#E11D48]",
    };
  }
  if (form.call_state === "UNKNOWN") {
    return {
      text: "CALL SIGNAL UNKNOWN",
      tone: "badge-medium",
      dot: "bg-[#D97706]",
    };
  }
  return {
    text: "DEVICE SIGNALS CLEAR",
    tone: "badge-low",
    dot: "bg-[#059669]",
  };
}

function resolveCustomerPhoneVerdict(
  assessment: RiskAssessmentResponse | null,
  amount: number
): CustomerVerdictPresentation {
  if (!assessment) {
    return {
      title: "Customer Bank Screen Ready",
      detail: `Pick a scenario above and tap Authorize to preview the customer screen for ${formatInr(
        amount
      )}.`,
      containerClass: "sakura-card sakura-ink",
      isSafe: true,
    };
  }
  if (assessment.shadow_mode_active) {
    return {
      title: "Silent Shadow Audit — Approved",
      detail: `WINCH logged ${assessment.risk_level} (${assessment.risk_index}) silently for analysts; customer saw zero interruption.`,
      containerClass: "badge-medium",
      isSafe: true,
    };
  }
  if (assessment.recommendation === "INTERVENE") {
    return {
      title: "Money Safe — Not Sent (Held by Issuing Bank)",
      detail: `${formatInr(
        amount
      )} has NOT left the account. Calm multilingual help & 1930 check appeared below.`,
      containerClass: "badge-high",
      isSafe: false,
    };
  }
  if (assessment.recommendation === "WARN") {
    return {
      title: "Extra Verification Required",
      detail: `Bank asks a brief confirming question before releasing ${formatInr(amount)}.`,
      containerClass: "badge-medium",
      isSafe: false,
    };
  }
  return {
    title: "Payment Approved Instantly",
    detail: `${formatInr(amount)} cleared normally with zero friction or false warning.`,
    containerClass: "badge-low",
    isSafe: true,
  };
}

function resolvePresetBadgeClasses(badge: string): string {
  if (badge === "EDGE") {
    return "bg-[#5B28EE]/12 text-[#5B28EE] border-[#5B28EE]/35";
  }
  return getRiskBadgeClasses(badge);
}

function resolveCallStateButtonClasses(
  value: FormPayload["call_state"],
  isActive: boolean
): string {
  if (!isActive) return "sakura-muted hover:sakura-ink";
  if (value === "ACTIVE") return "badge-high border";
  if (value === "UNKNOWN") return "badge-medium border";
  return "badge-low border";
}

function speakTriageText(text: string, lang: TriageLang) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const locale = TRIAGE_LANGUAGE_BUTTONS.find((l) => l.code === lang)?.locale || "en-IN";
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = locale;
  utterance.rate = 0.95;
  window.speechSynthesis.speak(utterance);
}

/**
 * Render separated Presenter Scenario Controls and Minimalistic Sakura Customer Phone Preview.
 */
export default function PhoneSimulator({
  selectedPreset,
  onSelectPreset,
  form,
  onChangeForm,
  onSubmitPayment,
  scoring,
  hasIdemKey,
  assessment,
  triageOpen,
  triageLang,
  onChangeTriageLang,
  qCall,
  onChangeQCall,
  qOtp,
  onChangeQOtp,
  qPressure,
  onChangeQPressure,
  qNote,
  onChangeQNote,
  onRunTriage,
  triageResult,
  onTriggerMockAction,
  onFetchEvidencePack,
  customerReportReceipt,
  authorityReportResult,
  onShareConsentedReport,
  onPrepareAuthorityReport,
  onOpenVoiceGuardian,
}: PhoneSimulatorProps) {
  const [showSignalControls, setShowSignalControls] = useState<boolean>(false);
  const [reportConsentGranted, setReportConsentGranted] = useState<boolean>(false);
  const islandAlert = resolveDeviceStatusPill(form);
  const customerVerdict = resolveCustomerPhoneVerdict(assessment, form.amount);

  return (
    <section className="phone-chassis-sakura rounded-3xl p-4 flex flex-col gap-3.5">
      {/* A. PRESENTER CONTROLS */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-xl bg-[var(--sakura-subtle)] border border-[var(--sakura-border)]">
            <SlidersHorizontal className="w-4 h-4 text-[#5B28EE]" />
          </div>
          <div>
            <h2 className="text-sm font-bold sakura-ink tracking-tight">
              1A. Presenter Scenario Controls
            </h2>
            <p className="text-[11px] sakura-muted">Pick a test scenario (hidden from customer)</p>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded-full sakura-pill text-[9px] font-mono text-[#E04F7B] font-semibold whitespace-nowrap">
          DEMO DECK
        </span>
      </div>

      {/* Scenario Selector Cards */}
      <div className="grid grid-cols-1 gap-1.5">
        {PRESET_LIST.map((preset) => {
          const active = selectedPreset === preset.key;
          return (
            <button
              key={preset.key}
              type="button"
              onClick={() => onSelectPreset(preset.key)}
              className={`text-left px-3 py-2 rounded-2xl border text-xs transition cursor-pointer ${
                active
                  ? "sakura-card-elevated border-[#5B28EE] sakura-ink"
                  : "sakura-card sakura-ink hover:border-[#E04F7B]/55"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{preset.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full border text-[9px] font-mono font-semibold shrink-0 ${resolvePresetBadgeClasses(
                    preset.badge
                  )}`}
                >
                  {preset.badge}
                </span>
              </div>
              <div className="text-[11px] sakura-muted mt-0.5">{preset.desc}</div>
            </button>
          );
        })}
      </div>

      {/* Collapsible Fine-Tune Contextual Inputs */}
      <div className="sakura-card rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowSignalControls((prev) => !prev)}
          aria-expanded={showSignalControls}
          className="w-full px-3 py-2.5 flex items-center justify-between text-xs sakura-ink cursor-pointer"
        >
          <span className="font-semibold flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#E04F7B]" />
            Fine-Tune Signals ({formatInr(form.amount)} • {form.call_state})
          </span>
          {showSignalControls ? (
            <ChevronUp className="w-4 h-4 sakura-muted" />
          ) : (
            <ChevronDown className="w-4 h-4 sakura-muted" />
          )}
        </button>

        {showSignalControls && (
          <div className="px-3 pb-3 pt-2 border-t border-[var(--sakura-border)] text-xs space-y-2.5">
            <div>
              <label
                htmlFor="sim-amount-input"
                className="flex justify-between items-center text-[11px] sakura-muted mb-1"
              >
                <span>Transfer Amount (INR)</span>
                <span className="font-mono text-[#5B28EE] font-semibold">
                  {formatInr(form.amount)}
                </span>
              </label>
              <input
                id="sim-amount-input"
                type="number"
                min={1}
                value={form.amount}
                onChange={(e) => onChangeForm({ ...form, amount: Number(e.target.value) })}
                className="w-full sakura-input rounded-xl px-2.5 py-1.5 text-right font-mono tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="sakura-muted">Active Phone Call State</span>
                <span className="font-mono text-[#5B28EE] font-semibold">{form.call_state}</span>
              </div>
              <div className="grid grid-cols-3 gap-1 sakura-pill p-1 rounded-xl">
                {CALL_STATE_OPTIONS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onChangeForm({ ...form, call_state: val })}
                    className={`py-1 rounded-lg text-[10px] font-mono font-semibold transition cursor-pointer ${resolveCallStateButtonClasses(
                      val,
                      form.call_state === val
                    )}`}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="sim-during-call" className="block text-[10px] sakura-muted mb-1">
                  Started During Call
                </label>
                <select
                  id="sim-during-call"
                  value={form.payment_started_during_call}
                  onChange={(e) =>
                    onChangeForm({
                      ...form,
                      payment_started_during_call: e.target
                        .value as FormPayload["payment_started_during_call"],
                    })
                  }
                  className="w-full sakura-input rounded-lg px-2 py-1 text-[11px] font-mono"
                >
                  <option value="TRUE">TRUE</option>
                  <option value="FALSE">FALSE</option>
                  <option value="UNKNOWN">UNKNOWN</option>
                </select>
              </div>
              <div>
                <label htmlFor="sim-screen-share" className="block text-[10px] sakura-muted mb-1">
                  Screen-Share / Mirror
                </label>
                <select
                  id="sim-screen-share"
                  value={form.screen_share_or_remote_access}
                  onChange={(e) =>
                    onChangeForm({
                      ...form,
                      screen_share_or_remote_access: e.target
                        .value as FormPayload["screen_share_or_remote_access"],
                    })
                  }
                  className="w-full sakura-input rounded-lg px-2 py-1 text-[11px] font-mono"
                >
                  <option value="TRUE">TRUE</option>
                  <option value="FALSE">FALSE</option>
                  <option value="UNKNOWN">UNKNOWN</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <label className="flex items-center justify-between sakura-input rounded-lg px-2.5 py-1.5 cursor-pointer">
                <span className="text-[11px] sakura-ink">OTP on Call</span>
                <input
                  type="checkbox"
                  checked={form.otp_requested_during_call}
                  onChange={(e) =>
                    onChangeForm({ ...form, otp_requested_during_call: e.target.checked })
                  }
                  className="accent-[#E04F7B]"
                />
              </label>
              <label className="flex items-center justify-between sakura-input rounded-lg px-2.5 py-1.5 cursor-pointer">
                <span className="text-[11px] sakura-ink">New Payee</span>
                <input
                  type="checkbox"
                  checked={form.is_new_beneficiary}
                  onChange={(e) =>
                    onChangeForm({
                      ...form,
                      is_new_beneficiary: e.target.checked,
                      beneficiary_age_minutes: e.target.checked ? 8 : 25000,
                    })
                  }
                  className="accent-[#E04F7B]"
                />
              </label>
            </div>

            <div className="flex justify-between items-center">
              <label htmlFor="sim-dot-fri" className="sakura-muted text-[11px]">
                Telecom Scam List (DoT FRI)
              </label>
              <select
                id="sim-dot-fri"
                value={form.simulated_dot_fri_risk}
                onChange={(e) =>
                  onChangeForm({
                    ...form,
                    simulated_dot_fri_risk: e.target.value as FormPayload["simulated_dot_fri_risk"],
                  })
                }
                className="sakura-input rounded-lg px-2.5 py-1 text-[11px] font-mono"
              >
                <option value="NONE">NONE</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
              </select>
            </div>

            {/* Kekava On-Device Call Engine (Flags Only — Never Audio/Transcript) */}
            <div className="pt-2 border-t border-[var(--sakura-border)] space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#5B28EE] font-semibold">
                Kekava Call Engine (On-Device Flags Only)
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="sim-kekava-status" className="block text-[10px] sakura-muted mb-1">
                    Call Content Status
                  </label>
                  <select
                    id="sim-kekava-status"
                    value={form.call_content_status || "NOT_REPORTED"}
                    onChange={(e) =>
                      onChangeForm({
                        ...form,
                        call_content_status: e.target.value as CallContentStatus,
                      })
                    }
                    className="w-full sakura-input rounded-lg px-2 py-1 text-[11px] font-mono"
                  >
                    <option value="NOT_REPORTED">NOT_REPORTED</option>
                    <option value="NOT_RUNNING">NOT_RUNNING</option>
                    <option value="NO_AUDIO">NO_AUDIO</option>
                    <option value="HEARD">HEARD</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="sim-kekava-verdict" className="block text-[10px] sakura-muted mb-1">
                    Kekava Verdict
                  </label>
                  <select
                    id="sim-kekava-verdict"
                    value={form.kekava_verdict || "CLEAR"}
                    onChange={(e) =>
                      onChangeForm({
                        ...form,
                        kekava_verdict: e.target.value as CallVerdict,
                      })
                    }
                    className="w-full sakura-input rounded-lg px-2 py-1 text-[11px] font-mono"
                  >
                    <option value="CLEAR">CLEAR</option>
                    <option value="SUSPICIOUS">SUSPICIOUS</option>
                    <option value="SCAM">SCAM</option>
                  </select>
                </div>
              </div>
              <label className="flex items-center justify-between sakura-input rounded-lg px-2.5 py-1.5 cursor-pointer">
                <span className="text-[11px] sakura-ink">Kekava Pressure / Urgency Detected</span>
                <input
                  type="checkbox"
                  checked={Boolean(form.kekava_pressure)}
                  onChange={(e) =>
                    onChangeForm({ ...form, kekava_pressure: e.target.checked })
                  }
                  className="accent-[#E04F7B]"
                />
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Primary Sakura Gradient CTA */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onSubmitPayment(false)}
          disabled={scoring}
          className="flex-1 min-h-[44px] py-2.5 px-3 rounded-2xl bg-gradient-to-r from-[#5B28EE] to-[#E04F7B] hover:opacity-95 text-white font-semibold text-xs transition flex items-center justify-center gap-1.5 shadow-md cursor-pointer disabled:opacity-60"
        >
          <Zap className="w-3.5 h-3.5" />
          {scoring ? "Scoring in <50ms..." : "Authorize & Score in 3D"}
        </button>
        {hasIdemKey && (
          <button
            type="button"
            onClick={() => onSubmitPayment(true)}
            className="px-3.5 min-h-[44px] rounded-2xl sakura-card text-xs font-semibold sakura-ink cursor-pointer"
            title="Test duplicate retry with identical idempotency key"
          >
            Replay
          </button>
        )}
      </div>

      {/* B. CUSTOMER BANK APP PREVIEW FRAME */}
      <div
        id="customer-phone-preview"
        className="mt-1 rounded-2xl sakura-card p-3.5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#E04F7B]" />
            <span className="text-xs font-bold sakura-ink">1B. Customer Bank Screen</span>
          </div>
          <span className="px-2 py-0.5 rounded-full badge-low border text-[9px] font-mono font-semibold whitespace-nowrap">
            CUSTOMER VIEW
          </span>
        </div>

        <div
          className={`mx-auto w-fit px-3 py-1 rounded-full border text-[10px] font-mono font-semibold flex items-center gap-2 ${islandAlert.tone}`}
        >
          <span className={`h-2 w-2 rounded-full ${islandAlert.dot}`} />
          <Radio className="w-3 h-3 opacity-80" />
          <span>{islandAlert.text}</span>
        </div>

        {/* Plain-English Money Safety Banner */}
        <div className={`rounded-2xl border p-3 text-xs space-y-1 ${customerVerdict.containerClass}`}>
          <div className="font-bold flex items-center gap-1.5">
            {customerVerdict.isSafe ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <Lock className="w-4 h-4 shrink-0" />
            )}
            <span>{customerVerdict.title}</span>
          </div>
          <p className="text-[11px] opacity-90 leading-relaxed">{customerVerdict.detail}</p>
        </div>

        {/* Pan-India 8-Language Customer Triage Flow When Paused */}
        {assessment && triageOpen && (
          <div className="bg-[#FFF1F5] border border-[#E04F7B]/35 rounded-2xl p-3 space-y-2.5 text-xs text-[#25121E]">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-bold text-[#BE123C] flex items-center gap-1.5">
                <PhoneCall className="w-4 h-4" />
                10-Second Safety Check
              </span>
              <div className="flex flex-wrap gap-1">
                {TRIAGE_LANGUAGE_BUTTONS.map(({ code, label }) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onChangeTriageLang(code)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold cursor-pointer ${
                      triageLang === code
                        ? "bg-[#5B28EE] text-white"
                        : "bg-white border border-black/10 text-[#4B4256]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2 text-[11px] cursor-pointer">
              <input
                type="checkbox"
                checked={qCall}
                onChange={(e) => onChangeQCall(e.target.checked)}
                className="accent-[#E04F7B]"
              />
              On an active call with an unverified person?
            </label>
            <label className="flex items-center gap-2 text-[11px] cursor-pointer">
              <input
                type="checkbox"
                checked={qOtp}
                onChange={(e) => onChangeQOtp(e.target.checked)}
                className="accent-[#E04F7B]"
              />
              Asked for OTP or remote-access app?
            </label>
            <label className="flex items-center gap-2 text-[11px] cursor-pointer">
              <input
                type="checkbox"
                checked={qPressure}
                onChange={(e) => onChangeQPressure(e.target.checked)}
                className="accent-[#E04F7B]"
              />
              Pressured with arrest, fine, or KYC cutoff?
            </label>

            <textarea
              value={qNote}
              onChange={(e) => onChangeQNote(e.target.value)}
              rows={2}
              className="w-full bg-white border border-[#E04F7B]/25 rounded-xl p-2 text-[11px] text-[#1E1624] outline-none focus:border-[#5B28EE]"
            />

            <div className="flex gap-2">
              {assessment.case_id && (
                <button
                  type="button"
                  onClick={() => onRunTriage(assessment.case_id!)}
                  className="flex-1 min-h-[38px] py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-semibold cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Run Quick Triage
                </button>
              )}
              {onOpenVoiceGuardian && (
                <button
                  type="button"
                  onClick={onOpenVoiceGuardian}
                  className="px-3 min-h-[38px] rounded-xl bg-[#5B28EE] hover:bg-[#4B1CD6] text-white font-semibold cursor-pointer flex items-center gap-1.5"
                >
                  <MessageCircleHeart className="w-3.5 h-3.5" />
                  Voice Chat
                </button>
              )}
            </div>

            {triageResult && (
              <div className="bg-white/95 border border-[#E04F7B]/25 rounded-xl p-2.5 space-y-2 text-[#1E1624]">
                <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-[#67586C] font-mono">
                  <span>{formatModelDisplayName(triageResult.model_used)}</span>
                  <button
                    type="button"
                    onClick={() => speakTriageText(triageResult.calm_guidance, triageLang)}
                    className="px-2 py-0.5 rounded bg-[#5B28EE]/10 text-[#5B28EE] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3 h-3" />
                    Speak
                  </button>
                </div>
                <div className="font-semibold leading-relaxed">{triageResult.calm_guidance}</div>
                <ul className="list-disc pl-4 space-y-0.5 text-[#4B4256] text-[11px]">
                  {triageResult.next_steps?.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onTriggerMockAction("MOCK_FREEZE_UPI")}
                    className="px-2.5 py-1 rounded-lg bg-[#FFF5F9] border border-black/10 text-[11px] font-medium cursor-pointer"
                  >
                    Mock Freeze UPI
                  </button>
                  <button
                    type="button"
                    onClick={() => onTriggerMockAction("MOCK_VERIFIED_CALLBACK")}
                    className="px-2.5 py-1 rounded-lg bg-[#FFF5F9] border border-black/10 text-[11px] font-medium cursor-pointer"
                  >
                    Mock Callback
                  </button>
                    {assessment.case_id && (
                    <button
                      type="button"
                      onClick={() => onFetchEvidencePack(assessment.case_id!)}
                      className="px-2.5 py-1 rounded-lg bg-[#5B28EE]/12 border border-[#5B28EE]/30 text-[#5B28EE] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      1930 Evidence Pack
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Consented Risk-Team Share & 1930 Authority Pack (Track 2 Integrated) */}
            {assessment.case_id && (onShareConsentedReport || onPrepareAuthorityReport) && (
              <div className="bg-white/90 border border-[#5B28EE]/25 rounded-xl p-2.5 space-y-2 text-[#1E1624]">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#5B28EE] font-bold">
                  Consented Risk Report &amp; 1930 Pack
                </div>
                <label className="flex items-start gap-2 text-[11px] cursor-pointer leading-snug">
                  <input
                    type="checkbox"
                    checked={reportConsentGranted}
                    onChange={(e) => setReportConsentGranted(e.target.checked)}
                    className="mt-0.5 accent-[#5B28EE]"
                  />
                  <span>
                    I consent to share <strong>risk flags &amp; timings only</strong> (zero audio or
                    call transcript stored).
                  </span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {onShareConsentedReport && (
                    <button
                      type="button"
                      disabled={!reportConsentGranted}
                      onClick={() => onShareConsentedReport(assessment.case_id!)}
                      className="flex-1 min-w-[140px] py-1.5 px-2.5 rounded-lg bg-[#5B28EE] hover:bg-[#4B1CD6] disabled:opacity-45 text-white text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Share2 className="w-3 h-3" />
                      Share Flags to Risk Team
                    </button>
                  )}
                  {onPrepareAuthorityReport && (
                    <button
                      type="button"
                      disabled={!reportConsentGranted}
                      onClick={() => onPrepareAuthorityReport(assessment.case_id!, qNote)}
                      className="flex-1 min-w-[140px] py-1.5 px-2.5 rounded-lg bg-[#191124] hover:bg-[#2E1E42] disabled:opacity-45 text-white text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <FileCheck2 className="w-3 h-3" />
                      Prepare 1930 Pack
                    </button>
                  )}
                </div>

                {customerReportReceipt && (
                  <div className="px-2.5 py-1.5 rounded-lg badge-low border text-[10px] font-mono">
                    Shared flags receipt #{customerReportReceipt.report_id} • Consent recorded
                  </div>
                )}

                {authorityReportResult && (
                  <div className="px-2.5 py-2 rounded-lg bg-[#F5F2FF] border border-[#5B28EE]/30 text-[10px] space-y-1">
                    <div className="flex items-center justify-between gap-2 font-mono font-bold text-[#5B28EE]">
                      <span>Ref: {authorityReportResult.reference}</span>
                      <button
                        type="button"
                        onClick={() =>
                          downloadJsonArtifact(
                            `${authorityReportResult.reference}_1930_pack.json`,
                            authorityReportResult
                          )
                        }
                        className="underline cursor-pointer"
                      >
                        Download JSON
                      </button>
                    </div>
                    <div className="text-[#4B4256]">{authorityReportResult.disclaimer}</div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
