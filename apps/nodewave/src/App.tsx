import { MotionConfig } from 'framer-motion';
import { StoreProvider, useStore } from './lib/store';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { Marquee } from './components/Marquee';
import { Members } from './components/Members';
import { Fleet } from './components/Fleet';
import { Commands } from './components/Commands';
import { ConsoleSection } from './components/Console';
import { JoinSection } from './components/JoinSection';
import { Channels } from './components/Channels';
import { Footer } from './components/Footer';
import { MemberModal } from './components/MemberModal';
import { MemberForm } from './components/MemberForm';
import { CommandPalette } from './components/CommandPalette';
import { ThemeTuner } from './components/ThemeTuner';
import { Toasts } from './components/Toasts';

function Shell() {
  const { theme } = useStore();
  return (
    <MotionConfig reducedMotion={theme.motion ? 'never' : 'always'}>
      <div className="min-h-screen bg-bg text-ink">
        <Navbar />
        <main>
          <Hero />
          <Marquee />
          <Members />
          <Fleet />
          <Commands />
          <ConsoleSection />
          <JoinSection />
          <Channels />
        </main>
        <Footer />
        <MemberModal />
        <MemberForm />
        <CommandPalette />
        <ThemeTuner />
        <Toasts />
      </div>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}
