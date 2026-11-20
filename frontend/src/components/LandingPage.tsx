/**
 * Interactive 6-chapter 3D scrollytelling landing experience blending sculptural ScrollHero3D
 * motion (Folded-W Shield Prism, Winchy Neon Mascot, Antigravity particle physics),
 * morphing pastel-neon backdrops, giant depth-layered display headlines, interactive Same-Call
 * comparison, 8-language Voice preview, Google Cloud sovereignty, and Android APK QR distribution.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Cloud,
  Download,
  Lock,
  Pause,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { ApkMetadata, AssistantLanguageCode, UserProfile } from "../api";
import ApiConnectionPill from "./ApiConnectionPill";
import ScrollHero3D from "./ScrollHero3D";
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

interface ChapterVisualConfig {
  readonly id: string;
  readonly navLabel: string;
  readonly wordmark: string;
  readonly bgColor: string;
  readonly blobColor: string;
  readonly accentColor: string;
  readonly inkColor: string;
}

const CHAPTERS: readonly ChapterVisualConfig[] = [
  {
    id: "chapter-goal",
    navLabel: "Goal",
    wordmark: "WINCH",
    bgColor: "#F2EDFF",
    blobColor: "#7C3AED",
    accentColor: "#5B28EE",
    inkColor: "#191124",
  },
  {
    id: "chapter-threat",
    navLabel: "Why",
    wordmark: "COERCION",
    bgColor: "#FFEBE8",
    blobColor: "#FB7185",
    accentColor: "#E11D48",
    inkColor: "#241118",
  },
  {
    id: "chapter-engine",
    navLabel: "Engine",
    wordmark: "PRECISION",
    bgColor: "#E6FAF3",
    blobColor: "#34D399",
    accentColor: "#059669",
    inkColor: "#0F211B",
  },
  {
    id: "chapter-contrast",
    navLabel: "Proof",
    wordmark: "CONTRAST",
    bgColor: "#F5EDFF",
    blobColor: "#A855F7",
    accentColor: "#6D28D9",
    inkColor: "#1A1228",
  },
  {
    id: "chapter-guardian",
    navLabel: "Voice AI",
    wordmark: "GUARDIAN",
    bgColor: "#FFF0F6",
    blobColor: "#F472B6",
    accentColor: "#DB2777",
    inkColor: "#25121E",
  },
  {
    id: "chapter-enter",
    navLabel: "GCP & APK",
    wordmark: "SOVEREIGN",
    bgColor: "#ECE9FF",
    blobColor: "#38BDF8",
    accentColor: "#4F46E5",
    inkColor: "#14142B",
  },
];

const HERO_SPECS = [
  { label: "Sync Gate Latency", value: "< 50 ms (p95 13.5 ms)" },
  { label: "Rare-Scam PR-AUC", value: "0.8102 (8,000 unseen txns)" },
  { label: "Probability Calibration", value: "ECE 0.005 (Isotonic)" },
  { label: "Privacy Boundary", value: "0% Mic • 0% SMS • 0% Overlays" },
] as const;

const LANDING_LANGUAGE_SAMPLES: Record<
  Exclude<AssistantLanguageCode, "auto">,
  { readonly label: string; readonly locale: string; readonly text: string }
> = {
  en: {
    label: "English",
    locale: "en-IN",
    text: "Take a slow breath — WINCH paused this transfer safely before money left. No real police or CBI officer ever asks for UPI verification.",
  },
  hi: {
    label: "हिंदी",
    locale: "hi-IN",
    text: "घबराएं नहीं — आपका पैसा निकलने से पहले रोक लिया गया है। असली पुलिस या बैंक कभी कॉल पर वेरिफिकेशन पैसे नहीं मांगते।",
  },
  ta: {
    label: "தமிழ்",
    locale: "ta-IN",
    text: "பதற்றப்பட வேண்டாம் — உங்கள் பணம் பாதுகாப்பாக நிறுத்தப்பட்டுள்ளது. உண்மையான காவல்துறை போனில் பணம் கேட்க மாட்டார்கள்.",
  },
  te: {
    label: "తెలుగు",
    locale: "te-IN",
    text: "భయపడకండి — మీ డబ్బు బయటకు వెళ్ళకముందే సురక్షితంగా ఆపబడింది. నిజమైన పోలీసులు కాల్‌లో డబ్బు అడగరు.",
  },
  kn: {
    label: "ಕನ್ನಡ",
    locale: "kn-IN",
    text: "ಗಾಬರಿಯಾಗಬೇಡಿ — ಹಣ ಕಡಿತವಾಗುವ ಮುನ್ನವೇ ಸುರಕ್ಷಿತವಾಗಿ ತಡೆಯಲಾಗಿದೆ. ನಿಜವಾದ ಪೊಲೀಸರು ಕರೆಯಲ್ಲಿ ಹಣ ಕೇಳುವುದಿಲ್ಲ.",
  },
  ml: {
    label: "മലയാളം",
    locale: "ml-IN",
    text: "പേടിക്കേണ്ടതില്ല — പണം നഷ്ടമാകുന്നതിന് മുമ്പ് സുരക്ഷിതമായി തടഞ്ഞിട്ടുണ്ട്. യഥാർത്ഥ പോലീസ് ഫോണിൽ പണം ആവശ്യപ്പെടില്ല.",
  },
  mr: {
    label: "मराठी",
    locale: "mr-IN",
    text: "घाबरू नका — पैसे जाण्यापूर्वीच सुरक्षितपणे थांबवले आहेत. खरे पोलीस कधीही फोनवर पैसे मागत नाहीत.",
  },
  bn: {
    label: "বাংলা",
    locale: "bn-IN",
    text: "ভয় পাবেন না — টাকা কাটার আগেই নিরাপদে থামানো হয়েছে। আসল পুলিশ বা ব্যাংক ফোনে টাকা চায় না।",
  },
};

/**
 * Compute smooth scroll progress and active chapter index as user navigates the landing showcase.
 */
