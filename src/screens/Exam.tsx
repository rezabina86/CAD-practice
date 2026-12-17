import { useEffect, useState } from 'react'
import { QuestionView } from '../components/QuestionView.tsx'
import { QUESTIONS, QUESTION_BY_ID, countByDomain } from '../data/questions.ts'
import { DOMAINS, domainOf, type Question } from '../data/types.ts'
import { EXAM_DURATION_MS, PASS_GUIDE, buildExam, planQuotas } from '../lib/exam.ts'
import { isComplete, isCorrect } from '../lib/scoring.ts'
import { useProgress, type ExamResult, type ExamRun } from '../store/progress.ts'

const domainName = (id: number) => DOMAINS.find((d) => d.id === id)?.name
const questionsOf = (ids: readonly string[]) =>
  ids.map((id) => QUESTION_BY_ID.get(id)).filter((q): q is Question => q !== undefined)

/** "1:05:09" or "4:07" */
function clock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  const mm = String(Math.floor(s / 60) % 60)
  const ss = String(s % 60).padStart(2, '0')
  return s >= 3600 ? `${Math.floor(s / 3600)}:${mm.padStart(2, '0')}:${ss}` : `${mm}:${ss}`
}

function startNewExam() {
  const { answers, startExam } = useProgress.getState()
  startExam(buildExam(QUESTIONS, answers).ids)
  window.scrollTo(0, 0)
}

export function Exam() {
  const exam = useProgress((s) => s.exam)
  const history = useProgress((s) => s.examHistory)
  const [viewing, setViewing] = useState<ExamResult | null>(null)

  if (exam) return <Running exam={exam} onSubmitted={setViewing} />
  if (viewing) return <Results result={viewing} onBack={() => setViewing(null)} />
  return <Start last={history.at(-1)} onView={setViewing} />
}

function Start({ last, onView }: { last?: ExamResult; onView: (r: ExamResult) => void }) {
  const { take, shortfalls } = planQuotas(countByDomain())
  const size = Object.values(take).reduce((a, b) => a + b, 0)
  return (
    <section>
      <h2>Mock exam</h2>
      <ul>
        <li>60 questions weighted like the real exam: 12 / 12 / 12 / 12 / 6 / 6 by domain, the ones you have seen least first.</li>
        <li>90 minutes. The exam submits itself when time runs out.</li>
        <li>Move back and forth and flag questions for review. No feedback until you submit.</li>
        <li>Multiple-select answers score only if they match exactly.</li>
        <li>The real cut score isn't published; {PASS_GUIDE}% is shown as a rough guide only.</li>
      </ul>
      {shortfalls.length > 0 && (
        <p className="summary">
          The question bank is still growing.{' '}
          {shortfalls.map((s) => `Domain ${s.domain} has only ${s.have} of ${s.need} questions yet. `)}
          {size < 60 ? `This exam will have ${size} questions.` : 'Other domains fill their places.'}
        </p>
      )}
      <div className="actions">
        <button className="primary" disabled={size === 0} onClick={startNewExam}>
          Start exam
        </button>
      </div>
      {last && (
        <p>
          Last exam, {new Date(last.finishedAt).toLocaleDateString()}: {last.correct} of {last.total} ({last.percent}%).{' '}
          <button className="link" onClick={() => onView(last)}>
            View results
          </button>
        </p>
      )}
    </section>
  )
}

