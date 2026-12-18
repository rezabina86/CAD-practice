import { describe, expect, test } from 'vitest'
import { validateBank, type Report } from './validate-questions.ts'

type Q = Record<string, unknown>

const ref = { title: 'Access control list rules', url: 'https://www.servicenow.com/docs/r/acl.html' }

function single(n = 1, objective = '1.1'): Q {
  return {
    id: `${objective}-${String(n).padStart(3, '0')}`,
    objective,
    type: 'single',
    pick: 1,
    stem: `Single question ${objective} #${n}?`,
    options: ['A', 'B', 'C'],
    answer: [1],
    explanation: 'B is right.',
    whyWrong: { '0': 'A is wrong.', '2': 'C is wrong.' },
    refs: [ref],
  }
}

function multi(n = 1, objective = '1.1'): Q {
  return {
    ...single(n, objective),
    type: 'multi',
    pick: 2,
    stem: `Multi question ${objective} #${n}?`,
    options: ['A', 'B', 'C', 'D'],
    answer: [0, 2],
    whyWrong: { '1': 'B is wrong.', '3': 'D is wrong.' },
  }
}

const messages = (r: Report, kind: 'errors' | 'warnings' = 'errors') =>
  r[kind].map((i) => `${i.file} ${i.id ?? ''} ${i.message}`).join('\n')

/** Validates one file "1.1.json" holding one question changed by `change`. */
function errorsFor(change: (q: Q) => void, base: () => Q = single): string {
  const q = base()
  change(q)
  return messages(validateBank({ '1.1.json': [q] }))
}

