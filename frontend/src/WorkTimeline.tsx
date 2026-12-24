import { internships, researchAssistant } from './data'

/** Logos cropped to read at small sizes; `wide` marks wordmarks, which need less height than icons. */
const LOGOS: Record<string, { src: string; wide?: boolean }> = {
  'UNC Chapel Hill': { src: '/projects/logos/unc.png' },
  'Google DeepMind': { src: '/projects/logos/deepmind.png' },
  'Adobe Research': { src: '/projects/logos/adobe.png', wide: true },
  Amazon: { src: '/projects/logos/amazon.png', wide: true },
}

/** Work experience, newest first: one row per position, with dates, logo, organisation and role in shared columns. */
export function WorkTimeline() {
  return (
    <section className="work" aria-label="Work experience">
      <h2 className="work-title">Work experience</h2>
      <ol className="work-list">
        {[researchAssistant, ...internships].map((item) => {
          const logo = LOGOS[item.org]
          return (
            <li key={item.org + item.period} className={item.period.endsWith('Present') ? 'is-current' : undefined}>
              <time className="work-period">{item.period}</time>
              <span className="work-dot" aria-hidden />
              <span className="work-logo">
                {logo ? <img className={logo.wide ? 'is-wide' : undefined} src={logo.src} alt="" /> : null}
              </span>
              <span className="work-org">{item.org}</span>
              <span className="work-role">{item.role}</span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
