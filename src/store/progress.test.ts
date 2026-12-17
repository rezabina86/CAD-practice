import { beforeEach, expect, test } from 'vitest'
import { migrate, useProgress } from './progress.ts'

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
  expect(migrate({ answers }, 0)).toEqual({ answers })
  expect(migrate(null, 0)).toEqual({ answers: {} })
})
