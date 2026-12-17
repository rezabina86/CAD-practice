import { DOMAINS, domainOf, type DomainId, type Question } from '../data/types.ts'
import type { AnswerStats } from '../store/progress.ts'
import { isCorrect } from './scoring.ts'

// The mock exam, shaped like the real one (blueprint KB0011498): 60 questions in 90 minutes,
// weighted 20/20/20/20/10/10 by domain, exact-match scoring with no partial credit.

export const EXAM_SIZE = 60
export const EXAM_DURATION_MS = 90 * 60 * 1000
/** Rough pass guide only: ServiceNow does not publish the real cut score. */
export const PASS_GUIDE = 70

/** Questions per domain: 12/12/12/12/6/6. */
export const QUOTA = Object.fromEntries(DOMAINS.map((d) => [d.id, (EXAM_SIZE * d.weight) / 100])) as Record<
  DomainId,
  number
>

/** A domain with fewer questions in the bank than its quota. */
export interface Shortfall {
  domain: DomainId
  have: number
  need: number
}

/**
 * How many questions to take from each domain, given how many the bank has. A short domain gives all it has,
 * and its shortfall is spread over the others in proportion to their weight (largest remainder), never past
 * what they have.
 */
export function planQuotas(counts: Record<DomainId, number>): { take: Record<DomainId, number>; shortfalls: Shortfall[] } {
  const take = { ...QUOTA }
  const shortfalls: Shortfall[] = []
  let remaining = 0
  for (const d of DOMAINS) {
    if (counts[d.id] >= QUOTA[d.id]) continue
    shortfalls.push({ domain: d.id, have: counts[d.id], need: QUOTA[d.id] })
    take[d.id] = counts[d.id]
    remaining += QUOTA[d.id] - counts[d.id]
  }
  while (remaining > 0) {
    const open = DOMAINS.filter((d) => counts[d.id] > take[d.id])
    if (open.length === 0) break
    const weight = open.reduce((sum, d) => sum + d.weight, 0)
    const shares = open.map((d) => ({ id: d.id, exact: (remaining * d.weight) / weight }))
    let given = 0
    for (const s of shares) {
      const n = Math.min(Math.floor(s.exact), counts[s.id] - take[s.id])
      take[s.id] += n
      given += n
    }
    // stable sort: equal remainders go to the lower domain id
    for (const s of [...shares].sort((a, b) => (b.exact % 1) - (a.exact % 1))) {
      if (given >= remaining) break
      if (counts[s.id] > take[s.id]) {
        take[s.id]++
        given++
      }
    }
    remaining -= given
  }
  return { take, shortfalls }
}

/**
 * A new exam: up to 60 question ids, weighted by domain (see planQuotas), taking the least-seen questions
 * first (fewest times seen, then oldest lastAt, then at random), in shuffled order.
 */
export function buildExam(
  questions: readonly Question[],
  answers: Readonly<Record<string, AnswerStats>>,
  random: () => number = Math.random,
): { ids: string[]; shortfalls: Shortfall[] } {
  const tie = new Map(questions.map((q) => [q.id, random()]))
  const seen = (q: Question) => answers[q.id]?.seen ?? 0
  const lastAt = (q: Question) => answers[q.id]?.lastAt ?? 0
  const byPriority = (a: Question, b: Question) =>
    seen(a) - seen(b) || lastAt(a) - lastAt(b) || tie.get(a.id)! - tie.get(b.id)!

  const groups = new Map<DomainId, Question[]>(DOMAINS.map((d) => [d.id, []]))
  for (const q of questions) groups.get(domainOf(q.objective))!.push(q)
  const counts = Object.fromEntries([...groups].map(([d, qs]) => [d, qs.length])) as Record<DomainId, number>
  const { take, shortfalls } = planQuotas(counts)

  const ids = [...groups].flatMap(([d, qs]) => qs.sort(byPriority).slice(0, take[d]).map((q) => q.id))
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
  }
  return { ids, shortfalls }
}

export interface DomainScore {
  correct: number
  total: number
}

export interface ExamScore {
  correct: number
  total: number
  /** 0–100, rounded */
  percent: number
  byDomain: Record<DomainId, DomainScore>
}

/** Scores an exam's questions against the responses (question id → chosen options). Unanswered is wrong. */
export function scoreExam(questions: readonly Question[], responses: Readonly<Record<string, readonly number[]>>): ExamScore {
  const byDomain = Object.fromEntries(DOMAINS.map((d) => [d.id, { correct: 0, total: 0 }])) as Record<
    DomainId,
    DomainScore
  >
  let correct = 0
  for (const q of questions) {
    const ok = isCorrect(q, responses[q.id] ?? [])
    const d = byDomain[domainOf(q.objective)]
    d.total++
    if (ok) {
      d.correct++
      correct++
    }
  }
  const total = questions.length
  return { correct, total, percent: total ? Math.round((correct / total) * 100) : 0, byDomain }
}
