/**
 * Sakura role-gated BANK_ADMIN control plane for toggling Shadow Mode, calibrating
 * WARN/INTERVENE cutoffs, inspecting immutable audit logs, and checking GCP / APK readiness.
 */

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Cloud,
  Download,
  ExternalLink,
  RefreshCw,
  ScrollText,
  Shield,
  Sliders,
  Users,
} from "lucide-react";
import {
  ApkMetadata,
  AuditLogItem,
  BankPolicyConfig,
  getApkDownloadUrl,
  getLegacyConsoleUrl,
  UserProfile,
} from "../api";

export interface BankAdminTabProps {
  readonly policy: BankPolicyConfig | null;
  readonly auditLogs: readonly AuditLogItem[];
  readonly adminUsers: readonly UserProfile[];
  readonly apkMeta: ApkMetadata | null;
  readonly onSavePolicy: (patch: {
    shadow_mode_enabled: boolean;
    warn_threshold: number;
    intervene_threshold: number;
  }) => Promise<boolean>;
  readonly onRefresh: () => void;
}

function formatAuditTimestamp(value: string): string {
  try {
    return new Date(value).toISOString().replace("T", " ").slice(0, 19);
  } catch {
    return value;
  }
}

/**
 * Render the Sakura Bank Policy Administrator & GCP Compliance workspace.
 */
