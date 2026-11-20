/**
 * Visual-first click-to-inspect Context Board turning Transactions, Beneficiaries,
 * Devices/Calls, ML Metrics, and Communication Guidance into 5 clean interactive tiles
 * plus a horizontal clickable recent-transactions bar — minimizing scrolling.
 */

import {
  Activity,
  CreditCard,
  MessageSquareHeart,
  Smartphone,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { InspectedContextItem, RiskAssessmentResponse } from "../api";
import { FormPayload } from "../data/presets";
import { formatInr, getRiskBadgeClasses } from "../utils/formatters";

export interface VisualContextBoardProps {
  /** Active form/preset telemetry currently staged on the phone simulator. */
  readonly form: FormPayload;
  /** Latest synchronous assessment returned by `/api/v1/risk/score`. */
  readonly assessment: RiskAssessmentResponse | null;
  /** Recent scored transactions fetched from `/api/v1/transactions`. */
  readonly recentTransactions: readonly RiskAssessmentResponse[];
  /** Callback invoked whenever the operator taps a visual tile or recent transaction chip. */
  readonly onInspectItem: (item: InspectedContextItem) => void;
  /** Direct shortcut to open the multilingual Voice Gemma 4 Guardian drawer. */
  readonly onOpenGuardian: () => void;
}

/**
 * Render an uncluttered 5-tile visual overview so every transaction, payee, device,
 * metric, and communication cue can be understood or queried in one tap.
 */
export default function VisualContextBoard({
  form,
  assessment,
  recentTransactions,
  onInspectItem,
  onOpenGuardian,
}: VisualContextBoardProps) {
  const verdictBadge = assessment
    ? `${assessment.risk_index} • ${assessment.recommendation}`
    : "Ready";

  const topDriver = assessment?.shap_drivers?.[0];

  const tiles: Array<{
    id: string;
    title: string;
    metric: string;
    subtitle: string;
    badge: string;
    icon: typeof CreditCard;
    payload: InspectedContextItem;
  }> = [
    {
      id: "txn",
      title: "Transaction",
      metric: formatInr(form.amount),
      subtitle: assessment ? `${assessment.transaction_id} • ${assessment.latency_ms} ms` : "Staged payment check",
      badge: verdictBadge,
      icon: CreditCard,
      payload: {
        item_type: "TRANSACTION",
        item_label: assessment ? assessment.transaction_id : `Staged ${formatInr(form.amount)} Transfer`,
        badge: verdictBadge,
        summary: assessment
          ? `${formatInr(form.amount)} scored ${assessment.risk_index}/100 (${assessment.risk_level}) -> ${assessment.recommendation} in ${assessment.latency_ms} ms under issuing-bank authority.`
          : `This payment of ${formatInr(form.amount)} to ${form.beneficiary_id} is ready to be evaluated by WINCH before money moves.`,
        item_data: {
          transaction_id: assessment?.transaction_id || "STAGED",
          amount: form.amount,
          risk_index: assessment?.risk_index ?? null,
          risk_level: assessment?.risk_level ?? "STAGED",
          recommendation: assessment?.recommendation ?? "PENDING",
          latency_ms: assessment?.latency_ms ?? null,
          reason_codes: assessment?.reason_codes ?? [],
        },
      },
    },
    {
      id: "beneficiary",
      title: "Beneficiary",
      metric: form.beneficiary_id,
      subtitle: form.is_new_beneficiary
        ? `New payee (${form.beneficiary_age_minutes}m) • DoT ${form.simulated_dot_fri_risk}`
        : `Known payee (${Math.round(form.beneficiary_age_minutes / 1440)}d+) • Clean`,
      badge: form.is_new_beneficiary ? "NEW PAYEE" : "KNOWN SAFE",
      icon: UserCheck,
      payload: {
        item_type: "BENEFICIARY",
        item_label: form.beneficiary_id,
        badge: form.is_new_beneficiary ? "NEW PAYEE" : "ESTABLISHED",
        summary: form.is_new_beneficiary
          ? `${form.beneficiary_id} was added just ${form.beneficiary_age_minutes} minutes ago with simulated DoT FRI risk=${form.simulated_dot_fri_risk}. Brand-new payees during calls are the top coercion pattern.`
          : `${form.beneficiary_id} is an established known beneficiary (${form.beneficiary_age_minutes} minutes history) with normal low-deviation history—protecting routine family payments.`,
        item_data: {
          beneficiary_id: form.beneficiary_id,
          is_new_beneficiary: form.is_new_beneficiary,
          beneficiary_age_minutes: form.beneficiary_age_minutes,
          simulated_dot_fri_risk: form.simulated_dot_fri_risk,
          amount_deviation_score: form.amount_deviation_score,
        },
      },
    },
    {
      id: "device",
      title: "Devices & Signals",
      metric: `Call: ${form.call_state}`,
      subtitle: `Screen-Share: ${form.screen_share_or_remote_access} • Fresh: ${form.signal_freshness_seconds}s`,
      badge:
        form.screen_share_or_remote_access === "TRUE"
          ? "MIRROR RISK"
          : form.call_state === "ACTIVE"
          ? "CALL ACTIVE"
          : form.call_state === "UNKNOWN"
          ? "3P UNKNOWN"
          : "CLEAN",
      icon: Smartphone,
      payload: {
        item_type: "DEVICE_SIGNAL",
        item_label: `${form.signal_source} Telemetry`,
        badge: `Call=${form.call_state}`,
        summary:
          "Captured strictly using non-intrusive AudioManager mode & DisplayManager state inside the bank flow—zero microphone audio recording, zero SMS reading, and explicit UNKNOWN when on 3rd-party UPI apps.",
        item_data: {
          call_state: form.call_state,
          payment_started_during_call: form.payment_started_during_call,
          screen_share_or_remote_access: form.screen_share_or_remote_access,
          otp_requested_during_call: form.otp_requested_during_call,
          signal_freshness_seconds: form.signal_freshness_seconds,
          signal_source: form.signal_source,
        },
      },
    },
    {
      id: "metrics",
      title: "Why & Metrics",
      metric: assessment ? `Index ${assessment.risk_index}/100` : "Calibrated HistGB",
      subtitle: topDriver
        ? `Top driver: ${topDriver.feature} (${topDriver.impact >= 0 ? "+" : ""}${topDriver.impact})`
        : "Coverage + SHAP + Rules + Isotonic ML",
      badge: assessment
        ? `${Math.round(assessment.signal_coverage * 100)}% Cov`
        : "PR-AUC 0.81",
      icon: Activity,
      payload: {
        item_type: "METRICS_AND_SHAP",
        item_label: assessment ? `Scoring Metrics (${assessment.transaction_id})` : "WINCH Scoring Metrics",
        badge: assessment ? `${assessment.risk_level}` : "CALIBRATED ML",
        summary: assessment
          ? `Score ${assessment.risk_index}/100 blends deterministic bank policy floors with isotonic calibrated HistGradientBoosting (${assessment.model_version}) and TreeExplainer SHAP attributions.`
          : "WINCH evaluates risk index (0-100), signal coverage (penalizing UNKNOWN/stale signals honestly), and SHAP driver contributions in <50 ms.",
        item_data: {
          risk_index: assessment?.risk_index ?? 0,
          signal_coverage: assessment?.signal_coverage ?? 1,
          model_version: assessment?.model_version ?? "calibrated_hist_gb_isotonic",
          reason_codes: assessment?.reason_codes ?? [],
          missing_or_stale_signals: assessment?.missing_or_stale_signals ?? [],
          feature: topDriver?.feature,
          impact: topDriver?.impact,
          value: topDriver?.value,
        },
      },
    },
    {
      id: "comms",
      title: "Communication & Help",
      metric: "8 Indian Languages",
      subtitle: "Opt-in Voice + 1930 Post-Loss Recovery",
      badge: "GEMMA 4 READY",
      icon: MessageSquareHeart,
      payload: {
        item_type: "COMMUNICATION_AND_AID",
        item_label: "Gemma 4 Multilingual Voice & 1930 Recovery",
        badge: "8 LANGUAGES",
        summary:
          "Warm, human-sounding Gemma 4 assistant asks clear follow-up questions to check whether the user is still on a coercive call or has already lost funds, and provides verified 1930 / cybercrime.gov.in / bank lien-freeze actions.",
        item_data: {
          supported_languages: "EN, HI, TA, TE, KN, ML, MR, BN",
          official_helpline: "1930",
          portal: "https://cybercrime.gov.in",
          active_call_warning: form.call_state === "ACTIVE",
        },
      },
    },
  ];

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#E04F7B] font-semibold">
            Visual Shield Map
          </span>
          <span className="text-xs sakura-muted hidden sm:inline">
            • Tap any tile below to inspect why, metrics, or ask Gemma 4 in voice/text
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenGuardian}
          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#5B28EE] to-[#E04F7B] text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm hover:opacity-95 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Talk to Gemma 4 (8 Languages)
        </button>
      </div>

      {/* 5 Clean Click-to-Inspect Visual Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2.5">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <button
              key={tile.id}
              type="button"
              onClick={() => onInspectItem(tile.payload)}
              className="text-left p-3.5 rounded-2xl sakura-card hover:border-[#5B28EE]/55 transition group cursor-pointer flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold sakura-muted flex items-center gap-1.5">
                  <Icon className="w-3.5 h-3.5 text-[#E04F7B] group-hover:text-[#5B28EE] transition" />
                  {tile.title}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[var(--sakura-subtle)] border border-[var(--sakura-border)] text-[9px] font-mono font-semibold sakura-ink truncate max-w-[105px]">
                  {tile.badge}
                </span>
              </div>
              <div>
                <div className="font-display font-bold text-base sakura-ink truncate">
                  {tile.metric}
                </div>
                <div className="text-[11px] sakura-muted truncate mt-0.5">{tile.subtitle}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Horizontal Clickable Recent Transactions Bar (Zero Extra Scrolling!) */}
      {recentTransactions.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-[10px] font-mono uppercase tracking-wider sakura-muted shrink-0">
            Recent Checks:
          </span>
          {recentTransactions.slice(0, 8).map((txn) => (
            <button
              key={`${txn.transaction_id}-${txn.correlation_id}`}
              type="button"
              onClick={() =>
                onInspectItem({
                  item_type: "TRANSACTION",
                  item_label: txn.transaction_id,
                  badge: `${txn.risk_index} • ${txn.recommendation}`,
                  summary: `Recorded transaction ${txn.transaction_id}: Risk Index ${txn.risk_index}/100 (${txn.risk_level} -> ${txn.recommendation}). Tap Ask Gemma 4 below for a plain-English breakdown.`,
                  item_data: { ...txn } as Record<string, unknown>,
                })
              }
              className={`px-2.5 py-1 rounded-full border text-[10px] font-mono font-semibold shrink-0 flex items-center gap-1.5 cursor-pointer hover:opacity-85 ${getRiskBadgeClasses(
                txn.risk_level
              )}`}
            >
              <span>{txn.transaction_id}</span>
              <span>•</span>
              <span>
                {txn.risk_index} ({txn.recommendation})
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
