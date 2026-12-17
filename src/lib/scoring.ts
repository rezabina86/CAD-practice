import type { Question } from '../data/types.ts'

// Scoring as on the real exam: an answer scores only if the chosen set matches exactly (no partial credit).
// Shared by Practice (P2), the mock exam (P3) and Review (P4).

/** True when `selected` is exactly the set of right options, in any order. */
export function isCorrect(q: Pick<Question, 'answer'>, selected: readonly number[]): boolean {
  const chosen = new Set(selected)
  return chosen.size === selected.length && chosen.size === q.answer.length && q.answer.every((i) => chosen.has(i))
}

/** True when exactly `pick` options are chosen, so the answer can be submitted. */
export function isComplete(q: Pick<Question, 'pick'>, selected: readonly number[]): boolean {
  return selected.length === q.pick
}

/**
 * The selection after the user toggles option `index`. Single: it replaces the choice.
 * Multi: it is added or removed, kept sorted, and never takes the selection past `pick`.
 */
export function toggleOption(q: Pick<Question, 'type' | 'pick'>, selected: readonly number[], index: number): number[] {
  if (q.type === 'single') return [index]
  if (selected.includes(index)) return selected.filter((i) => i !== index)
  if (selected.length >= q.pick) return [...selected]
  return [...selected, index].sort((a, b) => a - b)
}
