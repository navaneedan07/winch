/**
 * Central site configuration.
 *
 * Replace the bracketed video placeholders with the real YouTube, Vimeo, or MP4 URLs.
 * Anything left as a placeholder shows an honest "Video link not added yet" state.
 */

export const videos = {
  explainer: {
    // What WINCH is, the problem and our solution.
    url: '[INSERT_EXPLAINER_VIDEO_URL]',
    label: 'Explainer',
    title: 'What is WINCH?',
    description:
      'The problem of social-engineering fraud, and how a safety layer at the payment moment changes the outcome.',
  },
  demo: {
    // How WINCH actually works: risk detection and payment intervention.
    url: 'https://youtu.be/Ap7Ifdl1SdY',
    label: 'Product Demo',
    title: 'WINCH working prototype',
    description:
      'A real handset, a live call and a ₹48,000 transfer: watch risk detection and the bank hold happen end to end.',
  },
} as const;

export type VideoKey = keyof typeof videos;

export const contact = {
  email: 'winch.startup@gmail.com',
};

/** Live GCP Cloud Run platform, APK distribution, and Risk Console endpoints. */
export const platform = {
  consoleUrl:
    (import.meta.env.VITE_CONSOLE_URL as string | undefined)?.trim() ||
    'https://winch-web-ptpw3k6b6a-el.a.run.app/?app=console',
  legacyConsoleUrl:
    (import.meta.env.VITE_LEGACY_CONSOLE_URL as string | undefined)?.trim() ||
    'https://winch-api-ptpw3k6b6a-el.a.run.app/console',
  apiBaseUrl:
    (import.meta.env.VITE_API_URL as string | undefined)?.trim() ||
    'https://winch-api-ptpw3k6b6a-el.a.run.app',
  apkDownloadUrl:
    (import.meta.env.VITE_APK_URL as string | undefined)?.trim() ||
    'https://winch-api-ptpw3k6b6a-el.a.run.app/api/v1/downloads/winch-companion.apk',
} as const;

/** True when a config value has been filled in (not empty and not a [PLACEHOLDER]). */
export function isConfigured(value?: string): boolean {
  const v = (value ?? '').trim();
  return v.length > 0 && !/^\[.*\]$/.test(v);
}
