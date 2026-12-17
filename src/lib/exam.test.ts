import { expect, test } from 'vitest'
import { domainOf, type DomainId, type ObjectiveId, type Question } from '../data/types.ts'
import type { AnswerStats } from '../store/progress.ts'
import { EXAM_SIZE, QUOTA, buildExam, planQuotas, scoreExam } from './exam.ts'

const OBJ: Record<DomainId, ObjectiveId> = { 1: '1.1', 2: '2.1', 3: '3.1', 4: '4.1', 5: '5.1', 6: '6.1' }
const q = (id: string, answer = [0]) => ({ id, objective: id.split('-')[0], answer }) as Question
/** `n` questions in domain `d`, ids "<objective>-001"… */
const bank = (d: DomainId, n: number) =>
  Array.from({ length: n }, (_, i) => q(`${OBJ[d]}-${String(i + 1).padStart(3, '0')}`))
const full = (n = 20) => ([1, 2, 3, 4, 5, 6] as const).flatMap((d) => bank(d, n))
const stats = (seen: number, lastAt: number): AnswerStats => ({ seen, correct: 0, lastAt, lastCorrect: false })
const perDomain = (ids: string[]) => {
  const c: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }
  for (const id of ids) c[domainOf(id.split('-')[0] as ObjectiveId)]++
  return c
}
/** a small deterministic pseudo-random sequence */
const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646

test('QUOTA follows the blueprint weights: 12/12/12/12/6/6 of 60', () => {
  expect(QUOTA).toEqual({ 1: 12, 2: 12, 3: 12, 4: 12, 5: 6, 6: 6 })
  expect(EXAM_SIZE).toBe(60)
})

test('planQuotas: a full bank takes every quota with no shortfall', () => {
  const plan = planQuotas({ 1: 20, 2: 20, 3: 20, 4: 20, 5: 20, 6: 20 })
  expect(plan.take).toEqual(QUOTA)
  expect(plan.shortfalls).toEqual([])
})

test('planQuotas: a short domain gives all it has; others fill in proportion to their weight', () => {
  const plan = planQuotas({ 1: 30, 2: 30, 3: 30, 4: 30, 5: 0, 6: 30 })
  expect(plan.shortfalls).toEqual([{ domain: 5, have: 0, need: 6 }])
  // 6 extra slots by weight 20/20/20/20/10: one each to 1–4 first, then the next by largest share
  expect(plan.take).toEqual({ 1: 14, 2: 13, 3: 13, 4: 13, 5: 0, 6: 7 })
  expect(Object.values(plan.take).reduce((a, b) => a + b)).toBe(60)
})

test('planQuotas: fill never takes more than a domain has', () => {
  const plan = planQuotas({ 1: 30, 2: 13, 3: 0, 4: 0, 5: 0, 6: 0 })
  expect(plan.take).toEqual({ 1: 30, 2: 13, 3: 0, 4: 0, 5: 0, 6: 0 })
  expect(plan.shortfalls.map((s) => s.domain)).toEqual([3, 4, 5, 6])
})

test('buildExam: 60 distinct ids, 12/12/12/12/6/6 by domain', () => {
  const { ids, shortfalls } = buildExam(full(), {}, seeded())
  expect(ids).toHaveLength(60)
  expect(new Set(ids).size).toBe(60)
  expect(perDomain(ids)).toEqual(QUOTA)
  expect(shortfalls).toEqual([])
})

test('buildExam: prefers the fewest times seen, then the oldest lastAt', () => {
  const questions = [...full().filter((x) => !x.id.startsWith('5.')), ...bank(5, 8)]
  const answers = {
    '5.1-001': stats(3, 1),
    '5.1-002': stats(1, 50),
    '5.1-003': stats(1, 10),
    '5.1-004': stats(2, 1),
  }
  // domain 5 wants 6: the 4 unseen ones, then 1 seen once at 10, then 1 seen once at 50
  const { ids } = buildExam(questions, answers, seeded())
  expect(ids.filter((id) => id.startsWith('5.')).sort()).toEqual(['5.1-002', '5.1-003', '5.1-005', '5.1-006', '5.1-007', '5.1-008'])
})

test('buildExam: random tie-break among equally seen questions', () => {
  const only6 = (ids: string[]) => ids.filter((id) => id.startsWith('6.'))
  const a = only6(buildExam(full(), {}, seeded(1)).ids)
  const b = only6(buildExam(full(), {}, seeded(7)).ids)
  expect(a).toHaveLength(6)
  expect([...a].sort()).not.toEqual([...b].sort())
})

test('buildExam: shuffles the order rather than grouping by domain', () => {
  const { ids } = buildExam(full(), {}, seeded(3))
  const domains = ids.map((id) => id[0])
  expect(domains.slice(0, 12).every((d) => d === '1')).toBe(false)
})

test('buildExam: an incomplete bank fills from other domains and reports the shortfall', () => {
  const questions = [...bank(1, 15), ...bank(2, 15), ...bank(3, 15), ...bank(4, 15), ...bank(6, 10)]
  const { ids, shortfalls } = buildExam(questions, {}, seeded())
  expect(ids).toHaveLength(60)
  expect(shortfalls).toEqual([{ domain: 5, have: 0, need: 6 }])
  expect(perDomain(ids)[5]).toBe(0)
})

test('buildExam: a bank smaller than 60 gives every question', () => {
  const { ids, shortfalls } = buildExam([...bank(1, 10), ...bank(2, 5)], {}, seeded())
  expect(ids).toHaveLength(15)
  expect(shortfalls.map((s) => s.domain)).toEqual([1, 2, 3, 4, 5, 6])
})

test('scoreExam: totals, percent and per-domain results; unanswered and partial count as wrong', () => {
  const qs = [q('1.1-001', [0]), q('1.1-002', [1, 2]), q('3.1-001', [2]), q('5.1-001', [0])]
  const score = scoreExam(qs, { '1.1-001': [0], '1.1-002': [1], '3.1-001': [2] })
  expect(score.correct).toBe(2)
  expect(score.total).toBe(4)
  expect(score.percent).toBe(50)
  expect(score.byDomain).toEqual({
    1: { correct: 1, total: 2 },
    2: { correct: 0, total: 0 },
    3: { correct: 1, total: 1 },
    4: { correct: 0, total: 0 },
    5: { correct: 0, total: 1 },
    6: { correct: 0, total: 0 },
  })
})

test('scoreExam: an empty exam scores 0%', () => {
  expect(scoreExam([], {}).percent).toBe(0)
})
