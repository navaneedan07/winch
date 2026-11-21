/**
 * Centralized team links, contact details, and live demo video configuration
 * unified across the WINCH GCP showcase and the submitted Vercel portal.
 */

const DEFAULT_EXPLAINER_URL =
  "https://www.youtube-nocookie.com/embed/FTkxphCE-Qc?rel=0&modestbranding=1&playsinline=1";
const RAW_EXPLAINER_URL = (import.meta.env.VITE_EXPLAINER_YOUTUBE_URL as string | undefined)?.trim() || "";

export const SITE_CONFIG = {
  liveDemoVideoId: "Ap7Ifdl1SdY",
  liveDemoEmbedUrl:
    "https://www.youtube-nocookie.com/embed/Ap7Ifdl1SdY?rel=0&modestbranding=1&playsinline=1",
  liveDemoWatchUrl: "https://www.youtube.com/watch?v=Ap7Ifdl1SdY",
  explainerEmbedUrl: RAW_EXPLAINER_URL || DEFAULT_EXPLAINER_URL,
  contactEmail: "winch.startup@gmail.com",
  githubUrl: "https://github.com/navaneedan07/winch",
  vercelPortalUrl: "https://winch-landing-khaki.vercel.app/",
} as const;