describe('validateBank', () => {
  test('an empty bank passes, with below-target warnings only', () => {
    const r = validateBank({})
    expect(r.errors).toEqual([])
    expect(r.questions).toBe(0)
    expect(messages(r, 'warnings')).toMatch(/1\.1.*0 of 15/)
  })

  test('valid single and multi questions pass', () => {
    const r = validateBank({ '1.1.json': [single(1), multi(2)], '6.3.json': [single(1, '6.3')], '2.4.json': [] })
    expect(r.errors).toEqual([])
    expect(r.questions).toBe(3)
  })

  describe('files', () => {
    test('a file must hold an array', () => {
      expect(messages(validateBank({ '1.1.json': { id: '1.1-001' } }))).toMatch(/array/)
    })
    test.each(['7.1.json', 'notes.json', '1.1.jsonc'])('file name %s is not an objective', (name) => {
      expect(messages(validateBank({ [name]: [] }))).toMatch(/file name/)
    })
    test('a question must be an object', () => {
      expect(messages(validateBank({ '1.1.json': ['nope'] }))).toMatch(/object/)
    })
  })

  describe('schema', () => {
    test.each([
      ['missing field', (q: Q) => delete q.explanation, /explanation/],
      ['unknown field', (q: Q) => (q.answers = [1]), /unknown field "answers"/],
      ['empty stem', (q: Q) => (q.stem = '  '), /stem/],
      ['stem not a string', (q: Q) => (q.stem = 42), /stem/],
      ['bad type', (q: Q) => (q.type = 'truefalse'), /type/],
      ['options not strings', (q: Q) => (q.options = ['A', 2, 'C']), /options/],
      ['duplicate options', (q: Q) => (q.options = ['A', 'B', ' A ']), /duplicate option/],
      ['answer not an array', (q: Q) => (q.answer = 1), /answer/],
      ['whyWrong not an object', (q: Q) => (q.whyWrong = ['x']), /whyWrong/],
      ['refs not an array', (q: Q) => (q.refs = ref), /refs/],
    ])('%s', (_name, change, pattern) => {
      expect(errorsFor(change)).toMatch(pattern)
    })
  })

  test('options that differ only in letter case are not duplicates', () => {
    expect(errorsFor((q) => (q.options = ['email.body.Lab_Location', 'email.body.lab_location', 'C']))).toBe('')
  })

  describe('ids', () => {
    test.each(['1.1-1', '1.1-0001', '1.1_001', 'x', '1.1-00a'])('id %s has the wrong format', (id) => {
      expect(errorsFor((q) => (q.id = id))).toMatch(/id must look like/)
    })
    test('id prefix must match the objective', () => {
      expect(errorsFor((q) => (q.id = '1.2-001'))).toMatch(/objective/)
    })
    test('objective must match the file name', () => {
      expect(errorsFor((q) => ((q.objective = '1.2'), (q.id = '1.2-001')))).toMatch(/file/)
    })
    test('objective must exist', () => {
      expect(errorsFor((q) => ((q.objective = '1.9'), (q.id = '1.9-001')))).toMatch(/objective/)
    })
    test('ids are unique', () => {
      const a = single(1)
      const b = { ...single(2), id: '1.1-001' }
      expect(messages(validateBank({ '1.1.json': [a, b] }))).toMatch(/duplicate id/)
    })
    test('stems are unique across files, ignoring case and spacing', () => {
      const a = { ...single(1), stem: 'What is  an ACL?' }
      const b = { ...single(1, '3.2'), stem: 'what is an acl?' }
      expect(messages(validateBank({ '1.1.json': [a], '3.2.json': [b] }))).toMatch(/duplicate stem.*1\.1-001/)
    })
  })

  describe('answers', () => {
    test.each([
      ['out of range', [3]],
      ['negative', [-1]],
      ['not an integer', [0.5]],
      ['not a number', ['1']],
    ])('answer index %s', (_name, answer) => {
      expect(errorsFor((q) => (q.answer = answer))).toMatch(/answer/)
    })
    test('answer indices are unique', () => {
      expect(errorsFor((q) => ((q.answer = [0, 0]), (q.pick = 2)), multi)).toMatch(/answer/)
    })
  })

  describe('single and multi rules', () => {
    test.each([
      ['single with 2 answers', single, (q: Q) => (q.answer = [0, 1]), /exactly 1 answer/],
      ['single with pick 2', single, (q: Q) => (q.pick = 2), /pick/],
      ['single with 2 options', single, (q: Q) => ((q.options = ['A', 'B']), (q.whyWrong = { '0': 'x' })), /at least 3 options/],
      ['multi with pick != answers', multi, (q: Q) => (q.pick = 3), /pick/],
      ['multi with 1 answer', multi, (q: Q) => ((q.answer = [0]), (q.pick = 1)), /at least 2 answers/],
      ['multi with 3 options', multi, (q: Q) => ((q.options = ['A', 'B', 'C']), (q.whyWrong = { '1': 'x' })), /at least 4 options/],
    ])('%s', (_name, base, change, pattern) => {
      expect(errorsFor(change, base)).toMatch(pattern)
    })
  })

  describe('whyWrong', () => {
    test.each([
      ['missing for a wrong option', (q: Q) => (q.whyWrong = { '0': 'A is wrong.' }), /whyWrong.*option 2/],
      ['given for a correct option', (q: Q) => ((q.whyWrong as Q)['1'] = 'B?'), /whyWrong.*option 1.*correct/],
      ['key that is no option', (q: Q) => ((q.whyWrong as Q)['7'] = 'x'), /whyWrong.*"7"/],
      ['empty note', (q: Q) => ((q.whyWrong as Q)['0'] = ''), /whyWrong/],
    ])('%s', (_name, change, pattern) => {
      expect(errorsFor(change)).toMatch(pattern)
    })
  })

  describe('refs', () => {
    test.each([
      ['none', []],
      ['http', [{ ...ref, url: 'http://www.servicenow.com/docs/x' }]],
      ['other host', [{ ...ref, url: 'https://example.com/docs/x' }]],
      ['look-alike host', [{ ...ref, url: 'https://docs.servicenow.com.evil.io/x' }]],
      ['bare servicenow.com', [{ ...ref, url: 'https://servicenow.com/docs/x' }]],
      ['not a url', [{ ...ref, url: 'docs page' }]],
      ['empty title', [{ ...ref, title: '' }]],
      ['extra field', [{ ...ref, note: 'x' }]],
    ])('%s fails', (_name, refs) => {
      expect(errorsFor((q) => (q.refs = refs))).toMatch(/ref/)
    })
    test.each(['docs.servicenow.com', 'developer.servicenow.com', 'learning.servicenow.com', 'support.servicenow.com'])(
      '%s is allowed',
      (host) => {
        expect(errorsFor((q) => (q.refs = [{ ...ref, url: `https://${host}/x` }]))).toBe('')
      },
    )
  })

  describe('warnings (never errors)', () => {
    test('objective below its target', () => {
      const r = validateBank({ '6.3.json': [single(1, '6.3')] })
      expect(r.errors).toEqual([])
      expect(messages(r, 'warnings')).toMatch(/6\.3.*1 of 10/)
    })
    test('no below-target warning once the target is met', () => {
      const qs = Array.from({ length: 10 }, (_, i) => (i < 2 ? multi(i + 1, '6.3') : single(i + 1, '6.3')))
      expect(messages(validateBank({ '6.3.json': qs }), 'warnings')).not.toMatch(/6\.3.* of 10/)
    })
    test.each([
      [0, 10, /domain 6.*0%/],
      [5, 10, /domain 6.*50%/],
    ])('multi-select share outside 15–35%% (%i of %i)', (nMulti, n, pattern) => {
      const qs = Array.from({ length: n }, (_, i) => (i < nMulti ? multi(i + 1, '6.3') : single(i + 1, '6.3')))
      const r = validateBank({ '6.3.json': qs })
      expect(r.errors).toEqual([])
      expect(messages(r, 'warnings')).toMatch(pattern)
    })
    test('multi-select share inside 15–35% gives no share warning', () => {
      const qs = Array.from({ length: 10 }, (_, i) => (i < 2 ? multi(i + 1, '6.3') : single(i + 1, '6.3')))
      expect(messages(validateBank({ '6.3.json': qs }), 'warnings')).not.toMatch(/multi-select/)
    })
  })
})
