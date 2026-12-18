import { expect, test } from 'vitest'
import type { AnswerStats } from '../store/progress.ts'
import { dueQueue, nextDue, review, seedCards, type SrsCard } from './srs.ts'

const MIN = 60_000
const DAY = 86_400_000
const T0 = Date.UTC(2026, 11, 1, 9)

test('a new card answered wrong (Again) is due again within minutes', () => {
  const c = review(undefined, false, T0)
  expect(c.reps).toBe(1)
  expect(c.lastReview).toBe(T0)
  expect(c.due).toBeGreaterThan(T0)
  expect(c.due).toBeLessThanOrEqual(T0 + 10 * MIN)
})

test('a right answer (Good) schedules later than a wrong one', () => {
  expect(review(undefined, true, T0).due).toBeGreaterThan(review(undefined, false, T0).due)
})

test('repeated right answers push the card out by days, and a miss brings it back', () => {
  let c: SrsCard = review(undefined, true, T0)
  for (let i = 0; i < 3; i++) c = review(c, true, c.due)
  expect(c.due - c.lastReview).toBeGreaterThan(2 * DAY)
  const lapsed = review(c, false, c.due)
  expect(lapsed.lapses).toBe(1)
  expect(lapsed.due - lapsed.lastReview).toBeLessThan(DAY)
})

test('cards survive a JSON round trip', () => {
  const c = review(review(undefined, true, T0), false, T0 + DAY)
  const back = JSON.parse(JSON.stringify(c)) as SrsCard
  expect(review(back, true, T0 + 2 * DAY)).toEqual(review(c, true, T0 + 2 * DAY))
})

const stats = (lastCorrect: boolean, lastAt: number): AnswerStats => ({ seen: 1, correct: lastCorrect ? 1 : 0, lastAt, lastCorrect })

test('seedCards gives each answered question one review at its last answer', () => {
  const cards = seedCards({ a: stats(true, T0), b: stats(false, T0 + MIN) })
  expect(Object.keys(cards)).toEqual(['a', 'b'])
  expect(cards.a).toEqual(review(undefined, true, T0))
  expect(cards.b).toEqual(review(undefined, false, T0 + MIN))
})

test('dueQueue: only due cards, last answered wrong first, then by due date', () => {
  const card = (due: number) => ({ ...review(undefined, true, T0), due })
  const cards = { early: card(T0 + 1), late: card(T0 + 5), missed: card(T0 + 4), future: card(T0 + DAY) }
  const answers = {
    early: stats(true, T0),
    late: stats(true, T0),
    missed: stats(false, T0),
    future: stats(false, T0),
  }
  expect(dueQueue(cards, answers, T0 + 10)).toEqual(['missed', 'early', 'late'])
  expect(dueQueue(cards, answers, T0)).toEqual([])
})

test('nextDue is the earliest due time after now, if any', () => {
  const cards = { a: { ...review(undefined, true, T0), due: T0 + 50 }, b: { ...review(undefined, true, T0), due: T0 + 20 } }
  expect(nextDue(cards, T0 + 10)).toBe(T0 + 20)
  expect(nextDue(cards, T0 + 30)).toBe(T0 + 50)
  expect(nextDue(cards, T0 + 60)).toBeUndefined()
})
