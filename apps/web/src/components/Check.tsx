export default function Check({
  className = 'text-accent',
  size = 'h-5 w-5',
}: {
  className?: string;
  size?: string;
}) {
  return (
    <svg viewBox="0 0 20 20" className={`mt-0.5 shrink-0 ${size} ${className}`} aria-hidden="true">
      <path
        d="M5 10.5l3 3 7-7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
