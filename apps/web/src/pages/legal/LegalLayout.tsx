import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router';
import Footer from '../../components/Footer.tsx';
import Logo from '../../components/Logo.tsx';
import { LEGAL_UPDATED } from '../../lib/config.ts';

export default function LegalLayout({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} | ZeroMiss`;
  }, [title]);
  return (
    <>
      <header className="border-b border-ink/10">
        <div className="container-x flex h-16 items-center">
          <Link to="/" aria-label="ZeroMiss home">
            <Logo />
          </Link>
        </div>
      </header>
      <main className="container-x max-w-3xl py-14">
        <h1 className="text-4xl font-semibold">{title}</h1>
        <p className="mt-2 text-sm text-muted">Last updated: {LEGAL_UPDATED}</p>
        <div className="mt-10 space-y-5 leading-relaxed text-ink/85 [&_a]:text-accent [&_a]:underline [&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc">
          {children}
        </div>
      </main>
      <Footer />
    </>
  );
}
