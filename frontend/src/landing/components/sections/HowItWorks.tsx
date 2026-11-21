import { useRef } from 'react';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import { BrainCircuit, LifeBuoy, Radio, ShieldAlert, Sparkles } from 'lucide-react';
import { Reveal } from '../ui/Reveal';
import { SectionHeading } from '../ui/SectionHeading';

const STEPS = [
  {
    icon: Radio,
    title: 'Signal Collection',
    body: 'Communication context, device indicators and payment details are gathered at the payment moment.',
  },
  {
    icon: BrainCircuit,
    title: 'Contextual Risk Analysis',
    body: 'Independent signals are weighed together so a single anomaly never causes an unnecessary block.',
  },
  {
    icon: Sparkles,
    title: 'AI-Powered Explanation',
    body: 'Language models translate the combined evidence into a clear reason for customers and analysts.',
  },
  {
    icon: ShieldAlert,
    title: 'Real-Time Intervention',
    body: 'The bank displays a contextual warning, cooling-off prompt or hold before any funds move.',
  },
  {
    icon: LifeBuoy,
    title: 'Guided Recovery',
    body: 'If a customer still needs help, WINCH guides reporting and recovery in the same workflow.',
  },
];

export function HowItWorks() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 80%', 'end 55%'] });
  const progress = useSpring(useTransform(scrollYProgress, [0, 1], [0, 1]), { stiffness: 120, damping: 30 });

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-title"
      className="relative overflow-hidden bg-navy py-24 text-white sm:py-32"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="grid-dark absolute inset-0 opacity-60" />
      </div>

      <div className="container-x relative z-10">
        <SectionHeading
          id="how-title"
          theme="dark"
          eyebrow="How WINCH works"
          title="Five steps from signal to safe outcome."
          lead="Fast enough for real-time payments, transparent enough for regulated financial institutions to audit."
        />

        <div ref={ref} className="relative mt-16">
          {/* Desktop horizontal connected timeline */}
          <div aria-hidden="true" className="absolute left-6 right-6 top-6 hidden h-px bg-white/15 lg:block">
            <motion.div
              style={{ scaleX: progress }}
              className="h-full origin-left bg-gradient-to-r from-lavender via-purple to-lavender"
            />
          </div>

          {/* Mobile/tablet vertical connected timeline */}
          <div aria-hidden="true" className="absolute bottom-6 left-6 top-6 w-px bg-white/15 lg:hidden">
            <motion.div
              style={{ scaleY: progress }}
              className="h-full w-full origin-top bg-gradient-to-b from-lavender via-purple to-lavender"
            />
          </div>

          <ol className="grid gap-10 lg:grid-cols-5 lg:gap-6">
            {STEPS.map((s, i) => (
              <Reveal as="li" key={s.title} delay={i * 0.08} className="relative pl-16 lg:pl-0">
                <span className="absolute left-0 top-0 flex h-12 w-12 items-center justify-center rounded-2xl border border-lavender/35 bg-navy-surface shadow-[0_0_24px_rgba(100,45,230,0.4)] lg:relative">
                  <s.icon className="h-5 w-5 text-lavender" aria-hidden="true" />
                </span>
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-lavender/80 lg:mt-6">
                  Step {String(i + 1).padStart(2, '0')}
                </p>
                <h3 className="mt-2 text-[17px] font-semibold tracking-tight text-white">{s.title}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-white/70">{s.body}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
