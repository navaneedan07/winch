/**
 * Asynchronous Analyst Copilot panel rendering Gemma 4 summaries, RAG SOP citations,
 * interactive Click-to-Ask Gemma shortcut, outcome feedback controls, and 1930 Evidence Packs.
 */

import { Download, FileCheck2, Info, PhoneCall, RefreshCw, Sparkles } from "lucide-react";
import {
  AlertItem,
  AuthorityReportResponse,
  EvidencePack,
  InspectedContextItem,
  RiskAssessmentResponse,
} from "../api";
import {
  downloadJsonArtifact,
  formatInr,
  formatModelDisplayName,
  getRiskBadgeClasses,
} from "../utils/formatters";

export interface AnalystCopilotProps {
  readonly assessment: RiskAssessmentResponse | null;
  readonly displayedAlert: AlertItem | null;
  readonly showingPriorAlertNotice: boolean;
  readonly onRefresh: () => void;
  readonly onSubmitFeedback: (caseId: string, label: string) => void;
  readonly evidencePack: EvidencePack | null;
  /** Optional prepared 1930 / cybercrime.gov.in customer report pack. */
  readonly authorityReportResult?: AuthorityReportResponse | null;
  /** Optional callback to open Click-to-Ask Voice Gemma 4 directly on an alert or brief. */
  readonly onInspectItem?: (item: InspectedContextItem) => void;
}

/**
 * Render the Sakura-themed Async Gemma 4 Analyst Copilot column.
 */
