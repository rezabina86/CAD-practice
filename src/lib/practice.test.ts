import { expect, test } from 'vitest'
import type { Question } from '../data/types.ts'
import type { AnswerStats } from '../store/progress.ts'
import { inScope, nextQuestion, scopeLabel } from './practice.ts'

const q = (id: string) => ({ id, objective: id.split('-')[0] }) as Question
const pool = [q('1.1-001'), q('1.1-002'), q('1.2-001'), q('3.2-001')]
const seen = (lastAt: number): AnswerStats => ({ seen: 1, correct: 1, lastAt, lastCorrect: true })
const first = () => 0
const last = () => 0.999

test('inScope filters by all, domain or objective', () => {
  expect(inScope(pool, { kind: 'all' })).toHaveLength(4)
  expect(inScope(pool, { kind: 'domain', id: 1 }).map((x) => x.id)).toEqual(['1.1-001', '1.1-002', '1.2-001'])
  expect(inScope(pool, { kind: 'objective', id: '1.1' }).map((x) => x.id)).toEqual(['1.1-001', '1.1-002'])
  expect(inScope(pool, { kind: 'domain', id: 6 })).toEqual([])
})

test('scopeLabel names the scope', () => {
  expect(scopeLabel({ kind: 'all' })).toBe('All questions')
  expect(scopeLabel({ kind: 'domain', id: 3 })).toBe('3. Security and Restricting Access')
  expect(scopeLabel({ kind: 'objective', id: '3.2' })).toBe('3.2 Create, test and debug Access Controls')
})

test('nextQuestion: undefined for an empty pool', () => {
  expect(nextQuestion([], {})).toBeUndefined()
})

test('nextQuestion: picks randomly among unseen questions first', () => {
  const answers = { '1.1-001': seen(5), '3.2-001': seen(6) }
  expect(nextQuestion(pool, answers, undefined, first)?.id).toBe('1.1-002')
  expect(nextQuestion(pool, answers, undefined, last)?.id).toBe('1.2-001')
})

test('nextQuestion: then the least recently seen', () => {
  const answers = { '1.1-001': seen(30), '1.1-002': seen(10), '1.2-001': seen(20), '3.2-001': seen(40) }
  expect(nextQuestion(pool, answers)?.id).toBe('1.1-002')
})

test('nextQuestion: never the same question twice in a row', () => {
  const answers = { '1.1-001': seen(30), '1.1-002': seen(10), '1.2-001': seen(20), '3.2-001': seen(40) }
  expect(nextQuestion(pool, answers, '1.1-002')?.id).toBe('1.2-001')
  expect(nextQuestion(pool, {}, '1.1-001', first)?.id).toBe('1.1-002')
})

test('nextQuestion: a one-question pool repeats that question', () => {
  expect(nextQuestion([pool[0]], { '1.1-001': seen(1) }, '1.1-001')?.id).toBe('1.1-001')
})
