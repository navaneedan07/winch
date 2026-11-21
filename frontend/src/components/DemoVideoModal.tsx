/**
 * Accessible dark-violet product & prototype video modal supporting both the
 * real-handset ₹48,000 fraud hold video (QqWM54JwqWI) and the WINCH product overview.
 */

import { useEffect } from "react";
import { ArrowRight, ExternalLink, PlayCircle, ShieldCheck, X } from "lucide-react";
import { SITE_CONFIG } from "../config/site";

export interface DemoVideoModalProps {
  /** Whether the video dialog is visible. */
  readonly open: boolean;
  /** Which video card opened the dialog: live working prototype or executive product overview. */
  readonly mode?: "demo" | "overview";
  /** Optional handler to switch between overview and prototype demo views inside the modal. */
  readonly onChangeMode?: (nextMode: "demo" | "overview") => void;
  /** Callback invoked when closing the modal. */
  readonly onClose: () => void;
  /** Optional shortcut CTA to jump straight into the live interactive Sakura Console. */
  readonly onTryLiveDemo?: () => void;
}

/**
 * Render the interactive WINCH video modal styled seamlessly with the dark-violet hero aesthetic.
 */
export default function DemoVideoModal({
  open,
  mode = "demo",
  onChangeMode,
  onClose,
  onTryLiveDemo,
}: DemoVideoModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const hasOverviewVideo = Boolean(SITE_CONFIG.explainerEmbedUrl);
  const showIframe = mode === "demo" || hasOverviewVideo;
  const activeEmbedUrl =
    mode === "overview" && hasOverviewVideo
      ? SITE_CONFIG.explainerEmbedUrl
      : SITE_CONFIG.liveDemoEmbedUrl;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#080414]/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="winch-demo-video-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-3xl rounded-3xl bg-[#130C29] border border-[#8B5CF6]/35 shadow-[0_32px_90px_-15px_rgba(91,40,238,0.55)] overflow-hidden text-white">
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 bg-[#191036]">
          <div className="flex items-center gap-2.5 min-w-0">
            <PlayCircle className="w-5 h-5 text-[#A78BFA] shrink-0" />
            <div className="min-w-0">
              <h3 id="winch-demo-video-title" className="text-sm font-bold truncate">
                {mode === "overview"
                  ? "What is WINCH? — Social-Engineering Protection Layer"
                  : "WINCH Working Prototype — ₹48,000 Coerced Payment Hold"}
              </h3>
              <p className="text-[11px] text-[#C4B5FD] truncate">
                {mode === "overview"
                  ? "An intelligent safety layer for digital banking & payment rails"
                  : "A real handset, a live call and a ₹48,000 transfer: watch risk detection & bank hold end to end"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/10 text-[#C4B5FD] cursor-pointer"
            aria-label="Close product video modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {showIframe ? (
          <div className="bg-black aspect-video w-full">
            <iframe
              className="w-full h-full"
              src={activeEmbedUrl}
              title={
                mode === "overview"
                  ? "WINCH Product Overview Video"
                  : "WINCH Real Handset ₹48,000 Fraud Hold Demo"
              }
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        ) : (
          <div className="p-7 md:p-9 bg-[radial-gradient(circle_at_top_right,rgba(124,58,237,0.38),transparent_60%),#0E0820] space-y-5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#6D28D9]/30 border border-[#A78BFA]/35 text-[11px] font-mono text-[#DDD6FE]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#A78BFA]" />
              EXPLORE OUR PRODUCT • WHAT IS WINCH?
            </span>
            <h4 className="text-2xl md:text-3xl font-bold leading-tight">
              Stop authorised push payment scams before the money moves.
            </h4>
            <p className="text-sm text-[#D8D0EC] leading-relaxed">
              Fraudsters keep victims panicked on a live call while they enter their own PIN and OTP.
              WINCH fuses live call indicators, device signals, and issuing-bank payee intelligence in{" "}
              <strong className="text-white">&lt; 50 ms</strong> — pausing risky transfers without
              recording calls, reading SMS inboxes, or blocking normal family payments.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              {onChangeMode && (
                <button
                  type="button"
                  onClick={() => onChangeMode("demo")}
                  className="px-5 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-lg"
                >
                  <PlayCircle className="w-4 h-4" />
                  Watch Real-Handset ₹48k Prototype Demo
                </button>
              )}
              {onTryLiveDemo && (
                <button
                  type="button"
                  onClick={onTryLiveDemo}
                  className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  Open Interactive Console
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        <div className="px-5 py-3.5 bg-[#191036] border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-4">
            <a
              href={SITE_CONFIG.liveDemoWatchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-[#C4B5FD] hover:text-white"
            >
              Open Prototype Video on YouTube
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            {mode === "demo" && onChangeMode && (
              <button
                type="button"
                onClick={() => onChangeMode("overview")}
                className="text-[#A78BFA] hover:text-white underline cursor-pointer"
              >
                Read Product Overview
              </button>
            )}
          </div>

          {onTryLiveDemo && (
            <button
              type="button"
              onClick={onTryLiveDemo}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#6D28D9] to-[#E04F7B] text-white font-semibold flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              Launch Live Console
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
