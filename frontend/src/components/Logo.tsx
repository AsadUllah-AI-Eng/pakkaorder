/** PakkaOrder mark: a parcel with a tick ("pakka" = confirmed). Original, no real brand. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden fill="none">
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <path d="M8 12.5 16 8l8 4.5v9L16 26l-8-4.5z" className="stroke-primary-foreground" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="m12.5 16.5 2.5 2.5 4.5-5" className="stroke-primary-foreground" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
