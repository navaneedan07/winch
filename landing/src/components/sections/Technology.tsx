import { Blocks, Cpu, Eye, Gauge, Layers, ShieldCheck } from 'lucide-react';
import { Reveal } from '../ui/Reveal';
import { SectionHeading } from '../ui/SectionHeading';

type Status = 'Working prototype' | 'In development' | 'Pilot target' | 'By design';

const STATUS_STYLE: Record<Status, string> = {
  'Working prototype': 'border-lavender/40 bg-purple/25 text-white',
  'By design': 'border-lavender/30 bg-lavender/15 text-lavender',
  'In development': 'border-white/20 bg-white/10 text-white/85',
  'Pilot target': 'border-white/15 bg-white/5 text-white/65',
};

const TECH: { icon: typeof Cpu; title: string; body: string; status: Status }[] = [
  {
    icon: Layers,
    title: 'Multisignal fraud intelligence',
    body: 'Call state, device cues and payment behaviour are evaluated together, so no single signal triggers an unnecessary block.',
    status: 'Working prototype',
  },
  {
    icon: Gauge,
    title: 'Machine learning risk scoring',
    body: 'Transparent rules baseline paired with model-based adjustment today. Supervised scoring models will be validated with bank pilot data.',
    status: 'In development',
  },
  {
    icon: Cpu,
    title: 'Google Gemini and Gemma integration',
    body: 'Gemma assesses observed signal combinations locally; Gemini drafts optional analyst case summaries. Every decision logs the model or fallback used.',
    status: 'Working prototype',
  },
  {
    icon: Eye,
    title: 'Explainable AI',
    body: 'Each assessment outputs structured reason codes, point contributions and plain-language explanations for customers and fraud teams.',
    status: 'Working prototype',
  },
  {
    icon: ShieldCheck,
    title: 'Privacy-conscious architecture',
    body: 'Risk evaluations operate on signal categories — never recording calls, reading address books or transmitting call audio.',
    status: 'By design',
  },
  {
    icon: Blocks,
    title: 'Bank-integrated intervention workflows',
    body: 'Architected to run inside a bank’s own mobile app and payment rails under bank-controlled policy thresholds. Scoped for initial bank pilots.',
    status: 'Pilot target',
  },
];

export function Technology() {
  return (
    <section
      id="technology"
      aria-labelledby="tech-title"
      className="relative border-t border-white/10 bg-navy-deep py-24 text-white sm:py-32"
    >
      <div className="container-x">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <SectionHeading
            id="tech-title"
            theme="dark"
            eyebrow="Technology"
            title="Intelligence behind every intervention."
            lead="An explainable, privacy-first architecture built for regulated financial institutions."
          />
          <Reveal className="max-w-xs text-[13px] leading-relaxed text-white/55 lg:text-right">
            WINCH is an early-stage startup. Status labels reflect what runs in our working prototype versus what is
            scoped for bank pilots.
          </Reveal>
        </div>

        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TECH.map((t, i) => (
            <Reveal
              key={t.title}
              delay={(i % 3) * 0.08}
              className="group relative rounded-2xl border border-white/10 bg-navy/80 p-7 transition-all duration-300 hover:border-lavender/35 hover:bg-navy-surface sm:p-8"
            >
              <div className="flex items-start justify-between gap-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-lavender/25 bg-purple/20 text-lavender transition-transform duration-300 group-hover:scale-105">
                  <t.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] ${STATUS_STYLE[t.status]}`}
                >
                  {t.status}
                </span>
              </div>
              <h3 className="mt-7 text-[17.5px] font-semibold tracking-tight text-white">{t.title}</h3>
              <p className="mt-2.5 text-[14px] leading-relaxed text-white/70">{t.body}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
