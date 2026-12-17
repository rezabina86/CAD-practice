import { DOMAINS, domainOf, type DomainId, type Question } from './types.ts'

// Every src/data/questions/<objective>.json is bundled; a new file is picked up with no manifest.
// Each file is a JSON array of Question. `npm run validate` checks them, so they are trusted here.
const files = import.meta.glob<Question[]>('./questions/*.json', { eager: true, import: 'default' })

const byId = (a: Question, b: Question) => a.id.localeCompare(b.id, 'en', { numeric: true })

/** The whole bank, sorted by id ("1.1-001", "1.1-002", …, "6.3-010"). */
export const QUESTIONS: readonly Question[] = Object.values(files).flat().sort(byId)

export const QUESTION_BY_ID: ReadonlyMap<string, Question> = new Map(QUESTIONS.map((q) => [q.id, q]))

/** Number of questions per domain, with 0 for domains that have none yet. */
export function countByDomain(questions: readonly Question[] = QUESTIONS): Record<DomainId, number> {
  const counts = Object.fromEntries(DOMAINS.map((d) => [d.id, 0])) as Record<DomainId, number>
  for (const q of questions) counts[domainOf(q.objective)]++
  return counts
}
