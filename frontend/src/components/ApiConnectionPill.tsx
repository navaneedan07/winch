/**
 * Compact API connection status pill with collapsible endpoint selector popover,
 * supporting both Landing daylight/light surfaces and Sakura console themes.
 */

import { useEffect, useRef, useState } from "react";
import { Check, Settings2, X } from "lucide-react";

export interface ApiConnectionPillProps {
  /** Whether the configured backend endpoint responded successfully. */
  readonly backendOnline: boolean;
  /** Label shown when backend connectivity is offline. */
  readonly offlineLabel?: string;
  /** Current backend base URL. */
  readonly apiUrl: string;
  /** Callback invoked when the operator updates the backend base URL. */
  readonly onChangeApiUrl: (nextUrl: string) => void;
  /** Surface styling preset matching header background contrast. */
  readonly surfaceTone?: "light" | "sakura";
}

const QUICK_ENDPOINT_PRESETS = [
  { label: "Local (:8080)", url: "http://localhost:8080" },
  { label: "Loopback (127.0.0.1)", url: "http://127.0.0.1:8080" },
] as const;

/**
 * Render a compact status pill revealing the Cloud Run / Local URL editor on demand.
 */
export default function ApiConnectionPill({
  backendOnline,
  offlineLabel = "API OFFLINE",
  apiUrl,
  onChangeApiUrl,
  surfaceTone = "sakura",
}: ApiConnectionPillProps) {
  const [open, setOpen] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const pillClasses =
    surfaceTone === "light"
      ? "bg-white/90 hover:bg-white border border-black/12 text-[#191124]"
      : "sakura-pill hover:border-[#5B28EE]/45 sakura-ink";

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Configure backend API endpoint"
        className={`flex items-center gap-2 px-2.5 py-1 rounded-full text-[10px] font-mono transition cursor-pointer whitespace-nowrap ${pillClasses}`}
      >
        <span
          className={`h-2 w-2 rounded-full ${backendOnline ? "bg-[#059669]" : "bg-[#E11D48]"}`}
        />
        <span>{backendOnline ? "API ONLINE" : offlineLabel}</span>
        <Settings2 className="w-3 h-3 text-[#5B28EE]" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Backend endpoint settings"
          className="absolute right-0 mt-2 w-80 rounded-2xl sakura-card-elevated p-3.5 z-[60] space-y-2.5 shadow-2xl"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#5B28EE] font-semibold">
              Backend Endpoint Target
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close endpoint configuration"
              className="p-1 rounded-md sakura-muted hover:opacity-80 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <input
            aria-label="Backend API URL"
            value={apiUrl}
            onChange={(e) => onChangeApiUrl(e.target.value)}
            placeholder="https://winch-api-xxxx.a.run.app"
            className="w-full sakura-input rounded-lg px-2.5 py-1.5 text-[11px] font-mono"
          />

          <div className="flex flex-wrap gap-1.5">
            {QUICK_ENDPOINT_PRESETS.map((preset) => (
              <button
                key={preset.url}
                type="button"
                onClick={() => onChangeApiUrl(preset.url)}
                className={`px-2 py-1 rounded-md text-[10px] font-mono border cursor-pointer transition ${
                  apiUrl.trim() === preset.url
                    ? "bg-[#5B28EE]/15 border-[#5B28EE]/45 text-[#5B28EE] font-semibold"
                    : "sakura-input opacity-80 hover:opacity-100"
                }`}
              >
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="ml-auto px-2.5 py-1 rounded-md bg-[#5B28EE] text-white font-semibold text-[10px] flex items-center gap-1 cursor-pointer"
            >
              <Check className="w-3 h-3" />
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
