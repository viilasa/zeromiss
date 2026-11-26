const STEPS = [
  {
    title: 'Connect your WhatsApp',
    body: 'Sign up, name your brokerage and connect your WhatsApp Business number through Meta’s official Cloud API. No technical skills needed.',
  },
  {
    title: 'Add your listings and agents',
    body: 'Send us a CSV of listings plus each agent’s areas and availability. ZeroMiss learns your inventory and your rules.',
  },
  {
    title: 'Leads get answered, agents get hot leads',
    body: 'Every lead is answered and qualified in seconds. When a lead is hot, the right agent gets a one-line summary on WhatsApp.',
  },
];

export default function HowItWorks() {
  return (
    <section id="how" aria-labelledby="how-title" className="py-20 sm:py-28">
      <div className="container-x">
        <p className="eyebrow">How it works</p>
        <h2 id="how-title" className="section-title mt-3 max-w-2xl">
          Live in days, not months. Three steps.
        </h2>
        <ol className="mt-14 grid gap-6 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative rounded-3xl border border-ink/10 bg-light p-8">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-accent font-display text-lg font-bold text-white">
                {i + 1}
              </span>
              <h3 className="mt-6 text-xl font-semibold">{s.title}</h3>
              <p className="mt-3 text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
