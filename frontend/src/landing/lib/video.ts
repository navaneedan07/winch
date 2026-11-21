export type ParsedVideo =
  | { kind: 'youtube'; embedUrl: string; id: string }
  | { kind: 'vimeo'; embedUrl: string; id: string }
  | { kind: 'file'; src: string }
  | { kind: 'external'; href: string };

/**
 * Turn a user-provided video URL into something embeddable.
 * Videos never autoplay: the viewer presses play inside the player.
 */
export function parseVideoUrl(raw: string): ParsedVideo | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\.|^m\./, '');

  // YouTube: watch?v=, youtu.be/, /embed/, /shorts/, /live/
  if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'youtu.be') {
    let id: string | null = null;
    if (host === 'youtu.be') id = url.pathname.slice(1).split('/')[0];
    else if (url.searchParams.get('v')) id = url.searchParams.get('v');
    else {
      const m = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]{6,})/);
      if (m) id = m[1];
    }
    if (id) {
      const params = new URLSearchParams({ rel: '0', modestbranding: '1', playsinline: '1' });
      const t = url.searchParams.get('t') ?? url.searchParams.get('start');
      if (t) params.set('start', String(parseInt(t, 10) || 0));
      return { kind: 'youtube', id, embedUrl: `https://www.youtube-nocookie.com/embed/${id}?${params}` };
    }
  }

  // Vimeo: vimeo.com/123, vimeo.com/123/hash, player.vimeo.com/video/123
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const m = url.pathname.match(/(?:\/video)?\/(\d+)(?:\/([\da-f]+))?/);
    if (m) {
      const params = new URLSearchParams({ dnt: '1', title: '0', byline: '0', portrait: '0' });
      const hash = m[2] ?? url.searchParams.get('h');
      if (hash) params.set('h', hash);
      return { kind: 'vimeo', id: m[1], embedUrl: `https://player.vimeo.com/video/${m[1]}?${params}` };
    }
  }

  if (/\.(mp4|webm|mov|m4v)$/i.test(url.pathname)) return { kind: 'file', src: url.toString() };

  return { kind: 'external', href: url.toString() };
}
