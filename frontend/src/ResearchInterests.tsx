import { useState } from 'react'
import {
  lifecycleStages,
  researchPaperLinks,
  researchPaperVenues,
  researchQuestions,
  selectedResearchPapers,
  type ResearchPaperRef,
} from './data'
import { ResearchIcon } from './ResearchIcon'

function PaperLink({ paper: [name, note], dimmed }: { paper: ResearchPaperRef; dimmed?: boolean }) {
  const classes = ['paper-link', selectedResearchPapers.includes(name) && 'is-selected', dimmed && 'is-dimmed']
  return (
    <a
      className={classes.filter(Boolean).join(' ')}
      href={researchPaperLinks[name]}
      target="_blank"
      rel="noopener noreferrer"
      title={note}
    >
      {name}
    </a>
  )
}

/**
 * Research Interests: a card for each question in the About text, then the lifecycle of a model.
 * Choosing a lifecycle stage lists what each paper adds there, and fades the other papers in the cards.
 */
export function ResearchInterests() {
  const [stageId, setStageId] = useState<string | null>(null)
  const stage = lifecycleStages.find((s) => s.id === stageId)
  const inStage = stage && new Set(stage.groups.flatMap((g) => g.papers.map(([name]) => name)))

  return (
    <>
      <div className="questions">
        {researchQuestions.map((question) => (
          <article key={question.id} className={`question question--${question.id}`}>
            <header className="question-head">
              <span className="question-icon">
                <ResearchIcon name={question.id} />
              </span>
              <h3>{question.title}</h3>
              <p>{question.blurb}</p>
            </header>
            <dl>
              {question.groups.map((group) => (
                <div key={group.title}>
                  <dt>{group.title}</dt>
                  <dd>
                    {group.papers.map((paper) => (
                      <PaperLink key={paper[0]} paper={paper} dimmed={inStage && !inStage.has(paper[0])} />
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </article>
        ))}
      </div>
      <p className="questions-note">Papers in bold are selected work.</p>

      <div className="lifecycle">
        <h3 className="lifecycle-title">Across the model lifecycle</h3>
        <p className="lifecycle-hint">Pick a stage to see what each paper adds there.</p>
        <div className="lifecycle-stages" role="group" aria-label="Lifecycle stages">
          {lifecycleStages.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-expanded={s.id === stageId}
              aria-controls="lifecycle-detail"
              onClick={() => setStageId(s.id === stageId ? null : s.id)}
            >
              <ResearchIcon name={s.id} />
              {s.title}
            </button>
          ))}
        </div>
        <div id="lifecycle-detail">
          {stage ? (
            <div key={stage.id} className="lifecycle-detail">
              <p className="lifecycle-blurb">{stage.blurb}</p>
              <div className="lifecycle-groups">
                {stage.groups.map((group) => (
                  <section key={group.title}>
                    <h4>{group.title}</h4>
                    <ul>
                      {group.papers.map((paper) => (
                        <li key={paper[0]}>
                          <PaperLink paper={paper} />
                          <span className="lifecycle-venue">{researchPaperVenues[paper[0]]}</span>
                          <p>{paper[1]}</p>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </>
  )
}
