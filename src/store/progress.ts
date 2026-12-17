import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/*
 * Progress, saved in localStorage under STORAGE_KEY. The key never changes.
 *
 * Saved shape, version 1:
 *   answers: { [questionId]: AnswerStats }   one entry per question ever answered, keyed by its permanent id
 *
 * Later parts extend it (P3 mock-exam history, P4 FSRS cards). To change the shape: add the field to
 * ProgressData and initial(), bump VERSION, and add an `if (version < N)` step to migrate().
 */
export const STORAGE_KEY = 'cadprep-v1'
export const VERSION = 1

export interface AnswerStats {
  /** times answered */
  seen: number
  /** times answered correctly */
  correct: number
  /** when last answered, epoch ms */
  lastAt: number
  lastCorrect: boolean
}

export interface ProgressData {
  answers: Record<string, AnswerStats>
}

interface ProgressState extends ProgressData {
  recordAnswer: (id: string, correct: boolean, now?: number) => void
  reset: () => void
}

const initial = (): ProgressData => ({ answers: {} })

/** Brings saved data of any earlier `version` up to VERSION. */
export function migrate(persisted: unknown, version: number): ProgressData {
  const state = { ...initial(), ...(persisted as Partial<ProgressData> | null) }
  // future steps go here, oldest first, e.g. `if (version < 2) state.exams = []`
  void version
  return state
}

export const useProgress = create<ProgressState>()(
  persist(
    (set) => ({
      ...initial(),
      recordAnswer: (id, correct, now = Date.now()) =>
        set((s) => {
          const prev = s.answers[id]
          const next: AnswerStats = {
            seen: (prev?.seen ?? 0) + 1,
            correct: (prev?.correct ?? 0) + (correct ? 1 : 0),
            lastAt: now,
            lastCorrect: correct,
          }
          return { answers: { ...s.answers, [id]: next } }
        }),
      reset: () => set(initial()),
    }),
    {
      name: STORAGE_KEY,
      version: VERSION,
      migrate,
      partialize: (s): ProgressData => ({ answers: s.answers }),
    },
  ),
)
