import { countByDomain, QUESTIONS } from '../data/questions.ts'
import { DOMAINS } from '../data/types.ts'

/** Placeholder until P2: shows what the bank holds. */
export function Practice() {
  const counts = countByDomain()
  return (
    <section>
      <h2>Practice</h2>
      <p className="muted">Practice mode comes in P2. The question bank holds:</p>
      <table>
        <tbody>
          {DOMAINS.map((d) => (
            <tr key={d.id}>
              <td>
                {d.id}. {d.name} <span className="muted">({d.weight}%)</span>
              </td>
              <td className="num">
                {counts[d.id]} {counts[d.id] === 1 ? 'question' : 'questions'}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td>Total</td>
            <td className="num">{QUESTIONS.length}</td>
          </tr>
        </tfoot>
      </table>
    </section>
  )
}
