import { OBJECTIVES, type Question } from '../data/types.ts'
import { isCorrect } from './scoring.ts'

// Ask AI (docs/AskAI-Design.md): build a tutor prompt for a question and hand it to an AI chat.
// The app never calls an AI itself: it copies the prompt and opens the chat, prefilled where that works.

export type ProviderId = 'claude' | 'chatgpt' | 'copilot' | 'gemini'
export type Language = 'en' | 'de' | 'fa'
export type AskMode = 'explain-question' | 'explain-answer'

export interface Provider {
  id: ProviderId
  name: string
  url: string
  /** the chat takes the prompt from `?q=`, so it needn't be pasted (tested by hand; see the P5 PR) */
  prefill: boolean
}

/**
 * The one place to switch a link's prefill on or off when a vendor changes something.
 * Checked in a browser on 2026-12-19, signed out: ChatGPT took `?q=` (and started the chat straight away);
 * Claude and Copilot showed a sign-in page first, so they are unverified; Gemini left its box empty.
 */
export const PROVIDERS: readonly Provider[] = [
  { id: 'claude', name: 'Claude', url: 'https://claude.ai/new', prefill: false },
  { id: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com/', prefill: true },
  { id: 'copilot', name: 'Copilot', url: 'https://copilot.microsoft.com/', prefill: false },
  { id: 'gemini', name: 'Gemini', url: 'https://gemini.google.com/app', prefill: false },
]

export const LANGUAGES: readonly { id: Language; name: string }[] = [
  { id: 'en', name: 'English' },
  { id: 'de', name: 'German' },
  { id: 'fa', name: 'Persian' },
]

export const providerById = (id: ProviderId): Provider => PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[1]

export function askUrl(provider: Provider, prompt: string): string {
  return provider.prefill ? `${provider.url}?q=${encodeURIComponent(prompt)}` : provider.url
}

const KEEP_ENGLISH = 'Keep ServiceNow product names, API names, field names and UI labels in English.'
const LANGUAGE_LINE: Record<Language, string> = {
  en: '',
  de: `Please answer in German. ${KEEP_ENGLISH}`,
  fa: `Please answer in Persian (فارسی). ${KEEP_ENGLISH}`,
}

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six']
const letters = (indices: readonly number[]) =>
  [...indices].sort((a, b) => a - b).map((i) => String.fromCharCode(65 + i)).join(', ') || 'none'

export function buildPrompt(
  q: Question,
  { mode, selected, language }: { mode: AskMode; selected: readonly number[]; language: Language },
): string {
  const title = OBJECTIVES.find((o) => o.id === q.objective)?.title ?? ''
  const question = [
    `Objective ${q.objective} · ${title}`,
    `Question: ${q.stem}`,
    ...q.options.map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`),
    ...(q.type === 'multi' ? [`(Choose ${NUMBER_WORDS[q.pick] ?? q.pick}.)`] : []),
  ].join('\n')

  const sections = [
    "I'm preparing for the ServiceNow Certified Application Developer (CAD) exam.\nPlease act as my tutor for this practice question.",
    question,
  ]
  if (mode === 'explain-answer') {
    const docs =
      q.refs.length === 1
        ? `ServiceNow docs: ${q.refs[0].title} – ${q.refs[0].url}`
        : ['ServiceNow docs:', ...q.refs.map((r) => `- ${r.title} – ${r.url}`)].join('\n')
    sections.push(
      [
        `Correct answer: ${letters(q.answer)}`,
        `My answer: ${letters(selected)} (${isCorrect(q, selected) ? 'correct' : 'wrong'})`,
        `My study app's explanation: ${q.explanation}`,
        docs,
      ].join('\n'),
      [
        'Please:',
        '1. Explain the concept behind the question in simple terms.',
        '2. Explain why the correct answer is right and why each other option is wrong.',
        '3. Give a short real-world example from a ServiceNow application.',
        '4. Give one tip to remember it for the exam.',
        "Base your answer on current ServiceNow documentation. If you think my study app's answer is wrong, say so and explain why.",
      ].join('\n'),
    )
  } else {
    sections.push(
      "Don't tell me which option is correct. Explain what the question is asking,\nthe concepts and terms involved, and how to reason about the options.",
    )
  }
  if (LANGUAGE_LINE[language]) sections.push(LANGUAGE_LINE[language])
  return sections.join('\n\n')
}
