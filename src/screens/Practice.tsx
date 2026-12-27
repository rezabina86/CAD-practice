import { useState } from 'react'
import { AskAi } from '../components/AskAi.tsx'
import { QuestionView } from '../components/QuestionView.tsx'
import { QUESTIONS } from '../data/questions.ts'
import { DOMAINS, OBJECTIVES, domainOf, type Question } from '../data/types.ts'
import { continueScope, inScope, nextQuestion, scopeLabel, scopeName, type Scope } from '../lib/practice.ts'
import { isComplete, isCorrect } from '../lib/scoring.ts'
import { totals } from '../lib/stats.ts'
import { useProgress } from '../store/progress.ts'

interface Session {
  scope: Scope
  pool: Question[]
  current: Question
  selected: number[]
  revealed: boolean
  /** the answer on screen was the last unanswered one in the scope */
  finished: boolean
  answered: number
  correct: number
}

interface Summary {
  scope: Scope
  answered: number
  correct: number
}

const EVERYTHING_DONE = 'You have answered every question. Keep going with Review and mock exams.'

/** Questions answered at least once (`seen`) and in all (`total`) in a scope. */
const progressIn = (scope: Scope, answers = useProgress.getState().answers) => totals(inScope(QUESTIONS, scope), answers)

function newSession(scope: Scope): Session | null {
  const pool = inScope(QUESTIONS, scope)
  const current = nextQuestion(pool, useProgress.getState().answers)
  return current ? { scope, pool, current, selected: [], revealed: false, finished: false, answered: 0, correct: 0 } : null
}

/** `initialScope` starts a session straight away, e.g. from a "Practise" button on Stats. */
export function Practice({ initialScope }: { initialScope?: Scope }) {
  const [session, setSession] = useState(() => (initialScope ? newSession(initialScope) : null))
  const [summary, setSummary] = useState<Summary | null>(null)
  const recordAnswer = useProgress((s) => s.recordAnswer)
  const setLastScope = useProgress((s) => s.setLastScope)
  const start = (scope: Scope) => {
    setSession(newSession(scope))
    window.scrollTo(0, 0)
  }

  if (QUESTIONS.length === 0) {
    return (
      <section>
        <h2>Practice</h2>
        <p>No questions yet. The question bank is still being written; they will appear here after the next update.</p>
      </section>
    )
  }

  if (!session) {
    return <ScopePicker summary={summary} onStart={start} />
  }

  const { scope, current, selected, revealed, finished } = session
  const submit = () => {
    if (revealed || !isComplete(current, selected)) return
    const ok = isCorrect(current, selected)
    const wasNew = !useProgress.getState().answers[current.id]
    recordAnswer(current.id, ok)
    setLastScope(scope)
    const { seen, total } = progressIn(scope)
    setSession({
      ...session,
      revealed: true,
      finished: wasNew && seen === total,
      answered: session.answered + 1,
      correct: session.correct + (ok ? 1 : 0),
    })
  }
  const next = () => {
    const q = nextQuestion(session.pool, useProgress.getState().answers, current.id)
    if (!q) return
    setSession({ ...session, current: q, selected: [], revealed: false, finished: false })
    window.scrollTo(0, 0)
  }
  const end = () => {
    setSummary({ scope, answered: session.answered, correct: session.correct })
    setSession(null)
    window.scrollTo(0, 0)
  }
  // when this answer finished the scope: where to go next, or null when the whole bank is done
  const nextScope = finished ? continueScope(QUESTIONS, useProgress.getState().answers, scope) : null
  const onwards = nextScope ? () => start(nextScope) : next

  return (
    <section>
      <div className="session-bar">
        <span className="muted">
          {scopeLabel(scope)} · {session.correct} of {session.answered} correct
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
        onEnter={revealed ? onwards : submit}
      />
      {finished && (
        <p className="summary" role="status">
          {scope.kind !== 'all' && `You have answered all ${session.pool.length} questions in ${scopeName(scope)}. `}
          {!nextScope && EVERYTHING_DONE}
        </p>
      )}
      <div className="actions">
        {revealed ? (
          <>
            <button className="primary" onClick={onwards}>
              {nextScope ? `Continue with ${scopeLabel(nextScope)}` : finished ? `Keep practising ${scopeName(scope)}` : 'Next question'}
            </button>
            {nextScope && (
              <button className="secondary" onClick={next}>
                Keep practising {scopeName(scope)}
              </button>
            )}
          </>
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

const sameScope = (a: Scope | null, b: Scope) => a !== null && scopeName(a) === scopeName(b)

function ScopePicker({ summary, onStart }: { summary: Summary | null; onStart: (scope: Scope) => void }) {
  const answers = useProgress((s) => s.answers)
  const lastScope = useProgress((s) => s.lastScope)
  const here = continueScope(QUESTIONS, answers, lastScope)
  const option = (scope: Scope, label: string) => {
    const { seen, total } = progressIn(scope, answers)
    const isHere = sameScope(here, scope)
    return (
      <button className={isHere ? 'scope here' : 'scope'} disabled={total === 0} onClick={() => onStart(scope)}>
        <span>
          {label}
          {isHere && <span className="sr-only"> (continue here)</span>}
        </span>
        <span className="muted num">
          {total > 0 && seen === total && (
            <>
              <span className="ok" aria-hidden="true">
                ✓{' '}
              </span>
              <span className="sr-only">finished </span>
            </>
          )}
          {seen}/{total}
        </span>
      </button>
    )
  }
  return (
    <section>
      <h2>Practice</h2>
      {here ? (
        <ContinueCard
          scope={here}
          finished={lastScope && !sameScope(here, lastScope) ? lastScope : null}
          {...progressIn(here, answers)}
          onStart={onStart}
        />
      ) : (
        <p className="summary">{EVERYTHING_DONE}</p>
      )}
      {summary && (
        <p className="summary" role="status">
          Session ended: <strong>{summary.correct} of {summary.answered} correct</strong>
          {summary.answered > 0 && ` (${Math.round((summary.correct / summary.answered) * 100)}%)`} in{' '}
          {scopeLabel(summary.scope)}.
        </p>
      )}
      <p className="muted">
        {here ? 'Or choose' : 'Choose'} what to practise. The numbers show how many questions you have answered.
      </p>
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

interface ContinueCardProps {
  scope: Scope
  /** the last practised scope, when it is finished and the card has moved on from it */
  finished: Scope | null
  seen: number
  total: number
  onStart: (scope: Scope) => void
}

/** The first thing on the page: exactly where to continue, with its only filled button. */
function ContinueCard({ scope, finished, seen, total, onStart }: ContinueCardProps) {
  return (
    <div className="continue">
      <h3>{seen === 0 ? 'Start here' : 'Continue here'}</h3>
      {finished && (
        <p className="muted">
          {finished.kind === 'domain' ? `Domain ${finished.id}` : scopeName(finished)} is finished. Next:
        </p>
      )}
      <p className="name">{scopeLabel(scope)}</p>
      <div className="bar" aria-hidden="true">
        <div style={{ width: `${(seen / total) * 100}%` }} />
      </div>
      <p>
        {seen} of {total} done · next is question {seen + 1}
      </p>
      <button className="primary" onClick={() => onStart(scope)}>
        {seen === 0 ? 'Start' : 'Continue'}
      </button>
    </div>
  )
}
