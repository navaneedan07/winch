import { motion } from 'framer-motion';
import { Play } from 'lucide-react';
import { videos, type VideoKey } from '../../config/site';
import { Reveal } from '../ui/Reveal';
import { SectionHeading } from '../ui/SectionHeading';
import { useVideo } from '../video/VideoProvider';

const CARDS: { key: VideoKey; heading: string; summary: string }[] = [
  {
    key: 'explainer',
    heading: 'EXPLORE OUR PRODUCT',
    summary: 'A video explaining the WINCH vision, the social-engineering problem and our intervention layer.',
  },
  {
    key: 'demo',
    heading: 'WATCH PRODUCT DEMO',
    summary: 'A demonstration of the WINCH working prototype, including live risk detection and payment intervention.',
  },
];

export function ProductVideos() {
  const { open } = useVideo();

  return (
    <section
      id="videos"
      aria-labelledby="videos-title"
      className="relative bg-surface py-24 text-navy sm:py-32"
    >
      <div className="container-x">
        <SectionHeading
          id="videos-title"
          theme="light"
          eyebrow="Product Videos"
          title="See WINCH in action."
          lead="Watch the product overview to understand the mission, or jump straight into the working prototype demonstration."
        />

        <div className="mt-14 grid gap-6 md:grid-cols-2">
          {CARDS.map((card, i) => {
            const v = videos[card.key];
            const isDemo = card.key === 'demo';
            return (
              <Reveal key={card.key} delay={i * 0.1}>
                <motion.button
                  type="button"
                  onClick={() => open(card.key)}
                  whileHover={{ y: -5 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="group block w-full overflow-hidden rounded-2xl border border-purple/15 bg-white text-left shadow-[0_20px_50px_-28px_rgba(22,13,50,0.28)] transition-colors hover:border-purple/45"
                  aria-label={`Play ${card.heading}: ${v.title}`}
                >
                  {/* Custom branded thumbnail */}
                  <div className="relative aspect-[16/9] overflow-hidden bg-navy">
                    {isDemo ? (
                      <img
                        src="/brand/demo-thumbnail.jpg"
                        alt="WINCH Product Demo — Stop the Scam Before the Money Moves"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        loading="lazy"
                      />
                    ) : (
                      <ExplainerThumbArt />
                    )}
                    <div
                      className={`absolute inset-0 ${
                        isDemo
                          ? 'bg-gradient-to-t from-navy/55 via-transparent to-transparent'
                          : 'bg-gradient-to-t from-navy via-navy/25 to-transparent'
                      }`}
                    />

                    {!isDemo && (
                      <span className="absolute left-4 top-4 rounded-full border border-lavender/35 bg-navy/75 px-3 py-1 font-mono text-[10.5px] font-medium uppercase tracking-[0.16em] text-lavender backdrop-blur-md">
                        {card.heading}
                      </span>
                    )}

                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-purple shadow-[0_14px_40px_rgba(100,45,230,0.65)] transition-transform duration-300 group-hover:scale-110">
                        <Play className="ml-1 h-6 w-6 fill-current" aria-hidden="true" />
                      </span>
                    </span>
                  </div>

                  <div className="p-6 sm:p-7">
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-purple">
                      {card.heading}
                    </p>
                    <h3 className="mt-2 text-xl font-semibold tracking-tight text-navy">{v.title}</h3>
                    <p className="mt-2 text-[14.5px] leading-relaxed text-grey">{card.summary}</p>
                  </div>
                </motion.button>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function ExplainerThumbArt() {
  return (
    <div className="absolute inset-0 bg-gradient-to-br from-navy via-violet/60 to-purple/50">
      <div className="grid-dark absolute inset-0 opacity-60" />
      <img
        src="/brand/winch-mark-white.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute -right-8 -bottom-6 w-56 opacity-20"
      />
      <svg viewBox="0 0 400 225" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <path
            key={i}
            d={`M0 ${140 + i * 16} C 75 ${90 + i * 10}, 145 ${185 - i * 10}, 220 ${125 + i * 6} S 330 ${75 + i * 12}, 400 ${110 + i * 10}`}
            fill="none"
            stroke={i === 0 ? 'rgba(181,138,245,0.8)' : 'rgba(181,138,245,0.22)'}
            strokeWidth={i === 0 ? 1.8 : 1}
          />
        ))}
      </svg>
    </div>
  );
}

