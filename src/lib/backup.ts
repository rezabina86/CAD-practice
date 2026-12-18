import { migrate, VERSION, type ProgressData } from '../store/progress.ts'

// Progress backup as a JSON file: { app, version, exportedAt, state }. The Home Screen app on iPhone keeps
// its own storage, separate from Safari, so this file is how progress is backed up and moved.

export function toBackup(data: ProgressData, now = Date.now()): string {
  return JSON.stringify({ app: 'cadprep', version: VERSION, exportedAt: new Date(now).toISOString(), state: data })
}

export function backupFileName(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `cadprep-progress-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/**
 * Reads a backup (or the raw saved value, `{ state, version }`) and brings it up to VERSION through migrate().
 * Throws an Error with a message for the user when the file is not a usable backup.
 */
export function parseBackup(text: string): ProgressData {
  const invalid = new Error('This file is not a CADPrep backup.')
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    throw invalid
  }
  if (!isObj(file) || !Number.isInteger(file.version) || !isObj(file.state)) throw invalid
  const version = file.version as number
  if (version > VERSION) throw new Error('This backup is from a newer version of CADPrep. Update the app, then import it.')
  const { answers, examHistory, cards, exam } = file.state
  const answersOk =
    isObj(answers) &&
    Object.values(answers).every((a) => isObj(a) && typeof a.seen === 'number' && typeof a.lastAt === 'number')
  if (!answersOk || (examHistory !== undefined && !Array.isArray(examHistory))) throw invalid
  if ((cards !== undefined && !isObj(cards)) || (exam != null && !isObj(exam))) throw invalid
  return migrate(file.state, version)
}
