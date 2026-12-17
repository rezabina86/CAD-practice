import { expect, test } from 'vitest'
import type { Question } from '../data/types.ts'
import { isComplete, isCorrect, toggleOption } from './scoring.ts'

type Q = Pick<Question, 'type' | 'pick' | 'answer'>

const single: Q = { type: 'single', pick: 1, answer: [2] }
const multi: Q = { type: 'multi', pick: 2, answer: [0, 3] }

test('isCorrect: single answer must be exactly the right option', () => {
  expect(isCorrect(single, [2])).toBe(true)
  expect(isCorrect(single, [1])).toBe(false)
  expect(isCorrect(single, [])).toBe(false)
  expect(isCorrect(single, [2, 1])).toBe(false)
})

test('isCorrect: multi needs the exact set, in any order, with no partial credit', () => {
  expect(isCorrect(multi, [0, 3])).toBe(true)
  expect(isCorrect(multi, [3, 0])).toBe(true)
  expect(isCorrect(multi, [0])).toBe(false)
  expect(isCorrect(multi, [0, 1])).toBe(false)
  expect(isCorrect(multi, [0, 1, 3])).toBe(false)
  expect(isCorrect(multi, [0, 0])).toBe(false)
})

test('toggleOption: single replaces the choice', () => {
  expect(toggleOption(single, [], 1)).toEqual([1])
  expect(toggleOption(single, [1], 3)).toEqual([3])
  expect(toggleOption(single, [1], 1)).toEqual([1])
})

test('toggleOption: multi toggles, keeps indices sorted and never exceeds pick', () => {
  expect(toggleOption(multi, [], 3)).toEqual([3])
  expect(toggleOption(multi, [3], 0)).toEqual([0, 3])
  expect(toggleOption(multi, [0, 3], 1)).toEqual([0, 3])
  expect(toggleOption(multi, [0, 3], 3)).toEqual([0])
})

test('isComplete: exactly pick options chosen', () => {
  expect(isComplete(single, [])).toBe(false)
  expect(isComplete(single, [0])).toBe(true)
  expect(isComplete(multi, [0])).toBe(false)
  expect(isComplete(multi, [0, 1])).toBe(true)
})
