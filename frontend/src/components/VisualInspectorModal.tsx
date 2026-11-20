/**
 * Sakura Click-to-Ask Pop-Up Modal explaining any clicked transaction, beneficiary,
 * device signal, reason code, or SHAP metric visually, with 1-click Gemma 4 deep-dive.
 */

import { MessageCircleQuestion, ShieldCheck, Sparkles, X } from "lucide-react";
import { InspectedContextItem } from "../api";

export interface VisualInspectorModalProps {
  /** Currently selected visual item to inspect, or null when closed. */
  readonly item: InspectedContextItem | null;
  /** Dismiss the pop-up inspector. */
  readonly onClose: () => void;
  /** Hand off the inspected item & question directly to the Voice/Text Gemma 4 Guardian drawer. */
  readonly onAskGemma: (item: InspectedContextItem, question: string) => void;
}

const SUGGESTED_QUESTIONS: readonly string[] = [
  "What is this about and why was it scored this way?",
  "Is this a scam or can I safely continue?",
  "If money already left, whom should I contact right now?",
];

/**
 * Render an uncluttered pop-up inspection card turning raw fraud telemetry into plain language.
 */
export default function VisualInspectorModal({
  item,
  onClose,
  onAskGemma,
}: VisualInspectorModalProps) {
  if (!item) return null;

  const entries = Object.entries(item.item_data || {}).filter(
    ([key, val]) => val !== null && val !== undefined && key !== "shap_drivers"
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Inspect ${item.item_label}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4"
    >
      <div className="sakura-card-elevated rounded-3xl w-full max-w-lg p-5 space-y-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-[#5B28EE]/12 border border-[#5B28EE]/25 text-[10px] font-mono font-semibold text-[#5B28EE]">
                {item.item_type}
              </span>
              {item.badge && (
                <span className="px-2.5 py-0.5 rounded-full badge-medium border text-[10px] font-mono font-semibold">
                  {item.badge}
                </span>
              )}
            </div>
            <h3 className="font-display text-xl font-bold sakura-ink">{item.item_label}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector pop-up"
            className="p-2 rounded-xl sakura-pill sakura-muted hover:sakura-ink cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs sm:text-sm sakura-ink leading-relaxed p-3.5 rounded-2xl bg-[var(--sakura-subtle)] border border-[var(--sakura-border)]">
          {item.summary}
        </p>

        {/* Clean Key-Value Visual Snapshot */}
        {entries.length > 0 && (
          <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
            {entries.slice(0, 8).map(([key, value]) => (
              <div
                key={key}
                className="p-2.5 rounded-xl sakura-card border text-[11px] flex flex-col gap-0.5"
              >
                <span className="text-[10px] font-mono uppercase sakura-muted truncate">{key}</span>
                <span className="font-mono font-semibold sakura-ink truncate">
                  {Array.isArray(value) ? value.join(", ") || "None" : String(value)}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Quick Questions Hand-off to Gemma 4 */}
        <div className="space-y-2 pt-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#E04F7B] font-semibold flex items-center gap-1.5">
            <MessageCircleQuestion className="w-3.5 h-3.5" />
            Tap to Ask Gemma 4 Guardian (Text + Voice • 8 Languages)
          </div>
          <div className="flex flex-col gap-1.5">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onAskGemma(item, q)}
                className="text-left px-3 py-2 rounded-xl sakura-card hover:border-[#5B28EE] text-xs font-medium sakura-ink flex items-center justify-between gap-2 cursor-pointer transition"
              >
                <span>{q}</span>
                <Sparkles className="w-3.5 h-3.5 text-[#5B28EE] shrink-0" />
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--sakura-border)]">
          <span className="text-[10px] sakura-muted flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#059669]" />
            Grounded only in observed session &amp; SOP facts
          </span>
          <button
            type="button"
            onClick={() =>
              onAskGemma(
                item,
                `Explain ${item.item_label} (${item.item_type}) clearly and tell me what to do next.`
              )
            }
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#5B28EE] to-[#E04F7B] text-white text-xs font-semibold flex items-center gap-1.5 shadow-md cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Ask Gemma 4 Now
          </button>
        </div>
      </div>
    </div>
  );
}
