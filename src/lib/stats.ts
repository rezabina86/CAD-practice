import { DOMAINS, OBJECTIVES, domainOf, type DomainId, type ObjectiveId, type Question } from '../data/types.ts'
import type { AnswerStats } from '../store/progress.ts'

export interface Row<Id> {
  id: Id
  /** questions in the bank */
  total: number
  /** questions answered at least once */
  seen: number
  /** answers given, counting repeats */
  answered: number
  /** right answers, counting repeats */
  correct: number
  /** seen questions whose last answer was right */
  lastRight: number
}

function row<Id>(id: Id, questions: readonly Question[], answers: Readonly<Record<string, AnswerStats>>): Row<Id> {
  const r: Row<Id> = { id, total: questions.length, seen: 0, answered: 0, correct: 0, lastRight: 0 }
  for (const q of questions) {
    const a = answers[q.id]
    if (!a) continue
    r.seen++
    r.answered += a.seen
    r.correct += a.correct
    if (a.lastCorrect) r.lastRight++
  }
  return r
}

type Answers = Readonly<Record<string, AnswerStats>>

export const totals = (questions: readonly Question[], answers: Answers) => row('all' as const, questions, answers)

export const objectiveRows = (questions: readonly Question[], answers: Answers): Row<ObjectiveId>[] =>
  OBJECTIVES.map((o) => row(o.id, questions.filter((q) => q.objective === o.id), answers))

export const domainRows = (questions: readonly Question[], answers: Answers): Row<DomainId>[] =>
  DOMAINS.map((d) => row(d.id, questions.filter((q) => domainOf(q.objective) === d.id), answers))

/** Accuracy over all answers, 0–1; 0 when nothing is answered. */
export const accuracy = (r: Row<unknown>) => (r.answered ? r.correct / r.answered : 0)

/** The `n` rows with the lowest accuracy among those with at least `minAnswered` answers (ties: more answers first). */
export function weakest<Id>(rows: readonly Row<Id>[], minAnswered: number, n: number): Row<Id>[] {
  return rows
    .filter((r) => r.answered >= minAnswered)
    .sort((a, b) => accuracy(a) - accuracy(b) || b.answered - a.answered)
    .slice(0, n)
}
