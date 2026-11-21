import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Cloud,
  Download,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { platform } from '../../config/site';
import { Reveal } from '../ui/Reveal';
import { SectionHeading } from '../ui/SectionHeading';

const LANGUAGE_SAMPLES = [
  {
    code: 'en',
    label: 'English',
    locale: 'en-IN',
    text: 'Take a slow breath — WINCH paused this transfer safely before money left. No real police or CBI officer ever asks for UPI verification.',
  },
  {
    code: 'hi',
    label: 'हिंदी',
    locale: 'hi-IN',
    text: 'घबराएं नहीं — आपका पैसा निकलने से पहले रोक लिया गया है। असली पुलिस या बैंक कभी कॉल पर वेरिफिकेशन पैसे नहीं मांगते।',
  },
  {
    code: 'ta',
    label: 'தமிழ்',
    locale: 'ta-IN',
    text: 'பதற்றப்பட வேண்டாம் — உங்கள் பணம் பாதுகாப்பாக நிறுத்தப்பட்டுள்ளது. உண்மையான காவல்துறை போனில் பணம் கேட்க மாட்டார்கள்.',
  },
  {
    code: 'te',
    label: 'తెలుగు',
    locale: 'te-IN',
    text: 'భయపడకండి — మీ డబ్బు బయటకు వెళ్ళకముందే సురక్షితంగా ఆపబడింది. నిజమైన పోలీసులు కాల్‌లో డబ్బు అడగరు.',
  },
  {
    code: 'kn',
    label: 'ಕನ್ನಡ',
    locale: 'kn-IN',
    text: 'ಗಾಬರಿಯಾಗಬೇಡಿ — ಹಣ ಕಡಿತವಾಗುವ ಮುನ್ನವೇ ಸುರಕ್ಷಿತವಾಗಿ ತಡೆಯಲಾಗಿದೆ. ನಿಜವಾದ ಪೊಲೀಸರು ಕರೆಯಲ್ಲಿ ಹಣ ಕೇಳುವುದಿಲ್ಲ.',
  },
  {
    code: 'ml',
    label: 'മലയാളം',
    locale: 'ml-IN',
    text: 'പേടിക്കേണ്ടതില്ല — പണം നഷ്ടമാകുന്നതിന് മുമ്പ് സുരക്ഷിതമായി തടഞ്ഞിട്ടുണ്ട്. യഥാർത്ഥ പോലീസ് ഫോണിൽ പണം ആവശ്യപ്പെടില്ല.',
  },
  {
    code: 'mr',
    label: 'मराठी',
    locale: 'mr-IN',
    text: 'घाबरू नका — पैसे जाण्यापूर्वीच सुरक्षितपणे थांबवले आहेत. खरे पोलीस कधीही फोनवर पैसे मागत नाहीत.',
  },
  {
    code: 'bn',
    label: 'বাংলা',
    locale: 'bn-IN',
    text: 'ভয় পাবেন না — টাকা কাটার আগেই নিরাপদে থামানো হয়েছে। আসল পুলিশ বা ব্যাংক ফোনে টাকা চায় না।',
  },
] as const;

