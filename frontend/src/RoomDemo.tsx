import { useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  researchPaperLinks,
  researchViews,
  roomObjects,
  roomResidents,
  selectedResearchPapers,
  type RoomObjectId,
} from './data'
import type { RoomHandle, RoomPickId } from './room/scene'

/** Stage colours for the 3D markers; the page's own stage colours are CSS and cannot be read by the canvas. */
const STAGE_COLORS: Record<string, string> = {
  perception: '#3b82d9',
  reasoning: '#8b5fd3',
  acting: '#22a07f',
}

/** Each object's stage and papers, looked up from the capability view so the room and the table never disagree. */
const ROOM = roomObjects.map((object) => {
  for (const stage of researchViews[0].stages) {
    for (const part of stage.parts) {
      const group = part.groups.find((g) => g.title === object.topic)
      if (group) return { ...object, stage, papers: group.papers }
    }
  }
  throw new Error(`Room object "${object.id}" names an unknown research topic: ${object.topic}`)
})

const byId = Object.fromEntries(ROOM.map((o) => [o.id, o])) as Record<RoomObjectId, (typeof ROOM)[number]>

/**
 * The interactive demo, folded away until asked for: a banner with one button, which opens the cabin.
 * Nothing 3D is loaded before that.
 */
export function RoomDemo() {
  const [open, setOpen] = useState(false)
  if (open) return <Room onClose={() => setOpen(false)} />
  return (
    <div className="room">
      <button type="button" className="room-teaser" aria-expanded={false} onClick={() => setOpen(true)}>
        <b className="room-teaser-text">My research, as a cabin in orbit</b>
        <span className="room-teaser-go">
          <svg viewBox="0 0 16 16" aria-hidden>
            <path d="M4.5 2.8v10.4l8.5-5.2-8.5-5.2Z" fill="currentColor" />
          </svg>
          Open the interactive demo
        </span>
      </button>
    </div>
  )
}

/**
 * A small cabin in orbit whose objects stand for research topics. Click one and Shoubin walks over to it;
 * what he thinks (the topic and its papers) appears in a bubble over his head.
 * The scene loads when it nears the viewport.
 */
function Room({ onClose }: { onClose: () => void }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const bubbleRef = useRef<HTMLDivElement>(null)
  const roomRef = useRef<RoomHandle | null>(null)
  const [status, setStatus] = useState<'waiting' | 'ready' | 'failed'>('waiting')
  /** What was last chosen (lights its button) and what the bubble currently shows. */
  const [chosen, setChosen] = useState<RoomPickId | null>(null)
  const [thought, setThought] = useState<RoomPickId | null>(null)

  useEffect(() => {
    const host = hostRef.current
    const bubble = bubbleRef.current
    if (!host || !bubble) return
    let cancelled = false
    const start = async () => {
      try {
        const { createRoom } = await import('./room/scene')
        if (cancelled) return
        roomRef.current = createRoom(host, {
          colors: Object.fromEntries(ROOM.map((o) => [o.id, STAGE_COLORS[o.stage.id]])) as Record<RoomObjectId, string>,
          labels: Object.fromEntries([
            ...ROOM.map((o) => [o.id, o.name.replace(/^The /, '')]),
            ...roomResidents.map((r) => [r.id, r.label]),
          ]) as Record<RoomPickId, string>,
          onThink: (id) => {
            setThought(id)
            if (id) setChosen(id)
          },
          bubble,
        })
        setStatus('ready')
      } catch {
        if (!cancelled) setStatus('failed')
      }
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect()
          void start()
        }
      },
      { rootMargin: '400px 0px' },
    )
    observer.observe(host)
    return () => {
      cancelled = true
      observer.disconnect()
      roomRef.current?.dispose()
      roomRef.current = null
    }
  }, [])

  const go = (id: RoomPickId) => {
    setChosen(id)
    roomRef.current?.go(id)
  }

  const topic = thought && thought in byId ? byId[thought as RoomObjectId] : null
  const resident = roomResidents.find((r) => r.id === thought)

  return (
    <div className="room">
      <div className="room-stage" ref={hostRef}>
        <div className="room-intro">
          <b>My research, as a cabin in orbit</b>
          <span>
            {status === 'waiting'
              ? 'Setting things up…'
              : status === 'failed'
                ? 'The 3D scene needs WebGL. The same topics are in the table below.'
                : 'Click anything with a dot. Shoubin walks over and thinks about it.'}
          </span>
        </div>

        <div
          className="room-bubble"
          ref={bubbleRef}
          style={topic ? ({ '--topic': `var(--stage-${topic.stage.id})` } as CSSProperties) : undefined}
        >
          {topic ? (
            <>
              <p className="room-bubble-stage">{topic.stage.title}</p>
              <p className="room-bubble-topic">{topic.topic}</p>
              <p className="paper-chips">
                {topic.papers.map(([name, detail]) => (
                  <a
                    key={name}
                    href={researchPaperLinks[name] || undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={detail}
                    className={selectedResearchPapers.includes(name) ? 'is-selected' : undefined}
                  >
                    {name}
                  </a>
                ))}
              </p>
            </>
          ) : resident ? (
            <p className="room-bubble-say">{resident.blurb}</p>
          ) : null}
        </div>

        <button type="button" className="room-close" onClick={onClose}>
          Hide the demo
        </button>
      </div>

      <div className="room-objects" role="group" aria-label="Things in the cabin">
        {ROOM.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={o.id === chosen}
            title={o.blurb}
            style={{ '--topic': `var(--stage-${o.stage.id})` } as CSSProperties}
            onClick={() => go(o.id)}
          >
            {o.name.replace(/^The /, '')}
          </button>
        ))}
        {roomResidents.map((r) => (
          <button key={r.id} type="button" aria-pressed={r.id === chosen} onClick={() => go(r.id)}>
            {r.label}
          </button>
        ))}
      </div>
    </div>
  )
}
