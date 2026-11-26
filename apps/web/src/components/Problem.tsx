const PAINS = [
  {
    title: 'Leads arrive at all hours',
    body: 'Portal, Instagram and website enquiries land at night, on weekends and mid-viewing. Every hour without a reply makes the lead colder.',
  },
  {
    title: 'The fastest reply wins',
    body: 'A serious buyer messages several brokerages at once. Whoever answers first and asks the right questions usually gets the viewing.',
  },
  {
    title: 'Agents waste time on tyre-kickers',
    body: 'Your best people spend hours asking the same five questions, often to leads with no budget or no timeline.',
  },
];

export default function Problem() {
  return (
    <section aria-labelledby="problem-title" className="bg-ink py-20 text-light sm:py-28">
      <div className="container-x">
        <p className="text-xs font-semibold tracking-[0.18em] text-amber uppercase">The problem</p>
        <h2 id="problem-title" className="section-title mt-3 max-w-3xl">
          You&apos;re paying for leads that go cold before anyone says hello.
        </h2>
        <div className="mt-14 grid gap-px overflow-hidden rounded-3xl bg-light/10 md:grid-cols-3">
          {PAINS.map((p, i) => (
            <article key={p.title} className="bg-ink p-8">
              <p className="font-display text-sm text-amber">0{i + 1}</p>
              <h3 className="mt-4 text-xl font-semibold">{p.title}</h3>
              <p className="mt-3 text-light/70">{p.body}</p>
            </article>
          ))}
        </div>
        <p className="mt-12 max-w-2xl text-lg text-light/80">
          ZeroMiss makes sure no lead waits. Every enquiry gets a helpful, human-sounding reply in
          seconds, and your agents only step in when the lead is ready.
        </p>
      </div>
    </section>
  );
}
