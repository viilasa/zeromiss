import { FOUNDING_SPOTS_LEFT, FOUNDING_SPOTS_TOTAL } from '../lib/config.ts';
import Check from './Check.tsx';

const PERKS = [
  { title: '50% off for 6 months', body: 'Founding pricing on any plan, locked in from day one.' },
  {
    title: 'Direct line to the founder',
    body: 'Your feedback goes straight to the person building ZeroMiss, on WhatsApp.',
  },
  {
    title: 'Shape the roadmap',
    body: 'Founding brokerages decide which integrations and features ship next.',
  },
  {
    title: 'Hands-on setup',
    body: 'We connect WhatsApp, load your listings and tune the AI to your tone.',
  },
];

export default function Founding() {
  const taken = FOUNDING_SPOTS_TOTAL - FOUNDING_SPOTS_LEFT;
  const pct = Math.max(4, (taken / FOUNDING_SPOTS_TOTAL) * 100);

  return (
    <section aria-labelledby="founding-title" className="py-20 sm:py-28">
      <div className="container-x grid gap-12 lg:grid-cols-[1fr_1.2fr] lg:items-center">
        <div>
          <p className="eyebrow">Founding brokerages</p>
          <h2 id="founding-title" className="section-title mt-3">
            {FOUNDING_SPOTS_TOTAL} spots for Dubai&apos;s first ZeroMiss brokerages.
          </h2>
          <p className="mt-5 text-lg text-muted">
            We&apos;re working closely with a small group of brokerages to make ZeroMiss the best
            lead agent in the market. Join early to lock in founding pricing and help shape the
            product.
          </p>

          <div className="mt-8 max-w-sm">
            <div className="flex justify-between text-sm font-medium">
              <span>
                {FOUNDING_SPOTS_LEFT} of {FOUNDING_SPOTS_TOTAL} spots left
              </span>
            </div>
            <div
              className="mt-2 h-2.5 overflow-hidden rounded-full bg-light ring-1 ring-ink/10"
              role="progressbar"
              aria-label="Founding spots taken"
              aria-valuemin={0}
              aria-valuemax={FOUNDING_SPOTS_TOTAL}
              aria-valuenow={taken}
            >
              <div className="h-full rounded-full bg-amber" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </div>

        <ul className="grid gap-4 sm:grid-cols-2">
          {PERKS.map((p) => (
            <li key={p.title} className="flex gap-3 rounded-3xl border border-ink/10 p-6">
              <Check />
              <div>
                <h3 className="font-semibold">{p.title}</h3>
                <p className="mt-1 text-sm text-muted">{p.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
