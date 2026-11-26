import Faq from '../components/Faq.tsx';
import Features from '../components/Features.tsx';
import FinalCta from '../components/FinalCta.tsx';
import Footer from '../components/Footer.tsx';
import Founding from '../components/Founding.tsx';
import Hero from '../components/Hero.tsx';
import HowItWorks from '../components/HowItWorks.tsx';
import Nav from '../components/Nav.tsx';
import PilotForm from '../components/PilotForm.tsx';
import Pricing from '../components/Pricing.tsx';
import Problem from '../components/Problem.tsx';
import Roi from '../components/Roi.tsx';

export default function Landing() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <Problem />
        <HowItWorks />
        <Features />
        <Roi />
        <Pricing />
        <Founding />
        <PilotForm />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
}
