import { useState } from 'react'
import { AskAi } from '../components/AskAi.tsx'
import { QuestionView } from '../components/QuestionView.tsx'
import { QUESTIONS } from '../data/questions.ts'
import { DOMAINS, OBJECTIVES, domainOf, type Question } from '../data/types.ts'
import { inScope, nextQuestion, scopeLabel, type Scope } from '../lib/practice.ts'
import { isComplete, isCorrect } from '../lib/scoring.ts'
import { useProgress } from '../store/progress.ts'

interface Session {
  scope: Scope
  pool: Question[]
  current: Question
  selected: number[]
  revealed: boolean
  answered: number
  correct: number
}

interface Summary {
  scope: Scope
  answered: number
  correct: number
}

function newSession(scope: Scope): Session | null {
  const pool = inScope(QUESTIONS, scope)
  const current = nextQuestion(pool, useProgress.getState().answers)
  return current ? { scope, pool, current, selected: [], revealed: false, answered: 0, correct: 0 } : null
}

/** `initialScope` starts a session straight away, e.g. from a "Practise" button on Stats. */
export function Practice({ initialScope }: { initialScope?: Scope }) {
  const [session, setSession] = useState(() => (initialScope ? newSession(initialScope) : null))
  const [summary, setSummary] = useState<Summary | null>(null)
  const recordAnswer = useProgress((s) => s.recordAnswer)

  if (QUESTIONS.length === 0) {
    return (
      <section>
        <h2>Practice</h2>
        <p>No questions yet. The question bank is still being written; they will appear here after the next update.</p>
      </section>
    )
  }

  if (!session) {
    return <ScopePicker summary={summary} onStart={(scope) => setSession(newSession(scope))} />
  }

  const { current, selected, revealed } = session
  const submit = () => {
    if (revealed || !isComplete(current, selected)) return
    const ok = isCorrect(current, selected)
    recordAnswer(current.id, ok)
    setSession({ ...session, revealed: true, answered: session.answered + 1, correct: session.correct + (ok ? 1 : 0) })
  }
  const next = () => {
    const q = nextQuestion(session.pool, useProgress.getState().answers, current.id)
    if (!q) return
    setSession({ ...session, current: q, selected: [], revealed: false })
    window.scrollTo(0, 0)
  }
  const end = () => {
    setSummary({ scope: session.scope, answered: session.answered, correct: session.correct })
    setSession(null)
  }

  return (
    <section>
      <div className="session-bar">
        <span className="muted">
          {scopeLabel(session.scope)} · {session.correct} of {session.answered} correct
        </span>
        <button onClick={end}>End session</button>
      </div>
      <p className="muted qid">
        {current.id} · {current.type === 'single' ? 'Single answer' : 'Multiple select'}
      </p>
      <QuestionView
        question={current}
        selected={selected}
        onChange={(s) => setSession({ ...session, selected: s })}
        reveal={revealed}
        onEnter={revealed ? next : submit}
      />
      <div className="actions">
        {revealed ? (
          <button className="primary" onClick={next}>
            Next question
          </button>
        ) : (
          <button className="primary" onClick={submit} disabled={!isComplete(current, selected)}>
            Submit
          </button>
        )}
        <span className="muted keys">Keys: 1–9 choose · Enter {revealed ? 'next' : 'submit'}</span>
      </div>
      <AskAi question={current} selected={selected} revealed={revealed} />
    </section>
  )
}

const count = (scope: Scope) => inScope(QUESTIONS, scope).length

function ScopePicker({ summary, onStart }: { summary: Summary | null; onStart: (scope: Scope) => void }) {
  const option = (scope: Scope, label: string) => {
    const n = count(scope)
    return (
      <button className="scope" disabled={n === 0} onClick={() => onStart(scope)}>
        <span>{label}</span>
        <span className="muted num">{n}</span>
      </button>
    )
  }
  return (
    <section>
      <h2>Practice</h2>
      {summary && (
        <p className="summary" role="status">
          Session ended: <strong>{summary.correct} of {summary.answered} correct</strong>
          {summary.answered > 0 && ` (${Math.round((summary.correct / summary.answered) * 100)}%)`} in{' '}
          {scopeLabel(summary.scope)}.
        </p>
      )}
      <p className="muted">Choose what to practise. The number is how many questions it holds.</p>
      <ul className="scopes">
        <li>{option({ kind: 'all' }, 'All questions')}</li>
        {DOMAINS.map((d) => (
          <li key={d.id}>
            {option({ kind: 'domain', id: d.id }, `${d.id}. ${d.name}`)}
            <ul>
              {OBJECTIVES.filter((o) => domainOf(o.id) === d.id).map((o) => (
                <li key={o.id}>{option({ kind: 'objective', id: o.id }, `${o.id} ${o.title}`)}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  )
}