export default function AnalystCopilot({
  assessment,
  displayedAlert,
  showingPriorAlertNotice,
  onRefresh,
  onSubmitFeedback,
  evidencePack,
  authorityReportResult,
  onInspectItem,
}: AnalystCopilotProps) {
  return (
    <section className="sakura-card rounded-2xl p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-xl bg-[var(--sakura-subtle)] border border-[var(--sakura-border)]">
            <Sparkles className="w-4 h-4 text-[#5B28EE]" />
          </div>
          <div>
            <h2 className="text-sm font-bold sakura-ink tracking-tight">
              3. Async Analyst Copilot
            </h2>
            <p className="text-[11px] sakura-muted">Pub/Sub + Gemma 4 + Playbook RAG</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="p-1.5 rounded-xl sakura-pill sakura-muted hover:sakura-ink cursor-pointer"
          title="Refresh live async feed"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {showingPriorAlertNotice && displayedAlert && (
        <div className="px-3 py-2 rounded-xl badge-low border text-[11px] flex items-start gap-2">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            Current transaction <strong>{assessment?.transaction_id}</strong> scored{" "}
            <strong>{assessment?.risk_level}</strong> (no alert created). Showing latest queued
            alert: <strong>{displayedAlert.case_id}</strong>.
          </span>
        </div>
      )}

      {displayedAlert ? (
        <div className="space-y-3 text-xs">
          <div className="bg-[var(--sakura-subtle)]/75 border border-[var(--sakura-border)] rounded-2xl p-3 space-y-1.5">
            <div className="flex justify-between items-center gap-2">
              <span className="font-mono font-bold sakura-ink truncate">
                {displayedAlert.case_id} • {displayedAlert.transaction_id}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full border text-[10px] font-mono font-semibold shrink-0 ${getRiskBadgeClasses(
                  displayedAlert.risk_level
                )}`}
              >
                {displayedAlert.risk_level} ({displayedAlert.risk_index})
              </span>
            </div>
            {assessment?.caller_assessment && (
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--sakura-border)] text-[11px]">
                <span className="font-semibold sakura-ink flex items-center gap-1">
                  <PhoneCall className="w-3 h-3 text-[#5B28EE]" />
                  {assessment.caller_assessment.label}
                </span>
                <span className="font-mono text-[10px] text-[#E04F7B] font-semibold">
                  {assessment.caller_assessment.confidence}% • {assessment.caller_assessment.call_content}
                </span>
              </div>
            )}
            <div className="text-[11px] sakura-muted flex items-center justify-between gap-2 flex-wrap">
              <span>
                Source: <strong className="text-[#5B28EE]">{displayedAlert.signal_source}</strong> •{" "}
                <span className="font-mono">
                  {displayedAlert.amount != null ? formatInr(displayedAlert.amount) : "—"}
                </span>{" "}
                • <strong className="sakura-ink">{displayedAlert.status}</strong>
              </span>
              {onInspectItem && (
                <button
                  type="button"
                  onClick={() =>
                    onInspectItem({
                      item_type: "ALERT_CASE",
                      item_label: displayedAlert.case_id || displayedAlert.transaction_id,
                      badge: `${displayedAlert.risk_level} (${displayedAlert.risk_index})`,
                      summary:
                        displayedAlert.analyst_brief?.headline ||
                        `Investigate alert case ${displayedAlert.case_id} (${displayedAlert.transaction_id}).`,
                      item_data: {
                        transaction_id: displayedAlert.transaction_id,
                        amount: displayedAlert.amount,
                        risk_index: displayedAlert.risk_index,
                        risk_level: displayedAlert.risk_level,
                        reason_codes: displayedAlert.reason_codes,
                      },
                    })
                  }
                  className="text-[10px] font-semibold text-[#E04F7B] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  Ask Gemma 4
                </button>
              )}
            </div>
          </div>

          {displayedAlert.analyst_brief ? (
            <div className="bg-[var(--sakura-subtle)]/70 border border-[#5B28EE]/25 rounded-2xl p-3 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] gap-2">
                <span className="text-[#5B28EE] font-bold flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#5B28EE]" />
                  Gemma 4 Grounded Brief
                </span>
                <span className="sakura-muted font-mono text-[10px] truncate">
                  {formatModelDisplayName(displayedAlert.analyst_brief.model_used)}
                </span>
              </div>

              <p className="font-bold sakura-ink leading-snug">
                {displayedAlert.analyst_brief.headline}
              </p>

              <ul className="list-disc pl-4 space-y-1 sakura-ink opacity-90">
                {displayedAlert.analyst_brief.summary_bullets?.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>

              <div className="text-[11px] badge-low border rounded-xl p-2">
                <strong>Next Check:</strong>{" "}
                {displayedAlert.analyst_brief.recommended_analyst_check}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {displayedAlert.analyst_brief.retrieved_playbooks?.map((pb) => (
                  <span
                    key={pb.doc_id}
                    className="px-2 py-0.5 rounded-lg sakura-pill text-[#5B28EE] font-mono text-[10px] font-semibold"
                  >
                    SOP: {pb.doc_id}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-4 sakura-card rounded-2xl sakura-muted flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#E04F7B] animate-pulse" />
              Generating async Gemma 4 + RAG brief...
            </div>
          )}

          {displayedAlert.case_id && (
            <div className="bg-[var(--sakura-subtle)]/65 border border-[var(--sakura-border)] rounded-2xl p-3 space-y-2">
              <div className="font-semibold sakura-ink">
                Analyst Outcome Feedback (Isolated Table)
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onSubmitFeedback(displayedAlert.case_id!, "CONFIRMED_SCAM")}
                  className="flex-1 py-2 rounded-xl badge-high border font-semibold transition cursor-pointer hover:opacity-85"
                >
                  Confirmed Scam
                </button>
                <button
                  type="button"
                  onClick={() => onSubmitFeedback(displayedAlert.case_id!, "FALSE_POSITIVE")}
                  className="flex-1 py-2 rounded-xl badge-low border font-semibold transition cursor-pointer hover:opacity-85"
                >
                  False Positive
                </button>
              </div>
            </div>
          )}

          {evidencePack && (
            <div className="sakura-card border-[#5B28EE]/35 rounded-2xl p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-[#5B28EE] text-[11px]">
                  {evidencePack.document_title}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    downloadJsonArtifact(
                      `${evidencePack.case_id}_1930_evidence_pack.json`,
                      evidencePack
                    )
                  }
                  className="px-2 py-1 rounded-lg bg-[#5B28EE]/12 border border-[#5B28EE]/30 text-[#5B28EE] text-[10px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  Download JSON
                </button>
              </div>
              <pre className="text-[10px] sakura-ink overflow-x-auto max-h-40 font-mono">
                {JSON.stringify(evidencePack, null, 2)}
              </pre>
            </div>
          )}

          {authorityReportResult && (
            <div className="sakura-card border-[#5B28EE]/35 rounded-2xl p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#5B28EE] text-[11px] flex items-center gap-1.5">
                  <FileCheck2 className="w-3.5 h-3.5" />
                  1930 Authority Pack ({authorityReportResult.reference})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    downloadJsonArtifact(
                      `${authorityReportResult.reference}_1930_authority_pack.json`,
                      authorityReportResult
                    )
                  }
                  className="px-2 py-1 rounded-lg bg-[#5B28EE]/12 border border-[#5B28EE]/30 text-[#5B28EE] text-[10px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  Download 1930 Pack JSON
                </button>
              </div>
              <p className="text-[10px] sakura-muted">{authorityReportResult.disclaimer}</p>
              {authorityReportResult.pack?.how_to_file && (
                <ol className="list-decimal pl-4 space-y-0.5 text-[11px] sakura-ink">
                  {authorityReportResult.pack.how_to_file.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 min-h-[340px] text-xs sakura-muted p-6 border border-dashed border-[var(--sakura-border-strong)] rounded-2xl flex items-center justify-center text-center bg-[var(--sakura-subtle)]/50">
          No MEDIUM/HIGH alerts yet. Trigger Scenario A or B from the 3D Stage Dock.
        </div>
      )}
    </section>
  );
}
