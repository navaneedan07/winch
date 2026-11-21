/**
 * Primary WINCH entry page uniting the company landing experience
 * ("WINCH — Stops scams at the payment moment", interactive 3D W emblem,
 * 3D multisignal engine, FTkxphCE-Qc explainer & Ap7Ifdl1SdY prototype videos)
 * with direct Sign-In / Sakura Console navigation and the updated Android APK.
 */

import { useMemo } from "react";
import { MotionConfig } from "framer-motion";
import { ApkMetadata, getLegacyConsoleUrl, UserProfile } from "../api";
import { Hero } from "../landing/components/hero/Hero";
import { Footer } from "../landing/components/layout/Footer";
import { Navbar } from "../landing/components/layout/Navbar";
import { AboutWinch } from "../landing/components/sections/AboutWinch";
import { FinalCTA } from "../landing/components/sections/FinalCTA";
import { FraudEngine3D } from "../landing/components/sections/FraudEngine3D";
import { HowItWorks } from "../landing/components/sections/HowItWorks";
import { Problem } from "../landing/components/sections/Problem";
import { ProductVideos } from "../landing/components/sections/ProductVideos";
import { Solution } from "../landing/components/sections/Solution";
import { Technology } from "../landing/components/sections/Technology";
import { VideoProvider } from "../landing/components/video/VideoProvider";

export interface LandingPageProps {
  /** Authenticated user profile if a valid JWT session already exists. */
  readonly user: UserProfile | null;
  /** True when the configured backend API responded cleanly. */
  readonly backendOnline: boolean;
  /** Live metadata & SHA-256 digest of the bundled Android APK. */
  readonly apkMeta: ApkMetadata | null;
  /** Active backend API base URL editable from the header pill. */
  readonly apiUrl: string;
  /** Update and persist the backend API base URL. */
  readonly onChangeApiUrl: (nextUrl: string) => void;
  /** Open the Sakura Sign-In portal. */
  readonly onOpenAuth: () => void;
  /** Enter the authenticated Sakura console directly when signed in. */
  readonly onEnterConsole: () => void;
}

/**
 * Render the exact WINCH company landing page wired seamlessly to auth, live console, and APK.
 */
export default function LandingPage({
  user,
  backendOnline,
  apkMeta,
  apiUrl,
  onChangeApiUrl,
  onOpenAuth,
  onEnterConsole,
}: LandingPageProps) {
  const resolvedApkUrl = useMemo(() => {
    const cleanBase = apiUrl.trim().replace(/\/+$/, "");
    if (backendOnline && apkMeta?.available && cleanBase) {
      return `${cleanBase}/api/v1/downloads/winch-companion.apk`;
    }
    return "/downloads/winch-companion-poc.apk";
  }, [apiUrl, apkMeta?.available, backendOnline]);

  const legacyConsoleHref = useMemo(() => {
    const cleanBase = apiUrl.trim().replace(/\/+$/, "");
    return cleanBase ? `${cleanBase}/console` : getLegacyConsoleUrl();
  }, [apiUrl]);

  return (
    <div className="min-h-screen bg-navy text-white font-sans antialiased">
      <MotionConfig reducedMotion="user">
        <VideoProvider>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-navy"
          >
            Skip to content
          </a>

          <Navbar
            user={user}
            backendOnline={backendOnline}
            apiUrl={apiUrl}
            apkUrl={resolvedApkUrl}
            apkSizeMb={apkMeta?.size_mb}
            onChangeApiUrl={onChangeApiUrl}
            onOpenAuth={onOpenAuth}
            onEnterConsole={onEnterConsole}
          />

          <main id="main">
            <Hero
              user={user}
              apkUrl={resolvedApkUrl}
              apkSizeMb={apkMeta?.size_mb}
              onOpenAuth={onOpenAuth}
              onEnterConsole={onEnterConsole}
            />
            <FraudEngine3D />
            <Problem />
            <Solution />
            <HowItWorks />
            <Technology />
            <ProductVideos />
            <AboutWinch />
            <FinalCTA
              user={user}
              apkUrl={resolvedApkUrl}
              legacyConsoleUrl={legacyConsoleHref}
              onOpenAuth={onOpenAuth}
              onEnterConsole={onEnterConsole}
            />
          </main>

          <Footer
            user={user}
            apkUrl={resolvedApkUrl}
            legacyConsoleUrl={legacyConsoleHref}
            onOpenAuth={onOpenAuth}
            onEnterConsole={onEnterConsole}
          />
        </VideoProvider>
      </MotionConfig>
    </div>
  );
}
