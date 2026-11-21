import { MotionConfig } from 'framer-motion';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { Hero } from './components/hero/Hero';
import { FraudEngine3D } from './components/sections/FraudEngine3D';
import { Problem } from './components/sections/Problem';
import { Solution } from './components/sections/Solution';
import { HowItWorks } from './components/sections/HowItWorks';
import { Technology } from './components/sections/Technology';
import { LivePlatformApk } from './components/sections/LivePlatformApk';
import { ProductVideos } from './components/sections/ProductVideos';
import { AboutWinch } from './components/sections/AboutWinch';
import { FinalCTA } from './components/sections/FinalCTA';
import { VideoProvider } from './components/video/VideoProvider';

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <VideoProvider>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-navy"
        >
          Skip to content
        </a>
        <Navbar />
        <main id="main">
          <Hero />
          <FraudEngine3D />
          <Problem />
          <Solution />
          <HowItWorks />
          <Technology />
          <LivePlatformApk />
          <ProductVideos />
          <AboutWinch />
          <FinalCTA />
        </main>
        <Footer />
      </VideoProvider>
    </MotionConfig>
  );
}
