/**
 * Compact 3-step Buildathon walkthrough strip rendered in unified Sakura glass styling
 * so jurors can verify intervention, same-call clearance, and multilingual recovery quickly.
 */

import { CheckCircle2, Play, ShieldAlert, X } from "lucide-react";

export interface GuidedDemoBarProps {
  /** Active scenario preset identifier. */
  readonly selectedPreset: string;
  /** Whether customer triage/recovery is active. */
  readonly triageActive: boolean;
  /** Step 1: trigger Digital Arrest coercion (HIGH / INTERVENE). */
  readonly onTriggerScenarioA: () => void;
  /** Step 2: trigger INR 500 known payee on the same call (LOW / ALLOW). */
  readonly onTriggerSameCall: () => void;
  /** Step 3: jump to Tamil / pan-India safety guide. */
  readonly onJumpToTamilGuide: () => void;
  /** Hide the guided walkthrough bar. */
  readonly onDismiss: () => void;
}

/**
 * Render an interactive 3-step stage walkthrough ribbon above the Sakura console workbench.
 */
export default function GuidedDemoBar({
  selectedPreset,
  triageActive,
  onTriggerScenarioA,
  onTriggerSameCall,
  onJumpToTamilGuide,
  onDismiss,
}: GuidedDemoBarProps) {
  return (
    <div className="sakura-card rounded-2xl px-3.5 py-2 flex flex-wrap md:flex-nowrap items-center justify-between gap-2.5">
      <div className="flex items-center gap-2 text-xs shrink-0">
        <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#5B28EE]/15 to-[#E04F7B]/15 border border-[#5B28EE]/25 text-[#5B28EE] font-mono text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap">
          30s Tour
        </span>
        <span className="hidden xl:inline sakura-muted text-[11px] whitespace-nowrap">
          Test left to right:
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 flex-1">
        <button
          type="button"
          onClick={onTriggerScenarioA}
          className={`px-2.5 py-1 rounded-xl border text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            selectedPreset === "A"
              ? "badge-high"
              : "sakura-input hover:border-[#E04F7B]"
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5 text-[#E11D48]" />
          <span>1. Digital Arrest (₹45k)</span>
        </button>

        <button
          type="button"
          onClick={onTriggerSameCall}
          className={`px-2.5 py-1 rounded-xl border text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            selectedPreset === "D_CALL"
              ? "badge-low"
              : "sakura-input hover:border-[#059669]"
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" />
          <span>2. Same-Call ₹500 Allow</span>
        </button>

        <button
          type="button"
          onClick={onJumpToTamilGuide}
          className={`px-2.5 py-1 rounded-xl border text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            triageActive
              ? "bg-[#5B28EE]/15 border-[#5B28EE]/40 text-[#5B28EE]"
              : "sakura-input hover:border-[#5B28EE]"
          }`}
        >
          <Play className="w-3 h-3 text-[#E04F7B]" />
          <span>3. Tamil &amp; 1930 Guide</span>
        </button>
      </div>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Hide walkthrough guide"
        className="p-1 rounded-lg sakura-muted hover:sakura-ink cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
