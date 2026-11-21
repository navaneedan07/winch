import type { ReactNode } from 'react';
import { Reveal } from './Reveal';

type Props = {
  eyebrow: string;
  title: ReactNode;
  lead?: ReactNode;
  align?: 'left' | 'center';
  theme?: 'dark' | 'light';
  id?: string;
};

export function SectionHeading({ eyebrow, title, lead, align = 'left', theme = 'dark', id }: Props) {
  const center = align === 'center';
  const dark = theme === 'dark';

  return (
    <Reveal className={center ? 'mx-auto max-w-3xl text-center' : 'max-w-3xl'}>
      <p className={dark ? 'eyebrow-dark' : 'eyebrow-light'}>{eyebrow}</p>
      <h2
        id={id}
        className={`mt-4 text-balance text-[2rem] font-semibold leading-[1.08] tracking-[-0.03em] sm:text-[2.65rem] lg:text-[3.15rem] ${dark ? 'text-white' : 'text-navy'
          }`}
      >
        {title}
      </h2>
      {lead && (
        <p
          className={`mt-5 text-pretty text-base leading-relaxed sm:text-lg ${dark ? 'text-white/70' : 'text-grey'
            } ${center ? 'mx-auto max-w-2xl' : 'max-w-2xl'}`}
        >
          {lead}
        </p>
      )}
    </Reveal>
  );
}
