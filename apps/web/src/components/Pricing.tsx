import { Link } from 'react-router';
import { FOUNDING_SPOTS_TOTAL } from '../lib/config.ts';
import Check from './Check.tsx';

type Plan = {
  name: string;
  price: number | null;
  blurb: string;
  features: string[];
  featured?: boolean;
  cta: string;
  href?: string;
};

const PLANS: Plan[] = [
  {
    name: 'Starter',
    price: 149,
    blurb: 'Never miss a lead again.',
    features: [
      '24/7 replies in ~10 seconds',
      'Lead qualification (budget, payment, area, beds, timeline)',
      'Hot-lead handoff with one-line summary',
      'English and Arabic',
    ],
    cta: 'Start free trial',
  },
  {
    name: 'Growth',
    price: 299,
    blurb: 'Turn chats into booked viewings.',
    features: [
      'Everything in Starter',
      'Answers from your live listings',
      'Viewing booking from agent availability',
      'Automatic follow-ups for quiet leads',
      'Full conversation history',
    ],
    featured: true,
    cta: 'Start free trial',
  },
  {
    name: 'Brokerage',
    price: null,
    blurb: 'For larger teams and custom setups.',
    features: [
      'Everything in Growth',
      'Routing rules across teams and areas',
      'Custom integrations',
      'Dedicated onboarding and support',
    ],
    cta: 'Talk to us',
    href: '#pilot',
  },
];

export default function Pricing() {
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="bg-light py-20 sm:py-28">
      <div className="container-x">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Pricing</p>
          <h2 id="pricing-title" className="section-title mt-3">
            Simple, per-agent pricing.
          </h2>
          <p className="mt-4 text-lg text-muted">
            Every plan starts with a 14-day free trial. No card required.
          </p>
        </div>

        <div className="mx-auto mt-10 flex max-w-3xl flex-col items-center gap-3 rounded-2xl border border-amber bg-amber/15 px-6 py-4 text-center sm:flex-row sm:text-left">
          <span className="rounded-full bg-amber px-3 py-1 text-xs font-bold tracking-wide text-ink uppercase">
            Founding offer
          </span>
          <p className="text-sm font-medium">
            The first {FOUNDING_SPOTS_TOTAL} brokerages get{' '}
            <strong className="font-semibold">50% off for 6 months</strong> on any plan.
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {PLANS.map((p) => (
            <article
              key={p.name}
              className={`relative flex flex-col rounded-3xl p-8 ${
                p.featured
                  ? 'bg-ink text-light shadow-2xl shadow-ink/20 lg:-my-4 lg:py-12'
                  : 'bg-white ring-1 ring-ink/10'
              }`}
            >
              {p.featured && (
                <span className="absolute -top-3 left-8 rounded-full bg-amber px-3 py-1 text-xs font-bold text-ink">
                  Most popular
                </span>
              )}
              <h3 className="text-xl font-semibold">{p.name}</h3>
              <p className={`mt-1 text-sm ${p.featured ? 'text-light/70' : 'text-muted'}`}>
                {p.blurb}
              </p>

              <div className="mt-6">
                {p.price === null ? (
                  <p className="font-display text-4xl font-bold">Custom</p>
                ) : (
                  <>
                    <p className="flex items-baseline gap-2">
                      <span className="font-display text-4xl font-bold">${p.price}</span>
                      <span className={p.featured ? 'text-light/70' : 'text-muted'}>
                        /agent/month
                      </span>
                    </p>
                    <p className={`mt-1 text-sm ${p.featured ? 'text-amber' : 'text-accent'}`}>
                      Founding price: ${(p.price / 2).toFixed(2).replace(/\.00$/, '')} for 6 months
                    </p>
                  </>
                )}
              </div>

              <ul className="mt-8 flex-1 space-y-3 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-3">
                    <Check className={p.featured ? 'text-amber' : 'text-accent'} />
                    {f}
                  </li>
                ))}
              </ul>

              {p.href ? (
                <a href={p.href} className="btn-ghost mt-8 w-full">
                  {p.cta}
                </a>
              ) : (
                <Link
                  to="/signup"
                  className={`mt-8 w-full ${p.featured ? 'btn-amber' : 'btn-ghost'}`}
                >
                  {p.cta}
                </Link>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
