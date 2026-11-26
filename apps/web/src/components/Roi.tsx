import { formatAed, USD_TO_AED } from '../lib/config.ts';

const SALE = 2_000_000;
const COMMISSION = 0.02;
const GROWTH_USD_MONTH = 299;

export default function Roi() {
  const commission = SALE * COMMISSION;
  const yearlyCost = GROWTH_USD_MONTH * 12 * USD_TO_AED;
  const multiple = Math.floor((commission / yearlyCost) * 10) / 10;

  return (
    <section aria-labelledby="roi-title" className="py-20 sm:py-28">
      <div className="container-x grid items-center gap-12 lg:grid-cols-2">
        <div>
          <p className="eyebrow">The math</p>
          <h2 id="roi-title" className="section-title mt-3">
            One extra deal a year pays for it {multiple}x over.
          </h2>
          <p className="mt-5 text-lg text-muted">
            You don&apos;t need ZeroMiss to close dozens of extra deals. Saving a single lead that
            would have gone to a faster competitor covers a full year for one agent.
          </p>
          <p className="mt-4 text-sm text-muted">
            Example only. Based on the Growth plan at ${GROWTH_USD_MONTH}/agent/month, converted at
            1 USD = {USD_TO_AED} AED.
          </p>
        </div>

        <div className="rounded-3xl bg-ink p-8 text-light sm:p-10">
          <dl className="space-y-6">
            <div className="flex items-baseline justify-between gap-4 border-b border-light/10 pb-6">
              <dt className="text-light/70">
                One AED 2M sale
                <br />
                <span className="text-sm">at 2% commission</span>
              </dt>
              <dd className="font-display text-2xl font-bold whitespace-nowrap text-amber sm:text-4xl">
                {formatAed(commission)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-b border-light/10 pb-6">
              <dt className="text-light/70">
                ZeroMiss Growth
                <br />
                <span className="text-sm">1 agent, 12 months</span>
              </dt>
              <dd className="font-display text-xl font-semibold whitespace-nowrap sm:text-3xl">
                ~{formatAed(yearlyCost)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="font-semibold">Return</dt>
              <dd className="font-display text-4xl font-bold text-light sm:text-5xl">
                {multiple}x
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
