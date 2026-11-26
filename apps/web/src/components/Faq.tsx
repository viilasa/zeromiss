import { FOUNDING_SPOTS_TOTAL } from '../lib/config.ts';

const FAQS = [
  {
    q: 'Does it work with my existing WhatsApp number?',
    a: 'ZeroMiss runs on a WhatsApp Business number connected through Meta’s official Cloud API. You can use a new number or move an existing one. The setup guides you through it, and our team helps if you get stuck.',
  },
  {
    q: 'Will the AI make up prices or availability?',
    a: 'No. ZeroMiss only answers from the listings you give us. If it doesn’t know something, it tells the lead an agent will confirm and hands the conversation over.',
  },
  {
    q: 'What happens when a buyer wants to speak to a person?',
    a: 'It hands off immediately. The same happens when a buyer is upset or wants to negotiate. The right agent gets a WhatsApp notification with a one-line summary of the lead.',
  },
  {
    q: 'What counts as a “hot” lead?',
    a: 'A lead with a clear budget, a timeline within 3 months, and who wants a viewing. Hot leads go straight to the agent who covers that area.',
  },
  {
    q: 'Does it speak Arabic?',
    a: 'Yes. ZeroMiss replies in the buyer’s language, English or Arabic, in short, natural WhatsApp-style messages.',
  },
  {
    q: 'Where do the leads come from?',
    a: 'Any lead that messages your WhatsApp number: click-to-WhatsApp from portals, Instagram and Facebook ads, your website, or signboards.',
  },
  {
    q: 'What happens after the 14-day free trial?',
    a: `If you’re happy, you choose a plan. As one of the first ${FOUNDING_SPOTS_TOTAL} brokerages, you get 50% off for 6 months. If not, we switch it off. No card is needed for the trial.`,
  },
  {
    q: 'Who owns the lead data?',
    a: 'You do. Your leads and conversations belong to your brokerage. WhatsApp access tokens are stored encrypted, and we never sell or share your data.',
  },
];

export default function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="py-20 sm:py-28">
      <div className="container-x grid gap-12 lg:grid-cols-[1fr_2fr]">
        <div>
          <p className="eyebrow">FAQ</p>
          <h2 id="faq-title" className="section-title mt-3">
            Questions brokers ask us.
          </h2>
        </div>
        <div className="divide-y divide-ink/10 border-y border-ink/10">
          {FAQS.map((f) => (
            <details key={f.q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-left font-display text-lg font-medium [&::-webkit-details-marker]:hidden">
                {f.q}
                <span
                  aria-hidden="true"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-light text-accent transition-transform group-open:rotate-45"
                >
                  <svg
                    viewBox="0 0 16 16"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M8 3v10M3 8h10" />
                  </svg>
                </span>
              </summary>
              <p className="mt-3 pr-12 text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
