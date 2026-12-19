import { useEffect, useState } from 'react'
import { AskAi } from '../components/AskAi.tsx'
import { QuestionView } from '../components/QuestionView.tsx'
import { QUESTION_BY_ID } from '../data/questions.ts'
import type { Question } from '../data/types.ts'
import { isComplete, isCorrect } from '../lib/scoring.ts'
import { dueQueue, nextDue } from '../lib/srs.ts'
import { useProgress } from '../store/progress.ts'

interface Session {
  current: Question
  selected: number[]
  revealed: boolean
  answered: number
  correct: number
}

/** Due questions that are still in the bank, missed ones first. */
function dueQuestions(now = Date.now()): Question[] {
  const { cards, answers } = useProgress.getState()
  return dueQueue(cards, answers, now).flatMap((id) => QUESTION_BY_ID.get(id) ?? [])
}

function when(due: number, now: number): string {
  const min = Math.ceil((due - now) / 60_000)
  if (min < 60) return `in ${min} min`
  const date = new Date(due)
  const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  if (due - now < 86_400_000) return `at ${time}`
  return `on ${date.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}, ${time}`
}

export function Review() {
  const [session, setSession] = useState<Session | null>(null)
  const [summary, setSummary] = useState<{ answered: number; correct: number } | null>(null)
  const [now, setNow] = useState(Date.now)
  const cards = useProgress((s) => s.cards)
  const answers = useProgress((s) => s.answers)
  const recordAnswer = useProgress((s) => s.recordAnswer)

  // keep the due count fresh while the overview is open
  useEffect(() => {
    if (session) return
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [session])

  if (!session) {
    const due = dueQuestions(now)
    const next = nextDue(cards, now)
    const start = () => {
      const [first] = dueQuestions()
      if (first) setSession({ current: first, selected: [], revealed: false, answered: 0, correct: 0 })
    }
    return (
      <section>
        <h2>Review</h2>
        {summary && summary.answered > 0 && (
          <p className="summary" role="status">
            Review ended: <strong>{summary.correct} of {summary.answered} correct</strong>.
          </p>
        )}
        {due.length > 0 ? (
          <>
            <p>
              <strong>{due.length}</strong> {due.length === 1 ? 'question is' : 'questions are'} due now
              {due.some((q) => answers[q.id]?.lastCorrect === false) && ', missed ones first'}.
            </p>
            <button className="primary" onClick={start}>
              Start review
            </button>
          </>
        ) : (
          <p>Nothing due. {next ? `The next question is due ${when(next, now)}.` : 'Answer questions in Practice or a mock exam and they will come back here for review.'}</p>
        )}
        <p className="muted">
          Every question you answer is scheduled with FSRS: a miss comes back within minutes, a right answer after a longer
          gap that grows each time you get it right.
        </p>
      </section>
    )
  }

  const { current, selected, revealed } = session
  const submit = () => {
    if (revealed || !isComplete(current, selected)) return
    const ok = isCorrect(current, selected)
    recordAnswer(current.id, ok)
    setSession({ ...session, revealed: true, answered: session.answered + 1, correct: session.correct + (ok ? 1 : 0) })
  }
  const end = () => {
    setSummary({ answered: session.answered, correct: session.correct })
    setSession(null)
    setNow(Date.now())
  }
  const next = () => {
    const due = dueQuestions()
    const q = due.find((d) => d.id !== current.id) ?? due[0]
    if (!q) return end()
    setSession({ ...session, current: q, selected: [], revealed: false })
    window.scrollTo(0, 0)
  }
  const left = dueQuestions().filter((q) => q.id !== current.id).length

  return (
    <section>
      <div className="session-bar">
        <span className="muted">
          Review · {left} more due · {session.correct} of {session.answered} correct
        </span>
        <button onClick={end}>End review</button>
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
            {left > 0 ? 'Next question' : 'Finish'}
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
