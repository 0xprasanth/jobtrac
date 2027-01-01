export function ApplicationArt() {
  return (
    <svg aria-hidden className="h-32 w-56" viewBox="0 0 224 128" fill="none">
      <ellipse cx="112" cy="115" rx="67" ry="5" fill="currentColor" opacity=".08" />
      <g stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        <path
          d="M27 97c-26-48 40-23 16-74M187 100c31-4 39-42 8-52"
          strokeDasharray="3 6"
          opacity=".5"
        />
        <path
          d="m50 38 1 56h118V47a6 6 0 0 0-6-6h-57l-10-9H56a6 6 0 0 0-6 6Z"
          className="fill-tertiary stroke-brand"
        />
        <g transform="rotate(14 117 75)" className="stroke-brand">
          <rect x="100" y="15" width="63" height="80" rx="5" fill="var(--brand-tint)" />
          <path d="M110 27h42m-42 9h34" opacity=".55" />
        </g>
        <g transform="rotate(-8 104 69)" className="stroke-brand">
          <rect x="73" y="12" width="66" height="84" rx="5" className="fill-white" />
          <rect x="84" y="24" width="18" height="13" rx="2" className="fill-tertiary" />
          <path d="M89 24v-4h8v4m-13 5 9 3 9-3M110 28h17m-17 7h12m-39 12h45m-45 8h36" />
        </g>
        <path
          d="M43 64a6 6 0 0 1 6-7h38l11 9h76a6 6 0 0 1 6 7l-7 36a7 7 0 0 1-7 6H59a7 7 0 0 1-7-6Z"
          className="fill-secondary stroke-brand"
        />
        <path d="M64 79h26" className="stroke-brand" strokeWidth="4" />
        <path d="M182 16v16m-8-8h16M23 43v10m-5-5h10" stroke="var(--primary)" strokeWidth="2.4" />
        <circle cx="164" cy="97" r="18" className="fill-tertiary stroke-brand" />
        <path
          d="m156 97 5 5 10-11"
          className="stroke-brand"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  )
}
