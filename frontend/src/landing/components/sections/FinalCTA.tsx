import { useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, Copy, Download, Mail } from 'lucide-react';
import { UserProfile } from '../../../api';
import { contact } from '../../config/site';
import { Reveal } from '../ui/Reveal';

export interface FinalCTAProps {
  readonly user: UserProfile | null;
  readonly apkUrl: string;
  readonly legacyConsoleUrl: string;
  readonly onOpenAuth: () => void;
  readonly onEnterConsole: () => void;
}

export function FinalCTA({
  user,
  apkUrl,
  legacyConsoleUrl,
  onOpenAuth,
  onEnterConsole,
}: FinalCTAProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(contact.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard API unavailable; mailto link remains directly usable
    }
  };

  return (
    <section
      id="contact"
      aria-labelledby="contact-title"
      className="relative overflow-hidden bg-navy py-28 text-white sm:py-36"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="grid-dark absolute inset-0 opacity-75" />
        <div
          className="absolute bottom-[-35%] left-1/2 h-[620px] w-[960px] -translate-x-1/2 rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(closest-side, rgba(100,45,230,0.48), rgba(73,32,184,0.22) 52%, transparent 78%)',
          }}
        />
      </div>

      <div className="container-x relative z-10">
        <Reveal className="mx-auto max-w-3xl text-center">
          <div className="mx-auto mb-6 flex justify-center">
            <img
              src="/brand/winch-mark.png"
              alt="WINCH"
              className="h-11 w-auto drop-shadow-[0_10px_28px_rgba(100,45,230,0.7)]"
            />
          </div>
          <p className="eyebrow-dark">Partner with WINCH</p>
          <h2
            id="contact-title"
            className="mt-4 text-balance text-[2.25rem] font-semibold leading-[1.06] tracking-[-0.035em] text-white sm:text-[3.2rem] lg:text-[3.75rem]"
          >
            Let&apos;s build a safer digital banking ecosystem.
          </h2>
          <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-white/75 sm:text-lg">
            We&apos;re partnering with forward-thinking banks and financial institutions ready to stop social-engineering
            scams at the payment moment.
          </p>

          <div className="mt-10 flex flex-col items-center justify-center gap-3.5 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              onClick={user ? onEnterConsole : onOpenAuth}
              className="group inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-xl bg-purple px-7 text-[15px] font-semibold text-white shadow-[0_14px_38px_-10px_rgba(100,45,230,0.85),inset_0_1px_0_rgba(255,255,255,0.22)] transition hover:bg-violet active:translate-y-px cursor-pointer"
            >
              {user ? 'Open Live Console' : 'Sign In • Live Console'}
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>

            <a
              href={apkUrl}
              download="winch-demobank-poc.apk"
              className="inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-xl border border-lavender/35 bg-white/[0.06] px-5 text-[14px] font-semibold text-white transition hover:border-lavender/70 hover:bg-white/[0.12] active:translate-y-px"
            >
              <Download className="h-4 w-4 shrink-0 text-lavender" aria-hidden="true" />
              Download Updated APK
            </a>

            <a
              href={legacyConsoleUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-white/[0.03] px-5 text-[13.5px] font-medium text-white/90 transition hover:border-lavender/50 hover:text-white active:translate-y-px"
            >
              Risk Console (/console)
              <ArrowUpRight className="h-4 w-4 shrink-0 text-lavender" aria-hidden="true" />
            </a>

            <a
              href={`mailto:${contact.email}?subject=${encodeURIComponent('WINCH — Partnership & Demo Inquiry')}`}
              className="group inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-xl border border-lavender/30 bg-white/[0.04] px-5 text-[13.5px] font-medium text-white/90 transition hover:border-lavender/60 hover:bg-white/[0.08] active:translate-y-px"
            >
              <Mail className="h-4 w-4 shrink-0 text-lavender" aria-hidden="true" />
              Get in Touch
            </a>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex h-12 items-center gap-2.5 whitespace-nowrap rounded-xl border border-lavender/30 bg-white/[0.04] px-5 font-mono text-[13px] text-white/90 backdrop-blur-md transition hover:border-lavender/60 hover:bg-white/[0.08] active:translate-y-px cursor-pointer"
              aria-label={`Copy ${contact.email}`}
            >
              <span>{contact.email}</span>
              {copied ? (
                <Check className="h-4 w-4 text-lavender" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-lavender/80" aria-hidden="true" />
              )}
            </button>
          </div>
          {copied && (
            <p className="mt-3 font-mono text-[11px] text-lavender" role="status">
              Copied {contact.email} to clipboard
            </p>
          )}
        </Reveal>
      </div>
    </section>
  );
}
