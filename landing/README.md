# WINCH — Landing page

Marketing site for WINCH, the AI-powered safety and intervention layer for digital banking.

Stack: React 18 · Vite 6 · TypeScript · Tailwind CSS v4 · Framer Motion · Lucide icons.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build to dist/
npm run preview
```

## Configure videos and contact

Edit [`src/config/site.ts`](src/config/site.ts):

| Key | Used by |
| --- | --- |
| `videos.explainer.url` | "Explore Our Product" button and Explainer thumbnail |
| `videos.demo.url` | "Watch Product Demo" button and Product Demo thumbnail |
| `contact.email` | "Get in Touch" (mailto), copy-email pill, and footer (`winch.startup@gmail.com`) |

Supported video URLs: YouTube (`watch?v=`, `youtu.be/`, `/shorts/`, `/embed/`), Vimeo (`vimeo.com/123`, unlisted `vimeo.com/123/hash`), or direct `.mp4/.webm` files. Videos open in a modal and never autoplay. Any other URL shows an "Open video" link to the host site.

Values left as `[PLACEHOLDER]` are treated as not configured; the UI shows an honest "not added yet" state rather than a fake link.

Deep links: `/?watch=explainer` or `/?watch=demo` open the corresponding video directly.

## Structure

```
src/
  config/site.ts            video URLs, contact links
  lib/video.ts              YouTube / Vimeo URL parsing
  components/
    layout/                 Navbar, Footer
    hero/                   Hero, HeroConsole (interactive risk simulation)
    sections/               Problem, Solution, HowItWorks, Technology, WhyWinch, FinalCTA
    video/                  VideoProvider (modal state), VideoModal, VideoThumb
    ui/                     Logo, Reveal, SectionHeading
```

The hero simulation mirrors the prototype policy documented in `showcase/SHOWCASE.md`
(call +20, new recipient +30, amount ≥5× typical +45; hold at ≥85 with an active call, verify at ≥40).
