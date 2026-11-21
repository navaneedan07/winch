import { lazy, Suspense } from 'react';
import { motion } from 'framer-motion';
import { ArrowDownRight, ArrowRight, Download, Play } from 'lucide-react';
import { UserProfile } from '../../../api';
import { use3DSupport } from '../../lib/use3DSupport';
import { useVideo } from '../video/VideoProvider';

const HeroWCanvas = lazy(() => import('../three/HeroWCanvas'));

export interface HeroProps {
  readonly user: UserProfile | null;
  readonly apkUrl: string;
  readonly apkSizeMb?: number;
  readonly onOpenAuth: () => void;
  readonly onEnterConsole: () => void;
}

const ease = [0.22, 1, 0.36, 1] as const;
const fade = (delay: number) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, delay, ease },
});

export function Hero({ user, apkUrl, apkSizeMb, onOpenAuth, onEnterConsole }: HeroProps) {
  const { open } = useVideo();
  const { supported, reducedMotion, isCompact } = use3DSupport();
  const show3D = supported && !isCompact;

  return (
    <section
      id="top"
      className="relative overflow-hidden bg-navy pt-24 pb-20 sm:pt-28 sm:pb-28 lg:min-h-[92vh] lg:flex lg:items-center lg:pt-28"
    >
      {/* Rich purple & violet gradient atmosphere */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-0">
        <div className="grid-dark absolute inset-0 opacity-85" />
        <div
          className="absolute left-[58%] top-[-10%] h-[760px] w-[760px] -translate-x-1/2 rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(closest-side, rgba(100,45,230,0.42), rgba(73,32,184,0.22) 48%, transparent 76%)',
          }}
        />
        <div
          className="absolute right-[-10%] bottom-[-20%] h-[520px] w-[520px] rounded-full blur-3xl"
          style={{
            background: 'radial-gradient(closest-side, rgba(181,138,245,0.22), transparent 72%)',
          }}
        />
      </div>

      <div className="container-x relative z-10">
        <div className="grid items-center gap-12 lg:grid-cols-[1.02fr_1fr] lg:gap-8">
          {/* Copy & CTAs */}
          <div>
            <motion.div
              {...fade(0)}
              className="inline-flex items-center gap-2.5 rounded-full border border-lavender/25 bg-white/[0.04] px-3.5 py-1.5 text-[12px] font-medium text-lavender backdrop-blur-md"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-lavender shadow-[0_0_10px_#B58AF5]" />
              Stops scams at the payment moment.
            </motion.div>

            <motion.h1
              {...fade(0.08)}
              className="mt-6 text-balance text-[2.65rem] font-semibold leading-[1.03] tracking-[-0.038em] text-white sm:text-[3.6rem] lg:text-[4.25rem]"
            >
              Stop the scam before the money{' '}
              <span className="bg-gradient-to-r from-lavender via-[#9E70FF] to-purple bg-clip-text text-transparent">
                moves.
              </span>
            </motion.h1>

            <motion.p
              {...fade(0.16)}
              className="mt-6 max-w-xl text-pretty text-base leading-relaxed text-white/75 sm:text-lg"
            >
              An intelligent safety layer for digital banking that detects social-engineering threats and helps prevent
              fraudulent payments before it's too late.
            </motion.p>

            <motion.div {...fade(0.24)} className="mt-9 flex flex-col gap-3.5 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => open('explainer')}
                className="group inline-flex h-12 items-center justify-center gap-2.5 rounded-xl bg-purple px-6 text-[15px] font-semibold text-white shadow-[0_14px_38px_-10px_rgba(100,45,230,0.85),inset_0_1px_0_rgba(255,255,255,0.25)] transition hover:bg-violet active:translate-y-px"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20 transition-transform duration-300 group-hover:scale-110">
                  <Play className="ml-px h-3 w-3 fill-current" aria-hidden="true" />
                </span>
                Explore Our Product
              </button>

              <button
                type="button"
                onClick={() => open('demo')}
                className="group inline-flex h-12 items-center justify-center gap-2.5 rounded-xl border border-lavender/30 bg-white/[0.05] px-6 text-[15px] font-semibold text-white backdrop-blur-md transition hover:border-lavender/60 hover:bg-white/[0.09] active:translate-y-px"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full border border-lavender/40 text-lavender transition-transform duration-300 group-hover:scale-110">
                  <Play className="ml-px h-3 w-3 fill-current" aria-hidden="true" />
                </span>
                Watch Product Demo
              </button>
            </motion.div>

            <motion.div {...fade(0.32)} className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2.5 text-[13px] text-white/65">
              <button
                type="button"
                onClick={user ? onEnterConsole : onOpenAuth}
                className="inline-flex items-center gap-1.5 rounded-lg border border-lavender/35 bg-purple/25 px-3.5 py-1.5 font-semibold text-white transition hover:bg-purple/45 cursor-pointer"
              >
                {user ? 'Open Live Console' : 'Sign In • Live Console'}
                <ArrowRight className="h-3.5 w-3.5 text-lavender" aria-hidden="true" />
              </button>
              <a
                href={apkUrl}
                download="winch-demobank-poc.apk"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3.5 py-1.5 font-medium text-white/90 transition hover:border-lavender/50 hover:text-white"
              >
                <Download className="h-3.5 w-3.5 text-lavender" aria-hidden="true" />
                {apkSizeMb ? `Download Updated APK (${apkSizeMb} MB)` : 'Download Updated APK'}
              </a>
              <a
                href="#engine"
                className="inline-flex items-center gap-1.5 font-medium text-lavender transition hover:text-white"
              >
                Explore the 3D intelligence engine
                <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </motion.div>
          </div>

          {/* 3D WINCH W Centrepiece */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.0, delay: 0.14, ease }}
            className="relative mx-auto flex h-[340px] w-full max-w-[580px] items-center justify-center sm:h-[460px] lg:h-[540px]"
          >
            {/* Soft studio aura behind the 3D W */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-6 rounded-full blur-3xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(181,138,245,0.28) 0%, rgba(100,45,230,0.24) 45%, transparent 74%)',
              }}
            />

            {show3D ? (
              <Suspense fallback={<HeroWFallback reducedMotion={reducedMotion} />}>
                <div className="relative h-full w-full" aria-label="Interactive 3D WINCH W emblem">
                  <HeroWCanvas reducedMotion={reducedMotion} />
                </div>
              </Suspense>
            ) : (
              <HeroWFallback reducedMotion={reducedMotion} />
            )}

            {/* Subtle interactive cue */}
            {show3D && !reducedMotion && (
              <p className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
                Move cursor to inspect
              </p>
            )}
          </motion.div>
        </div>
      </div>
    </section>
  );
}

/** Crisp mobile & loading fallback using the exact official WINCH W mark. */
function HeroWFallback({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <motion.div
      animate={reducedMotion ? undefined : { y: [0, -10, 0] }}
      transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
      className="relative flex items-center justify-center p-8"
    >
      <img
        src="/brand/winch-mark.png"
        alt="Official WINCH W symbol"
        className="w-[260px] drop-shadow-[0_28px_60px_rgba(100,45,230,0.55)] sm:w-[340px]"
      />
    </motion.div>
  );
}
