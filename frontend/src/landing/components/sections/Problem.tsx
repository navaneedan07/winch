import { Fingerprint, PhoneIncoming, ScanEye } from 'lucide-react';
import { Reveal } from '../ui/Reveal';
import { SectionHeading } from '../ui/SectionHeading';

const PROBLEMS = [
  {
    n: '01',
    icon: PhoneIncoming,
    title: 'AI-powered scam calls and impersonation',
    body: 'Cloned voices and convincing scripts let fraudsters pose as bank staff, police or family. The call manufactures urgency, and urgency overrides caution.',
    evidence: (
      <p className="font-mono text-[12px] leading-relaxed text-grey">
        <span className="font-medium text-purple">Caller ·</span> “This is your bank&apos;s fraud desk. Your account is at
        risk. Transfer your balance to a protected account right now.”
      </p>
    ),
  },
  {
    n: '02',
    icon: Fingerprint,
    title: 'Customers manipulated into authorising payments',
    body: 'In authorised push payment scams, the customer enters their own PIN and OTP. Every traditional authentication check passes because the real customer is pressing pay.',
    evidence: (
      <div className="flex flex-wrap gap-2 font-mono text-[11px]">
        {['Valid PIN', 'Correct OTP', 'Recognised device'].map((t) => (
          <span
            key={t}
            className="rounded-md border border-purple/20 bg-surface px-2.5 py-1 font-medium text-navy"
          >
            <span className="mr-1.5 text-purple">✓</span>
            {t}
          </span>
        ))}
      </div>
    ),
  },
  {
    n: '03',
    icon: ScanEye,
    title: 'Traditional banking systems missing the context',
    body: 'Transaction monitoring sees the amount, account and history. It cannot see that the customer is on an active call with a stranger coaching them through the transfer.',
    evidence: (
      <div className="flex items-center gap-3 font-mono text-[11px]">
        <span className="text-grey">Legacy monitor</span>
        <span className="h-px flex-1 bg-navy/10" />
        <span className="rounded-md border border-purple/25 bg-purple/10 px-2.5 py-1 font-medium text-purple">
          APPROVED · NO CONTEXT
        </span>
      </div>
    ),
  },
];

export function Problem() {
  return (
    <section
      id="problem"
      aria-labelledby="problem-title"
      className="relative bg-surface py-24 text-navy sm:py-32"
    >
      <div className="container-x grid gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionHeading
            id="problem-title"
            theme="light"
            eyebrow="The problem"
            title="Fraud doesn't begin with a transaction. It begins with manipulation."
            lead="By the time a fraudulent transfer reaches the bank, the real attack has already unfolded over a phone call. That is the context legacy systems never see."
          />
        </div>

        <ol className="space-y-5">
          {PROBLEMS.map((p, i) => (
            <Reveal
              as="li"
              key={p.n}
              delay={i * 0.08}
              className="rounded-2xl border border-navy/10 bg-white p-6 shadow-[0_12px_36px_-20px_rgba(22,13,50,0.18)] transition hover:border-purple/30 sm:p-8"
            >
              <div className="flex items-start gap-4">
                <div className="flex flex-col items-center gap-2">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-purple/20 bg-surface text-purple">
                    <p.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-[11px] font-medium text-grey">{p.n}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-semibold tracking-tight text-navy sm:text-xl">{p.title}</h3>
                  <p className="mt-2.5 text-[15px] leading-relaxed text-grey">{p.body}</p>
                  <div className="mt-5 rounded-xl border border-navy/8 bg-surface/70 px-4 py-3">{p.evidence}</div>
                </div>
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
