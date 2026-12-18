import { createEmptyCard, fsrs, Rating, type Card, type State } from 'ts-fsrs'
import type { AnswerStats } from '../store/progress.ts'

/*
 * Review scheduling with FSRS (ts-fsrs), as in Seedlang. Every answered question is a card:
 * a wrong answer rates Again, a right one Good. Cards are kept as plain numbers so they survive JSON.
 */
const scheduler = fsrs({ request_retention: 0.9, maximum_interval: 365, enable_fuzz: true })

export interface SrsCard {
  /** when next due, epoch ms */
  due: number
  stability: number
  difficulty: number
  scheduledDays: number
  reps: number
  lapses: number
  learningSteps: number
  /** ts-fsrs State: 0 New, 1 Learning, 2 Review, 3 Relearning */
  state: number
  /** epoch ms */
  lastReview: number
}

function toCard(c: SrsCard): Card {
  return {
    due: new Date(c.due),
    stability: c.stability,
    difficulty: c.difficulty,
    scheduled_days: c.scheduledDays,
    reps: c.reps,
    lapses: c.lapses,
    learning_steps: c.learningSteps,
    state: c.state as State,
    last_review: new Date(c.lastReview),
  }
}

/** The card after one answer: `prev` is undefined for a question never answered before. */
export function review(prev: SrsCard | undefined, correct: boolean, now = Date.now()): SrsCard {
  const base = prev ? toCard(prev) : createEmptyCard(new Date(now))
  const { card } = scheduler.next(base, new Date(now), correct ? Rating.Good : Rating.Again)
  return {
    due: +card.due,
    stability: card.stability,
    difficulty: card.difficulty,
    scheduledDays: card.scheduled_days,
    reps: card.reps,
    lapses: card.lapses,
    learningSteps: card.learning_steps,
    state: card.state,
    lastReview: now,
  }
}

/** Cards for progress saved before FSRS: one review per answered question, at its last answer and with its result. */
export function seedCards(answers: Readonly<Record<string, AnswerStats>>): Record<string, SrsCard> {
  return Object.fromEntries(Object.entries(answers).map(([id, a]) => [id, review(undefined, a.lastCorrect, a.lastAt)]))
}

/** Ids of the cards due at `now`: those last answered wrong first, then by due date. */
export function dueQueue(
  cards: Readonly<Record<string, SrsCard>>,
  answers: Readonly<Record<string, AnswerStats>>,
  now = Date.now(),
): string[] {
  const missed = (id: string) => (answers[id]?.lastCorrect === false ? 0 : 1)
  return Object.keys(cards)
    .filter((id) => cards[id].due <= now)
    .sort((a, b) => missed(a) - missed(b) || cards[a].due - cards[b].due)
}

/** The earliest due time after `now`, or undefined when no card is waiting. */
export function nextDue(cards: Readonly<Record<string, SrsCard>>, now = Date.now()): number | undefined {
  let next: number | undefined
  for (const c of Object.values(cards)) if (c.due > now && (next === undefined || c.due < next)) next = c.due
  return next
}
