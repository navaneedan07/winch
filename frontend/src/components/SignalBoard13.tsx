/**
 * Interactive 13-Signal Matrix (S01-S13) and combined Kekava + Issuing-Bank
 * Caller Assessment banner rendered cleanly in the Sakura War Room and Analyst Queue.
 */

import { Activity, AlertTriangle, HelpCircle, PhoneCall, ShieldCheck, Sparkles } from "lucide-react";
import {
  CallerAssessment,
  InspectedContextItem,
  SignalBoardItem,
  SignalBoardStatus,
} from "../api";

export interface SignalBoard13Props {
  /** Evaluated 13-signal items (`S01` through `S13`) returned by `/api/v1/risk/score` or `/console/cases`. */
  readonly signalBoard?: SignalBoardItem[];
  /** Combined Kekava + Bank EWS caller verdict (`NO CALL`, `NO SCAM SIGNS`, `SUSPICIOUS CALLER`, `LIKELY SCAMMER`). */
  readonly callerAssessment?: CallerAssessment | null;
  /** Render condensed 2-column cards inside narrow panels such as Case Investigation Detail. */
  readonly compact?: boolean;
  /** Optional click handler to inspect any signal tile and ask Gemma 4. */
  readonly onInspectItem?: (item: InspectedContextItem) => void;
}

function resolveStatusBadgeClass(status: SignalBoardStatus): string {
  if (status === "TRIGGERED") return "badge-high";
  if (status === "UNAVAILABLE") return "badge-medium";
  return "badge-low";
}

function resolveCallerBannerClass(label?: string): string {
  if (label === "LIKELY SCAMMER") return "badge-high";
  if (label === "SUSPICIOUS CALLER") return "badge-medium";
  return "badge-low";
}

/**
 * Render the WINCH 13-Signal Board (S01-S13) with explicit UNAVAILABLE honesty and
 * Kekava + Bank combined caller verdict.
 */
export default function SignalBoard13({
  signalBoard,
  callerAssessment,
  compact = false,
  onInspectItem,
}: SignalBoard13Props) {
  const board = signalBoard || [];
  const triggeredCount = board.filter((item) => item.status === "TRIGGERED").length;
  const clearCount = board.filter((item) => item.status === "CLEAR").length;
  const unavailableCount = board.filter((item) => item.status === "UNAVAILABLE").length;

  return (
    <section
      aria-label="WINCH 13-Signal Board"
      className="sakura-card rounded-2xl p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-xl bg-[var(--sakura-subtle)] border border-[var(--sakura-border)]">
            <Activity className="w-4 h-4 text-[#5B28EE]" />
          </div>
          <div>
            <h3 className="text-sm font-bold sakura-ink tracking-tight">
              13-Signal Provenance Board (S01–S13)
            </h3>
            <p className="text-[11px] sakura-muted">
              Device SDK + Kekava Engine + Server Bank EWS • Unobserved signals stay{" "}
              <code className="font-mono">UNAVAILABLE</code>, never guessed
            </p>
          </div>
        </div>

        {board.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono font-semibold">
            <span className="px-2 py-0.5 rounded-full badge-high border">
              {triggeredCount} TRIGGERED
            </span>
            <span className="px-2 py-0.5 rounded-full badge-low border">
              {clearCount} CLEAR
            </span>
            <span className="px-2 py-0.5 rounded-full badge-medium border">
              {unavailableCount} UNAVAILABLE
            </span>
          </div>
        )}
      </div>

      {callerAssessment && (
        <div
          className={`rounded-2xl border p-3 space-y-1.5 text-xs ${resolveCallerBannerClass(
            callerAssessment.label
          )}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold flex items-center gap-1.5">
              <PhoneCall className="w-4 h-4 shrink-0" />
              Caller Verdict: {callerAssessment.label}
            </span>
            <span className="font-mono text-[11px] font-bold">
              {callerAssessment.confidence}% confidence • Content: {callerAssessment.call_content}
            </span>
          </div>
          {callerAssessment.basis && callerAssessment.basis.length > 0 && (
            <ul className="list-disc pl-4 space-y-0.5 text-[11px] opacity-95">
              {callerAssessment.basis.map((reason, idx) => (
                <li key={idx}>{reason}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {board.length === 0 ? (
        <div className="text-xs sakura-muted p-4 rounded-xl border border-dashed border-[var(--sakura-border-strong)] bg-[var(--sakura-subtle)]/45 text-center">
          Run any scenario or click <strong>Authorize &amp; Score in 3D</strong> to inspect live
          signal provenance across all 13 signals (<code className="font-mono">S01</code>–
          <code className="font-mono">S13</code>).
        </div>
      ) : (
        <div
          className={
            compact
              ? "grid grid-cols-1 sm:grid-cols-2 gap-2"
              : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5"
          }
        >
          {board.map((sig) => {
            const inspectPayload: InspectedContextItem = {
              item_type: "SIGNAL_BOARD_ITEM",
              item_label: `${sig.id} — ${sig.name}`,
              badge: `${sig.status} (${sig.score})`,
              summary: `${sig.name} [${sig.source}] is ${sig.status}: ${sig.evidence}`,
              item_data: {
                ...sig,
                caller_verdict: callerAssessment?.label || "NO CALL",
                caller_confidence: callerAssessment?.confidence ?? 0,
              },
            };

            const cardBody = (
              <>
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-mono font-bold text-[11px] sakura-ink">{sig.id}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full border text-[9px] font-mono font-semibold flex items-center gap-1 ${resolveStatusBadgeClass(
                      sig.status
                    )}`}
                  >
                    {sig.status === "TRIGGERED" && <AlertTriangle className="w-2.5 h-2.5" />}
                    {sig.status === "CLEAR" && <ShieldCheck className="w-2.5 h-2.5" />}
                    {sig.status === "UNAVAILABLE" && <HelpCircle className="w-2.5 h-2.5" />}
                    {sig.status}
                  </span>
                </div>

                <div className="text-xs font-semibold sakura-ink leading-snug">{sig.name}</div>
                <p className="text-[11px] sakura-muted leading-snug flex-1">{sig.evidence}</p>

                <div className="flex items-center justify-between gap-1 pt-1 border-t border-[var(--sakura-border)] text-[10px]">
                  <span className="font-mono text-[#5B28EE] font-semibold truncate">
                    {sig.source}
                  </span>
                  <span className="font-mono sakura-muted shrink-0 flex items-center gap-1">
                    {sig.score > 0 ? `+${sig.score}` : "0"}
                    {onInspectItem && <Sparkles className="w-2.5 h-2.5 text-[#E04F7B]" />}
                  </span>
                </div>
              </>
            );

            if (onInspectItem) {
              return (
                <button
                  key={sig.id}
                  type="button"
                  onClick={() => onInspectItem(inspectPayload)}
                  className="text-left bg-[var(--sakura-subtle)]/70 hover:bg-[var(--sakura-elevated)] border border-[var(--sakura-border)] hover:border-[#5B28EE]/45 rounded-xl p-2.5 flex flex-col gap-1.5 transition cursor-pointer"
                >
                  {cardBody}
                </button>
              );
            }

            return (
              <div
                key={sig.id}
                className="bg-[var(--sakura-subtle)]/70 border border-[var(--sakura-border)] rounded-xl p-2.5 flex flex-col gap-1.5"
              >
                {cardBody}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
