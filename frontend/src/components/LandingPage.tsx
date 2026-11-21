/**
 * Unified dark-indigo & violet WINCH company landing experience uniting the
 * official portal narrative, 9 visual sections, interactive 3D WINCH W emblem,
 * multisignal convergence explorer, Same-Call Contrast proof, 8-language Gemma 4
 * voice preview, sovereign GCP + Android Companion APK QR distribution, live
 * prototype video modal, and 1-click entry into the authenticated Sakura Console.
 */

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  LifeBuoy,
  Mail,
  Play,
  PlayCircle,
  QrCode,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  ApkMetadata,
  AssistantLanguageCode,
  getLegacyConsoleUrl,
  UserProfile,
} from "../api";
import { SITE_CONFIG } from "../config/site";
import {
  HOW_IT_WORKS_STEPS,
  LANDING_LANGUAGE_SAMPLES,
  PLATFORM_PILLARS,
  PROBLEM_CARDS,
  SIGNAL_STREAMS,
  TECHNOLOGY_CARDS,
} from "../data/landingContent";
import ApiConnectionPill from "./ApiConnectionPill";
import DemoVideoModal from "./DemoVideoModal";
import HeroEmblem3D from "./HeroEmblem3D";
import WinchLogo from "./WinchLogo";

export interface LandingPageProps {
  /** Authenticated user profile if a valid JWT session already exists. */
  readonly user: UserProfile | null;
  /** True when the configured backend API responded cleanly. */
  readonly backendOnline: boolean;
  /** Live metadata & SHA-256 digest of the bundled Android Companion APK. */
  readonly apkMeta: ApkMetadata | null;
  /** Active backend API base URL editable from the header pill. */
  readonly apiUrl: string;
  /** Update and persist the backend API base URL. */
  readonly onChangeApiUrl: (nextUrl: string) => void;
  /** Open the Sakura Sign-In portal. */
  readonly onOpenAuth: () => void;
  /** Enter the authenticated Sakura console directly when signed in. */
  readonly onEnterConsole: () => void;
}

const STEP_ICONS = [Radio, Cpu, Sparkles, ShieldAlert, LifeBuoy] as const;

const TECH_STATUS_BADGE_MAP: Record<string, string> = {
  "Working prototype": "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
  "By design": "bg-[#F3EEFF] text-[#5B28EE] border-[#DDD6FE]",
  "Pilot target": "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
};

/**
 * Render the unified company landing portal seamlessly connected to the WINCH GCP backend.
 */
