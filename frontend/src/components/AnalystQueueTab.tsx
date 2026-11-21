/**
 * Sakura Analyst Queue view featuring summary KPIs, tier filtering,
 * interactive case inspection, Click-to-Ask Gemma 4 shortcut, SHAP drivers, and feedback buttons.
 */

import { useState } from "react";
import { ExternalLink, FileCheck2, Share2, Sparkles } from "lucide-react";
import {
  AlertItem,
  AnalyticsOverview,
  ConsoleCaseItem,
  getLegacyConsoleUrl,
  InspectedContextItem,
} from "../api";
import { formatInr, getRiskBadgeClasses } from "../utils/formatters";
import SignalBoard13 from "./SignalBoard13";

export interface AnalystQueueTabProps {
  readonly overview: AnalyticsOverview | null;
  readonly alerts: AlertItem[];
  readonly consoleCases?: ConsoleCaseItem[];
  readonly onSubmitFeedback: (caseId: string, label: string) => void;
  readonly onInspectItem?: (item: InspectedContextItem) => void;
}

/**
 * Render the Sakura Analyst Investigation Queue workspace.
 */
export default function AnalystQueueTab({
  overview,
  alerts,
  consoleCases,
  onSubmitFeedback,
  onInspectItem,
}: AnalystQueueTabProps) {
  const [filterLevel, setFilterLevel] = useState<"ALL" | "HIGH" | "MEDIUM">("ALL");
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null);

  const filtered =
    filterLevel === "ALL" ? alerts : alerts.filter((a) => a.risk_level === filterLevel);
  const queueSelectedAlert =
    filtered.find((a) => a.alert_id === selectedAlertId) || filtered[0] || null;
  const matchedConsoleCase = queueSelectedAlert?.case_id
    ? (consoleCases || []).find((c) => c.case_id === queueSelectedAlert.case_id) || null
    : null;

  return (
    <main className="p-6 max-w-[1600px] mx-auto space-y-5">
      {overview && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
          {[
            { label: "Total Evaluated", value: overview.total_evaluated, tone: "sakura-ink" },
            { label: "High Risk", value: overview.high_risk_count, tone: "text-[#E11D48]" },
            { label: "Medium Risk", value: overview.medium_risk_count, tone: "text-[#D97706]" },
            { label: "Low Risk", value: overview.low_risk_count, tone: "text-[#059669]" },
            {
              label: "Analyst Labels",
              value: overview.analyst_labels_collected,
              tone: "text-[#5B28EE]",
            },
          ].map((item) => (
            <div key={item.label} className="sakura-card rounded-2xl p-4">
              <div className="text-[11px] uppercase tracking-wider sakura-muted">
                {item.label}
              </div>
              <div className={`text-3xl font-mono tabular-nums font-bold mt-1 ${item.tone}`}>
                {item.value}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="text-xs sakura-muted">
          Showing <strong className="sakura-ink font-mono">{filtered.length}</strong> queued
          alerts
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={getLegacyConsoleUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-xl sakura-pill text-[11px] font-semibold text-[#5B28EE] flex items-center gap-1.5 hover:border-[#5B28EE]/45"
          >
            Classic Risk Console (/console)
            <ExternalLink className="w-3 h-3" />
          </a>
          <div className="flex items-center gap-1 sakura-pill p-1 rounded-xl">
            {(["ALL", "HIGH", "MEDIUM"] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setFilterLevel(lvl)}
                className={`px-3 py-1 rounded-lg text-[11px] font-mono font-semibold transition cursor-pointer ${
                  filterLevel === lvl
                    ? "bg-gradient-to-r from-[#5B28EE] to-[#E04F7B] text-white"
                    : "sakura-muted hover:sakura-ink"
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 sakura-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--sakura-subtle)] sakura-muted border-b border-[var(--sakura-border)]">
                <tr>
                  <th className="p-3.5 font-semibold">Case / Txn</th>
                  <th className="p-3.5 font-semibold">Source</th>
                  <th className="p-3.5 font-semibold">Amount</th>
                  <th className="p-3.5 font-semibold">Risk</th>
                  <th className="p-3.5 font-semibold">Reason Codes</th>
                  <th className="p-3.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => (
                  <tr
                    key={a.alert_id}
                    onClick={() => setSelectedAlertId(a.alert_id)}
                    className={`border-b border-[var(--sakura-border)] cursor-pointer transition ${
                      queueSelectedAlert?.alert_id === a.alert_id
                        ? "bg-[#5B28EE]/10"
                        : "hover:bg-[var(--sakura-subtle)]/70"
                    }`}
                  >
                    <td className="p-3.5 font-mono">
                      <span className="sakura-ink font-bold">{a.case_id}</span>
                      <div className="text-[10px] sakura-muted">{a.transaction_id}</div>
                    </td>
                    <td className="p-3.5 text-[#5B28EE] font-mono text-[11px] font-semibold">
                      {a.signal_source}
                    </td>
                    <td className="p-3.5 font-mono tabular-nums sakura-ink">
                      {a.amount != null ? formatInr(a.amount) : "—"}
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-mono font-semibold ${getRiskBadgeClasses(
                          a.risk_level
                        )}`}
                      >
                        {a.risk_level} ({a.risk_index})
                      </span>
                    </td>
                    <td className="p-3.5 font-mono text-[10px] sakura-muted max-w-[220px] truncate">
                      {a.reason_codes?.join(", ")}
                    </td>
                    <td className="p-3.5 font-mono text-[11px] sakura-muted">{a.status}</td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-8 text-center sakura-muted">
                      No matching alerts yet. Trigger Scenario A or B in the Live War Room.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <section className="lg:col-span-5 sakura-card rounded-2xl p-4 text-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#5B28EE]">Case Investigation Detail</h3>
            {queueSelectedAlert && onInspectItem && (
              <button
                type="button"
                onClick={() =>
                  onInspectItem({
                    item_type: "ALERT_CASE",
                    item_label: queueSelectedAlert.case_id || queueSelectedAlert.transaction_id,
                    badge: `${queueSelectedAlert.risk_level} (${queueSelectedAlert.risk_index})`,
                    summary:
                      queueSelectedAlert.analyst_brief?.headline ||
                      `Investigate ${queueSelectedAlert.transaction_id}.`,
                    item_data: {
                      transaction_id: queueSelectedAlert.transaction_id,
                      amount: queueSelectedAlert.amount,
                      risk_index: queueSelectedAlert.risk_index,
                      risk_level: queueSelectedAlert.risk_level,
                      reason_codes: queueSelectedAlert.reason_codes,
                    },
                  })
                }
                className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-[#5B28EE] to-[#E04F7B] text-white text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                Ask Gemma 4
              </button>
            )}
          </div>

          {queueSelectedAlert ? (
            <>
              <div className="bg-[var(--sakura-subtle)]/75 border border-[var(--sakura-border)] rounded-xl p-3 space-y-1">
                <div className="font-mono font-bold sakura-ink">
                  {queueSelectedAlert.case_id} • {queueSelectedAlert.status}
                </div>
                <div className="sakura-muted font-mono text-[11px]">
                  Txn {queueSelectedAlert.transaction_id} •{" "}
                  {queueSelectedAlert.amount != null
                    ? formatInr(queueSelectedAlert.amount)
                    : "—"}
                </div>
              </div>

              {queueSelectedAlert.analyst_brief && (
                <div className="bg-[var(--sakura-subtle)]/75 border border-[#5B28EE]/25 rounded-xl p-3 space-y-2">
                  <div className="font-bold sakura-ink">
                    {queueSelectedAlert.analyst_brief.headline}
                  </div>
                  <ul className="list-disc pl-4 space-y-1 sakura-ink opacity-90">
                    {queueSelectedAlert.analyst_brief.summary_bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                  <div className="text-[11px] badge-low border rounded-lg p-2">
                    <strong>Check:</strong>{" "}
                    {queueSelectedAlert.analyst_brief.recommended_analyst_check}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {queueSelectedAlert.analyst_brief.retrieved_playbooks?.map((pb) => (
                      <span
                        key={pb.doc_id}
                        className="px-2 py-0.5 rounded sakura-pill text-[#5B28EE] font-mono text-[10px] font-semibold"
                      >
                        SOP: {pb.doc_id}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {queueSelectedAlert.shap_drivers && queueSelectedAlert.shap_drivers.length > 0 && (
                <div className="bg-[var(--sakura-subtle)]/75 border border-[var(--sakura-border)] rounded-xl p-3 space-y-1.5">
                  <div className="font-bold sakura-ink">Top SHAP Drivers</div>
                  {queueSelectedAlert.shap_drivers.map((d) => (
                    <div
                      key={d.feature}
                      className="flex justify-between font-mono tabular-nums text-[11px]"
                    >
                      <span className="sakura-ink">
                        {d.feature} ({d.value})
                      </span>
                      <span className={d.impact >= 0 ? "text-[#E11D48] font-bold" : "text-[#059669] font-bold"}>
                        {d.impact}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {matchedConsoleCase &&
                (matchedConsoleCase.customer_reports.length > 0 ||
                  matchedConsoleCase.authority_report ||
                  matchedConsoleCase.protective_actions.length > 0) && (
                  <div className="bg-[var(--sakura-subtle)]/75 border border-[#5B28EE]/25 rounded-xl p-3 space-y-2">
                    <div className="font-bold text-[#5B28EE]">
                      Customer Consents, 1930 Packs &amp; Actions
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                      {matchedConsoleCase.customer_reports.map((rep) => (
                        <span
                          key={rep.id}
                          className="px-2 py-0.5 rounded-full badge-low border flex items-center gap-1"
                        >
                          <Share2 className="w-2.5 h-2.5" />
                          Consented Report #{rep.id} ({rep.at_ist} IST)
                        </span>
                      ))}
                      {matchedConsoleCase.authority_report && (
                        <span className="px-2 py-0.5 rounded-full bg-[#5B28EE]/12 border border-[#5B28EE]/35 text-[#5B28EE] font-semibold flex items-center gap-1">
                          <FileCheck2 className="w-2.5 h-2.5" />
                          1930 Pack: {matchedConsoleCase.authority_report.reference}
                        </span>
                      )}
                      {matchedConsoleCase.protective_actions.map((act, idx) => (
                        <span
                          key={`${act.action}-${idx}`}
                          className="px-2 py-0.5 rounded-full badge-medium border"
                        >
                          {act.action} ({act.at_ist} IST)
                        </span>
                      ))}
                    </div>
                  </div>
                )}

              {matchedConsoleCase && matchedConsoleCase.signal_board.length > 0 && (
                <SignalBoard13
                  signalBoard={matchedConsoleCase.signal_board}
                  callerAssessment={matchedConsoleCase.caller_assessment}
                  compact
                  onInspectItem={onInspectItem}
                />
              )}

              {queueSelectedAlert.case_id && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onSubmitFeedback(queueSelectedAlert.case_id!, "CONFIRMED_SCAM")}
                    className="flex-1 py-2 rounded-xl badge-high border font-semibold cursor-pointer"
                  >
                    Confirmed Scam
                  </button>
                  <button
                    type="button"
                    onClick={() => onSubmitFeedback(queueSelectedAlert.case_id!, "FALSE_POSITIVE")}
                    className="flex-1 py-2 rounded-xl badge-low border font-semibold cursor-pointer"
                  >
                    False Positive
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="sakura-muted">Select an alert row to inspect case details.</div>
          )}
        </section>
      </div>
    </main>
  );
}
