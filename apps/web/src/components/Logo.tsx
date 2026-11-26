export default function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg viewBox="0 0 64 64" className="h-8 w-8" aria-hidden="true">
        <rect width="64" height="64" rx="14" fill={dark ? '#F4F7F6' : '#0F1A17'} />
        <path
          d="M18 20h28L20 44h26"
          fill="none"
          stroke="#F2B661"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="47" cy="17" r="5" fill="#0E7A5C" />
      </svg>
      <span className={`font-display text-lg font-bold ${dark ? 'text-light' : 'text-ink'}`}>
        ZeroMiss
      </span>
    </span>
  );
}
