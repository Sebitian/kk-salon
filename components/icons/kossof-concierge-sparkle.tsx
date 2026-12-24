type KossofConciergeSparkleProps = {
  className?: string
}

/**
 * Minimal four-point sparkle emblem for the Kossof Concierge launcher and header.
 */
export default function KossofConciergeSparkle({ className }: KossofConciergeSparkleProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <path
        fill="currentColor"
        d="M16 5.25c.28 4.15 4.6 7.57 8.75 8.75-4.15 1.18-8.47 4.6-8.75 8.75-.28-4.15-4.6-7.57-8.75-8.75 4.15-1.18 8.47-4.6 8.75-8.75Z"
      />
      <path
        fill="currentColor"
        fillOpacity={0.85}
        d="M23.9 7.65c.14 1.55 1.45 2.84 3 3-.14 1.55-1.45 2.84-3 3-.14-1.55-1.45-2.84-3-3 1.55-.16 2.86-1.45 3-3Z"
      />
      <path
        fill="currentColor"
        fillOpacity={0.55}
        d="M8.25 20.5c.1 1.05 1 1.94 2.05 2.05-.1 1.05-1 1.94-2.05 2.05-.1-1.05-1-1.94-2.05-2.05 1.05-.11 1.95-1 2.05-2.05Z"
      />
    </svg>
  )
}