function resolveChapterIndexFromProgress(progress: number): number {
  const clamped = Math.max(0, Math.min(0.9999, progress));
  return Math.min(CHAPTERS.length - 1, Math.floor(clamped * CHAPTERS.length));
}

/**
 * Render the 3D scroll showcase landing experience modeled cleanly on the video & WINCH brand.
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
  const progressRef = useRef<number>(0);
  const [scrollPct, setScrollPct] = useState<number>(0);
  const [activeChapter, setActiveChapter] = useState<number>(0);
  const [autoTour, setAutoTour] = useState<boolean>(false);
  const [contrastMode, setContrastMode] = useState<"SCAM_48K" | "FAMILY_500">("SCAM_48K");
  const [sampleLang, setSampleLang] = useState<Exclude<AssistantLanguageCode, "auto">>("en");
  const [speakingSample, setSpeakingSample] = useState<boolean>(false);

  const chapterConfig = CHAPTERS[activeChapter] || CHAPTERS[0];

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

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const next = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      progressRef.current = next;
      setScrollPct(Math.round(next * 100));
      setActiveChapter(resolveChapterIndexFromProgress(next));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!autoTour) return;
    const timer = window.setInterval(() => {
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      if (window.scrollY >= maxScroll - 8) {
        setAutoTour(false);
        return;
      }
      window.scrollBy({ top: 10, behavior: "auto" });
    }, 32);
    return () => window.clearInterval(timer);
  }, [autoTour]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const jumpToChapter = (chapterId: string) => {
    setAutoTour(false);
    document.getElementById(chapterId)?.scrollIntoView({ behavior: "smooth", block: "start" });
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

  return (
    <div
      className="relative min-h-screen transition-colors duration-700"
      style={{
        backgroundColor: chapterConfig.bgColor,
        color: chapterConfig.inkColor,
      }}
    >
      {/* LAYER 0: Morphing Blob + Neon Ambient Glow + Giant Display Wordmark BEHIND 3D Stage */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 overflow-hidden pointer-events-none flex items-center justify-center"
      >
        {/* Soft Antigravity Neon Bloom */}
        <div
          className="absolute w-[680px] h-[680px] rounded-full blur-[110px] opacity-35 transition-colors duration-700"
          style={{
            background: `radial-gradient(circle, ${chapterConfig.blobColor} 0%, transparent 68%)`,
            transform: `translate(${Math.sin(scrollPct * 0.08) * 35}px, ${Math.cos(scrollPct * 0.06) * 24}px)`,
          }}
        />

        {/* Organic Sculptural Shape echoing Reference Video */}
        <svg
          viewBox="0 0 600 600"
          className="w-[460px] h-[460px] md:w-[560px] md:h-[560px] opacity-80 transition-transform duration-500"
          style={{
            transform: `rotate(${scrollPct * 1.4}deg) scale(${1 + Math.sin(scrollPct * 0.06) * 0.06})`,
          }}
        >
          <path
            d="M448.5,146.2C498.8,199.4,522.4,280.1,499.6,349.8C476.8,419.5,407.6,478.2,331.2,494.6C254.8,511,171.2,485.1,121.8,430.5C72.4,375.9,57.2,292.6,81.4,220.4C105.6,148.2,169.2,87.1,244.4,70.6C319.6,54.1,398.2,93,448.5,146.2Z"
            fill={chapterConfig.blobColor}
            fillOpacity="0.22"
          />
          <circle
            cx="470"
            cy="155"
            r="6"
            fill="none"
            stroke={chapterConfig.accentColor}
            strokeWidth="2.2"
          />
          <path
            d="M110,165 Q138,142 162,168"
            fill="none"
            stroke={chapterConfig.accentColor}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M440,420 Q468,402 488,430"
            fill="none"
            stroke={chapterConfig.accentColor}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>

        {/* Giant Bold Typographic Wordmark Behind the 3D Folded-W Shield */}
        <div className="absolute inset-0 flex items-center justify-center px-4 select-none">
          <span
            className="font-display font-bold tracking-[-0.045em] uppercase text-center leading-none transition-all duration-500"
            style={{
              fontSize: "clamp(3.8rem, 13vw, 12.2rem)",
              color: chapterConfig.inkColor,
              opacity: 0.9,
              transform: `translateY(${Math.sin(scrollPct * 0.05) * -12}px)`,
            }}
          >
            {chapterConfig.wordmark}
          </span>
        </div>
      </div>

      {/* LAYER 1: Sticky Transparent WebGL Centerpiece (in front of wordmark) */}
      <div className="fixed inset-0 z-10 pointer-events-none flex items-center justify-center">
        <div className="w-full h-full pointer-events-auto">
          <ScrollHero3D scrollProgressRef={progressRef} activeChapter={activeChapter} />
        </div>
      </div>

      {/* LAYER 2: Minimal Top Floating Bar */}
      <header className="fixed top-0 inset-x-0 z-50 px-4 lg:px-8 py-3 pointer-events-none">
        <div className="max-w-[1440px] mx-auto flex flex-wrap lg:flex-nowrap items-center justify-between gap-3 pointer-events-auto rounded-2xl bg-white/75 backdrop-blur-xl border border-black/8 shadow-[0_14px_40px_-24px_rgba(30,22,36,0.28)] px-4 py-2">
          <div className="flex items-center gap-2.5 shrink-0">
            <WinchLogo size={34} variant="violet" />
            <div className="whitespace-nowrap">
              <div className="flex items-center gap-2">
                <span className="font-display font-bold text-lg tracking-tight text-[#191124]">
                  WINCH
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#5B28EE]/10 border border-[#5B28EE]/25 text-[10px] font-mono font-semibold text-[#5B28EE]">
                  SIMULATED PoC
                </span>
              </div>
              <p className="text-[10px] text-[#5B5266] hidden sm:block">
                Pause the scam before the PIN drops • Google Buildathon India
              </p>
            </div>
          </div>

          <nav className="hidden xl:flex items-center gap-1 whitespace-nowrap">
            {CHAPTERS.map((chap, idx) => (
              <button
                key={chap.id}
                type="button"
                onClick={() => jumpToChapter(chap.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  activeChapter === idx
                    ? "bg-[#191124] text-white"
                    : "text-[#4B4256] hover:bg-black/5"
                }`}
              >
                {chap.navLabel}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0 whitespace-nowrap">
            <ApiConnectionPill
              backendOnline={backendOnline}
              offlineLabel="DEMO FALLBACK"
              apiUrl={apiUrl}
              onChangeApiUrl={onChangeApiUrl}
              surfaceTone="light"
            />
            <a
              href={resolvedApkUrl}
              download="winch-companion-poc.apk"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-black/10 hover:border-[#5B28EE]/45 text-xs font-semibold text-[#191124]"
            >
              <Download className="w-3.5 h-3.5 text-[#5B28EE]" />
              APK
            </a>
            {user ? (
              <button
                type="button"
                onClick={onEnterConsole}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#5B28EE] to-[#E04F7B] text-white text-xs font-semibold shadow-md hover:opacity-95 flex items-center gap-1.5 cursor-pointer"
              >
                Open Sakura Console
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#5B28EE] to-[#E04F7B] text-white text-xs font-semibold shadow-md hover:opacity-95 flex items-center gap-1.5 cursor-pointer"
              >
                Sakura Sign In
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* LAYER 3: Asymmetric Editorial Story Chapters Floating Over the Interactive 3D Stage */}
      <main className="relative z-20 pointer-events-none pt-24 pb-28">
        {/* CHAPTER 1: WINCH GOAL & PUNCHLINE */}
        <section
          id="chapter-goal"
          className="min-h-[92vh] max-w-[1440px] mx-auto px-5 md:px-10 py-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-6"
        >
          <div className="lg:col-span-4 max-w-[360px] space-y-3.5 pointer-events-auto">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 backdrop-blur-md border border-[#5B28EE]/25 text-[11px] font-mono font-semibold text-[#5B28EE]">
              <Sparkles className="w-3.5 h-3.5" />
              ISSUING-BANK CONTEXTUAL SHIELD
            </span>
            <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight leading-[1.12] text-[#191124]">
              Pause the scam <br />
              before the PIN drops.
            </h1>
            <p className="text-sm text-[#3F364C] leading-relaxed bg-white/65 backdrop-blur-md p-4 rounded-2xl border border-black/6">
              Scammers drain <strong>₹22,845+ Cr/year</strong> in India using live coercion calls and
              screen-sharing—forcing victims to authenticate their own transfers. WINCH fuses handset
              call/screen state with issuing-bank payee &amp; OTP timing in{" "}
              <strong>under 50 ms</strong>, holding only high-risk strangers without breaking everyday UPI.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={user ? onEnterConsole : onOpenAuth}
                className="px-5 py-2.5 rounded-xl bg-[#191124] hover:bg-[#2C1E3F] text-white text-xs font-semibold flex items-center gap-2 shadow-lg cursor-pointer"
              >
                {user ? "Launch Sakura Console" : "Sign In • Try Live Demo"}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => jumpToChapter("chapter-contrast")}
                className="px-4 py-2.5 rounded-xl bg-white/85 border border-black/12 text-xs font-semibold text-[#191124] hover:bg-white cursor-pointer"
              >
                See Same-Call Proof
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 hidden lg:block" />

          {/* Clean Hairline Spec Sheet (inspired directly by reference video) */}
          <div className="lg:col-span-4 flex flex-col justify-end lg:items-end pointer-events-auto">
            <div className="w-full max-w-[300px] bg-white/75 backdrop-blur-md rounded-2xl p-5 border border-black/8">
              <div className="text-xl font-display font-bold text-[#191124] mb-3">
                &lt; 50 ms Gate
              </div>
              <div className="divide-y divide-black/12 text-xs">
                {HERO_SPECS.map((spec) => (
                  <div key={spec.label} className="py-2.5 flex flex-col gap-0.5">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#6D637A]">
                      {spec.label}
                    </span>
                    <span className="font-semibold text-[#191124]">{spec.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* CHAPTER 2: WHY WE CHOSE THIS (COERCION GAP) */}
        <section
          id="chapter-threat"
          className="min-h-[90vh] max-w-[1440px] mx-auto px-5 md:px-10 py-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-6"
        >
          <div className="lg:col-span-4 space-y-4 pointer-events-auto bg-white/78 backdrop-blur-md p-6 rounded-3xl border border-[#E11D48]/18">
            <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#E11D48] font-semibold">
              02 • Why Static Rules Miss Authorized Push Fraud
            </span>
            <h2 className="font-display text-2xl md:text-3xl font-bold text-[#241118]">
              It’s YOUR finger entering the UPI PIN—under panic.
            </h2>
            <p className="text-xs md:text-sm text-[#4A2D36] leading-relaxed">
              Legacy fraud engines only check IP and velocity—so when a fraudster pretending to be{" "}
              <strong>CBI, Police, RBI, or Bank KYC</strong> keeps a victim on WhatsApp/AnyDesk and talks
              them through transferring to a new mule, old systems approve it in milliseconds.
            </p>
            <div className="pt-2 border-t border-black/10 space-y-2 text-xs">
              <div className="flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-[#E11D48] shrink-0 mt-0.5" />
                <span>
                  <strong>Channel Realism:</strong> Own Bank App SDK reads AudioManager + DisplayManager;
                  3rd-party UPI apps leave handset signals honestly as <code className="font-mono">UNKNOWN</code>.
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 hidden lg:block" />

          <div className="lg:col-span-4 pointer-events-auto lg:flex lg:justify-end">
            <div className="w-full max-w-[310px] bg-white/78 backdrop-blur-md p-5 rounded-2xl border border-black/8 space-y-2 divide-y divide-black/10 text-xs">
              <div className="pb-2 font-display font-bold text-base text-[#241118]">
                Zero Consumer Spying Guarantee
              </div>
              <div className="pt-2">No microphone recording or wiretapping</div>
              <div className="pt-2">No SMS inbox reading or GPay screen overlays</div>
              <div className="pt-2">Issuing Bank retains 100% regulatory decision ownership</div>
            </div>
          </div>
        </section>

        {/* CHAPTER 3: SYNC HYBRID PRECISION + ASYNC GEMMA 4 ARCHITECTURE */}
        <section
          id="chapter-engine"
          className="min-h-[90vh] max-w-[1440px] mx-auto px-5 md:px-10 py-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-6"
        >
          <div className="lg:col-span-4 space-y-3 pointer-events-auto bg-white/80 backdrop-blur-md p-6 rounded-3xl border border-[#059669]/20">
            <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#059669] font-semibold">
              03 • Hybrid Real-Time Core
            </span>
            <h2 className="font-display text-2xl md:text-3xl font-bold text-[#0F211B]">
              Calibrated ML + SHAP in 13.5 ms p95. Never an LLM on the payment rail.
            </h2>
            <p className="text-xs text-[#2B4B40] leading-relaxed">
              Trained on PaySim + Scam-Ham India priors across 40,000 customer-disjoint rows. Sync rules +
              isotonic calibrated HistGradientBoosting decide <strong>ALLOW / WARN / INTERVENE</strong>, while{" "}
              <strong>Google Gemma 4 + RAG</strong> wakes up strictly off-path for explanations &amp; recovery.
            </p>
          </div>

          <div className="lg:col-span-4 hidden lg:block" />

          <div className="lg:col-span-4 pointer-events-auto lg:flex lg:justify-end">
            <div className="w-full max-w-[320px] bg-white/80 backdrop-blur-md p-5 rounded-2xl border border-black/8 divide-y divide-black/10 text-xs space-y-2">
              <div className="font-display font-bold text-base text-[#0F211B]">4-Stage Stack</div>
              <div className="pt-2">
                <strong>01.</strong> Tri-State Signals (TRUE / FALSE / UNKNOWN)
              </div>
              <div className="pt-2">
                <strong>02.</strong> Sync Rules + HistGB + SHAP (&lt;50 ms)
              </div>
              <div className="pt-2">
                <strong>03.</strong> Shadow Mode / Bank Authorization Gate
              </div>
              <div className="pt-2">
                <strong>04.</strong> Async Pub/Sub + Gemma 4 + 1930 Evidence
              </div>
            </div>
          </div>
        </section>

        {/* CHAPTER 4: INTERACTIVE SAME-CALL CONTRAST PROOF */}
        <section
          id="chapter-contrast"
          className="min-h-[90vh] max-w-[1440px] mx-auto px-5 md:px-10 py-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-6"
        >
          <div className="lg:col-span-5 pointer-events-auto bg-white/85 backdrop-blur-md p-6 rounded-3xl border border-[#6D28D9]/22 space-y-4">
            <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#6D28D9] font-semibold">
              04 • Interactive Precision Proof (Same Active Call)
            </span>
            <h2 className="font-display text-2xl md:text-3xl font-bold text-[#1A1228]">
              Stops coercion. Lets normal mom-calls pass.
            </h2>

            <div className="grid grid-cols-2 gap-2 bg-[#F5F0FF] p-1 rounded-xl border border-[#6D28D9]/15">
              <button
                type="button"
                onClick={() => setContrastMode("SCAM_48K")}
                className={`py-2 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  contrastMode === "SCAM_48K"
                    ? "bg-[#E11D48] text-white shadow-sm"
                    : "text-[#4B4256] hover:bg-white/60"
                }`}
              >
                ₹48,000 Stranger
              </button>
              <button
                type="button"
                onClick={() => setContrastMode("FAMILY_500")}
                className={`py-2 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  contrastMode === "FAMILY_500"
                    ? "bg-[#059669] text-white shadow-sm"
                    : "text-[#4B4256] hover:bg-white/60"
                }`}
              >
                ₹500 Family Payee
              </button>
            </div>

            {contrastMode === "SCAM_48K" ? (
              <div className="p-4 rounded-2xl bg-[#FFF1F2] border border-[#E11D48]/30 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#9F1239]">
                    ACTIVE CALL + NEW PAYEE (8 min) + OTP
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#E11D48] text-white font-mono text-[11px] font-bold">
                    99 • INTERVENE
                  </span>
                </div>
                <p className="text-xs text-[#4C1D24]">
                  Holding payment safely BEFORE UPI PIN finalization and waking up Gemma 4 for calm
                  intervention &amp; 1930 readiness.
                </p>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-[#ECFDF5] border border-[#059669]/30 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#065F46]">
                    EXACT SAME ACTIVE CALL + KNOWN PAYEE
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#059669] text-white font-mono text-[11px] font-bold">
                    38 • ALLOW
                  </span>
                </div>
                <p className="text-xs text-[#134E4A]">
                  Customer is calling Mom to confirm ₹500 groceries. Known payee age &amp; low amount
                  deviation clear cleanly with zero annoying pop-up.
                </p>
              </div>
            )}
          </div>
          <div className="lg:col-span-7 hidden lg:block" />
        </section>

        {/* CHAPTER 5: PAN-INDIA 8-LANGUAGE VOICE GEMMA 4 GUARDIAN */}
        <section
          id="chapter-guardian"
          className="min-h-[90vh] max-w-[1440px] mx-auto px-5 md:px-10 py-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-6"
        >
          <div className="lg:col-span-6 hidden lg:block" />
          <div className="lg:col-span-6 pointer-events-auto bg-white/85 backdrop-blur-md p-6 rounded-3xl border border-[#DB2777]/22 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#DB2777] font-semibold">
                05 • Human-Like Gemma 4 Guardian (8 Indian Languages)
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#FCE7F3] text-[#9D174D] font-mono text-[10px] font-semibold">
                OPT-IN VOICE • NEVER BACKGROUND SPYING
              </span>
            </div>

            <h2 className="font-display text-2xl md:text-3xl font-bold text-[#25121E]">
              Investigates calmly, speaks naturally &amp; guides post-loss 1930 recovery.
            </h2>

            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(LANDING_LANGUAGE_SAMPLES) as Exclude<AssistantLanguageCode, "auto">[]).map(
                (code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setSampleLang(code)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      sampleLang === code
                        ? "bg-[#DB2777] text-white"
                        : "bg-[#FFF5F9] border border-[#DB2777]/20 text-[#4A2538] hover:bg-[#FCE7F3]"
                    }`}
                  >
                    {LANDING_LANGUAGE_SAMPLES[code].label}
                  </button>
                )
              )}
            </div>

            <div className="p-4 rounded-2xl bg-[#FFF7FA] border border-[#DB2777]/22 space-y-3">
              <p className="text-sm text-[#25121E] leading-relaxed font-medium">
                “{LANDING_LANGUAGE_SAMPLES[sampleLang].text}”
              </p>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-[#7C4B65]">
                  Locale: {LANDING_LANGUAGE_SAMPLES[sampleLang].locale}
                </span>
                <button
                  type="button"
                  onClick={toggleSpeakSample}
                  className="px-3 py-1.5 rounded-xl bg-[#5B28EE] hover:bg-[#4B1CD6] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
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
        </section>

        {/* CHAPTER 6: GOOGLE CLOUD SOVEREIGNTY, ANDROID APK QR & SAKURA CONSOLE ENTRY */}
        <section
          id="chapter-enter"
          className="min-h-[90vh] max-w-[1440px] mx-auto px-5 md:px-10 py-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-6"
        >
          <div className="lg:col-span-5 pointer-events-auto bg-white/88 backdrop-blur-md p-6 rounded-3xl border border-[#4F46E5]/25 space-y-4 shadow-xl">
            <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#4F46E5] font-semibold flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5" />
              06 • Google-Native Stack + Minimalistic Android APK
            </span>
            <h2 className="font-display text-2xl md:text-3xl font-bold text-[#14142B]">
              Test in your browser or on Android right now.
            </h2>
            <p className="text-xs text-[#3C3B5C] leading-relaxed">
              Built natively for <strong>Google Cloud India (asia-south1)</strong>: Cloud Run, Vertex AI{" "}
              <code className="font-mono">gemma-4-26b-a4b-it</code>,{" "}
              <code className="font-mono">gemini-embedding-001</code>, Cloud Pub/Sub &amp; Cloud SQL.
              Scan or download our Sakura Demo Bank APK (<code className="font-mono">FLAG_SECURE</code> +
              live Audio/Display sensors + built-in 8-language Voice Guardian).
            </p>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 p-3.5 rounded-2xl bg-[#F6F4FF] border border-[#4F46E5]/18">
              <div className="p-2 rounded-xl bg-white border border-black/8 shrink-0">
                <QRCodeSVG value={resolvedApkUrl} size={86} />
              </div>
              <div className="space-y-1.5 text-xs min-w-0">
                <div className="font-semibold text-[#14142B]">WINCH Companion APK (PoC)</div>
                <div className="text-[11px] font-mono text-[#5B527A] truncate">
                  {apkMeta?.size_mb ? `${apkMeta.size_mb} MB` : "Bundled Build"} • Zero Banned Permissions
                </div>
                {apkMeta?.sha256 && (
                  <div className="text-[10px] font-mono text-[#6D658C] truncate">
                    SHA-256: {apkMeta.sha256.slice(0, 16)}…
                  </div>
                )}
                <a
                  href={resolvedApkUrl}
                  download="winch-companion-poc.apk"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-[11px] font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download APK
                </a>
              </div>
            </div>

            <button
              type="button"
              onClick={user ? onEnterConsole : onOpenAuth}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#5B28EE] to-[#E04F7B] text-white text-sm font-semibold shadow-lg hover:opacity-95 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              {user ? "Open Authenticated Sakura Console" : "Sign In to Sakura Console"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="lg:col-span-3 hidden lg:block" />

          <div className="lg:col-span-4 pointer-events-auto">
            <div className="rounded-3xl overflow-hidden border border-black/10 shadow-2xl bg-white/80 backdrop-blur-md">
              <img
                src="/assets/sakura-companion-showcase.jpg"
                alt="Minimalistic WINCH Sakura Companion Android Phone"
                className="w-full h-56 object-cover"
              />
              <div className="p-4 flex items-center justify-between text-xs">
                <span className="font-semibold text-[#14142B] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#059669]" />
                  Live Audio + Display Sensors
                </span>
                <span className="font-mono text-[10px] text-[#5B28EE]">com.winch.companion</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* LAYER 4: Sleek Floating Bottom Scrubber Dock (echoing uploaded reference video player bar) */}
      <div className="fixed bottom-4 inset-x-0 z-40 px-4 pointer-events-none">
        <div className="max-w-[760px] mx-auto pointer-events-auto rounded-full bg-white/85 backdrop-blur-xl border border-black/10 shadow-[0_18px_45px_-16px_rgba(30,22,36,0.35)] px-3 py-2 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setAutoTour((v) => !v)}
            className="w-8 h-8 rounded-full bg-[#191124] hover:bg-[#5B28EE] text-white flex items-center justify-center shrink-0 transition cursor-pointer"
            title={autoTour ? "Pause automatic showcase scroll" : "Auto-glide showcase tour"}
          >
            {autoTour ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
          </button>

          <div className="flex-1 flex items-center gap-1.5">
            {CHAPTERS.map((chap, idx) => (
              <button
                key={chap.id}
                type="button"
                onClick={() => jumpToChapter(chap.id)}
                className="flex-1 group flex flex-col gap-1 cursor-pointer text-left"
                title={`Jump to ${chap.navLabel}`}
              >
                <div className="h-1.5 w-full rounded-full bg-black/10 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: idx < activeChapter ? "100%" : idx === activeChapter ? "100%" : "0%",
                      backgroundColor: idx === activeChapter ? chapterConfig.accentColor : "#191124",
                      opacity: idx === activeChapter ? 1 : 0.45,
                    }}
                  />
                </div>
                <span className="hidden md:block text-[9px] font-mono font-semibold uppercase tracking-wider text-[#4B4256] truncate">
                  {chap.navLabel}
                </span>
              </button>
            ))}
          </div>

          <span className="text-[11px] font-mono font-semibold text-[#191124] tabular-nums shrink-0 px-2">
            {scrollPct}%
          </span>
        </div>
      </div>
    </div>
  );
}
