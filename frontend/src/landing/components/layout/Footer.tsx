import { Mail } from 'lucide-react';
import { UserProfile } from '../../../api';
import { contact } from '../../config/site';
import { Logo } from '../ui/Logo';

export interface FooterProps {
  readonly user: UserProfile | null;
  readonly apkUrl: string;
  readonly legacyConsoleUrl: string;
  readonly onOpenAuth: () => void;
  readonly onEnterConsole: () => void;
}

const LINKS = [
  { href: '#platform', label: 'Platform' },
  { href: '#technology', label: 'Technology' },
  { href: '#about', label: 'About' },
  { href: '#contact', label: 'Contact' },
];

export function Footer({
  user,
  apkUrl,
  legacyConsoleUrl,
  onOpenAuth,
  onEnterConsole,
}: FooterProps) {
  return (
    <footer className="border-t border-white/10 bg-navy-deep text-white">
      <div className="container-x flex flex-col gap-10 py-12 md:flex-row md:items-center md:justify-between">
        <div className="max-w-sm">
          <a href="#top" aria-label="WINCH, back to top">
            <Logo theme="dark" />
          </a>
          <p className="mt-4 text-[14px] leading-relaxed text-white/60">Stops scams at the payment moment.</p>
        </div>

        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-7 gap-y-3 text-[14px]">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="text-white/70 transition hover:text-white">
              {l.label}
            </a>
          ))}
          <button
            type="button"
            onClick={user ? onEnterConsole : onOpenAuth}
            className="text-lavender transition hover:text-white font-medium cursor-pointer"
          >
            {user ? 'Open Console' : 'Sign In'}
          </button>
          <a
            href={apkUrl}
            download="winch-demobank-poc.apk"
            className="text-white/80 transition hover:text-white"
          >
            Download APK
          </a>
          <a
            href={legacyConsoleUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-white/70 transition hover:text-white"
          >
            Risk Console
          </a>
          <a
            href={`mailto:${contact.email}`}
            className="inline-flex items-center gap-2 font-mono text-[13px] text-lavender transition hover:text-white"
          >
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            {contact.email}
          </a>
        </nav>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col gap-2 py-6 text-[12.5px] text-white/50 sm:flex-row sm:justify-between">
          <p>Copyright © 2026 WINCH. All rights reserved.</p>
          <p>AI-powered financial fraud prevention · Early-stage prototype.</p>
        </div>
      </div>
    </footer>
  );
}
