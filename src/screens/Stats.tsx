import type { ReactNode } from 'react'
import { Backup } from '../components/Backup.tsx'
import { QUESTIONS } from '../data/questions.ts'
import { DOMAINS, OBJECTIVES, domainOf } from '../data/types.ts'
import type { Scope } from '../lib/practice.ts'
import { accuracy, domainRows, objectiveRows, totals, weakest, type Row } from '../lib/stats.ts'
import { useProgress } from '../store/progress.ts'

/** An objective needs this many answers before it can count as one of the weakest. */
const MIN_ANSWERED = 5

const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '–')
const title = (id: string) => OBJECTIVES.find((o) => o.id === id)?.title

function Cells({ r }: { r: Row<unknown> }) {
  return (
    <>
      <td className="num">
        {r.seen}/{r.total}
      </td>
      <td className="num">{pct(r.correct, r.answered)}</td>
      <td className="num">{pct(r.lastRight, r.seen)}</td>
    </>
  )
}

export function Stats({ onPractise }: { onPractise: (scope: Scope) => void }) {
  const answers = useProgress((s) => s.answers)
  const history = useProgress((s) => s.examHistory)
  const all = totals(QUESTIONS, answers)
  const objectives = objectiveRows(QUESTIONS, answers)
  const domains = domainRows(QUESTIONS, answers)
  const weak = weakest(objectives, MIN_ANSWERED, 3)

  return (
    <section>
      <h2>Stats</h2>
      <p>
        <strong>{pct(all.correct, all.answered)}</strong> accuracy over {all.answered} answers ·{' '}
        <strong>{all.seen}</strong> of {all.total} questions seen
      </p>

      <h3>Weakest objectives</h3>
      {weak.length === 0 ? (
        <p className="muted">Answer at least {MIN_ANSWERED} questions in an objective to see it ranked here.</p>
      ) : (
        <table>
          <tbody>
            {weak.map((r) => (
              <tr key={r.id}>
                <td>
                  {r.id} {title(r.id)}
                  <br />
                  <span className="muted small">
                    {Math.round(accuracy(r) * 100)}% of {r.answered} answers
                  </span>
                </td>
                <td className="num">
                  <button className="secondary" onClick={() => onPractise({ kind: 'objective', id: r.id })}>
                    Practise
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h3>By domain and objective</h3>
      <table>
        <thead>
          <tr>
            <th />
            <th className="num">Seen</th>
            <th className="num">Accuracy</th>
            <th className="num">Last</th>
          </tr>
        </thead>
        <tbody>
          {DOMAINS.map((d, i) => (
            <DomainRows key={d.id} name={`${d.id}. ${d.name}`} row={domains[i]}>
              {objectives
                .filter((o) => domainOf(o.id) === d.id)
                .map((o) => (
                  <tr key={o.id}>
                    <td className="indent">
                      {o.id} {title(o.id)}
                    </td>
                    <Cells r={o} />
                  </tr>
                ))}
            </DomainRows>
          ))}
        </tbody>
      </table>
      <p className="muted small">
        Accuracy counts every answer, repeats included. Last is the share of seen questions whose latest answer was right.
      </p>

      <h3>Mock exams</h3>
      {history.length === 0 ? (
        <p className="muted">No mock exams yet.</p>
      ) : (
        <table>
          <tbody>
            {[...history].reverse().map((e) => (
              <tr key={e.finishedAt}>
                <td>
                  {new Date(e.finishedAt).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}
                  <br />
                  <span className="muted small">
                    {DOMAINS.filter((d) => e.byDomain[d.id].total > 0)
                      .map((d) => `D${d.id}\u00a0${pct(e.byDomain[d.id].correct, e.byDomain[d.id].total)}`)
                      .join(' · ')}
                  </span>
                </td>
                <td className="num">
                  {e.correct}/{e.total}
                </td>
                <td className="num">
                  <strong>{e.percent}%</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <Backup />
    </section>
  )
}

function DomainRows({ name, row, children }: { name: string; row: Row<unknown>; children: ReactNode }) {
  return (
    <>
      <tr className="domain">
        <td>{name}</td>
        <Cells r={row} />
      </tr>
      {children}
    </>
  )
}
