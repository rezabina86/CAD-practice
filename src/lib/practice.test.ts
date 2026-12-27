import { expect, test } from 'vitest'
import { OBJECTIVES, domainOf, type Question } from '../data/types.ts'
import type { AnswerStats } from '../store/progress.ts'
import { continueScope, inScope, nextQuestion, scopeLabel, scopeName, type Scope } from './practice.ts'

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

test('scopeName is the short name used inside a sentence', () => {
  expect(scopeName({ kind: 'all' })).toBe('all questions')
  expect(scopeName({ kind: 'domain', id: 3 })).toBe('domain 3')
  expect(scopeName({ kind: 'objective', id: '3.2' })).toBe('3.2')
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

// continueScope: a bank with two questions in every objective
const bank = OBJECTIVES.flatMap((o) => [q(`${o.id}-001`), q(`${o.id}-002`)])
const answered = (done: (x: Question) => boolean) => Object.fromEntries(bank.filter(done).map((x) => [x.id, seen(1)]))
const objective = (id: string) => ({ kind: 'objective', id }) as Scope

test('continueScope: starts at 1.1 when nothing has been practised', () => {
  expect(continueScope(bank, {}, null)).toEqual(objective('1.1'))
})

test('continueScope: with no last scope, the first objective with unanswered questions', () => {
  // e.g. only mock exams so far
  expect(continueScope(bank, answered((x) => x.objective === '1.1'), null)).toEqual(objective('1.2'))
})

test('continueScope: stays in the last scope while it has unanswered questions', () => {
  const answers = { '2.3-001': seen(1) }
  expect(continueScope(bank, answers, objective('2.3'))).toEqual(objective('2.3'))
  expect(continueScope(bank, answers, { kind: 'domain', id: 2 })).toEqual({ kind: 'domain', id: 2 })
  expect(continueScope(bank, answers, { kind: 'all' })).toEqual({ kind: 'all' })
})

test('continueScope: after a finished objective, the next one with unanswered questions', () => {
  // 1.1 is untouched, but the search starts after the last scope
  expect(continueScope(bank, answered((x) => x.objective === '1.2'), objective('1.2'))).toEqual(objective('1.3'))
  // 1.2 is already done, so it is skipped
  const two = answered((x) => x.objective === '1.1' || x.objective === '1.2')
  expect(continueScope(bank, two, objective('1.1'))).toEqual(objective('1.3'))
  // into the next domain
  expect(continueScope(bank, answered((x) => x.objective === '1.4'), objective('1.4'))).toEqual(objective('2.1'))
})

test('continueScope: after a finished domain, the first open objective of a later domain', () => {
  const answers = answered((x) => domainOf(x.objective) === 2 || x.objective === '3.1')
  expect(continueScope(bank, answers, { kind: 'domain', id: 2 })).toEqual(objective('3.2'))
})

test('continueScope: wraps round to 1.1 after the last objective', () => {
  expect(continueScope(bank, answered((x) => x.objective === '6.3'), objective('6.3'))).toEqual(objective('1.1'))
  expect(continueScope(bank, answered((x) => domainOf(x.objective) === 6), { kind: 'domain', id: 6 })).toEqual(objective('1.1'))
  const allButOne = answered((x) => x.id !== '1.3-002')
  expect(continueScope(bank, allButOne, objective('4.1'))).toEqual(objective('1.3'))
})

test('continueScope: null when every question is answered', () => {
  const all = answered(() => true)
  for (const last of [null, { kind: 'all' }, { kind: 'domain', id: 6 }, objective('1.1')] as (Scope | null)[])
    expect(continueScope(bank, all, last)).toBeNull()
})
