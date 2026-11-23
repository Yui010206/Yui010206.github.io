import type { ReactNode } from 'react'

/** Small line icons for the Research section, keyed by view id, stage id, or part label. */
const RESEARCH_ICONS: Record<string, ReactNode> = {
  capability: (
    <>
      <path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" />
      <path d="M19 15.5v4M17 17.5h4" />
    </>
  ),
  pipeline: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
      <path d="M6.5 10v4.5a3 3 0 0 0 3 3H14" />
    </>
  ),
  perception: (
    <>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  reasoning: (
    <>
      <path d="M12 2.5a6.5 6.5 0 0 0-4 11.6c.7.6 1 1.3 1 2.1v.8h6v-.8c0-.8.3-1.5 1-2.1a6.5 6.5 0 0 0-4-11.6Z" />
      <path d="M9.5 20h5M10.5 22h3" />
    </>
  ),
  acting: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M10 8.2v7.6l6-3.8-6-3.8Z" />
    </>
  ),
  data: (
    <>
      <ellipse cx="12" cy="5.5" rx="8" ry="3" />
      <path d="M4 5.5V12c0 1.7 3.6 3 8 3s8-1.3 8-3V5.5" />
      <path d="M4 12v6.5c0 1.7 3.6 3 8 3s8-1.3 8-3V12" />
    </>
  ),
  model: (
    <>
      <path d="m12 3 9 4.8-9 4.8-9-4.8L12 3Z" />
      <path d="m3 12.3 9 4.8 9-4.8M3 16.7l9 4.8 9-4.8" />
    </>
  ),
  training: <path d="M6.5 6.5v11M3.5 9v6M17.5 6.5v11M20.5 9v6M6.5 12h11" />,
  inference: (
    <>
      <path d="M4.5 18a9 9 0 1 1 15 0" />
      <path d="m12 13 4-5" />
      <circle cx="12" cy="13" r="1.2" />
    </>
  ),
  Inference: <path d="M13 2.5 4.5 13.5H11l-1 8 8.5-11H12l1-8Z" />,
  Evaluation: <path d="M5 20V10M12 20V4M19 20v-7" />,
}

export function ResearchIcon({ name }: { name: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {RESEARCH_ICONS[name]}
    </svg>
  )
}
