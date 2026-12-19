import { expect, test } from 'vitest'
import { QUESTIONS } from '../data/questions.ts'
import type { Question } from '../data/types.ts'
import { askUrl, buildPrompt, LANGUAGES, PROVIDERS, type Language } from './askAi.ts'

const single: Question = {
  id: '3.2-001',
  objective: '3.2',
  type: 'single',
  pick: 1,
  stem: 'Which ACL type controls access to a whole table?',
  options: ['Field ACL', 'Table ACL', 'UI ACL', 'Client ACL'],
  answer: [1],
  explanation: 'A table.None ACL secures rows of the table.',
  whyWrong: { '0': 'Secures one field.', '2': 'SECRET-WHY-2', '3': 'Not a thing.' },
  refs: [{ title: 'Access control list rules', url: 'https://www.servicenow.com/docs/acl.html' }],
}

const multi: Question = {
  ...single,
  id: '1.1-002',
  objective: '1.1',
  type: 'multi',
  pick: 2,
  stem: 'Which two are good fits?',
  options: ['Spreadsheets', 'Real-time games', 'Approval workflows', 'Video editing'],
  answer: [0, 2],
  refs: [
    { title: 'Doc one', url: 'https://www.servicenow.com/one' },
    { title: 'Doc two', url: 'https://developer.servicenow.com/two' },
  ],
}

const before = (q: Question, language: Language = 'en') =>
  buildPrompt(q, { mode: 'explain-question', selected: [], language })
const after = (q: Question, selected: number[], language: Language = 'en') =>
  buildPrompt(q, { mode: 'explain-answer', selected, language })

test('the prompt names the exam, the objective with its title, the stem and lettered options', () => {
  const p = before(single)
  expect(p).toMatch(/^I'm preparing for the ServiceNow Certified Application Developer \(CAD\) exam\./)
  expect(p).toContain('Objective 3.2 · Create, test and debug Access Controls')
  expect(p).toContain('Question: Which ACL type controls access to a whole table?')
  expect(p).toContain('A. Field ACL\nB. Table ACL\nC. UI ACL\nD. Client ACL')
  expect(p).not.toContain('Choose')
})

test('a multi-select question says how many to choose', () => {
  expect(before(multi)).toContain('D. Video editing\n(Choose two.)')
  expect(before({ ...multi, pick: 3, answer: [0, 1, 2] })).toContain('(Choose three.)')
})

test('before answering, the prompt asks not to reveal the answer and leaks nothing', () => {
  const p = before(single)
  expect(p).toContain("Don't tell me which option is correct.")
  for (const leak of ['Correct answer', 'My answer', single.explanation, 'SECRET-WHY-2', 'Secures one field', single.refs[0].url, 'Access control list rules']) {
    expect(p).not.toContain(leak)
  }
  expect(p).not.toContain('Please:\n1.')
})

test('after a wrong answer, the prompt has the correct answer, mine, the explanation and the docs', () => {
  const p = after(single, [0])
  expect(p).toContain('Correct answer: B\nMy answer: A (wrong)')
  expect(p).toContain("My study app's explanation: A table.None ACL secures rows of the table.")
  expect(p).toContain('ServiceNow docs: Access control list rules – https://www.servicenow.com/docs/acl.html')
  expect(p).toContain('Please:\n1. Explain the concept behind the question in simple terms.')
  expect(p).toContain('If you think my study app\'s answer is wrong, say so and explain why.')
  expect(p).not.toContain("Don't tell me")
})

test('after a right answer, and with a multi-select question', () => {
  expect(after(single, [1])).toContain('Correct answer: B\nMy answer: B (correct)')
  const p = after(multi, [2, 0])
  expect(p).toContain('Correct answer: A, C\nMy answer: A, C (correct)')
  expect(after(multi, [0, 1])).toContain('My answer: A, B (wrong)')
  expect(p).toContain('ServiceNow docs:\n- Doc one – https://www.servicenow.com/one\n- Doc two – https://developer.servicenow.com/two')
})

test('the language line is added for German and Persian only, at the very end', () => {
  for (const mode of ['explain-question', 'explain-answer'] as const) {
    const opts = { mode, selected: [1] }
    const en = buildPrompt(single, { ...opts, language: 'en' })
    expect(en).not.toMatch(/answer in/)
    const de = buildPrompt(single, { ...opts, language: 'de' })
    expect(de).toBe(
      `${en}\n\nPlease answer in German. Keep ServiceNow product names, API names, field names and UI labels in English.`,
    )
    const fa = buildPrompt(single, { ...opts, language: 'fa' })
    expect(fa).toBe(
      `${en}\n\nPlease answer in Persian (فارسی). Keep ServiceNow product names, API names, field names and UI labels in English.`,
    )
  }
  expect(LANGUAGES.map((l) => l.id)).toEqual(['en', 'de', 'fa'])
})

test('askUrl encodes the prompt as ?q= only for providers that prefill', () => {
  const prompt = 'A & B? 50% #1 = "ok"\nفارسی'
  for (const p of PROVIDERS) {
    const url = askUrl(p, prompt)
    if (p.prefill) {
      expect(url).toBe(`${p.url}?q=${encodeURIComponent(prompt)}`)
      expect(new URL(url).searchParams.get('q')).toBe(prompt)
    } else {
      expect(url).toBe(p.url)
    }
    expect(new URL(p.url).protocol).toBe('https:')
  }
  expect(PROVIDERS.map((p) => p.name)).toEqual(['Claude', 'ChatGPT', 'Copilot', 'Gemini'])
})

test('every question in the bank gives a prompt well under the ~14,000-character limit', () => {
  for (const q of QUESTIONS) {
    const p = after(q, q.answer, 'fa')
    expect(p.length).toBeLessThan(6000)
    expect(encodeURIComponent(p).length).toBeLessThan(14_000)
  }
})
