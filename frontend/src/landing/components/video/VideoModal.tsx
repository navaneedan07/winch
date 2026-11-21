import { useEffect, useRef, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ExternalLink, Film, X } from 'lucide-react';
import { isConfigured, videos, type VideoKey } from '../../config/site';
import { parseVideoUrl } from '../../lib/video';

type Props = { videoKey: VideoKey | null; onClose: () => void };

export function VideoModal({ videoKey, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!videoKey) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button, a[href], iframe, video, [tabindex]:not([tabindex="-1"])',
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', onKey);
      previouslyFocused?.focus();
    };
  }, [videoKey, onClose]);

  const video = videoKey ? videos[videoKey] : null;
  const parsed = video && isConfigured(video.url) ? parseVideoUrl(video.url) : null;

  return (
    <AnimatePresence>
      {video && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          <button
            aria-label="Close video"
            tabIndex={-1}
            className="absolute inset-0 cursor-default bg-navy-deep/90 backdrop-blur-md"
            onClick={onClose}
          />
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="video-modal-title"
            className="relative w-full max-w-5xl"
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="mb-3 flex items-end justify-between gap-4">
              <div className="min-w-0">
                <p className="eyebrow-dark">{video.label}</p>
                <h2 id="video-modal-title" className="mt-1.5 truncate text-lg font-semibold text-white sm:text-xl">
                  {video.title}
                </h2>
              </div>
              <button
                ref={closeRef}
                onClick={onClose}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition hover:bg-white/15"
                aria-label="Close video"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-lavender/25 bg-navy-deep shadow-[0_40px_120px_-20px_rgba(0,0,0,0.85)]">
              {parsed?.kind === 'youtube' || parsed?.kind === 'vimeo' ? (
                <iframe
                  src={parsed.embedUrl}
                  title={video.title}
                  className="absolute inset-0 h-full w-full"
                  allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              ) : parsed?.kind === 'file' ? (
                <video
                  src={parsed.src}
                  controls
                  playsInline
                  preload="metadata"
                  className="absolute inset-0 h-full w-full bg-navy-deep"
                />
              ) : parsed?.kind === 'external' ? (
                <Fallback
                  title="This video opens on its host site"
                  body="The link isn't a YouTube or Vimeo URL, so it can't be embedded here."
                  action={
                    <a
                      href={parsed.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-6 inline-flex items-center gap-2 rounded-xl bg-purple px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet"
                    >
                      Open video <ExternalLink className="h-4 w-4" />
                    </a>
                  }
                />
              ) : (
                <Fallback
                  title="Video link not added yet"
                  body={`The ${video.label.toLowerCase()} video will appear here once its URL is set in src/config/site.ts.`}
                />
              )}
            </div>
            <p className="mt-3 text-sm text-white/70">{video.description}</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Fallback({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-navy px-6 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-lavender/25 bg-purple/15 text-lavender">
        <Film className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="mt-4 text-base font-semibold text-white">{title}</p>
      <p className="mt-2 max-w-md text-sm text-white/65">{body}</p>
      {action}
    </div>
  );
}
