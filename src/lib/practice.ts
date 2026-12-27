import { DOMAINS, OBJECTIVES, domainOf, type DomainId, type ObjectiveId, type Question } from '../data/types.ts'
import type { AnswerStats } from '../store/progress.ts'

/** What a practice session draws from. */
export type Scope = { kind: 'all' } | { kind: 'domain'; id: DomainId } | { kind: 'objective'; id: ObjectiveId }

export function inScope(questions: readonly Question[], scope: Scope): Question[] {
  if (scope.kind === 'all') return [...questions]
  if (scope.kind === 'domain') return questions.filter((q) => domainOf(q.objective) === scope.id)
  return questions.filter((q) => q.objective === scope.id)
}

export function scopeLabel(scope: Scope): string {
  if (scope.kind === 'all') return 'All questions'
  if (scope.kind === 'domain') return `${scope.id}. ${DOMAINS.find((d) => d.id === scope.id)?.name}`
  return `${scope.id} ${OBJECTIVES.find((o) => o.id === scope.id)?.title}`
}

/** The short name of a scope inside a sentence: "1.1", "domain 1" or "all questions". */
export function scopeName(scope: Scope): string {
  if (scope.kind === 'all') return 'all questions'
  return scope.kind === 'domain' ? `domain ${scope.id}` : scope.id
}

/**
 * Where to continue: `lastScope` while it has unanswered questions, otherwise the next objective in blueprint
 * order that has some, starting after `lastScope` and wrapping round to 1.1. Null when every question is answered.
 */
export function continueScope(
  questions: readonly Question[],
  answers: Readonly<Record<string, AnswerStats>>,
  lastScope: Scope | null,
): Scope | null {
  const open = questions.filter((q) => !answers[q.id])
  if (lastScope && inScope(open, lastScope).length > 0) return lastScope
  const last = OBJECTIVES.findLastIndex((o) =>
    lastScope?.kind === 'domain' ? domainOf(o.id) === lastScope.id : lastScope?.kind === 'objective' && o.id === lastScope.id,
  )
  const inOrder = [...OBJECTIVES.slice(last + 1), ...OBJECTIVES.slice(0, last + 1)]
  const next = inOrder.find((o) => open.some((q) => q.objective === o.id))
  return next ? { kind: 'objective', id: next.id } : null
}

/**
 * The next question to ask from `pool`: a random unseen one first, then the least recently seen.
 * `lastId` (the question just asked) is skipped unless it is the only one. `random` is injectable for tests.
 */
export function nextQuestion(
  pool: readonly Question[],
  answers: Readonly<Record<string, AnswerStats>>,
  lastId?: string,
  random: () => number = Math.random,
): Question | undefined {
  const candidates = pool.length > 1 ? pool.filter((q) => q.id !== lastId) : pool
  const unseen = candidates.filter((q) => !answers[q.id])
  if (unseen.length > 0) return unseen[Math.floor(random() * unseen.length)]
  let best: Question | undefined
  for (const q of candidates) if (!best || answers[q.id].lastAt < answers[best.id].lastAt) best = q
  return best
}
