import type { ReactNode } from 'react';

const icon = (d: string): ReactNode => (
  <svg
    viewBox="0 0 24 24"
    className="h-6 w-6"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);

const FEATURES = [
  {
    title: 'Replies in ~10 seconds, 24/7',
    body: 'Every WhatsApp lead gets an instant, natural reply: at 2am, on Fridays, during viewings.',
    icon: icon('M13 2L4 14h7l-1 8 9-12h-7l1-8z'),
  },
  {
    title: 'Qualifies like your best agent',
    body: 'One question at a time: buy or rent, budget in AED, cash or mortgage, area, beds and timeline.',
    icon: icon('M9 11l3 3 8-8M20 12v7a2 2 0 01-2 2H6a2 2 0 01-2-2V5a2 2 0 012-2h9'),
  },
  {
    title: 'Answers from your real listings',
    body: 'Matches leads to your actual inventory. It never invents prices or availability. If it’s not sure, an agent confirms.',
    icon: icon('M3 10l9-7 9 7v10a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1V10z'),
  },
  {
    title: 'Books viewings',
    body: 'Offers real slots from each agent’s availability and confirms the viewing in the chat.',
    icon: icon(
      'M8 2v4M16 2v4M3 9h18M5 5h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2z',
    ),
  },
  {
    title: 'Hot-lead handoff',
    body: 'When a lead has a budget, a timeline under 3 months and wants a viewing, the right agent gets it with a one-line summary. Leads who ask for a human are handed over straight away.',
    icon: icon('M17 8l4 4-4 4M3 12h18'),
  },
  {
    title: 'English and Arabic',
    body: 'Replies in the buyer’s language automatically, in short WhatsApp-style messages that read like a real person.',
    icon: icon(
      'M3 5h12M9 3v2m1.05 9.5A18 18 0 016.4 9m6.6 11l5-10 5 10m-8.6-2h7.2M4.5 15.5c2.5-2 4.5-5.2 5.5-10.5',
    ),
  },
];

export default function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className="bg-light py-20 sm:py-28">
      <div className="container-x">
        <p className="eyebrow">Features</p>
        <h2 id="features-title" className="section-title mt-3 max-w-2xl">
          An assistant that never sleeps, never forgets and never makes things up.
        </h2>
        <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <article key={f.title} className="rounded-3xl bg-white p-8 shadow-sm ring-1 ring-ink/5">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent">
                {f.icon}
              </span>
              <h3 className="mt-6 text-lg font-semibold">{f.title}</h3>
              <p className="mt-2 text-muted">{f.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