export default function LandingPage({
  user,
  backendOnline,
  apkMeta,
  apiUrl,
  onChangeApiUrl,
  onOpenAuth,
  onEnterConsole,
}: LandingPageProps) {
  const [selectedStreamId, setSelectedStreamId] = useState<
    "communication" | "device" | "payment"
  >("communication");
  const [contrastMode, setContrastMode] = useState<"SCAM_48K" | "FAMILY_500">("SCAM_48K");
  const [sampleLang, setSampleLang] =
    useState<Exclude<AssistantLanguageCode, "auto">>("en");
  const [speakingSample, setSpeakingSample] = useState<boolean>(false);
  const [videoModalOpen, setVideoModalOpen] = useState<boolean>(false);
  const [videoModalMode, setVideoModalMode] = useState<"demo" | "overview">("demo");
  const [copiedEmail, setCopiedEmail] = useState<boolean>(false);

  const activeStream =
    SIGNAL_STREAMS.find((item) => item.id === selectedStreamId) || SIGNAL_STREAMS[0];

  const resolvedApkUrl = useMemo(() => {
    const cleanBase = apiUrl.trim().replace(/\/+$/, "");
    if (backendOnline && apkMeta?.available && cleanBase) {
      return `${cleanBase}/api/v1/downloads/winch-companion.apk`;
    }
    if (typeof window !== "undefined") {
      return `${window.location.origin}/downloads/winch-companion-poc.apk`;
    }
    return "/downloads/winch-companion-poc.apk";
  }, [apiUrl, apkMeta?.available, backendOnline]);

  const legacyConsoleHref = useMemo(() => {
    const cleanBase = apiUrl.trim().replace(/\/+$/, "");
    return cleanBase ? `${cleanBase}/console` : getLegacyConsoleUrl();
  }, [apiUrl]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const openVideo = (mode: "demo" | "overview") => {
    setVideoModalMode(mode);
    setVideoModalOpen(true);
  };

  const handleCopyEmail = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(SITE_CONFIG.contactEmail);
    }
    setCopiedEmail(true);
    window.setTimeout(() => setCopiedEmail(false), 1800);
  };

  const toggleSpeakSample = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speakingSample) {
      window.speechSynthesis.cancel();
      setSpeakingSample(false);
      return;
    }
    window.speechSynthesis.cancel();
    const sample = LANDING_LANGUAGE_SAMPLES[sampleLang];
    const utterance = new SpeechSynthesisUtterance(sample.text);
    utterance.lang = sample.locale;
    utterance.rate = 0.96;
    utterance.onend = () => setSpeakingSample(false);
    utterance.onerror = () => setSpeakingSample(false);
    setSpeakingSample(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleLaunchConsole = () => {
    if (user) {
      onEnterConsole();
    } else {
      onOpenAuth();
    }
  };

  return (
    <div id="top" className="min-h-screen bg-[#0D081D] text-white selection:bg-[#7C3AED] selection:text-white">
      {/* FIXED SINGLE-ROW DARK GLASS NAVIGATION BAR */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0D081D]/88 backdrop-blur-xl">
        <div className="max-w-[1360px] mx-auto px-4 lg:px-8 h-16 flex items-center justify-between gap-3">
          <a href="#top" className="flex items-center gap-2.5 shrink-0">
            <WinchLogo size={32} variant="violet" />
            <span className="font-display font-bold text-lg tracking-tight text-white">
              Winch
            </span>
          </a>

          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-5 text-[13px] font-medium text-[#D6CEEA] whitespace-nowrap"
          >
            <a href="#platform" className="hover:text-white transition">
              Platform
            </a>
            <a href="#technology" className="hover:text-white transition">
              Technology
            </a>
            <a href="#how-it-works" className="hover:text-white transition">
              How It Works
            </a>
            <a href="#apk" className="hover:text-white transition">
              Android APK
            </a>
            <a href="#about" className="hover:text-white transition">
              About
            </a>
            <a href="#contact" className="hover:text-white transition">
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0 whitespace-nowrap">
            <ApiConnectionPill
              backendOnline={backendOnline}
              offlineLabel="DEMO FALLBACK"
              apiUrl={apiUrl}
              onChangeApiUrl={onChangeApiUrl}
              surfaceTone="dark"
            />
            <a
              href={resolvedApkUrl}
              download="winch-companion-poc.apk"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/14 text-xs font-semibold text-[#E9E3FA] transition"
            >
              <Download className="w-3.5 h-3.5 text-[#A78BFA]" />
              APK
            </a>
            <button
              type="button"
              onClick={handleLaunchConsole}
              className="px-4 py-2 rounded-xl bg-[#642DE6] hover:bg-[#7C3AED] text-white text-xs font-semibold shadow-[0_10px_30px_-8px_rgba(124,58,237,0.85)] transition flex items-center gap-1.5 cursor-pointer"
            >
              {user ? "Launch Console" : "Sign In • Console"}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* SECTION 1: HERO (#top) */}
        <section
          className="relative overflow-hidden border-b border-white/10"
          style={{
            backgroundImage:
              "radial-gradient(circle at 72% 45%, rgba(100,45,230,0.34), transparent 46%), linear-gradient(to right, rgba(167,139,250,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(167,139,250,0.06) 1px, transparent 1px)",
            backgroundSize: "100% 100%, 44px 44px, 44px 44px",
          }}
        >
          <div className="max-w-[1360px] mx-auto px-4 lg:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 items-center gap-10">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.05] border border-[#A78BFA]/25 text-xs font-medium text-[#DDD6FE]">
                <span className="w-2 h-2 rounded-full bg-[#8B5CF6] shadow-[0_0_10px_#8B5CF6]" />
                Stops scams at the payment moment.
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-bold tracking-tight leading-[1.06] text-white">
                Stop the scam <br />
                before the <br />
                money <span className="text-[#8B5CF6]">moves.</span>
              </h1>

              <p className="text-base sm:text-lg text-[#C9C1DF] leading-relaxed max-w-xl">
                An intelligent safety layer for digital banking that detects social-engineering
                threats and helps prevent fraudulent payments before it&apos;s too late.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleLaunchConsole}
                  className="inline-flex h-12 items-center justify-center gap-2.5 rounded-xl bg-[#642DE6] hover:bg-[#7C3AED] px-6 text-sm font-semibold text-white shadow-[0_14px_38px_-10px_rgba(100,45,230,0.85),inset_0_1px_0_rgba(255,255,255,0.22)] transition cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {user ? "Open Live Sakura Console" : "Launch Live Console"}
                </button>
                <button
                  type="button"
                  onClick={() => openVideo("demo")}
                  className="inline-flex h-12 items-center justify-center gap-2.5 rounded-xl border border-[#C4B5FD]/30 bg-white/[0.05] hover:bg-white/[0.1] px-6 text-sm font-semibold text-white backdrop-blur-md transition cursor-pointer"
                >
                  <PlayCircle className="w-4 h-4 text-[#A78BFA]" />
                  Watch Product Demo
                </button>
                <a
                  href="#apk"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.03] hover:bg-white/[0.08] px-4 text-xs font-semibold text-[#E5DDFB] transition"
                >
                  <Smartphone className="w-4 h-4 text-[#A78BFA]" />
                  Download Android APK
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-[#A79BC6]">
                <a
                  href="#engine"
                  className="inline-flex items-center gap-1.5 text-[#C4B5FD] hover:text-white font-medium"
                >
                  Explore the 3D intelligence engine ↘
                </a>
                <span className="opacity-40">|</span>
                <span>Built for digital banking &amp; payment rails</span>
                <span className="opacity-40">|</span>
                <a href="#platform" className="text-[#C4B5FD] hover:text-white font-medium">
                  Explore Our Product →
                </a>
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col items-center justify-center">
              <HeroEmblem3D />
              <div className="mt-2 font-mono text-[10px] tracking-[0.28em] uppercase text-[#9384B8]">
                MOVE CURSOR TO INSPECT
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: MULTISIGNAL INTELLIGENCE ENGINE (#engine) */}
        <section id="engine" className="py-20 bg-[#0D081D] border-b border-white/10">
          <div className="max-w-[1360px] mx-auto px-4 lg:px-8 space-y-10">
            <div className="max-w-3xl space-y-3">
              <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#A78BFA] font-semibold">
                Multisignal Intelligence Engine
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Three signal streams. One real-time risk decision.
              </h2>
              <p className="text-sm sm:text-base text-[#C4B8E0] leading-relaxed">
                Social-engineering scams rarely look suspicious from a single data point. WINCH
                fuses communication, device and payment signals at the exact moment a customer taps
                pay.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Interactive 3-Node Convergence Explorer */}
              <div className="lg:col-span-7 rounded-3xl bg-[#140E2C] border border-[#8B5CF6]/25 p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs uppercase tracking-wider text-[#C4B5FD] font-semibold">
                    Live Signal Convergence • S01–S13
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#642DE6]/25 border border-[#A78BFA]/35 font-mono text-[10px] font-semibold text-[#DDD6FE]">
                    WINCH CORE · ACTIVE
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-[#0D081D] border border-white/10">
                  {SIGNAL_STREAMS.map((stream) => {
                    const active = stream.id === selectedStreamId;
                    return (
                      <button
                        key={stream.id}
                        type="button"
                        onClick={() => setSelectedStreamId(stream.id)}
                        className={`py-2.5 px-3 rounded-xl text-xs font-semibold transition cursor-pointer ${
                          active
                            ? "bg-[#642DE6] text-white shadow-md"
                            : "text-[#B8ADD6] hover:text-white hover:bg-white/5"
                        }`}
                      >
                        {stream.tabLabel}
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-2xl bg-[#1A1238] border border-white/10 p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-bold text-white">{activeStream.heading}</h3>
                      <div className="font-mono text-[11px] text-[#A78BFA]">
                        Signals: {activeStream.signalIds}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-[#7C3AED]/25 border border-[#A78BFA]/35 font-mono text-[10px] text-[#DDD6FE] font-semibold">
                      {activeStream.badge}
                    </span>
                  </div>
                  <p className="text-sm text-[#D3CBE9] leading-relaxed">
                    {activeStream.description}
                  </p>
                  <ul className="space-y-1.5 pt-2 border-t border-white/10 text-xs text-[#C4B8E0]">
                    {activeStream.details.map((line) => (
                      <li key={line} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#A78BFA] shrink-0 mt-0.5" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex items-center justify-between text-xs text-[#A79BC6]">
                  <span>Click any signal node to inspect live prototype coverage</span>
                  <button
                    type="button"
                    onClick={handleLaunchConsole}
                    className="text-[#C4B5FD] hover:text-white font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    Inspect full S01–S13 board
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Combined Assessment + Interactive Same-Call Contrast Proof */}
              <div className="lg:col-span-5 rounded-3xl bg-[#140E2C] border border-[#8B5CF6]/25 p-6 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs uppercase tracking-wider text-[#C4B5FD] font-semibold">
                      Combined Assessment
                    </span>
                    <span
                      className={`px-3 py-1 rounded-full font-mono text-[11px] font-bold ${
                        contrastMode === "SCAM_48K"
                          ? "bg-[#E11D48] text-white"
                          : "bg-[#059669] text-white"
                      }`}
                    >
                      {contrastMode === "SCAM_48K" ? "99 · INTERVENE" : "38 · ALLOW"}
                    </span>
                  </div>

                  <p className="text-xs text-[#C9C1DF] leading-relaxed">
                    When communication signals align with anomalous payee and transfer signals, WINCH
                    triggers a contextual bank hold before funds leave the account — while normal
                    family calls clear cleanly.
                  </p>

                  <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0D081D] border border-white/10">
                    <button
                      type="button"
                      onClick={() => setContrastMode("SCAM_48K")}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        contrastMode === "SCAM_48K"
                          ? "bg-[#E11D48] text-white"
                          : "text-[#C4B8E0] hover:bg-white/5"
                      }`}
                    >
                      ₹48,000 Stranger
                    </button>
                    <button
                      type="button"
                      onClick={() => setContrastMode("FAMILY_500")}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        contrastMode === "FAMILY_500"
                          ? "bg-[#059669] text-white"
                          : "text-[#C4B8E0] hover:bg-white/5"
                      }`}
                    >
                      ₹500 Family Payee
                    </button>
                  </div>

                  {contrastMode === "SCAM_48K" ? (
                    <div className="rounded-2xl bg-[#2A1025] border border-[#FB7185]/35 p-4 space-y-2 text-xs">
                      <div className="font-bold text-[#FDA4AF]">
                        ACTIVE CALL + BRAND-NEW PAYEE + OTP / KEKAVA SCAM SIGNALS
                      </div>
                      <p className="text-[#FDE8EE] leading-relaxed">
                        Holding transfer before UPI PIN finalization, waking Bank Risk Queue, and
                        offering 8-language Gemma 4 calm intervention + 1930 evidence pack.
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-[#0C2620] border border-[#34D399]/35 p-4 space-y-2 text-xs">
                      <div className="font-bold text-[#6EE7B7]">
                        EXACT SAME ACTIVE CALL + ESTABLISHED FAMILY PAYEE
                      </div>
                      <p className="text-[#D1FAE5] leading-relaxed">
                        Customer is confirming ₹500 groceries on a call. Saved recipient age &amp;
                        low baseline deviation pass instantly with zero friction.
                      </p>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleLaunchConsole}
                  className="w-full py-3 rounded-xl bg-white/10 hover:bg-white/16 border border-white/15 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  Test Same-Call Contrast Live in War Room
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: THE PROBLEM (#problem - Light Porcelain Contrast Band) */}
        <section id="problem" className="py-20 bg-[#F8F6FF] text-[#130B29]">
          <div className="max-w-[1360px] mx-auto px-4 lg:px-8 space-y-10">
            <div className="max-w-3xl space-y-3">
              <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#5B28EE] font-semibold">
                The problem
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                Fraud doesn&apos;t begin with a transaction. It begins with manipulation.
              </h2>
              <p className="text-sm sm:text-base text-[#4A4163] leading-relaxed">
                By the time a fraudulent transfer reaches the bank, the real attack has already
                unfolded over a phone call. That is the context legacy systems never see.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {PROBLEM_CARDS.map((card) => (
                <article
                  key={card.index}
                  className="rounded-3xl bg-white border border-[#E5DDFB] p-6 shadow-sm flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <span className="inline-block font-mono text-xs font-bold text-[#642DE6]">
                      {card.index}
                    </span>
                    <h3 className="text-lg font-bold leading-snug text-[#130B29]">{card.title}</h3>
                    <p className="text-sm text-[#4A4163] leading-relaxed">{card.body}</p>
                  </div>

                  <div className="rounded-2xl bg-[#F4F0FF] border border-[#E2D9FA] p-3.5 text-xs font-medium text-[#2E1E59]">
                    {card.chips ? (
                      <div className="flex flex-wrap gap-2">
                        {card.chips.map((chip) => (
                          <span
                            key={chip}
                            className="px-2.5 py-1 rounded-lg bg-white border border-[#D7CBF7] font-mono text-[11px] font-semibold text-[#059669]"
                          >
                            {chip}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="leading-relaxed block">{card.callout}</span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 4: THE WINCH PLATFORM (#platform) */}
        <section id="platform" className="py-20 bg-[#100A24] text-white border-y border-white/10">
          <div className="max-w-[1360px] mx-auto px-4 lg:px-8 space-y-12">
            <div className="max-w-3xl space-y-3">
              <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#A78BFA] font-semibold">
                The WINCH platform
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                One intelligent layer. Three critical actions.
              </h2>
              <p className="text-sm sm:text-base text-[#C4B8E0] leading-relaxed">
                WINCH integrates into a bank&apos;s existing mobile app and payment flow — invisible
                during normal payments, decisive when manipulation is detected.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {PLATFORM_PILLARS.map((pillar) => (
                <article
                  key={pillar.index}
                  className="rounded-3xl bg-[#160F30] border border-[#8B5CF6]/25 p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="text-[#A78BFA] font-bold">{pillar.index}</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#642DE6]/25 border border-[#A78BFA]/30 text-[#DDD6FE] font-semibold">
                        {pillar.tag}
                      </span>
                    </div>
                    <h3 className="text-xl font-bold text-white">{pillar.title}</h3>
                    <p className="text-sm text-[#D3CBE9] leading-relaxed">{pillar.description}</p>
                    <ul className="space-y-2 pt-2 text-xs text-[#C4B8E0]">
                      {pillar.bullets.map((bullet) => (
                        <li key={bullet} className="flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#8B5CF6] shrink-0 mt-0.5" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-3 border-t border-white/10 font-mono text-[11px] text-[#C4B5FD]">
                    {pillar.prototypeBadge}
                  </div>
                </article>
              ))}
            </div>

            {/* Integrated 8-Language Gemma 4 Voice Guardian Live Preview */}
            <div className="rounded-3xl bg-[#171033] border border-[#A78BFA]/25 p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5 space-y-2.5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#642DE6]/30 border border-[#A78BFA]/30 font-mono text-[10px] font-semibold text-[#DDD6FE]">
                  <Sparkles className="w-3 h-3" />
                  OPT-IN VOICE • 8 INDIAN LANGUAGES
                </div>
                <h3 className="font-display text-2xl font-bold text-white">
                  Pan-India Gemma 4 Guardian &amp; 1930 Recovery
                </h3>
                <p className="text-xs sm:text-sm text-[#C9C1DF] leading-relaxed">
                  Calmly investigates when a payment pauses, adapts automatically to script or
                  Hinglish/Tanglish, and walks victims through calling <strong>1930</strong> &amp;{" "}
                  <code className="font-mono">cybercrime.gov.in</code>.
                </p>
              </div>

              <div className="lg:col-span-7 space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    Object.keys(LANDING_LANGUAGE_SAMPLES) as Exclude<
                      AssistantLanguageCode,
                      "auto"
                    >[]
                  ).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setSampleLang(code)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        sampleLang === code
                          ? "bg-[#642DE6] text-white"
                          : "bg-white/8 border border-white/12 text-[#D6CEEA] hover:bg-white/14"
                      }`}
                    >
                      {LANDING_LANGUAGE_SAMPLES[code].label}
                    </button>
                  ))}
                </div>

                <div className="rounded-2xl bg-[#0D081D] border border-white/12 p-4 space-y-3">
                  <p className="text-sm text-[#F3EEFF] leading-relaxed">
                    “{LANDING_LANGUAGE_SAMPLES[sampleLang].text}”
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[#A79BC6]">
                      Speech Locale: {LANDING_LANGUAGE_SAMPLES[sampleLang].locale}
                    </span>
                    <button
                      type="button"
                      onClick={toggleSpeakSample}
                      className="px-3.5 py-1.5 rounded-xl bg-[#642DE6] hover:bg-[#7C3AED] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      {speakingSample ? (
                        <>
                          <VolumeX className="w-3.5 h-3.5" />
                          Stop Audio
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" />
                          Hear Gemma Guide
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 5: HOW WINCH WORKS (#how-it-works) */}
        <section id="how-it-works" className="py-20 bg-[#0D081D] text-white">
          <div className="max-w-[1360px] mx-auto px-4 lg:px-8 space-y-12">
            <div className="max-w-3xl space-y-3">
              <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#A78BFA] font-semibold">
                How WINCH works
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                Five steps from signal to safe outcome.
              </h2>
              <p className="text-sm sm:text-base text-[#C4B8E0] leading-relaxed">
                Fast enough for real-time payments, transparent enough for regulated financial
                institutions to audit.
              </p>
            </div>

            <div className="relative">
              <div
                aria-hidden="true"
                className="hidden lg:block absolute top-7 left-7 right-7 h-px bg-gradient-to-r from-[#642DE6] via-[#8B5CF6]/50 to-white/15"
              />
              <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 relative z-10">
                {HOW_IT_WORKS_STEPS.map((item, idx) => {
                  const Icon = STEP_ICONS[idx] || Radio;
                  return (
                    <li key={item.step} className="space-y-4">
                      <div className="w-14 h-14 rounded-2xl bg-[#160F30] border border-[#8B5CF6]/40 shadow-[0_0_24px_rgba(124,58,237,0.28)] flex items-center justify-center text-[#C4B5FD]">
                        <Icon className="w-6 h-6" />
                      </div>
                      <div className="space-y-1.5">
                        <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#9B8FC2]">
                          {item.step}
                        </div>
                        <h3 className="text-base font-bold text-white">{item.title}</h3>
                        <p className="text-xs sm:text-[13px] text-[#C4B8E0] leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </section>

        {/* SECTION 6: TECHNOLOGY + SOVEREIGN GCP & ANDROID APK (#technology, #apk) */}
        <section id="technology" className="py-20 bg-[#F8F6FF] text-[#130B29]">
          <div className="max-w-[1360px] mx-auto px-4 lg:px-8 space-y-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-3xl space-y-3">
                <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#5B28EE] font-semibold">
                  Technology
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                  Intelligence behind every intervention.
                </h2>
                <p className="text-sm sm:text-base text-[#4A4163] leading-relaxed">
                  An explainable, privacy-first architecture built for regulated financial
                  institutions. WINCH is an early-stage startup; status labels reflect what runs in
                  our working prototype versus what is scoped for bank pilots.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {TECHNOLOGY_CARDS.map((card) => (
                <article
                  key={card.title}
                  className="rounded-3xl bg-white border border-[#E5DDFB] p-6 shadow-sm flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${
                        TECH_STATUS_BADGE_MAP[card.status] || "bg-gray-100 text-gray-800"
                      }`}
                    >
                      {card.status}
                    </span>
                    <h3 className="text-lg font-bold text-[#130B29]">{card.title}</h3>
                    <p className="text-sm text-[#4A4163] leading-relaxed">{card.description}</p>
                  </div>
                  <div className="pt-3 border-t border-[#F0EAFF] font-mono text-[11px] text-[#5B28EE] font-semibold">
                    {card.proofTag}
                  </div>
                </article>
              ))}
            </div>

            {/* Unified Google Cloud India & Android Companion APK Card */}
            <div
              id="apk"
              className="rounded-3xl bg-[#100A24] text-white border border-[#8B5CF6]/30 p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center shadow-xl"
            >
              <div className="lg:col-span-7 space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#642DE6]/30 border border-[#A78BFA]/35 font-mono text-[11px] text-[#DDD6FE]">
                  <Cloud className="w-3.5 h-3.5 text-[#A78BFA]" />
                  GOOGLE CLOUD INDIA (asia-south1) + ANDROID COMPANION APK
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-bold">
                  Run on Google Cloud or install the Companion APK right now.
                </h3>
                <p className="text-sm text-[#C9C1DF] leading-relaxed">
                  Powered by Cloud Run, Vertex AI <code className="font-mono">google/gemma-4-26b-a4b-it-maas</code>,{" "}
                  Cloud Pub/Sub, and Cloud SQL PG 16. Our Kotlin Companion APK (<code className="font-mono">com.winch.companion</code>)
                  reads <code className="font-mono">AudioManager</code> + <code className="font-mono">DisplayManager</code> with{" "}
                  <code className="font-mono">FLAG_SECURE</code> and zero banned permissions (zero mic recording, zero SMS inbox reading, zero GPay overlays).
                </p>

                <div className="flex flex-wrap gap-3 pt-1">
                  <a
                    href={resolvedApkUrl}
                    download="winch-companion-poc.apk"
                    className="px-5 py-2.5 rounded-xl bg-[#642DE6] hover:bg-[#7C3AED] text-white text-xs font-semibold flex items-center gap-2 shadow-lg transition"
                  >
                    <Download className="w-4 h-4" />
                    Download Companion APK
                  </a>
                  <button
                    type="button"
                    onClick={handleLaunchConsole}
                    className="px-5 py-2.5 rounded-xl bg-white text-[#130B29] hover:bg-[#EDE9FE] text-xs font-semibold flex items-center gap-2 cursor-pointer transition"
                  >
                    <Sparkles className="w-4 h-4 text-[#5B28EE]" />
                    {user ? "Open Sakura Console" : "Sign In to Live Console"}
                  </button>
                  <a
                    href={legacyConsoleHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-semibold text-[#DDD6FE] flex items-center gap-1.5 transition"
                  >
                    Risk Console (/console)
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              <div className="lg:col-span-5 flex flex-col sm:flex-row items-center gap-5 rounded-2xl bg-[#1A1238] border border-white/12 p-5">
                <div className="p-3 rounded-2xl bg-white shrink-0 shadow-md">
                  <QRCodeSVG value={resolvedApkUrl} size={112} />
                </div>
                <div className="space-y-1.5 text-xs min-w-0">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#A78BFA]">
                    <QrCode className="w-3.5 h-3.5" />
                    Scan on Android
                  </div>
                  <div className="font-bold text-base text-white">WINCH Companion PoC</div>
                  <div className="font-mono text-[11px] text-[#C4B8E0]">
                    {apkMeta?.size_mb ? `${apkMeta.size_mb} MB` : "6.57 MB"} • Zero Banned Perms
                  </div>
                  {apkMeta?.sha256 && (
                    <div className="font-mono text-[10px] text-[#9B8FC2] truncate max-w-[210px]">
                      SHA-256: {apkMeta.sha256.slice(0, 18)}…
                    </div>
                  )}
                  <div className="inline-flex items-center gap-1.5 text-[11px] text-[#6EE7B7] font-semibold pt-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    8-Language Voice Guardian Built In
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 7: PRODUCT VIDEOS (#videos) */}
        <section id="videos" className="py-20 bg-[#F2ECFF] text-[#130B29]">
          <div className="max-w-[1360px] mx-auto px-4 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2.5">
              <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#5B28EE] font-semibold">
                Product Videos
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                See WINCH in action.
              </h2>
              <p className="text-sm sm:text-base text-[#4A4163]">
                Watch the product overview to understand the mission, or jump straight into the
                working prototype demonstration.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Video Card 1: Product Overview */}
              <button
                type="button"
                onClick={() => openVideo("overview")}
                className="group text-left rounded-3xl bg-white border border-[#E2D8FA] overflow-hidden shadow-sm hover:shadow-xl transition cursor-pointer"
              >
                <div
                  className="h-56 relative flex flex-col items-center justify-center p-6"
                  style={{
                    background:
                      "radial-gradient(circle at 30% 30%, #4C1D95 0%, #1E1145 55%, #0D081D 100%)",
                  }}
                >
                  <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-white/10 border border-white/15 font-mono text-[10px] font-semibold text-[#DDD6FE]">
                    EXPLORE OUR PRODUCT
                  </span>
                  <div className="w-16 h-16 rounded-full bg-white text-[#5B28EE] flex items-center justify-center shadow-2xl group-hover:scale-110 transition">
                    <Play className="w-6 h-6 ml-0.5 fill-current" />
                  </div>
                </div>
                <div className="p-6 space-y-1.5">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5B28EE]">
                    Explore Our Product
                  </div>
                  <h3 className="text-xl font-bold text-[#130B29]">What is WINCH?</h3>
                  <p className="text-sm text-[#4A4163]">
                    A video explaining the WINCH vision, the social-engineering problem and our
                    intervention layer.
                  </p>
                </div>
              </button>

              {/* Video Card 2: Working Prototype (Live YouTube QqWM54JwqWI) */}
              <button
                type="button"
                onClick={() => openVideo("demo")}
                className="group text-left rounded-3xl bg-white border border-[#E2D8FA] overflow-hidden shadow-sm hover:shadow-xl transition cursor-pointer"
              >
                <div
                  className="h-56 relative flex items-center justify-between px-6 sm:px-8 overflow-hidden"
                  style={{
                    background:
                      "radial-gradient(circle at 80% 35%, #5B28EE 0%, #1E1145 55%, #0D081D 100%)",
                  }}
                >
                  <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-white/10 border border-white/15 font-mono text-[10px] font-semibold text-[#DDD6FE]">
                    PRODUCT DEMO
                  </span>
                  <div className="space-y-1 text-white max-w-[55%]">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#C4B5FD]">
                      <WinchLogo size={18} variant="violet" />
                      WINCH
                    </div>
                    <div className="text-lg sm:text-xl font-bold leading-tight">
                      Stop the Scam Before the Money Moves
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#160F30]/95 border border-[#A78BFA]/40 px-4 py-3 text-center shadow-2xl">
                    <div className="px-2.5 py-0.5 rounded-md bg-[#642DE6] font-mono text-[10px] font-bold text-white">
                      PAYMENT PAUSED
                    </div>
                    <div className="font-mono text-lg font-bold text-white mt-1.5">₹48,000</div>
                  </div>
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-16 h-16 rounded-full bg-white text-[#5B28EE] flex items-center justify-center shadow-2xl group-hover:scale-110 transition">
                      <Play className="w-6 h-6 ml-0.5 fill-current" />
                    </div>
                  </div>
                </div>
                <div className="p-6 space-y-1.5">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5B28EE]">
                    Watch Product Demo
                  </div>
                  <h3 className="text-xl font-bold text-[#130B29]">WINCH working prototype</h3>
                  <p className="text-sm text-[#4A4163]">
                    A demonstration of the WINCH working prototype, including live risk detection
                    and payment intervention.
                  </p>
                </div>
              </button>
            </div>
          </div>
        </section>

        {/* SECTION 8: ABOUT WINCH (#about) */}
        <section id="about" className="py-20 bg-[#0D081D] text-white border-b border-white/10">
          <div className="max-w-[1360px] mx-auto px-4 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#A78BFA] font-semibold">
                About WINCH
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                Built for banks protecting customers under pressure.
              </h2>
              <p className="text-base text-[#D3CBE9] leading-relaxed">
                WINCH is a financial security technology startup building an intelligent safety and
                intervention layer for banks and financial institutions. We focus on the hardest
                problem in modern digital payments: scams where customers are manipulated into
                authorising transfers themselves.
              </p>
              <div className="flex flex-wrap gap-2 pt-2 text-xs text-[#C4B5FD]">
                {["Navaneedan S", "Hitesh Venugopalan", "Atchaya Senthilkumar", "Ashwin I S"].map(
                  (member) => (
                    <span
                      key={member}
                      className="px-3 py-1.5 rounded-full bg-white/6 border border-white/10 font-medium"
                    >
                      {member}
                    </span>
                  )
                )}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-3xl bg-[#160F30] border border-[#8B5CF6]/30 p-7 space-y-3 shadow-xl">
              <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#A78BFA] font-semibold">
                Our mission
              </div>
              <p className="text-xl font-bold leading-snug text-white">
                Make digital payments safer by detecting the pressure behind suspicious
                transactions — not just analysing the transaction itself.
              </p>
              <div className="pt-2 font-mono text-[11px] text-[#A79BC6]">
                Google Startup Buildathon India 2026 • Simulated PoC
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 9: PARTNER WITH WINCH (#contact) & FOOTER */}
        <section
          id="contact"
          className="py-24 bg-[#100926] text-white"
          style={{
            backgroundImage:
              "radial-gradient(circle at 50% 45%, rgba(100,45,230,0.34), transparent 55%)",
          }}
        >
          <div className="max-w-3xl mx-auto px-4 text-center space-y-6">
            <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#A78BFA] font-semibold">
              Partner with WINCH
            </div>
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-tight">
              Let&apos;s build a safer digital banking ecosystem.
            </h2>
            <p className="text-sm sm:text-base text-[#C9C1DF] leading-relaxed">
              We&apos;re partnering with forward-thinking banks and financial institutions ready to
              stop social-engineering scams at the payment moment.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <a
                href={`mailto:${SITE_CONFIG.contactEmail}?subject=WINCH%20%E2%80%94%20Partnership%20%26%20Demo%20Inquiry`}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#642DE6] hover:bg-[#7C3AED] px-6 text-sm font-semibold text-white shadow-[0_14px_38px_-10px_rgba(100,45,230,0.85)] transition"
              >
                <Mail className="w-4 h-4" />
                Get in Touch
                <ArrowUpRight className="w-4 h-4" />
              </a>

              <button
                type="button"
                onClick={handleCopyEmail}
                aria-label={`Copy ${SITE_CONFIG.contactEmail}`}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/18 bg-white/[0.04] hover:bg-white/[0.1] px-5 font-mono text-xs font-medium text-[#E5DDFB] transition cursor-pointer"
              >
                {copiedEmail ? (
                  <>
                    <Check className="w-4 h-4 text-[#34D399]" />
                    Copied {SITE_CONFIG.contactEmail}
                  </>
                ) : (
                  <>
                    {SITE_CONFIG.contactEmail}
                    <Copy className="w-3.5 h-3.5 text-[#A78BFA]" />
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleLaunchConsole}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white text-[#130B29] hover:bg-[#EDE9FE] px-5 text-xs font-semibold transition cursor-pointer"
              >
                {user ? "Open Live Console" : "Try Live Sakura Console"}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#0B0619] border-t border-white/10 text-[#9B8FC2] text-xs">
        <div className="max-w-[1360px] mx-auto px-4 lg:px-8 py-10 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5">
              <a href="#top" className="inline-flex items-center gap-2 text-white font-bold text-base">
                <WinchLogo size={24} variant="violet" />
                Winch
              </a>
              <p className="text-xs text-[#A79BC6]">Stops scams at the payment moment.</p>
            </div>

            <nav aria-label="Footer" className="flex flex-wrap items-center gap-5 text-xs">
              <a href="#platform" className="hover:text-white">
                Platform
              </a>
              <a href="#technology" className="hover:text-white">
                Technology
              </a>
              <a href="#apk" className="hover:text-white">
                Android APK
              </a>
              <a href="#about" className="hover:text-white">
                About
              </a>
              <a href="#contact" className="hover:text-white">
                Contact
              </a>
              <a
                href={`mailto:${SITE_CONFIG.contactEmail}`}
                className="text-[#C4B5FD] hover:text-white font-mono"
              >
                {SITE_CONFIG.contactEmail}
              </a>
            </nav>
          </div>

          <div className="pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#8377A8]">
            <span>Copyright © 2026 WINCH. All rights reserved.</span>
            <span>AI-powered financial fraud prevention · Early-stage prototype.</span>
          </div>
        </div>
      </footer>

      <DemoVideoModal
        open={videoModalOpen}
        mode={videoModalMode}
        onChangeMode={setVideoModalMode}
        onClose={() => setVideoModalOpen(false)}
        onTryLiveDemo={() => {
          setVideoModalOpen(false);
          handleLaunchConsole();
        }}
      />
    </div>
  );
}
