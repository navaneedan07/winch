/**
 * Synchronous risk scoring telemetry column displaying the RiskGauge, signal coverage meter,
 * explicit UNKNOWN/stale warnings, clickable Reason Codes, and clickable SHAP attribution bars.
 */

import { Activity, Clock, ShieldCheck, Sparkles } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { InspectedContextItem, RiskAssessmentResponse } from "../api";
import { getRiskHexColor } from "../utils/formatters";
import RiskGauge from "./RiskGauge";

export interface SyncTelemetryProps {
  /** Latest synchronous bank assessment, or null before any transaction is scored. */
  readonly assessment: RiskAssessmentResponse | null;
  /** Optional Click-to-Ask callback so any reason code or SHAP driver can be inspected via Gemma 4. */
  readonly onInspectItem?: (item: InspectedContextItem) => void;
}

function formatCoveragePercent(signalCoverage: number): number {
  return Math.max(0, Math.min(100, Math.round(signalCoverage * 100)));
}

function resolveShapDriverColor(impact: number): string {
  return getRiskHexColor(impact >= 0 ? "HIGH" : "LOW");
}

/**
 * Render the real-time synchronous decision telemetry column in Sakura glass styling.
 */
export default function SyncTelemetry({ assessment, onInspectItem }: SyncTelemetryProps) {
  const coveragePct = assessment ? formatCoveragePercent(assessment.signal_coverage) : 0;

  return (
    <section className="sakura-card rounded-2xl p-4 flex flex-col gap-3.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-xl bg-[var(--sakura-subtle)] border border-[var(--sakura-border)]">
            <Activity className="w-4 h-4 text-[#E04F7B]" />
          </div>
          <div>
            <h2 className="text-sm font-bold sakura-ink tracking-tight">
              2. Sync Engine Telemetry
            </h2>
            <p className="text-[11px] sakura-muted">
              Click any Reason or SHAP bar to ask Gemma 4
            </p>
          </div>
        </div>
        {assessment && (
          <span className="px-2.5 py-0.5 rounded-full badge-low border font-mono tabular-nums text-[10px] font-semibold flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {assessment.latency_ms} ms
          </span>
        )}
      </div>

      {!assessment ? (
        <div className="flex-1 min-h-[340px] flex flex-col items-center justify-center text-xs sakura-muted border border-dashed border-[var(--sakura-border-strong)] rounded-2xl p-6 text-center gap-2.5 bg-[var(--sakura-subtle)]/50">
          <ShieldCheck className="w-8 h-8 text-[#E04F7B]" />
          <p className="max-w-xs leading-relaxed">
            Trigger a scenario in the <strong className="sakura-ink">3D Stage Dock</strong> or{" "}
            <strong className="sakura-ink">Phone Simulator</strong> to inspect sub-50ms calibrated
            scoring and SHAP attributions.
          </p>
        </div>
      ) : (
        <div className="space-y-3 text-xs">
          <div className="bg-[var(--sakura-subtle)]/70 border border-[var(--sakura-border)] rounded-2xl py-2 px-3">
            <RiskGauge
              score={assessment.risk_index}
              riskLevel={assessment.risk_level}
              recommendation={assessment.recommendation}
            />
          </div>

          <div className="bg-[var(--sakura-subtle)]/70 border border-[var(--sakura-border)] rounded-2xl p-3 space-y-2">
            <div className="flex justify-between items-center text-[11px]">
              <span className="sakura-muted">
                Authority: <strong className="sakura-ink">{assessment.decision_owner}</strong>
              </span>
              <span className="font-mono tabular-nums text-[#5B28EE] font-semibold">
                Coverage {coveragePct}%
              </span>
            </div>

            <div className="w-full h-1.5 rounded-full bg-black/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#5B28EE] to-[#E04F7B] transition-all duration-500"
                style={{ width: `${coveragePct}%` }}
              />
            </div>

            <div className="text-[11px] sakura-muted font-mono truncate">
              {assessment.transaction_id} • {assessment.model_version}
            </div>

            {assessment.cached_idempotent_replay && (
              <div className="px-2.5 py-1 rounded-lg badge-medium border font-medium text-[11px]">
                Idempotent Replay — Cached Result Returned
              </div>
            )}

            <div className="flex flex-wrap gap-1 pt-0.5">
              {assessment.reason_codes?.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() =>
                    onInspectItem?.({
                      item_type: "REASON_CODE",
                      item_label: code,
                      badge: `${assessment.risk_index} • ${assessment.recommendation}`,
                      summary: `Policy / ML flag ${code} contributed to scoring ${assessment.transaction_id} as ${assessment.risk_level} (${assessment.risk_index}/100).`,
                      item_data: {
                        transaction_id: assessment.transaction_id,
                        reason_codes: [code],
                        risk_index: assessment.risk_index,
                        risk_level: assessment.risk_level,
                        recommendation: assessment.recommendation,
                      },
                    })
                  }
                  className="px-2 py-0.5 rounded-lg sakura-input hover:border-[#5B28EE] font-mono text-[10px] sakura-ink cursor-pointer flex items-center gap-1 transition"
                  title="Tap to ask Gemma 4 what this flag means"
                >
                  <Sparkles className="w-2.5 h-2.5 text-[#E04F7B]" />
                  {code}
                </button>
              ))}
            </div>

            {assessment.missing_or_stale_signals?.length > 0 && (
              <div className="px-2.5 py-1.5 rounded-xl badge-medium border text-[11px]">
                <strong>Explicit Unknown / Stale:</strong>{" "}
                {assessment.missing_or_stale_signals.join(", ")}
              </div>
            )}
          </div>

          <div className="bg-[var(--sakura-subtle)]/70 border border-[var(--sakura-border)] rounded-2xl p-3">
            <div className="flex items-center justify-between mb-2 gap-2">
              <div>
                <span className="font-bold sakura-ink block">
                  Why This Score Happened (SHAP Drivers)
                </span>
                <span className="text-[10px] sakura-muted">
                  Raises risk (+rose) vs lowers risk (-mint) • Tap any driver below
                </span>
              </div>
              <span className="text-[10px] sakura-muted font-mono shrink-0">+risk / -safe</span>
            </div>

            <div className="h-44 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={assessment.shap_drivers}
                  layout="vertical"
                  margin={{ left: 10, right: 16 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(130, 88, 120, 0.14)" />
                  <XAxis type="number" stroke="currentColor" fontSize={10} />
                  <YAxis
                    type="category"
                    dataKey="feature"
                    stroke="currentColor"
                    fontSize={10}
                    width={132}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#FFF8FA",
                      borderColor: "rgba(224, 79, 123, 0.3)",
                      borderRadius: "12px",
                      fontSize: "11px",
                      color: "#1E1624",
                    }}
                  />
                  <Bar
                    dataKey="impact"
                    radius={[0, 4, 4, 0]}
                    onClick={(data) => {
                      const row = data as unknown as {
                        feature?: string;
                        impact?: number;
                        value?: string;
                      };
                      if (row?.feature && onInspectItem) {
                        onInspectItem({
                          item_type: "SHAP_DRIVER",
                          item_label: row.feature,
                          badge: `impact ${row.impact}`,
                          summary: `SHAP feature '${row.feature}' observed value '${row.value}' shifted risk prediction by ${row.impact}.`,
                          item_data: { ...row, transaction_id: assessment.transaction_id },
                        });
                      }
                    }}
                  >
                    {assessment.shap_drivers.map((entry, idx) => (
                      <Cell
                        key={`cell-${idx}`}
                        fill={resolveShapDriverColor(entry.impact)}
                        className="cursor-pointer"
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
