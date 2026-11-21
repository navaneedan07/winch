/**
 * Centralized team links, contact details, and live demo video configuration
 * unified across the WINCH GCP showcase and the submitted Vercel portal.
 */

const RAW_EXPLAINER_URL = (import.meta.env.VITE_EXPLAINER_YOUTUBE_URL as string | undefined)?.trim() || "";

export const SITE_CONFIG = {
  liveDemoVideoId: "QqWM54JwqWI",
  liveDemoEmbedUrl:
    "https://www.youtube-nocookie.com/embed/QqWM54JwqWI?rel=0&modestbranding=1&playsinline=1",
  liveDemoWatchUrl: "https://www.youtube.com/watch?v=QqWM54JwqWI",
  explainerEmbedUrl: RAW_EXPLAINER_URL,
  contactEmail: "winch.startup@gmail.com",
  githubUrl: "https://github.com/navaneedan07/winch",
  vercelPortalUrl: "https://winch-landing-khaki.vercel.app/",
} as const;
