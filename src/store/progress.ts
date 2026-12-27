import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DOMAINS, isObjectiveId, type Question } from '../data/types.ts'
import { LANGUAGES, PROVIDERS, type Language, type ProviderId } from '../lib/askAi.ts'
import { EXAM_DURATION_MS, scoreExam, type ExamScore } from '../lib/exam.ts'
import type { Scope } from '../lib/practice.ts'
import { isComplete, isCorrect } from '../lib/scoring.ts'
import { review, seedCards, type SrsCard } from '../lib/srs.ts'

/*
 * Progress, saved in localStorage under STORAGE_KEY. The key never changes.
 *
 * Saved shape, version 5:
 *   answers: { [questionId]: AnswerStats }   one entry per question ever answered, keyed by its permanent id
 *   exam: ExamRun | null                     the mock exam in progress, so it survives a reload or iOS killing the app
 *   examHistory: ExamResult[]                every submitted mock exam, oldest first
 *   cards: { [questionId]: SrsCard }         the FSRS review card of every answered question (v3; seeded from answers)
 *   settings: { provider, language }         the Ask AI choices (v4)
 *   lastScope: Scope | null                  where the last Practice answer was given (v5; seeded from answers)
 *
 * To change the shape: add the field to ProgressData, initial() and partialize, bump VERSION,
 * and add an `if (version < N)` step to migrate().
 */
export const STORAGE_KEY = 'cadprep-v1'
export const VERSION = 5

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

/** The Ask AI choices: which chat to open and the language of its explanation. */
export interface Settings {
  provider: ProviderId
  language: Language
}

export const DEFAULT_SETTINGS: Settings = { provider: 'chatgpt', language: 'en' }

export interface ProgressData {
  answers: Record<string, AnswerStats>
  exam: ExamRun | null
  examHistory: ExamResult[]
  cards: Record<string, SrsCard>
  settings: Settings
  /** the scope of the last answer given in Practice; Exam and Review don't touch it */
  lastScope: Scope | null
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
  /** Replaces all progress, e.g. with an imported backup. */
  replace: (data: ProgressData) => void
  setSettings: (change: Partial<Settings>) => void
  setLastScope: (scope: Scope) => void
  /** Clears all progress; the settings stay. */
  reset: () => void
}

const initial = (): ProgressData => ({
  answers: {},
  exam: null,
  examHistory: [],
  cards: {},
  settings: DEFAULT_SETTINGS,
  lastScope: null,
})

/** Saved settings, with any unknown value replaced by its default. */
function cleanSettings(saved: Partial<Settings> | undefined): Settings {
  const { provider, language } = { ...DEFAULT_SETTINGS, ...saved }
  return {
    provider: PROVIDERS.some((p) => p.id === provider) ? provider : DEFAULT_SETTINGS.provider,
    language: LANGUAGES.some((l) => l.id === language) ? language : DEFAULT_SETTINGS.language,
  }
}

/** A saved scope, or null when it isn't one the blueprint has. */
function cleanScope(saved: Scope | null | undefined): Scope | null {
  if (saved?.kind === 'all') return { kind: 'all' }
  if (saved?.kind === 'domain' && DOMAINS.some((d) => d.id === saved.id)) return { kind: 'domain', id: saved.id }
  if (saved?.kind === 'objective' && isObjectiveId(saved.id)) return { kind: 'objective', id: saved.id }
  return null
}

/** The objective of the most recent answer that didn't come from a submitted mock exam. */
function latestScope({ answers = {}, examHistory = [] }: Partial<ProgressData>): Scope | null {
  const exams = new Set(examHistory.map((e) => e.finishedAt))
  const [latest] = Object.entries(answers)
    .filter(([, a]) => !exams.has(a.lastAt))
    .sort(([, a], [, b]) => b.lastAt - a.lastAt)
  const objective = latest?.[0].split('-')[0]
  return objective && isObjectiveId(objective) ? { kind: 'objective', id: objective } : null
}

/** Brings saved data of any earlier `version` up to VERSION. */
export function migrate(persisted: unknown, version: number): ProgressData {
  const state = { ...(persisted as Partial<ProgressData> | null) }
  state.answers ??= {}
  if (version < 2) {
    state.exam = null
    state.examHistory = []
  }
  if (version < 3) state.cards = seedCards(state.answers)
  // v4 added settings; cleaning them every time also guards against a hand-edited backup
  state.settings = cleanSettings(state.settings)
  if (version < 5) state.lastScope = latestScope(state)
  state.lastScope = cleanScope(state.lastScope)
  return { ...initial(), ...state }
}

/** The saved part of the state: what is persisted, exported and imported. */
export const progressData = (s: ProgressData): ProgressData => ({
  answers: s.answers,
  exam: s.exam,
  examHistory: s.examHistory,
  cards: s.cards,
  settings: s.settings,
  lastScope: s.lastScope,
})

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
          set((s) => ({
            answers: { ...s.answers, [id]: stats(s.answers[id], correct, now) },
            cards: { ...s.cards, [id]: review(s.cards[id], correct, now) },
          })),
        startExam: (ids, now = Date.now(), durationMs = EXAM_DURATION_MS) =>
          set({ exam: { ids, responses: {}, flags: [], current: 0, startedAt: now, durationMs } }),
        answerExam: (id, selected) => updateExam((e) => ({ responses: { ...e.responses, [id]: selected } })),
        toggleFlag: (id) =>
          updateExam((e) => ({ flags: e.flags.includes(id) ? e.flags.filter((f) => f !== id) : [...e.flags, id] })),
        goToExamQuestion: (index) => updateExam(() => ({ current: index })),
        submitExam: (questions, now = Date.now()) => {
          const { exam, answers, examHistory, cards } = get()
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
          const nextAnswers = { ...answers }
          const nextCards = { ...cards }
          for (const q of questions) {
            const selected = exam.responses[q.id] ?? []
            if (!isComplete(q, selected)) continue
            const ok = isCorrect(q, selected)
            nextAnswers[q.id] = stats(nextAnswers[q.id], ok, now)
            nextCards[q.id] = review(nextCards[q.id], ok, now)
          }
          set({ exam: null, examHistory: [...examHistory, result], answers: nextAnswers, cards: nextCards })
          return result
        },
        replace: (data) => set(data),
        setSettings: (change) => set((s) => ({ settings: { ...s.settings, ...change } })),
        setLastScope: (scope) => set({ lastScope: scope }),
        reset: () => set((s) => ({ ...initial(), settings: s.settings })),
      }
    },
    {
      name: STORAGE_KEY,
      version: VERSION,
      migrate,
      partialize: (s: ProgressState) => progressData(s),
    },
  ),
)