export function LivePlatformApk() {
  const [gcpLive, setGcpLive] = useState<boolean>(false);
  const [contrastMode, setContrastMode] = useState<'SCAM_48K' | 'FAMILY_500'>('SCAM_48K');
  const [selectedLang, setSelectedLang] = useState<string>('en');
  const [speaking, setSpeaking] = useState<boolean>(false);

  const activeSample =
    LANGUAGE_SAMPLES.find((item) => item.code === selectedLang) ?? LANGUAGE_SAMPLES[0];

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${platform.apiBaseUrl}/health`, { signal: controller.signal })
      .then((res) => {
        if (res.ok) setGcpLive(true);
      })
      .catch(() => {
        // Cloud Run API health check failed or offline; keep graceful Ready label
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const toggleVoice = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(activeSample.text);
    utterance.lang = activeSample.locale;
    utterance.rate = 0.95;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <section
      id="live-platform"
      aria-labelledby="live-platform-title"
      className="relative border-t border-white/10 bg-navy py-24 text-white sm:py-32"
    >
      <div className="container-x">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <SectionHeading
            id="live-platform-title"
            theme="dark"
            eyebrow="Live GCP Prototype & Android App"
            title="Test the full WINCH platform right now."
            lead="Deployed live on Google Cloud (asia-south1 Mumbai) with the interactive 3D War Room, 13-Signal Provenance Board, Server Bank EWS, Kekava Call Engine, and zero-spy Android Companion APK."
          />
          <Reveal className="inline-flex items-center gap-2 self-start rounded-full border border-lavender/35 bg-purple/20 px-3.5 py-1.5 font-mono text-[11px] font-medium text-white lg:self-auto">
            <span
              className={`h-2 w-2 rounded-full ${
                gcpLive ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-lavender'
              }`}
            />
            {gcpLive ? 'GCP Cloud Run Live (asia-south1)' : 'GCP Cloud Run Ready (asia-south1)'}
          </Reveal>
        </div>

        {/* Row 1: Live Console + Android Companion APK */}
        <div className="mt-12 grid gap-5 lg:grid-cols-2">
          <Reveal className="flex flex-col justify-between gap-6 rounded-2xl border border-white/10 bg-navy-surface p-7 sm:p-8">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-lavender/25 bg-purple/25 text-lavender">
                  <Cloud className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="rounded-full border border-lavender/35 bg-purple/20 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-white">
                  Vertex AI Gemma 4 • PR-AUC 0.8102
                </span>
              </div>
              <h3 className="text-xl font-semibold tracking-tight text-white">
                Interactive 3D War Room &amp; Risk Team Console
              </h3>
              <p className="text-[14px] leading-relaxed text-white/70">
                Explore real-time scoring across all 13 signals (S01–S13), Server Bank EWS
                anti-forgery toggles (SIM swap / new device), Kekava call-content flags, calibrated
                SHAP explanations, and consented 1930 authority report packs.
              </p>
              <ul className="space-y-2 pt-1 text-[13px] text-white/80">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-lavender" aria-hidden="true" />
                  1-click role login (Bank Fraud Analyst / Bank Policy Admin / Sandbox)
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-lavender" aria-hidden="true" />
                  Calibrated HistGB + SHAP in ~11–14 ms (&lt; 50 ms sync gate, zero LLMs on rail)
                </li>
              </ul>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href={platform.consoleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-purple px-5 text-[13.5px] font-semibold text-white shadow-[0_10px_28px_-8px_rgba(100,45,230,0.85)] transition hover:bg-violet"
              >
                Launch Live Console
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href={platform.legacyConsoleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-lavender/30 bg-white/[0.04] px-4 text-[13px] font-medium text-white/90 transition hover:border-lavender/60 hover:bg-white/[0.08]"
              >
                Classic Risk Console (/console)
                <ArrowUpRight className="h-3.5 w-3.5 text-lavender" aria-hidden="true" />
              </a>
            </div>
          </Reveal>

          <Reveal
            delay={0.08}
            className="flex flex-col justify-between gap-6 rounded-2xl border border-white/10 bg-navy-surface p-7 sm:p-8"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-lavender/25 bg-purple/25 text-lavender">
                  <Smartphone className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="rounded-full border border-lavender/35 bg-purple/20 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-white">
                  6.57 MB • Zero Banned Permissions
                </span>
              </div>
              <h3 className="text-xl font-semibold tracking-tight text-white">
                WINCH Android Companion APK (PoC)
              </h3>
              <p className="text-[14px] leading-relaxed text-white/70">
                Install the Kotlin demo bank companion (<code className="font-mono text-lavender">com.winch.companion</code>)
                on an Android handset to experience live <code className="font-mono text-lavender">AudioManager</code> +{' '}
                <code className="font-mono text-lavender">DisplayManager</code> detection,{' '}
                <code className="font-mono text-lavender">FLAG_SECURE</code> screen protection, and
                1-tap Same-Call scenarios connected directly to GCP.
              </p>
              <ul className="space-y-2 pt-1 text-[13px] text-white/80">
                <li className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-lavender" aria-hidden="true" />
                  0% Call Recording • 0% SMS Reading • 0% Accessibility Spying • 0% Overlays
                </li>
                <li className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-lavender" aria-hidden="true" />
                  Built-in 8-Language Gemma 4 Voice Guardian &amp; 1-tap 1930 helpline dialer
                </li>
              </ul>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href={platform.apkDownloadUrl}
                download="winch-companion-poc.apk"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-purple px-5 text-[13.5px] font-semibold text-white shadow-[0_10px_28px_-8px_rgba(100,45,230,0.85)] transition hover:bg-violet"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download Companion APK
              </a>
            </div>
          </Reveal>
        </div>

        {/* Row 2: Interactive Same-Call Contrast + 8-Language Gemma 4 Voice Preview */}
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <Reveal className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-navy-deep/80 p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-lavender">
                Same-Call Precision Proof
              </span>
              <span
                className={`rounded-full px-3 py-0.5 font-mono text-[11px] font-semibold ${
                  contrastMode === 'SCAM_48K'
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-400/35'
                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                }`}
              >
                {contrastMode === 'SCAM_48K' ? '99 · INTERVENE' : '38 · ALLOW'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-navy p-1">
              <button
                type="button"
                onClick={() => setContrastMode('SCAM_48K')}
                className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                  contrastMode === 'SCAM_48K'
                    ? 'bg-rose-600 text-white'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                ₹48,000 Stranger (Active Call)
              </button>
              <button
                type="button"
                onClick={() => setContrastMode('FAMILY_500')}
                className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                  contrastMode === 'FAMILY_500'
                    ? 'bg-emerald-600 text-white'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                ₹500 Family Payee (Same Call)
              </button>
            </div>

            {contrastMode === 'SCAM_48K' ? (
              <div className="rounded-xl border border-rose-400/30 bg-rose-950/35 p-4 text-[13px] leading-relaxed text-rose-100">
                <div className="mb-1 flex items-center gap-1.5 font-semibold text-rose-300">
                  <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Active Call + Brand-New Payee (8m) + OTP / Kekava Coercion
                </div>
                Issuing bank holds ₹48,000 before UPI PIN settles, opens Risk Team case with SHAP +
                13-signal provenance, and wakes Gemma 4 in 8 languages.
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-400/30 bg-emerald-950/35 p-4 text-[13px] leading-relaxed text-emerald-100">
                <div className="mb-1 flex items-center gap-1.5 font-semibold text-emerald-300">
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Exact Same Active Call + Established Family Payee
                </div>
                Customer is calling Mom to confirm ₹500 groceries. Known payee age and normal
                amount pass cleanly with zero false warning.
              </div>
            )}
          </Reveal>

          <Reveal
            delay={0.08}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-navy-deep/80 p-6 sm:p-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-lavender">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Gemma 4 Multilingual Voice Preview
              </span>
              <span className="font-mono text-[10px] text-white/55">
                Opt-in after hold • 8 Indian languages
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {LANGUAGE_SAMPLES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setSelectedLang(lang.code)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                    selectedLang === lang.code
                      ? 'bg-purple text-white'
                      : 'border border-white/12 bg-white/[0.04] text-white/75 hover:text-white'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>

            <div className="rounded-xl border border-white/10 bg-navy p-4 space-y-2.5">
              <p className="text-[13px] leading-relaxed text-white/90">“{activeSample.text}”</p>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-white/50">
                  Locale: {activeSample.locale}
                </span>
                <button
                  type="button"
                  onClick={toggleVoice}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-purple px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-violet cursor-pointer"
                >
                  {speaking ? (
                    <>
                      <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                      Stop Audio
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Hear Gemma Guide
                    </>
                  )}
                </button>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
