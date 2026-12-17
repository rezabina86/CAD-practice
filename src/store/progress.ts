import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Question } from '../data/types.ts'
import { EXAM_DURATION_MS, scoreExam, type ExamScore } from '../lib/exam.ts'
import { isComplete, isCorrect } from '../lib/scoring.ts'

/*
 * Progress, saved in localStorage under STORAGE_KEY. The key never changes.
 *
 * Saved shape, version 2:
 *   answers: { [questionId]: AnswerStats }   one entry per question ever answered, keyed by its permanent id
 *   exam: ExamRun | null                     the mock exam in progress, so it survives a reload or iOS killing the app
 *   examHistory: ExamResult[]                every submitted mock exam, oldest first
 *
 * To change the shape: add the field to ProgressData, initial() and partialize, bump VERSION,
 * and add an `if (version < N)` step to migrate().
 */
export const STORAGE_KEY = 'cadprep-v1'
export const VERSION = 2

export interface AnswerStats {
  /** times answered */
  seen: number
  /** times answered correctly */
  correct: number
  /** when last answered, epoch ms */
  lastAt: number
  lastCorrect: boolean
}

/** A mock exam in progress. The remaining time is always computed from startedAt, so it never drifts. */
export interface ExamRun {
  /** question ids, in the order asked */
  ids: string[]
  /** question id → chosen option indices */
  responses: Record<string, number[]>
  /** flagged question ids */
  flags: string[]
  /** index into ids of the question on screen */
  current: number
  /** epoch ms */
  startedAt: number
  durationMs: number
}

/** A submitted mock exam. */
export interface ExamResult extends ExamScore {
  startedAt: number
  finishedAt: number
  /** time used, capped at the exam's duration */
  usedMs: number
  ids: string[]
  responses: Record<string, number[]>
  flags: string[]
}

export interface ProgressData {
  answers: Record<string, AnswerStats>
  exam: ExamRun | null
  examHistory: ExamResult[]
}

interface ProgressState extends ProgressData {
  recordAnswer: (id: string, correct: boolean, now?: number) => void
  startExam: (ids: string[], now?: number, durationMs?: number) => void
  answerExam: (id: string, selected: number[]) => void
  toggleFlag: (id: string) => void
  goToExamQuestion: (index: number) => void
  /**
   * Scores the running exam (`questions` are its questions), saves it to examHistory and ends it. Each fully
   * answered question is recorded in `answers`; unanswered and partly answered ones count as wrong but aren't recorded.
   */
  submitExam: (questions: readonly Question[], now?: number) => ExamResult
  reset: () => void
}

const initial = (): ProgressData => ({ answers: {}, exam: null, examHistory: [] })

/** Brings saved data of any earlier `version` up to VERSION. */
export function migrate(persisted: unknown, version: number): ProgressData {
  const state = { ...(persisted as Partial<ProgressData> | null) }
  state.answers ??= {}
  if (version < 2) {
    state.exam = null
    state.examHistory = []
  }
  return { ...initial(), ...state }
}

const stats = (prev: AnswerStats | undefined, correct: boolean, now: number): AnswerStats => ({
  seen: (prev?.seen ?? 0) + 1,
  correct: (prev?.correct ?? 0) + (correct ? 1 : 0),
  lastAt: now,
  lastCorrect: correct,
})

export const useProgress = create<ProgressState>()(
  persist(
    (set, get) => {
      const updateExam = (change: (e: ExamRun) => Partial<ExamRun>) =>
        set((s) => (s.exam ? { exam: { ...s.exam, ...change(s.exam) } } : {}))
      return {
        ...initial(),
        recordAnswer: (id, correct, now = Date.now()) =>
          set((s) => ({ answers: { ...s.answers, [id]: stats(s.answers[id], correct, now) } })),
        startExam: (ids, now = Date.now(), durationMs = EXAM_DURATION_MS) =>
          set({ exam: { ids, responses: {}, flags: [], current: 0, startedAt: now, durationMs } }),
        answerExam: (id, selected) => updateExam((e) => ({ responses: { ...e.responses, [id]: selected } })),
        toggleFlag: (id) =>
          updateExam((e) => ({ flags: e.flags.includes(id) ? e.flags.filter((f) => f !== id) : [...e.flags, id] })),
        goToExamQuestion: (index) => updateExam(() => ({ current: index })),
        submitExam: (questions, now = Date.now()) => {
          const { exam, answers, examHistory } = get()
          if (!exam) throw new Error('No exam is running')
          const score = scoreExam(questions, exam.responses)
          const result: ExamResult = {
            ...score,
            startedAt: exam.startedAt,
            finishedAt: now,
            usedMs: Math.min(now - exam.startedAt, exam.durationMs),
            ids: exam.ids,
            responses: exam.responses,
            flags: exam.flags,
          }
          const next = { ...answers }
          for (const q of questions) {
            const selected = exam.responses[q.id] ?? []
            if (isComplete(q, selected)) next[q.id] = stats(next[q.id], isCorrect(q, selected), now)
          }
          set({ exam: null, examHistory: [...examHistory, result], answers: next })
          return result
        },
        reset: () => set(initial()),
      }
    },
    {
      name: STORAGE_KEY,
      version: VERSION,
      migrate,
      partialize: (s): ProgressData => ({ answers: s.answers, exam: s.exam, examHistory: s.examHistory }),
    },
  ),
)
