import { motion } from 'framer-motion';
import { LifeBuoy, Radar, ShieldHalf } from 'lucide-react';
import { Reveal } from '../ui/Reveal';
import { SectionHeading } from '../ui/SectionHeading';

const CAPABILITIES = [
  {
    key: 'DETECT',
    step: '01',
    icon: Radar,
    title: 'Identify suspicious activity early',
    body: 'Identify suspicious activity by combining communication, device and payment signals.',
    points: [
      'Live call state at the moment of payment',
      'First-time and unusual recipient checks',
      'Transfer size compared against personal baseline',
    ],
  },
  {
    key: 'INTERVENE',
    step: '02',
    icon: ShieldHalf,
    title: 'Pause before the money leaves',
    body: 'Provide contextual warnings, cooling-off periods and risk-based payment restrictions.',
    points: [
      'Plain-language contextual warnings',
      'Cooling-off friction on high-risk transfers',
      'Bank-governed holds and payment limits',
    ],
  },
  {
    key: 'GUIDE',
    step: '03',
    icon: LifeBuoy,
    title: 'Immediate recovery assistance',
    body: 'Provide immediate recovery instructions and incident-reporting assistance.',
    points: [
      'Step-by-step post-incident guidance',
      'Direct problem reporting from the receipt',
      'Structured incident timeline for bank teams',
    ],
  },
];

export function Solution() {
  return (
    <section
      id="platform"
      aria-labelledby="platform-title"
      className="relative border-t border-navy/8 bg-white py-24 text-navy sm:py-32"
    >
      <div className="container-x">
        <SectionHeading
          id="platform-title"
          theme="light"
          eyebrow="The WINCH platform"
          title="One intelligent layer. Three critical actions."
          lead="WINCH integrates into a bank's existing mobile app and payment flow — invisible during normal payments, decisive when manipulation is detected."
        />

        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {CAPABILITIES.map((c, i) => (
            <Reveal key={c.key} delay={i * 0.1}>
              <motion.article
                whileHover={{ y: -6 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-purple/15 bg-gradient-to-b from-surface to-white p-7 shadow-[0_18px_50px_-28px_rgba(73,32,184,0.32)] transition-colors hover:border-purple/45 sm:p-8"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-lavender/20 blur-2xl transition-opacity duration-500 group-hover:opacity-100 opacity-50"
                />

                <div className="relative flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple text-white shadow-[0_10px_28px_-8px_rgba(100,45,230,0.75)] transition-transform duration-300 group-hover:scale-105">
                    <c.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-[11px] font-medium tracking-[0.16em] text-grey">{c.step}</span>
                </div>

                <p className="mt-7 font-mono text-[12px] font-semibold tracking-[0.2em] text-purple">{c.key}</p>
                <h3 className="mt-2.5 text-[1.3rem] font-semibold leading-snug tracking-tight text-navy">
                  {c.title}
                </h3>
                <p className="mt-3 text-[15px] leading-relaxed text-grey">{c.body}</p>

                <ul className="mt-6 space-y-2.5 border-t border-navy/8 pt-5">
                  {c.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2.5 text-[13.5px] text-navy/80">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-purple" aria-hidden="true" />
                      {pt}
                    </li>
                  ))}
                </ul>
              </motion.article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
