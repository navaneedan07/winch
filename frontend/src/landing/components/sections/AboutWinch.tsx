import { Check } from 'lucide-react';
import { Reveal } from '../ui/Reveal';

const PILLARS = [
  'Context-aware fraud detection built for social-engineering pressure',
  'Real-time intervention at the exact payment moment',
  'Explainable risk decisions for customers and fraud analysts',
  'Prevention and guided post-fraud recovery in a single bank workflow',
];

export function AboutWinch() {
  return (
    <section
      id="about"
      aria-labelledby="about-title"
      className="relative border-t border-navy/8 bg-white py-24 text-navy sm:py-32"
    >
      <div className="container-x">
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-20">
          <Reveal>
            <p className="eyebrow-light">About WINCH</p>
            <h2
              id="about-title"
              className="mt-4 text-balance text-[2rem] font-semibold leading-[1.08] tracking-[-0.03em] text-navy sm:text-[2.65rem] lg:text-[3.1rem]"
            >
              Built for banks protecting customers under pressure.
            </h2>
            <p className="mt-6 text-lg leading-relaxed text-grey">
              WINCH is a financial security technology startup building an intelligent safety and intervention layer for
              banks and financial institutions. We focus on the hardest problem in modern digital payments: scams where
              customers are manipulated into authorising transfers themselves.
            </p>
            <figure className="mt-8 rounded-2xl border border-purple/20 bg-surface p-6">
              <figcaption className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-purple">
                Our mission
              </figcaption>
              <blockquote className="mt-2.5 text-[17px] font-medium leading-relaxed text-navy">
                Make digital payments safer by detecting the pressure behind suspicious transactions — not just
                analysing the transaction itself.
              </blockquote>
            </figure>
          </Reveal>

          <Reveal delay={0.1} className="rounded-3xl border border-purple/15 bg-navy p-8 text-white shadow-[0_28px_80px_-28px_rgba(22,13,50,0.65)] sm:p-10">
            <div className="flex items-center gap-3">
              <img src="/brand/winch-mark.png" alt="WINCH" className="h-8 w-auto" />
              <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-lavender">
                Financial Security Infrastructure
              </span>
            </div>

            <p className="mt-6 text-xl font-semibold leading-snug tracking-tight text-white">
              Stops scams at the payment moment.
            </p>
            <p className="mt-3 text-[14.5px] leading-relaxed text-white/70">
              Designed from day one to integrate alongside existing banking apps, fraud operations and compliance
              requirements.
            </p>

            <ul className="mt-7 space-y-3.5 border-t border-white/10 pt-6">
              {PILLARS.map((item) => (
                <li key={item} className="flex items-start gap-3 text-[14px] leading-relaxed text-white/90">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-purple/40 text-lavender">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
