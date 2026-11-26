import { Link } from 'react-router';
import ChatMockup from './ChatMockup.tsx';

export default function Hero() {
  return (
    <section id="top" aria-labelledby="hero-title" className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[38rem] bg-gradient-to-b from-light to-white"
      />
      <div className="container-x grid items-center gap-14 pt-12 pb-20 lg:grid-cols-[1.1fr_1fr] lg:pt-20 lg:pb-28">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent-dark">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            AI WhatsApp lead agent for Dubai brokerages
          </p>
          <h1
            id="hero-title"
            className="mt-6 text-4xl leading-[1.05] font-bold text-balance sm:text-5xl lg:text-6xl"
          >
            Every lead answered in 10 seconds.{' '}
            <span className="relative whitespace-nowrap text-accent">
              Even at 2am.
              <svg
                aria-hidden="true"
                viewBox="0 0 200 12"
                preserveAspectRatio="none"
                className="absolute -bottom-2 left-0 h-3 w-full text-amber"
              >
                <path
                  d="M2 9C50 3 150 3 198 9"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted">
            ZeroMiss replies to every buyer and tenant on WhatsApp, qualifies them (budget, cash or
            mortgage, area, beds, timeline), books viewings and hands hot leads to the right agent
            with a one-line summary.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/signup" className="btn-primary px-7 py-3.5 text-base">
              Start your 14-day free trial
            </Link>
            <a href="#how" className="btn-ghost px-7 py-3.5 text-base">
              See how it works
            </a>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
            {['No card required', 'English & Arabic', 'Official WhatsApp Cloud API'].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <svg viewBox="0 0 20 20" className="h-4 w-4 text-accent" aria-hidden="true">
                  <path
                    d="M5 10.5l3 3 7-7"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <ChatMockup />
      </div>
    </section>
  );
}
