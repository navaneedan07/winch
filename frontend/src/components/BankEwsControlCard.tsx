/**
 * Interactive Server-Side Bank Early Warning System (EWS) simulator panel.
 * Demonstrates that device binding age (S08), recent SIM swaps (S13), and recent
 * limit resets (S09) are enforced server-side (`apply_ews`) and cannot be forged by the app.
 */

import { Lock, RefreshCw, ShieldAlert, Smartphone, Zap } from "lucide-react";
import { EwsFacts } from "../api";

export interface BankEwsControlCardProps {
  /** Active customer ID whose bank-side EWS facts are queried and mutated. */
  readonly customerId: string;
  /** Current bank-side EWS facts returned by `/api/v1/ews/{customerId}`. */
  readonly facts: EwsFacts | null;
  /** True while EWS read/write request is running. */
  readonly loading: boolean;
  /** True while synchronous risk scoring is in flight. */
  readonly scoring: boolean;
  /** Apply partial bank-side EWS overrides via `PUT /api/v1/ews/{customerId}`. */
  readonly onUpdateFacts: (patch: Partial<EwsFacts>) => void;
  /** Reset bank EWS facts back to clean defaults via `DELETE /api/v1/ews/{customerId}`. */
  readonly onResetFacts: () => void;
  /** Re-score the active scenario immediately using the updated server-side Bank EWS facts. */
  readonly onRescoreNow: () => void;
}

/**
 * Render server-side Bank EWS quick toggles for anti-forgery & account-takeover testing.
 */
export default function BankEwsControlCard({
  customerId,
  facts,
  loading,
  scoring,
  onUpdateFacts,
  onResetFacts,
  onRescoreNow,
}: BankEwsControlCardProps) {
  const newDevice = Boolean(facts && facts.device_binding_age_hours < 24);
  const simSwap = Boolean(facts && facts.sim_change_hours_ago !== null && facts.sim_change_hours_ago < 72);
  const limitChanged = Boolean(facts?.recent_limit_change);

  return (
    <section
      aria-label="Bank Early Warning System Controls"
      className="sakura-card rounded-2xl p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-xl bg-[var(--sakura-subtle)] border border-[var(--sakura-border)]">
            <Lock className="w-4 h-4 text-[#E04F7B]" />
          </div>
          <div>
            <h3 className="text-sm font-bold sakura-ink tracking-tight flex items-center gap-2">
              Bank Early Warning System (EWS) Feed
              <span className="px-2 py-0.5 rounded-full sakura-pill text-[10px] font-mono text-[#5B28EE] font-semibold">
                {customerId}
              </span>
            </h3>
            <p className="text-[11px] sakura-muted">
              Applied server-side by <code className="font-mono">apply_ews()</code> so compromised apps
              cannot forge <code className="font-mono">S08</code>,{" "}
              <code className="font-mono">S09</code>, or <code className="font-mono">S13</code>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={loading}
            onClick={() => onResetFacts()}
            className="px-2.5 py-1.5 rounded-xl sakura-pill text-[11px] font-semibold sakura-ink hover:border-[#059669]/45 cursor-pointer disabled:opacity-60 flex items-center gap-1"
          >
            <RefreshCw className="w-3 h-3 text-[#059669]" />
            Reset Clean
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => onUpdateFacts({ device_binding_age_hours: 3 })}
            className="px-2.5 py-1.5 rounded-xl sakura-card text-[11px] font-semibold sakura-ink hover:border-[#D97706]/50 cursor-pointer disabled:opacity-60 flex items-center gap-1"
          >
            <Smartphone className="w-3 h-3 text-[#D97706]" />
            New Device 3h (S08)
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => onUpdateFacts({ sim_change_hours_ago: 10 })}
            className="px-2.5 py-1.5 rounded-xl sakura-card text-[11px] font-semibold sakura-ink hover:border-[#E11D48]/50 cursor-pointer disabled:opacity-60 flex items-center gap-1"
          >
            <ShieldAlert className="w-3 h-3 text-[#E11D48]" />
            SIM Swap 10h (S13)
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => onUpdateFacts({ recent_limit_change: true })}
            className="px-2.5 py-1.5 rounded-xl sakura-card text-[11px] font-semibold sakura-ink hover:border-[#E11D48]/50 cursor-pointer disabled:opacity-60"
          >
            Limit Raised (S09)
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() =>
              onUpdateFacts({
                device_binding_age_hours: 2,
                sim_change_hours_ago: 8,
                recent_limit_change: true,
              })
            }
            className="px-2.5 py-1.5 rounded-xl badge-high border text-[11px] font-semibold cursor-pointer disabled:opacity-60"
          >
            Full Takeover (S08+S13+S09)
          </button>
          <button
            type="button"
            disabled={scoring || loading}
            onClick={onRescoreNow}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#5B28EE] to-[#E04F7B] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60 flex items-center gap-1 shadow-sm"
          >
            <Zap className="w-3 h-3" />
            {scoring ? "Scoring..." : "Re-Score With Live Bank EWS"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
        <div className="bg-[var(--sakura-subtle)]/75 border border-[var(--sakura-border)] rounded-xl px-3 py-2 flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-mono sakura-muted">S08 • DEVICE BINDING</div>
            <div className="font-semibold sakura-ink">
              {facts
                ? facts.device_binding_age_hours < 24
                  ? `${facts.device_binding_age_hours}h ago`
                  : `${Math.floor(facts.device_binding_age_hours / 24)} days ago`
                : "400 days ago (default)"}
            </div>
          </div>
          <span
            className={`px-2 py-0.5 rounded-full border text-[10px] font-mono font-semibold ${
              newDevice ? "badge-high" : "badge-low"
            }`}
          >
            {newDevice ? "NEW DEVICE" : "TRUSTED"}
          </span>
        </div>

        <div className="bg-[var(--sakura-subtle)]/75 border border-[var(--sakura-border)] rounded-xl px-3 py-2 flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-mono sakura-muted">S13 • SIM SWAP STATUS</div>
            <div className="font-semibold sakura-ink">
              {facts?.sim_change_hours_ago != null
                ? `${facts.sim_change_hours_ago}h ago`
                : "No recent SIM swap"}
            </div>
          </div>
          <span
            className={`px-2 py-0.5 rounded-full border text-[10px] font-mono font-semibold ${
              simSwap ? "badge-high" : "badge-low"
            }`}
          >
            {simSwap ? "SIM PORTED" : "CLEAR"}
          </span>
        </div>

        <div className="bg-[var(--sakura-subtle)]/75 border border-[var(--sakura-border)] rounded-xl px-3 py-2 flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-mono sakura-muted">S09 • LIMIT / SECURITY</div>
            <div className="font-semibold sakura-ink">
              {limitChanged ? "Recent limit or security reset" : "Normal account limits"}
            </div>
          </div>
          <span
            className={`px-2 py-0.5 rounded-full border text-[10px] font-mono font-semibold ${
              limitChanged ? "badge-high" : "badge-low"
            }`}
          >
            {limitChanged ? "CHANGED" : "NORMAL"}
          </span>
        </div>
      </div>
    </section>
  );
}
