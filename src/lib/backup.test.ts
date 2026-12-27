import { expect, test } from 'vitest'
import { seedCards } from './srs.ts'
import { DEFAULT_SETTINGS, VERSION, type ProgressData } from '../store/progress.ts'
import { backupFileName, parseBackup, toBackup } from './backup.ts'

const answers = { '1.1-001': { seen: 2, correct: 1, lastAt: 1000, lastCorrect: true } }
const data: ProgressData = {
  answers,
  exam: null,
  examHistory: [],
  cards: seedCards(answers),
  settings: DEFAULT_SETTINGS,
  lastScope: { kind: 'objective', id: '1.1' },
}

test('a backup round-trips through JSON', () => {
  const text = toBackup(data)
  expect(JSON.parse(text)).toMatchObject({ app: 'cadprep', version: VERSION })
  expect(parseBackup(text)).toEqual(data)
})

test('a backup keeps lastScope, and an unknown one is dropped', () => {
  const domain: ProgressData = { ...data, lastScope: { kind: 'domain', id: 5 } }
  expect(parseBackup(toBackup(domain)).lastScope).toEqual({ kind: 'domain', id: 5 })
  const edited = JSON.stringify({ version: VERSION, state: { ...data, lastScope: { kind: 'objective', id: '7.1' } } })
  expect(parseBackup(edited).lastScope).toBeNull()
})

test('an older backup is migrated', () => {
  const v2 = JSON.stringify({ app: 'cadprep', version: 2, state: { answers, exam: null, examHistory: [] } })
  expect(parseBackup(v2)).toEqual(data)
})

test('the raw localStorage value ({ state, version }) is accepted too', () => {
  expect(parseBackup(JSON.stringify({ state: data, version: VERSION }))).toEqual(data)
})

test.each([
  ['not JSON', '{oops', /not a CADPrep backup/],
  ['not an object', '[1, 2]', /not a CADPrep backup/],
  ['no version', JSON.stringify({ state: data }), /not a CADPrep backup/],
  ['no state', JSON.stringify({ version: 3 }), /not a CADPrep backup/],
  ['answers not an object', JSON.stringify({ version: 3, state: { answers: [] } }), /not a CADPrep backup/],
  ['bad answer entry', JSON.stringify({ version: 3, state: { answers: { x: { seen: 'a' } } } }), /not a CADPrep backup/],
  ['history not an array', JSON.stringify({ version: 3, state: { answers: {}, examHistory: {} } }), /not a CADPrep backup/],
  ['cards not an object', JSON.stringify({ version: 3, state: { answers: {}, cards: 4 } }), /not a CADPrep backup/],
  ['newer version', JSON.stringify({ version: VERSION + 1, state: data }), /newer version/],
])('rejects %s', (_name, text, message) => {
  expect(() => parseBackup(text)).toThrow(message)
})

test('the file name carries the local date', () => {
  expect(backupFileName(new Date(2026, 0, 5, 23, 59))).toBe('cadprep-progress-2026-01-05.json')
})
