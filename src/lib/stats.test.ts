import { expect, test } from 'vitest'
import type { Question } from '../data/types.ts'
import type { AnswerStats } from '../store/progress.ts'
import { objectiveRows, weakest, domainRows, totals, type Row } from './stats.ts'

const q = (id: string) => ({ id, objective: id.split('-')[0] }) as Question
const QS = [q('1.1-001'), q('1.1-002'), q('1.1-003'), q('1.2-001'), q('3.1-001')]
const a = (seen: number, correct: number, lastCorrect: boolean): AnswerStats => ({ seen, correct, lastAt: 1, lastCorrect })
const ANSWERS = {
  '1.1-001': a(3, 1, true),
  '1.1-002': a(2, 0, false),
  '3.1-001': a(1, 1, true),
  'gone-001': a(9, 9, true), // a question no longer in the bank is ignored
}

test('objectiveRows: questions seen of total, accuracy over all answers, and last answers right', () => {
  const rows = objectiveRows(QS, ANSWERS)
  expect(rows.find((r) => r.id === '1.1')).toEqual({ id: '1.1', total: 3, seen: 2, answered: 5, correct: 1, lastRight: 1 })
  expect(rows.find((r) => r.id === '1.2')).toEqual({ id: '1.2', total: 1, seen: 0, answered: 0, correct: 0, lastRight: 0 })
  expect(rows.map((r) => r.id)).toContain('6.2')
})

test('domainRows add up their objectives', () => {
  const d1 = domainRows(QS, ANSWERS).find((r) => r.id === 1)
  expect(d1).toEqual({ id: 1, total: 4, seen: 2, answered: 5, correct: 1, lastRight: 1 })
})

test('totals over the whole bank', () => {
  expect(totals(QS, ANSWERS)).toEqual({ id: 'all', total: 5, seen: 3, answered: 6, correct: 2, lastRight: 2 })
})

const row = (id: string, answered: number, correct: number): Row<string> => ({ id, total: 10, seen: answered, answered, correct, lastRight: 0 })

test('weakest: the lowest accuracy among objectives with enough answers', () => {
  const rows = [row('a', 10, 9), row('b', 10, 2), row('c', 4, 0), row('d', 5, 2), row('e', 20, 4), row('f', 6, 5)]
  expect(weakest(rows, 5, 3).map((r) => r.id)).toEqual(['e', 'b', 'd'])
  expect(weakest(rows, 50, 3)).toEqual([])
})
