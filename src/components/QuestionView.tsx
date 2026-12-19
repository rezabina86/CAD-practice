import { useEffect } from 'react'
import type { Question } from '../data/types.ts'
import { isCorrect, toggleOption } from '../lib/scoring.ts'

export interface QuestionViewProps {
  question: Question
  /** chosen option indices (controlled) */
  selected: readonly number[]
  onChange: (selected: number[]) => void
  /** Lock the options and show the result: right and wrong marks, whyWrong notes, explanation and references. */
  reveal?: boolean
  /** Called on Enter, unless focus is on a button, link or other control (those keep their own Enter). */
  onEnter?: () => void
}

/**
 * One question: the stem, radio buttons (single) or checkboxes (multi, capped at `pick`), and after `reveal`
 * the feedback. Keys 1–9 toggle options. Used by Practice, and meant for the mock exam (P3) and Review (P4).
 */
export function QuestionView({ question: q, selected, onChange, reveal = false, onEnter }: QuestionViewProps) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (target?.closest('button, a, textarea, select, input[type=text]')) return
      if (e.key === 'Enter' && onEnter) {
        e.preventDefault()
        if (!e.repeat) onEnter()
        return
      }
      const i = Number(e.key) - 1
      if (!reveal && /^[1-9]$/.test(e.key) && i < q.options.length) {
        e.preventDefault()
        onChange(toggleOption(q, selected, i))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [q, selected, reveal, onChange, onEnter])

  const full = q.type === 'multi' && selected.length >= q.pick
  const right = reveal && isCorrect(q, selected)

  return (
    <div className="question">
      <p className="stem">{q.stem}</p>
      <p className="muted hint">{q.type === 'single' ? 'Choose one.' : `Choose ${q.pick}.`}</p>
      <ol className="options">
        {q.options.map((text, i) => {
          const chosen = selected.includes(i)
          const isAnswer = q.answer.includes(i)
          const mark = !reveal ? '' : isAnswer ? 'right' : chosen ? 'wrong' : ''
          return (
            <li key={i} className={`option ${mark}`}>
              <label>
                <input
                  type={q.type === 'single' ? 'radio' : 'checkbox'}
                  name={q.id}
                  checked={chosen}
                  disabled={reveal || (full && !chosen)}
                  onChange={() => onChange(toggleOption(q, selected, i))}
                />
                <span className="key muted">{i + 1}</span>
                <span>
                  {text}
                  {reveal && (isAnswer || chosen) && (
                    <span className="tag">
                      {isAnswer ? (chosen ? ' ✓ Your answer, correct' : ' ✓ Correct answer') : ' ✗ Your answer'}
                    </span>
                  )}
                </span>
              </label>
              {reveal && q.whyWrong[i] && <p className="why">{q.whyWrong[i]}</p>}
            </li>
          )
        })}
      </ol>
      {reveal && (
        <div className={`feedback ${right ? 'right' : 'wrong'}`} role="status">
          <p className="verdict">{right ? 'Correct' : 'Incorrect'}</p>
          <p>{q.explanation}</p>
          <ul className="refs">
            {q.refs.map((r) => (
              <li key={r.url}>
                <a href={r.url} target="_blank" rel="noopener noreferrer">
                  {r.title}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