export default function BankAdminTab({
  policy,
  auditLogs,
  adminUsers,
  apkMeta,
  onSavePolicy,
  onRefresh,
}: BankAdminTabProps) {
  const [shadowMode, setShadowMode] = useState<boolean>(policy?.shadow_mode_enabled ?? false);
  const [warnCutoff, setWarnCutoff] = useState<number>(policy?.warn_threshold ?? 45);
  const [interveneCutoff, setInterveneCutoff] = useState<number>(
    policy?.intervene_threshold ?? 75
  );
  const [saving, setSaving] = useState<boolean>(false);

  useEffect(() => {
    if (policy) {
      setShadowMode(policy.shadow_mode_enabled);
      setWarnCutoff(policy.warn_threshold);
      setInterveneCutoff(policy.intervene_threshold);
    }
  }, [policy]);

  const handleWarnChange = (nextWarn: number) => {
    setWarnCutoff(nextWarn);
    if (nextWarn >= interveneCutoff) {
      setInterveneCutoff(Math.min(95, nextWarn + 10));
    }
  };

  const handleInterveneChange = (nextIntervene: number) => {
    setInterveneCutoff(nextIntervene);
    if (nextIntervene <= warnCutoff) {
      setWarnCutoff(Math.max(25, nextIntervene - 10));
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSavePolicy({
        shadow_mode_enabled: shadowMode,
        warn_threshold: warnCutoff,
        intervene_threshold: interveneCutoff,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="p-6 max-w-[1600px] mx-auto space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 sakura-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-[var(--sakura-subtle)] border border-[var(--sakura-border)]">
                <Sliders className="w-4 h-4 text-[#5B28EE]" />
              </div>
              <div>
                <h2 className="text-sm font-bold sakura-ink">
                  Issuing Bank Policy &amp; Shadow Mode Control
                </h2>
                <p className="text-[11px] sakura-muted">
                  Decision Owner: <strong className="sakura-ink">ISSUING_BANK</strong> • Last
                  updated by <span className="font-mono">{policy?.updated_by ?? "system"}</span>
                </p>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full border text-[10px] font-mono font-semibold ${
                shadowMode ? "badge-medium" : "badge-low"
              }`}
            >
              {shadowMode ? "SHADOW PILOT ACTIVE" : "ACTIVE INTERVENTION"}
            </span>
          </div>

          <label className="flex items-start justify-between gap-4 p-4 rounded-2xl bg-[var(--sakura-subtle)]/75 border border-[var(--sakura-border)] cursor-pointer">
            <div className="space-y-1">
              <div className="text-xs font-bold sakura-ink">
                Silent Shadow Mode (Zero Customer Friction Pilot)
              </div>
              <p className="text-[11px] sakura-muted leading-relaxed">
                When enabled, WINCH still runs calibrated scoring, SHAP attribution, and opens
                Analyst Queue cases with Gemma 4 briefs, while returning{" "}
                <code className="text-[#5B28EE] font-semibold">recommendation = ALLOW</code> to the
                customer app.
              </p>
            </div>
            <input
              type="checkbox"
              checked={shadowMode}
              onChange={(e) => setShadowMode(e.target.checked)}
              className="mt-1 h-5 w-5 accent-[#5B28EE] cursor-pointer shrink-0"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-2xl bg-[var(--sakura-subtle)]/70 border border-[var(--sakura-border)] space-y-2">
              <div className="flex justify-between text-xs">
                <span className="sakura-muted">WARN Cutoff (MEDIUM)</span>
                <span className="font-mono font-bold text-[#D97706]">{warnCutoff}</span>
              </div>
              <input
                type="range"
                min={25}
                max={75}
                value={warnCutoff}
                onChange={(e) => handleWarnChange(Number(e.target.value))}
                className="w-full accent-[#D97706]"
              />
              <div className="text-[10px] sakura-muted">
                Scores &ge; {warnCutoff} trigger verification warnings &amp; analyst queue alerts.
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[var(--sakura-subtle)]/70 border border-[var(--sakura-border)] space-y-2">
              <div className="flex justify-between text-xs">
                <span className="sakura-muted">INTERVENE Cutoff (HIGH)</span>
                <span className="font-mono font-bold text-[#E11D48]">{interveneCutoff}</span>
              </div>
              <input
                type="range"
                min={55}
                max={95}
                value={interveneCutoff}
                onChange={(e) => handleInterveneChange(Number(e.target.value))}
                className="w-full accent-[#E11D48]"
              />
              <div className="text-[10px] sakura-muted">
                Scores &ge; {interveneCutoff} recommend cooling-off hold by the issuing bank.
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={onRefresh}
              className="px-3.5 py-2 rounded-xl sakura-pill text-xs sakura-ink flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh Console
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#5B28EE] to-[#E04F7B] text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-md"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {saving ? "Persisting Policy..." : "Save Issuing Bank Policy"}
            </button>
          </div>
        </section>

        <section className="lg:col-span-5 sakura-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[var(--sakura-subtle)] border border-[var(--sakura-border)]">
              <Cloud className="w-4 h-4 text-[#E04F7B]" />
            </div>
            <div>
              <h2 className="text-sm font-bold sakura-ink">
                Google Cloud Sovereign Migration &amp; APK Status
              </h2>
              <p className="text-[11px] sakura-muted">
                RBI India Data Localization • asia-south1 (Mumbai) / asia-south2 (Delhi)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            {[
              ["Cloud Run Target", "asia-south1 (Mumbai)"],
              ["Database Ready", "SQLite -> Cloud SQL PG 16"],
              ["AI Endpoint", "Vertex AI Gemma 4 MaaS"],
              ["Event Bus", "Cloud Pub/Sub (Async)"],
            ].map(([label, val]) => (
              <div
                key={label}
                className="bg-[var(--sakura-subtle)]/75 border border-[var(--sakura-border)] rounded-xl p-2.5"
              >
                <div className="text-[10px] sakura-muted uppercase tracking-wider">{label}</div>
                <div className="font-mono text-[11px] sakura-ink font-semibold mt-0.5">{val}</div>
              </div>
            ))}
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--sakura-subtle)]/75 border border-[#5B28EE]/25 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#5B28EE] flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" />
                Android Companion PoC APK
              </span>
              <span className="font-mono text-[10px] text-[#059669] font-semibold">
                {apkMeta?.available ? `${apkMeta.size_mb} MB Ready` : "Static Bundle"}
              </span>
            </div>
            <div className="font-mono text-[10px] sakura-muted truncate">
              SHA-256: {apkMeta?.sha256 ?? "served from /downloads/winch-companion-poc.apk"}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={apkMeta?.available ? getApkDownloadUrl() : "/downloads/winch-companion-poc.apk"}
                download="winch-demobank-poc.apk"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#5B28EE] text-white text-[11px] font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                Download Updated Android APK
              </a>
              <a
                href={getLegacyConsoleUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl sakura-pill text-[11px] font-semibold text-[#5B28EE]"
              >
                Open Classic Risk Console (/console)
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 sakura-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#E04F7B]" />
            <h3 className="text-sm font-bold sakura-ink">
              Authenticated Console Directory ({adminUsers.length})
            </h3>
          </div>
          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1 text-xs">
            {adminUsers.map((usr) => (
              <div
                key={usr.user_id}
                className="bg-[var(--sakura-subtle)]/75 border border-[var(--sakura-border)] rounded-xl p-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-semibold sakura-ink truncate">{usr.full_name}</div>
                  <div className="font-mono text-[11px] sakura-muted truncate">
                    {usr.email} • {usr.organization}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full sakura-pill text-[#5B28EE] font-mono text-[10px] font-semibold shrink-0">
                  {usr.role}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-7 sakura-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ScrollText className="w-4 h-4 text-[#5B28EE]" />
            <h3 className="text-sm font-bold sakura-ink">
              Immutable Audit Trail ({auditLogs.length} recent events)
            </h3>
          </div>
          <div className="max-h-[340px] overflow-y-auto border border-[var(--sakura-border)] rounded-xl bg-[var(--sakura-subtle)]/55">
            <table className="w-full text-left text-[11px] font-mono">
              <thead className="sticky top-0 bg-[var(--sakura-elevated)] border-b border-[var(--sakura-border)] sakura-muted">
                <tr>
                  <th className="py-2 px-3">Timestamp (UTC)</th>
                  <th className="py-2 px-3">Actor</th>
                  <th className="py-2 px-3">Action</th>
                  <th className="py-2 px-3">Resource</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--sakura-border)] sakura-ink">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[var(--sakura-subtle)]">
                    <td className="py-1.5 px-3 sakura-muted whitespace-nowrap">
                      {formatAuditTimestamp(log.created_at_utc)}
                    </td>
                    <td className="py-1.5 px-3 text-[#5B28EE] font-semibold truncate max-w-[140px]">
                      {log.actor}
                    </td>
                    <td className="py-1.5 px-3">{log.action}</td>
                    <td className="py-1.5 px-3 sakura-muted truncate max-w-[180px]">
                      {log.resource}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
