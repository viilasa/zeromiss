type Msg = { from: 'buyer' | 'ai'; text: string; time: string };

const MESSAGES: Msg[] = [
  {
    from: 'buyer',
    text: 'Hi, is the 2BR in Dubai Marina from your ad still available?',
    time: '02:07',
  },
  {
    from: 'ai',
    text: 'Hi! Yes, it is 👋 Are you looking to buy with cash or a mortgage?',
    time: '02:07',
  },
  { from: 'buyer', text: 'Mortgage, pre-approved up to 2.5M', time: '02:08' },
  { from: 'ai', text: 'Great. When are you hoping to move in?', time: '02:08' },
  { from: 'buyer', text: 'Next month ideally. Can I see it this weekend?', time: '02:09' },
  { from: 'ai', text: 'Sure! Saturday 11am or 4pm, which works better?', time: '02:09' },
];

function Ticks() {
  return (
    <svg viewBox="0 0 16 11" className="inline h-2.5 w-3.5 text-[#53bdeb]" aria-hidden="true">
      <path
        d="M11 1L4.5 8.5 1.5 5.5M15 1L8.5 8.5 7.5 7.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function ChatMockup() {
  return (
    <figure
      className="relative mx-auto w-full max-w-sm"
      aria-label="Example WhatsApp conversation between a buyer and ZeroMiss at 2am"
    >
      <div className="overflow-hidden rounded-[2rem] border-[6px] border-ink bg-wa-bg shadow-2xl shadow-ink/25">
        {/* Header */}
        <div className="flex items-center gap-3 bg-accent-dark px-4 py-3 text-white">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-white/15 font-display text-sm font-bold">
            MH
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">Marina Homes Real Estate</p>
            <p className="text-xs text-white/75">online</p>
          </div>
        </div>

        {/* Messages */}
        <ol
          className="flex flex-col gap-2 px-3 pt-4 pb-9 text-[13.5px] leading-snug"
          aria-live="off"
        >
          {MESSAGES.map((m, i) => (
            <li
              key={i}
              className={`animate-msg-in max-w-[82%] rounded-xl px-3 py-1.5 shadow-sm ${
                m.from === 'buyer'
                  ? 'self-start rounded-tl-sm bg-white'
                  : 'self-end rounded-tr-sm bg-wa-out'
              }`}
              style={{ animationDelay: `${0.3 + i * 0.7}s` }}
            >
              <span className="sr-only">{m.from === 'buyer' ? 'Buyer: ' : 'ZeroMiss: '}</span>
              {m.text}
              <span className="float-right mt-1.5 ml-2 inline-flex items-center gap-1 text-[10px] text-ink/45">
                {m.time}
                {m.from === 'ai' && <Ticks />}
              </span>
            </li>
          ))}
        </ol>
      </div>

      {/* Handoff card */}
      <figcaption
        className="animate-msg-in relative z-10 mx-auto -mt-6 w-[92%] rounded-2xl border border-amber/60 bg-ink p-4 text-light shadow-xl"
        style={{ animationDelay: `${0.3 + MESSAGES.length * 0.7 + 0.3}s` }}
      >
        <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-amber uppercase">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-amber" />
          </span>
          Hot lead → sent to agent
        </p>
        <p className="mt-1.5 text-sm text-light/90">
          Buy 2BR Marina · AED 2.5M mortgage pre-approved · moving in 1 month · wants Sat viewing
        </p>
      </figcaption>
    </figure>
  );
}
