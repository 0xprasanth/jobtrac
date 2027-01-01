const symbols = {
  Applications: (
    <>
      <path d="M15 28H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h15a2 2 0 0 1 2 2v5" />
      <circle cx="10" cy="10" r="2.5" className="fill-accent" />
      <path d="M16 9h3m-3 4h2M8 17h6m-6 4h3" />
      <path
        d="m14 21 15-7-5 15-3.5-5.5Z"
        className="fill-secondary stroke-brand dark:stroke-accent"
      />
      <path d="m21 23 4-4" className="stroke-brand" />
    </>
  ),
  Active: (
    <>
      <path d="M15 26H5a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2h19a2 2 0 0 1 2 2v3M10 8V5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v3M3 14l10 3 4-1" />
      <path d="M11 15h4v4h-4z" className="fill-secondary" />
      <circle cx="23" cy="22" r="7" className="fill-accent stroke-brand dark:stroke-accent" />
      <path d="M23 18v4l3 2" className="stroke-brand" />
    </>
  ),
  Interviews: (
    <>
      <path
        d="M21 13h5a3 3 0 0 1 3 3v13l-5-4h-8a3 3 0 0 1-3-3v-3"
        className="fill-accent stroke-brand dark:stroke-accent"
      />
      <path d="M3 22V7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H8Z" />
      <circle cx="12" cy="10" r="2.5" className="fill-secondary" />
      <path d="M8 16q4-5 8 0" />
      <path d="M21 22h4m-1-4h1" className="stroke-brand" />
    </>
  ),
  Offers: (
    <>
      <path d="M14 27H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h17a2 2 0 0 1 2 2v5M9 10h10M9 14h5M8 22l3-3 2 2" />
      <path
        d="m19 22-2 8 5-2 5 2-2-8"
        className="fill-secondary stroke-brand dark:stroke-secondary"
      />
      <circle cx="22" cy="19" r="7" className="fill-accent stroke-brand dark:stroke-accent" />
      <path d="m19 19 2 2 4-4" className="stroke-brand" />
    </>
  ),
  Rejections: (
    <>
      <path d="M14 26H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h21a2 2 0 0 1 2 2v5M4 9l10 8q1.5 1 3 0l10-8M4 24l7-6" />
      <path
        d="M19 16h8l3 3v7l-3 3h-8l-3-3v-7Z"
        className="fill-secondary stroke-brand dark:stroke-accent"
      />
      <path d="m20.5 20 5 5m0-5-5 5" className="stroke-brand" />
    </>
  ),
}

export function MetricIcon({ title }: { title: keyof typeof symbols }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-7 shrink-0 text-brand dark:text-white lg:size-8"
    >
      {symbols[title]}
    </svg>
  )
}