function Running({ exam, onSubmitted }: { exam: ExamRun; onSubmitted: (r: ExamResult) => void }) {
  const { answerExam, toggleFlag, goToExamQuestion } = useProgress.getState()
  const [now, setNow] = useState(Date.now)
  const [overview, setOverview] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const questions = questionsOf(exam.ids)
  const index = Math.min(exam.current, questions.length - 1)
  const q = questions[index]
  const remaining = exam.startedAt + exam.durationMs - now
  const answered = (x: Question) => isComplete(x, exam.responses[x.id] ?? [])
  const unanswered = questions.filter((x) => !answered(x)).length

  const submit = () => {
    if (!useProgress.getState().exam) return
    onSubmitted(useProgress.getState().submitExam(questions))
    window.scrollTo(0, 0)
  }
  const go = (i: number) => {
    goToExamQuestion(i)
    setConfirming(false)
    // let keys 1–9 reach the new question: QuestionView ignores them while a button has focus
    ;(document.activeElement as HTMLElement | null)?.blur()
    window.scrollTo(0, 0)
  }

  useEffect(() => {
    const tick = () => setNow(Date.now())
    const timer = setInterval(tick, 1000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])

  useEffect(() => {
    if (remaining <= 0) submit()
  })

  if (!q) return null
  const flagged = exam.flags.includes(q.id)

  return (
    <section>
      <div className="session-bar">
        <span>
          Question {index + 1} of {questions.length}
        </span>
        <span className={`timer${remaining < 5 * 60 * 1000 ? ' low' : ''}`} role="timer">
          {clock(remaining)} left
        </span>
        <button onClick={() => setOverview(!overview)} aria-expanded={overview}>
          Overview
        </button>
      </div>
      {overview && (
        <div className="overview">
          <p className="muted">
            {questions.length - unanswered} answered · {unanswered} unanswered · {exam.flags.length} flagged
          </p>
          <ol className="grid">
            {questions.map((x, i) => {
              const state = [answered(x) ? 'answered' : 'unanswered', exam.flags.includes(x.id) && 'flagged']
              return (
                <li key={x.id}>
                  <button
                    className={state.filter(Boolean).join(' ')}
                    aria-current={i === index ? 'step' : undefined}
                    aria-label={`Question ${i + 1}, ${state.filter(Boolean).join(', ')}`}
                    onClick={() => go(i)}
                  >
                    {i + 1}
                    {exam.flags.includes(x.id) && '⚑'}
                  </button>
                </li>
              )
            })}
          </ol>
        </div>
      )}
      <p className="muted qid">{q.type === 'single' ? 'Single answer' : 'Multiple select'}</p>
      <QuestionView
        question={q}
        selected={exam.responses[q.id] ?? []}
        onChange={(s) => answerExam(q.id, s)}
        reveal={false}
        onEnter={index < questions.length - 1 ? () => go(index + 1) : undefined}
      />
      <div className="actions">
        <button className="secondary" disabled={index === 0} onClick={() => go(index - 1)}>
          Previous
        </button>
        <button className="primary" disabled={index === questions.length - 1} onClick={() => go(index + 1)}>
          Next
        </button>
        <button className="secondary" aria-pressed={flagged} onClick={() => toggleFlag(q.id)}>
          {flagged ? '⚑ Flagged' : 'Flag for review'}
        </button>
      </div>
      <div className="actions">
        {confirming ? (
          <div className="summary confirm" role="alertdialog" aria-label="Submit exam?">
            <p>
              Submit now? You have <strong>{unanswered} unanswered</strong> and <strong>{exam.flags.length} flagged</strong>{' '}
              {exam.flags.length === 1 ? 'question' : 'questions'}. Unanswered questions score as wrong.
            </p>
            <button className="primary" onClick={submit}>
              Submit exam
            </button>{' '}
            <button className="secondary" onClick={() => setConfirming(false)}>
              Keep going
            </button>
          </div>
        ) : (
          <button className="secondary" onClick={() => setConfirming(true)}>
            Submit exam…
          </button>
        )}
      </div>
    </section>
  )
}

type Filter = 'all' | 'wrong' | 'flagged'

function Results({ result, onBack }: { result: ExamResult; onBack: () => void }) {
  const [filter, setFilter] = useState<Filter>('all')
  const questions = questionsOf(result.ids)
  const wrong = (q: Question) => !isCorrect(q, result.responses[q.id] ?? [])
  const shown = questions.filter((q) =>
    filter === 'wrong' ? wrong(q) : filter === 'flagged' ? result.flags.includes(q.id) : true,
  )
  const counts: Record<Filter, number> = {
    all: questions.length,
    wrong: questions.filter(wrong).length,
    flagged: questions.filter((q) => result.flags.includes(q.id)).length,
  }
  const passed = result.percent >= PASS_GUIDE

  return (
    <section>
      <h2>Exam result</h2>
      <p className="score">
        <strong>
          {result.correct} of {result.total} correct · {result.percent}%
        </strong>
      </p>
      <p className={passed ? 'ok' : 'bad'}>
        {passed ? 'At or above' : 'Below'} the {PASS_GUIDE}% rough guide.
      </p>
      <p className="muted">
        ServiceNow doesn't publish the real cut score, so {PASS_GUIDE}% is only a rough guide. Time used{' '}
        {clock(result.usedMs)} of {clock(EXAM_DURATION_MS)}.
      </p>
      <table>
        <tbody>
          {DOMAINS.map((d) => {
            const s = result.byDomain[d.id]
            return (
              <tr key={d.id}>
                <td>
                  {d.id}. {d.name}
                </td>
                <td className="num">
                  {s.correct} / {s.total}
                </td>
                <td className="num">{s.total ? `${Math.round((s.correct / s.total) * 100)}%` : '—'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className="actions">
        <button className="primary" onClick={startNewExam}>
          New exam
        </button>
        <button className="secondary" onClick={onBack}>
          Back
        </button>
      </div>

      <h2>Review</h2>
      <div className="filters" role="group" aria-label="Show">
        {(['all', 'wrong', 'flagged'] as const).map((f) => (
          <button key={f} className="secondary" aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {f[0].toUpperCase() + f.slice(1)} ({counts[f]})
          </button>
        ))}
      </div>
      {shown.map((q) => (
        <article key={q.id} className="review-item">
          <p className="muted qid">
            {questions.indexOf(q) + 1}. {q.id} · {domainName(domainOf(q.objective))}
            {result.flags.includes(q.id) && ' · ⚑ Flagged'}
            {!result.responses[q.id]?.length && ' · Not answered'}
          </p>
          <QuestionView question={q} selected={result.responses[q.id] ?? []} onChange={() => {}} reveal />
        </article>
      ))}
      {shown.length === 0 && <p className="muted">No questions here.</p>}
    </section>
  )
}
