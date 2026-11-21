import { lazy, Suspense, useState } from 'react';
import { motion } from 'framer-motion';
import { BadgeIndianRupee, Phone, ShieldAlert, Smartphone } from 'lucide-react';
import { use3DSupport } from '../../lib/use3DSupport';
import { Reveal } from '../ui/Reveal';
import { SectionHeading } from '../ui/SectionHeading';
import type { SignalId } from '../three/FraudEngineCanvas';

const FraudEngineCanvas = lazy(() => import('../three/FraudEngineCanvas'));

const SIGNALS: {
  id: SignalId;
  title: string;
  short: string;
  icon: typeof Phone;
  example: string;
  detail: string;
}[] = [
  {
    id: 'communication',
    title: 'Communication signals',
    short: 'Call & pressure context',
    icon: Phone,
    example: 'Active cellular call during transfer',
    detail: 'Detects whether the customer is on a live call while initiating a payment — without recording audio or reading contacts.',
  },
  {
    id: 'device',
    title: 'Device signals',
    short: 'Session & integrity cues',
    icon: Smartphone,
    example: 'Unusual session cadence & state',
    detail: 'Evaluates device-level indicators alongside the payment session to spot coached or pressured interaction patterns.',
  },
  {
    id: 'payment',
    title: 'Payment signals',
    short: 'Recipient & behaviour',
    icon: BadgeIndianRupee,
    example: 'First-time payee · 32× typical amount',
    detail: 'Compares recipient novelty and transfer size against the customer’s established payment baseline.',
  },
];

export function FraudEngine3D() {
  const [active, setActive] = useState<SignalId>('communication');
  const { supported, reducedMotion, isCompact } = use3DSupport();
  const show3D = supported && !isCompact;
  const current = SIGNALS.find((s) => s.id === active) ?? SIGNALS[0];

  return (
    <section
      id="engine"
      aria-labelledby="engine-title"
      className="relative overflow-hidden border-t border-white/10 bg-navy-deep py-24 sm:py-32"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div
          className="absolute left-1/2 top-1/2 h-[640px] w-[960px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(closest-side, rgba(100,45,230,0.22), rgba(73,32,184,0.12) 55%, transparent 78%)',
          }}
        />
      </div>

      <div className="container-x relative z-10">
        <SectionHeading
          id="engine-title"
          theme="dark"
          eyebrow="Multisignal Intelligence Engine"
          title="Three signal streams. One real-time risk decision."
          lead="Social-engineering scams rarely look suspicious from a single data point. WINCH fuses communication, device and payment signals at the exact moment a customer taps pay."
        />

        <div className="mt-14 grid items-center gap-8 lg:grid-cols-[1.2fr_0.85fr]">
          {/* 3D Visualization Stage */}
          <Reveal className="glass-dark relative h-[380px] overflow-hidden rounded-2xl sm:h-[480px]">
            <div className="absolute left-5 top-4 z-10 flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-lavender">
              <span className="h-2 w-2 rounded-full bg-lavender shadow-[0_0_10px_#B58AF5]" />
              Live Signal Convergence
            </div>

            {show3D ? (
              <Suspense fallback={<EngineFallback active={active} onSelect={setActive} />}>
                <FraudEngineCanvas activeSignal={active} reducedMotion={reducedMotion} onSelect={setActive} />
              </Suspense>
            ) : (
              <EngineFallback active={active} onSelect={setActive} />
            )}

            <div className="pointer-events-none absolute bottom-4 left-5 right-5 flex items-center justify-between text-[11px] text-white/50">
              <span>Click any signal node to inspect</span>
              <span className="font-mono text-lavender/80">WINCH CORE · ACTIVE</span>
            </div>
          </Reveal>

          {/* Interactive Signal Inspector */}
          <Reveal delay={0.1} className="space-y-3">
            {SIGNALS.map((s) => {
              const selected = s.id === active;
              const Icon = s.icon;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActive(s.id)}
                  aria-pressed={selected}
                  className={`group w-full rounded-2xl border p-5 text-left transition-all duration-300 ${
                    selected
                      ? 'border-lavender/50 bg-purple/15 shadow-[0_12px_40px_-14px_rgba(100,45,230,0.65)]'
                      : 'border-white/10 bg-white/[0.03] hover:border-lavender/25 hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                        selected
                          ? 'border-lavender/40 bg-purple text-white'
                          : 'border-white/10 bg-white/[0.04] text-lavender'
                      }`}
                    >
                      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-[15.5px] font-semibold text-white">{s.title}</h3>
                        <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-lavender/80">
                          {selected ? 'Active' : 'Inspect'}
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-[11.5px] text-lavender">{s.example}</p>
                      <p className="mt-2 text-[13.5px] leading-relaxed text-white/70">{s.detail}</p>
                    </div>
                  </div>
                </button>
              );
            })}

            {/* Combined outcome card */}
            <div className="rounded-2xl border border-lavender/30 bg-gradient-to-br from-purple/25 via-violet/15 to-navy-surface p-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-lavender">
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  Combined Assessment
                </span>
                <span className="rounded-full border border-lavender/40 bg-purple/30 px-2.5 py-0.5 font-mono text-[10.5px] font-medium text-white">
                  INTERVENE
                </span>
              </div>
              <p className="mt-2.5 text-[13.5px] leading-relaxed text-white/85">
                When <span className="font-medium text-white">{current.title.toLowerCase()}</span> align with anomalous
                payee and transfer signals, WINCH triggers a contextual bank hold before funds leave the account.
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/** Mobile & reduced-motion fallback for the 3D intelligence engine. */
function EngineFallback({ active, onSelect }: { active: SignalId; onSelect: (id: SignalId) => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 py-10">
      <div className="relative flex h-44 w-44 items-center justify-center">
        <div className="absolute inset-0 rounded-full border border-lavender/30 bg-purple/10" />
        <div className="absolute inset-4 rounded-full border border-purple/40" />
        <motion.img
          src="/brand/winch-mark.png"
          alt="WINCH Intelligence Core"
          className="relative z-10 w-24 drop-shadow-[0_12px_32px_rgba(100,45,230,0.7)]"
          animate={{ scale: [1, 1.04, 1] }}
          transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {SIGNALS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onSelect(s.id)}
            className={`rounded-full border px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.14em] transition ${
              active === s.id
                ? 'border-lavender bg-purple text-white'
                : 'border-white/15 bg-white/5 text-white/75'
            }`}
          >
            {s.title.replace(' signals', '')}
          </button>
        ))}
      </div>
    </div>
  );
}
