import Header from '@/components/sections/Header';
import Hero from '@/components/sections/Hero';
import Showreel from '@/components/sections/Showreel';
import Credits from '@/components/sections/Credits';
import Lookbook from '@/components/sections/Lookbook';
import CompCardCreateCta from '@/components/sections/CompCardCreateCta';
import ContactFooter from '@/components/sections/ContactFooter';

export default function Home() {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 sm:px-10">
        <Hero />
        <Showreel />
        <Credits />
        <Lookbook />
        <CompCardCreateCta />
      </main>
      <ContactFooter />
    </>
  );
}