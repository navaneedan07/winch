import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useScroll, useSpring } from 'framer-motion';
import { ArrowRight, Download, Menu, X } from 'lucide-react';
import { UserProfile } from '../../../api';
import ApiConnectionPill from '../../../components/ApiConnectionPill';
import { Logo } from '../ui/Logo';

export interface NavbarProps {
  readonly user: UserProfile | null;
  readonly backendOnline: boolean;
  readonly apiUrl: string;
  readonly apkUrl: string;
  readonly apkSizeMb?: number;
  readonly onChangeApiUrl: (nextUrl: string) => void;
  readonly onOpenAuth: () => void;
  readonly onEnterConsole: () => void;
}

export const NAV_LINKS = [
  { href: '#platform', label: 'Platform' },
  { href: '#technology', label: 'Technology' },
  { href: '#how-it-works', label: 'How It Works' },
  { href: '#about', label: 'About' },
  { href: '#contact', label: 'Contact' },
];

export function Navbar({
  user,
  backendOnline,
  apiUrl,
  apkUrl,
  apkSizeMb,
  onChangeApiUrl,
  onOpenAuth,
  onEnterConsole,
}: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState('');
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 180, damping: 32, restDelta: 0.001 });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const ids = NAV_LINKS.map((l) => l.href.slice(1));
    const els = ids.map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => e.isIntersecting && setActive(`#${e.target.id}`));
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${scrolled || open
        ? 'border-b border-white/10 bg-navy/85 backdrop-blur-xl'
        : 'border-b border-transparent bg-transparent'
        }`}
    >
      <motion.div
        aria-hidden="true"
        style={{ scaleX }}
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] origin-left bg-gradient-to-r from-purple via-lavender to-purple"
      />
      <nav className="container-x flex h-16 items-center justify-between" aria-label="Primary">
        <a href="#top" aria-label="WINCH home" onClick={() => setOpen(false)}>
          <Logo theme="dark" />
        </a>

        <ul className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                aria-current={active === l.href ? 'true' : undefined}
                className={`rounded-lg px-3.5 py-2 text-[13.5px] font-medium transition-colors ${active === l.href ? 'text-white' : 'text-white/70 hover:text-white'
                  }`}
              >
                {l.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2 shrink-0 whitespace-nowrap">
          <div className="hidden sm:block">
            <ApiConnectionPill
              backendOnline={backendOnline}
              offlineLabel="DEMO FALLBACK"
              apiUrl={apiUrl}
              onChangeApiUrl={onChangeApiUrl}
              surfaceTone="dark"
            />
          </div>
          <a
            href={apkUrl}
            download="winch-demobank-poc.apk"
            title={
              apkSizeMb
                ? `Download Updated Demo Bank Android APK (${apkSizeMb} MB)`
                : 'Download Updated Demo Bank Android APK'
            }
            className="hidden h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 text-[12.5px] font-medium text-white/90 transition hover:border-lavender/50 hover:text-white md:inline-flex"
          >
            <Download className="h-3.5 w-3.5 text-lavender" aria-hidden="true" />
            APK
          </a>
          <button
            type="button"
            onClick={user ? onEnterConsole : onOpenAuth}
            className="hidden h-9 items-center gap-1.5 rounded-lg bg-purple px-4 text-[13px] font-medium text-white shadow-[0_8px_24px_-6px_rgba(100,45,230,0.65)] transition hover:bg-violet md:inline-flex cursor-pointer"
          >
            {user ? 'Open Console' : 'Sign In'}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-white md:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: '100dvh' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-white/10 bg-navy md:hidden"
          >
            <ul className="container-x flex flex-col py-4">
              {NAV_LINKS.map((l, i) => (
                <motion.li
                  key={l.href}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 + i * 0.04 }}
                >
                  <a
                    href={l.href}
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between border-b border-white/10 py-4 text-lg font-medium text-white"
                  >
                    {l.label}
                  </a>
                </motion.li>
              ))}
            </ul>
            <div className="container-x flex flex-col gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  if (user) {
                    onEnterConsole();
                  } else {
                    onOpenAuth();
                  }
                }}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-purple text-sm font-semibold text-white cursor-pointer"
              >
                {user ? 'Open Live Console' : 'Sign In • Open Live Console'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <a
                href={apkUrl}
                download="winch-demobank-poc.apk"
                onClick={() => setOpen(false)}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] text-sm font-medium text-white"
              >
                <Download className="h-4 w-4 text-lavender" aria-hidden="true" />
                Download Updated APK
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
