import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { videos, type VideoKey } from '../../config/site';
import { VideoModal } from './VideoModal';

type Ctx = { open: (key: VideoKey) => void };
const VideoContext = createContext<Ctx | null>(null);

export function useVideo() {
  const ctx = useContext(VideoContext);
  if (!ctx) throw new Error('useVideo must be used inside <VideoProvider>');
  return ctx;
}

/** Holds the single video modal. Supports deep links: ?watch=explainer | ?watch=demo */
export function VideoProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<VideoKey | null>(null);

  useEffect(() => {
    const watch = new URLSearchParams(window.location.search).get('watch');
    if (watch && watch in videos) setActive(watch as VideoKey);
  }, []);

  const open = useCallback((key: VideoKey) => setActive(key), []);
  const close = useCallback(() => {
    setActive(null);
    const url = new URL(window.location.href);
    if (url.searchParams.has('watch')) {
      url.searchParams.delete('watch');
      window.history.replaceState(null, '', url.toString());
    }
  }, []);

  return (
    <VideoContext.Provider value={{ open }}>
      {children}
      <VideoModal videoKey={active} onClose={close} />
    </VideoContext.Provider>
  );
}
