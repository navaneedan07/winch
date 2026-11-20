/**
 * Sakura ML Evaluation & Calibration Bench comparing LogReg, tuned HistGB, and isotonically
 * calibrated HistGB across customer-disjoint splits, reliability curves, and dataset provenance.
 */

import { CheckCircle2, Database, ShieldCheck } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CalibrationBin, EvaluationReport, ModelMetric } from "../api";
import { getRiskHexColor } from "../utils/formatters";

export interface EvaluationTabProps {
  readonly evalReport: EvaluationReport | null;
}

interface BenchmarkComparisonDatum {
  readonly metric: string;
  readonly LogReg: number;
  readonly HistGBTuned: number;
  readonly CalibratedHistGB: number;
}

interface ReliabilityCurveDatum {
  readonly predicted: number;
  readonly observed: number;
  readonly ideal: number;
  readonly count: number;
}

function buildBenchmarkComparisonData(
  models: readonly ModelMetric[]
): BenchmarkComparisonDatum[] {
  const m0 = models[0];
  const m1 = models[1] || m0;
  const m2 = models[2] || m1;

  return [
    {
      metric: "PR-AUC",
      LogReg: m0?.pr_auc ?? 0,
      HistGBTuned: m1?.pr_auc ?? 0,
      CalibratedHistGB: m2?.pr_auc ?? 0,
    },
    {
      metric: "ROC-AUC",
      LogReg: m0?.roc_auc ?? 0,
      HistGBTuned: m1?.roc_auc ?? 0,
      CalibratedHistGB: m2?.roc_auc ?? 0,
    },
    {
      metric: "Precision",
      LogReg: m0?.precision ?? 0,
      HistGBTuned: m1?.precision ?? 0,
      CalibratedHistGB: m2?.precision ?? 0,
    },
    {
      metric: "Recall",
      LogReg: m0?.recall ?? 0,
      HistGBTuned: m1?.recall ?? 0,
      CalibratedHistGB: m2?.recall ?? 0,
    },
    {
      metric: "F1 Score",
      LogReg: m0?.f1 ?? 0,
      HistGBTuned: m1?.f1 ?? 0,
      CalibratedHistGB: m2?.f1 ?? 0,
    },
  ];
}

function buildReliabilityCurveData(
  curve: readonly CalibrationBin[] | undefined
): ReliabilityCurveDatum[] {
  return (curve || []).map((bin) => ({
    predicted: Number(bin.mean_predicted.toFixed(3)),
    observed: Number(bin.fraction_positive.toFixed(3)),
    ideal: Number(bin.mean_predicted.toFixed(3)),
    count: bin.count,
  }));
}

function buildProvenanceSummaryCards(evalReport: EvaluationReport): readonly [string, string][] {
  const prov = evalReport.dataset_provenance;
  if (!prov) return [];
  return [
    ["PaySim Open Sample", `${prov.paysim_open_rows} rows`],
    ["scam-ham-india Texts", `${prov.scam_ham_india_rows} rows`],
    ["Contextual Corpus", `${prov.contextual_corpus_rows.toLocaleString()} txns`],
    ["NLP Coercion Val PR-AUC", String(evalReport.scam_text_model?.val_pr_auc ?? "N/A")],
  ];
}

function buildModelMetricGrid(metric: ModelMetric): readonly [string, string | number][] {
  return [
    ["PR-AUC", metric.pr_auc],
    ["ROC-AUC", metric.roc_auc ?? "—"],
    ["F1 Score", metric.f1],
    ["Precision", metric.precision],
    ["Recall", metric.recall],
    ["FPR", metric.false_positive_rate],
    ["Brier", metric.brier_calibration],
    ["ECE", metric.ece ?? "—"],
    ["p95 Latency", `${metric.latency_p95_ms} ms`],
  ];
}

/**
 * Render model evaluation charts, calibration reliability curve, dataset disclosure, and metric cards.
 */
