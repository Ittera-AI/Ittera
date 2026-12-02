import ScrollProgress from "@/components/ui/ScrollProgress";
import GrainOverlay from "@/components/ui/GrainOverlay";
import AuthModal from "@/components/auth/AuthModal";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import GridLines from "@/components/landing/GridLines";
import SmoothScroll from "@/components/landing/SmoothScroll";
import ModuleMarquee from "@/components/sections/ModuleMarquee";
import Hero from "@/components/sections/Hero";
import Problem from "@/components/sections/Problem";
import LostWeek from "@/components/sections/LostWeek";
import Transformation from "@/components/sections/Transformation";
import Features from "@/components/sections/Features";
import DemoStrip from "@/components/sections/DemoStrip";
import HowItWorks from "@/components/sections/HowItWorks";
import Waitlist from "@/components/sections/Waitlist";
import FAQ from "@/components/sections/FAQ";
import Founders from "@/components/sections/Founders";
import FinalCTA from "@/components/sections/FinalCTA";

export default function Home() {
  return (
    <SmoothScroll>
      <div className="landing min-h-screen overflow-x-clip">
        <GridLines />
        <ScrollProgress />
        <GrainOverlay />
        <AuthModal />
        <Navbar />
        <main className="relative z-[1]">
          <Hero />
          <Problem />
          <LostWeek />
          <Transformation />
          <ModuleMarquee />
          <Features />
          <DemoStrip />
          <HowItWorks />
          <Founders />
          <Waitlist />
          <FAQ />
          <FinalCTA />
        </main>
        <Footer />
      </div>
    </SmoothScroll>
  );
}
