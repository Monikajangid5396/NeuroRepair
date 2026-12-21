export function BrandMark({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="28" height="28" rx="6" className="fill-zinc-900 dark:fill-zinc-100" />
      <path
        d="M8.5 19.5V8.5L19.5 19.5V8.5"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-white dark:text-zinc-950"
      />
      <rect x="12.25" y="12.25" width="3.5" height="3.5" rx="0.8" className="fill-blue-500" />
    </svg>
  );
}