export default function EvaluationTab({ evalReport }: EvaluationTabProps) {
  if (!evalReport) {
    return (
      <main className="p-6 max-w-[1600px] mx-auto">
        <div className="sakura-card rounded-2xl p-6 text-xs sakura-muted">
          Loading evaluation metrics from <code>/api/v1/evaluation</code>...
        </div>
      </main>
    );
  }

  const m2 = evalReport.models[2] || evalReport.models[1] || evalReport.models[0];
  const comparisonData = buildBenchmarkComparisonData(evalReport.models);
  const reliabilityData = buildReliabilityCurveData(evalReport.calibration_curve);
  const provenanceCards = buildProvenanceSummaryCards(evalReport);

  return (
    <main className="p-6 max-w-[1600px] mx-auto space-y-5">
      <div className="sakura-card rounded-2xl p-4 text-xs sakura-ink flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-[#059669] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div>
            <strong>Split Strategy:</strong>{" "}
            <span className="font-mono text-[#5B28EE] font-semibold">
              {evalReport.split_strategy}
            </span>{" "}
            • <strong>Selected Model:</strong>{" "}
            <span className="font-mono text-[#059669] font-semibold">
              {evalReport.selected_model}
            </span>{" "}
            • <strong>Explainer:</strong> {evalReport.explainer_type || "SHAP"}
          </div>
          <p className="sakura-muted">{evalReport.note}</p>
        </div>
      </div>

      {evalReport.dataset_provenance && (
        <div className="sakura-card rounded-2xl p-4 text-xs space-y-2 border-[#5B28EE]/25">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-[#5B28EE] flex items-center gap-2">
              <Database className="w-4 h-4" />
              Dataset Provenance &amp; Empirical Calibration Priors
            </span>
            <span className="font-mono text-[10px] px-2.5 py-0.5 rounded-full sakura-pill sakura-ink font-semibold">
              Prevalence {(evalReport.dataset_provenance.overall_fraud_prevalence * 100).toFixed(2)}%
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            {provenanceCards.map(([label, value]) => (
              <div
                key={label}
                className="bg-[var(--sakura-subtle)]/75 border border-[var(--sakura-border)] rounded-xl p-2.5"
              >
                <div className="text-[10px] sakura-muted uppercase tracking-wider">{label}</div>
                <div className="font-mono tabular-nums text-sm font-bold sakura-ink mt-0.5">
                  {value}
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] sakura-muted">{evalReport.dataset_provenance.disclosure}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 sakura-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold sakura-ink">
                3-Model Classification &amp; Tuning Benchmark
              </h3>
              <p className="text-[11px] sakura-muted">
                8,000 unseen customer txns • PR-AUC measures rare-scam precision cleanly
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full sakura-pill text-[#5B28EE] font-mono text-[10px] font-semibold">
              HELD-OUT TEST
            </span>
          </div>
          <div className="h-60 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(130, 88, 120, 0.14)" />
                <XAxis dataKey="metric" stroke="currentColor" fontSize={11} />
                <YAxis domain={[0, 1]} stroke="currentColor" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFF8FA",
                    borderColor: "rgba(224, 79, 123, 0.3)",
                    borderRadius: "12px",
                    fontSize: "12px",
                    color: "#1E1624",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar dataKey="LogReg" name="LogReg L2 Tuned" fill="#9CA3AF" radius={[4, 4, 0, 0]} />
                <Bar
                  dataKey="HistGBTuned"
                  name="HistGB Tuned"
                  fill={getRiskHexColor("MEDIUM")}
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="CalibratedHistGB"
                  name="Calibrated HistGB (Active)"
                  fill={getRiskHexColor("LOW")}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 sakura-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold sakura-ink">Probability Calibration Curve</h3>
              <p className="text-[11px] sakura-muted">
                ECE ({m2?.ece ?? "N/A"}) measures how honestly scores match true fraud odds
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full badge-low border font-mono text-[10px] font-semibold">
              ISOTONIC VAL
            </span>
          </div>
          <div className="h-60 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={reliabilityData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(130, 88, 120, 0.14)" />
                <XAxis
                  dataKey="predicted"
                  type="number"
                  domain={[0, 1]}
                  stroke="currentColor"
                  fontSize={11}
                />
                <YAxis domain={[0, 1]} stroke="currentColor" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFF8FA",
                    borderColor: "rgba(224, 79, 123, 0.3)",
                    borderRadius: "12px",
                    fontSize: "12px",
                    color: "#1E1624",
                  }}
                />
                <ReferenceLine
                  segment={[
                    { x: 0, y: 0 },
                    { x: 1, y: 1 },
                  ]}
                  stroke="rgba(91, 40, 238, 0.3)"
                  strokeDasharray="4 4"
                />
                <Line
                  type="monotone"
                  dataKey="observed"
                  name="Observed Positive Rate"
                  stroke="#E04F7B"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: "#E04F7B" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {evalReport.models.map((model) => (
          <section key={model.model_name} className="sakura-card rounded-2xl p-5 space-y-3 text-xs">
            <div className="flex justify-between items-center gap-2">
              <h3 className="font-bold text-sm sakura-ink font-mono truncate">
                {model.model_name}
              </h3>
              {model.model_name === evalReport.selected_model && (
                <span className="px-2.5 py-0.5 rounded-full badge-low border flex items-center gap-1 font-semibold shrink-0">
                  <CheckCircle2 className="w-3 h-3" />
                  Active
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {buildModelMetricGrid(model).map(([label, value]) => (
                <div
                  key={label}
                  className="bg-[var(--sakura-subtle)]/75 border border-[var(--sakura-border)] rounded-xl p-2.5"
                >
                  <div className="sakura-muted text-[10px] uppercase tracking-wider">{label}</div>
                  <div className="text-sm font-mono tabular-nums font-bold sakura-ink mt-0.5">
                    {value}
                  </div>
                </div>
              ))}
            </div>

            {model.confusion_matrix && (
              <div className="bg-[var(--sakura-subtle)]/70 border border-[var(--sakura-border)] rounded-xl p-2.5 flex items-center justify-between font-mono tabular-nums text-[11px] sakura-muted">
                <span>TP {model.confusion_matrix.tp}</span>
                <span>FP {model.confusion_matrix.fp}</span>
                <span>TN {model.confusion_matrix.tn}</span>
                <span>FN {model.confusion_matrix.fn}</span>
              </div>
            )}
          </section>
        ))}
      </div>
    </main>
  );
}
