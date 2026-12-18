import { beforeEach, expect, test } from 'vitest'
import type { Question } from '../data/types.ts'
import { review, seedCards } from '../lib/srs.ts'
import { migrate, useProgress, VERSION } from './progress.ts'

beforeEach(() => useProgress.getState().reset())

test('recordAnswer counts answers per question id', () => {
  const { recordAnswer } = useProgress.getState()
  recordAnswer('3.2-007', false, 1000)
  recordAnswer('3.2-007', true, 2000)
  recordAnswer('1.1-001', true, 3000)
  expect(useProgress.getState().answers).toEqual({
    '3.2-007': { seen: 2, correct: 1, lastAt: 2000, lastCorrect: true },
    '1.1-001': { seen: 1, correct: 1, lastAt: 3000, lastCorrect: true },
  })
})

test('migrate keeps saved answers and fills in missing fields', () => {
  const answers = { '1.1-001': { seen: 1, correct: 0, lastAt: 5, lastCorrect: false } }
  expect(migrate({ answers }, 0)).toEqual({ answers, exam: null, examHistory: [], cards: seedCards(answers) })
  expect(migrate(null, 0)).toEqual({ answers: {}, exam: null, examHistory: [], cards: {} })
})

test('migrate v1 → v2 adds no running exam and an empty exam history', () => {
  const answers = { '2.1-003': { seen: 2, correct: 2, lastAt: 9, lastCorrect: true } }
  expect(migrate({ answers }, 1)).toMatchObject({ answers, exam: null, examHistory: [] })
})

test('migrate v2 → v3 seeds an FSRS card for every answered question and keeps the rest', () => {
  const answers = {
    '1.1-001': { seen: 3, correct: 2, lastAt: 1000, lastCorrect: true },
    '2.2-004': { seen: 1, correct: 0, lastAt: 2000, lastCorrect: false },
  }
  const v2 = { answers, exam: null, examHistory: [] }
  const migrated = migrate(v2, 2)
  expect(VERSION).toBe(3)
  expect(migrated).toEqual({ ...v2, cards: seedCards(answers) })
  expect(migrated.cards['2.2-004']).toEqual(review(undefined, false, 2000))
  // already-v3 data keeps its cards
  expect(migrate(migrated, 3).cards).toBe(migrated.cards)
})

test('recordAnswer also reviews the question\'s FSRS card', () => {
  const s = useProgress.getState
  s().recordAnswer('1.1-001', false, 1000)
  expect(s().cards['1.1-001']).toEqual(review(undefined, false, 1000))
  s().recordAnswer('1.1-001', true, 5000)
  expect(s().cards['1.1-001']).toEqual(review(review(undefined, false, 1000), true, 5000))
})

test('replace swaps in all progress at once', () => {
  const s = useProgress.getState
  s().recordAnswer('1.1-001', true, 1000)
  const data = { answers: {}, exam: null, examHistory: [], cards: {} }
  s().replace(data)
  expect(s().answers).toEqual({})
  expect(s().cards).toEqual({})
})

const q = (id: string, answer: number[]) => ({ id, objective: id.split('-')[0], answer, pick: answer.length }) as Question

test('a running exam keeps responses, flags and position', () => {
  const s = useProgress.getState
  s().startExam(['1.1-001', '3.1-001'], 1000, 5000)
  s().answerExam('1.1-001', [2])
  s().toggleFlag('3.1-001')
  s().toggleFlag('1.1-001')
  s().toggleFlag('1.1-001')
  s().goToExamQuestion(1)
  expect(s().exam).toEqual({
    ids: ['1.1-001', '3.1-001'],
    responses: { '1.1-001': [2] },
    flags: ['3.1-001'],
    current: 1,
    startedAt: 1000,
    durationMs: 5000,
  })
})

test('submitExam scores, saves history, records answered questions and ends the exam', () => {
  const s = useProgress.getState
  const questions = [q('1.1-001', [0]), q('3.1-001', [1]), q('5.1-001', [0]), q('6.1-001', [0, 1])]
  s().startExam(questions.map((x) => x.id), 1000, 90_000)
  s().answerExam('1.1-001', [0])
  s().answerExam('3.1-001', [0])
  s().answerExam('6.1-001', [0])
  s().toggleFlag('5.1-001')
  const result = s().submitExam(questions, 31_000)
  expect(s().exam).toBeNull()
  expect(result).toMatchObject({ startedAt: 1000, finishedAt: 31_000, usedMs: 30_000, correct: 1, total: 4, percent: 25 })
  expect(result.byDomain[1]).toEqual({ correct: 1, total: 1 })
  expect(result.flags).toEqual(['5.1-001'])
  expect(s().examHistory).toEqual([result])
  // the unanswered and the partly answered question are not recorded as seen
  expect(s().answers).toEqual({
    '1.1-001': { seen: 1, correct: 1, lastAt: 31_000, lastCorrect: true },
    '3.1-001': { seen: 1, correct: 0, lastAt: 31_000, lastCorrect: false },
  })
  expect(s().cards).toEqual({
    '1.1-001': review(undefined, true, 31_000),
    '3.1-001': review(undefined, false, 31_000),
  })
})

test('submitExam after the deadline counts the full duration as used', () => {
  const s = useProgress.getState
  s().startExam(['1.1-001'], 0, 1000)
  expect(s().submitExam([q('1.1-001', [0])], 5000).usedMs).toBe(1000)
})
