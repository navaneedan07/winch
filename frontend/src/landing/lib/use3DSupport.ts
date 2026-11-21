import { useEffect, useState } from 'react';

/**
 * Determines whether to mount interactive 3D WebGL canvases or render the
 * lightweight mobile / reduced-motion fallback.
 */
export function use3DSupport() {
  const [state, setState] = useState({ supported: true, reducedMotion: false, isCompact: false });

  useEffect(() => {
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mqCompact = window.matchMedia('(max-width: 639px)');

    let webgl = false;
    try {
      const c = document.createElement('canvas');
      webgl = !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch {
      webgl = false;
    }

    const update = () => {
      setState({
        supported: webgl,
        reducedMotion: mqMotion.matches,
        isCompact: mqCompact.matches,
      });
    };
    update();
    mqMotion.addEventListener('change', update);
    mqCompact.addEventListener('change', update);
    return () => {
      mqMotion.removeEventListener('change', update);
      mqCompact.removeEventListener('change', update);
    };
  }, []);

  return state;
}
