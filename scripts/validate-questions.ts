// Checks the question bank in src/data/questions/*.json (see docs/CADPrep-Design.md).
// `npm run validate` runs it; errors fail `npm run check`, warnings are only reported.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { ALLOWED_REF_HOSTS, DOMAINS, OBJECTIVES, domainOf, isObjectiveId, type DomainId } from '../src/data/types.ts'

export interface Issue {
  file: string
  id?: string
  message: string
}

export interface Report {
  errors: Issue[]
  warnings: Issue[]
  questions: number
}

const FIELDS = ['id', 'objective', 'type', 'pick', 'stem', 'options', 'answer', 'explanation', 'whyWrong', 'refs']
const MULTI_SHARE = { min: 0.15, max: 0.35 }

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''
const spaces = (s: string) => s.trim().replace(/\s+/g, ' ')
/** For stems: case and spacing don't make a stem new. */
const norm = (s: string) => spaces(s).toLowerCase()

/** Validates parsed files: file name ("3.2.json") -> its JSON content (an array of questions). */
export function validateBank(files: Record<string, unknown>): Report {
  const errors: Issue[] = []
  const warnings: Issue[] = []
  const fileOfId = new Map<string, string>()
  const idOfStem = new Map<string, string>()
  const perObjective = new Map<string, number>()
  const perDomain = new Map<DomainId, { n: number; multi: number }>()
  let questions = 0

  for (const [file, content] of Object.entries(files)) {
    const objective = /^(\d\.\d)\.json$/.exec(file)?.[1]
    if (!objective || !isObjectiveId(objective)) {
      errors.push({ file, message: 'file name must be <objective>.json for a blueprint objective, e.g. 3.2.json' })
      continue
    }
    if (!Array.isArray(content)) {
      errors.push({ file, message: 'file must hold a JSON array of questions' })
      continue
    }
    const domain = perDomain.get(domainOf(objective)) ?? { n: 0, multi: 0 }
    perDomain.set(domainOf(objective), domain)
    perObjective.set(objective, (perObjective.get(objective) ?? 0) + content.length)

    content.forEach((q: unknown, i) => {
      questions++
      const id = isObj(q) && typeof q.id === 'string' ? q.id : `question #${i}`
      for (const message of checkQuestion(q, objective)) errors.push({ file, id, message })
      if (!isObj(q)) return
      domain.n++
      if (q.type === 'multi') domain.multi++
      if (typeof q.id === 'string') {
        const other = fileOfId.get(q.id)
        if (other) errors.push({ file, id, message: `duplicate id (also in ${other})` })
        else fileOfId.set(q.id, file)
      }
      if (typeof q.stem === 'string') {
        const other = idOfStem.get(norm(q.stem))
        if (other) errors.push({ file, id, message: `duplicate stem (same as ${other})` })
        else idOfStem.set(norm(q.stem), id)
      }
    })
  }

  for (const o of OBJECTIVES) {
    const n = perObjective.get(o.id) ?? 0
    if (n < o.target) warnings.push({ file: `${o.id}.json`, message: `has ${n} of ${o.target} planned questions` })
  }
  for (const d of DOMAINS) {
    const { n = 0, multi = 0 } = perDomain.get(d.id) ?? {}
    const share = n ? multi / n : 0
    if (n && (share < MULTI_SHARE.min || share > MULTI_SHARE.max)) {
      warnings.push({
        file: `domain ${d.id}`,
        message: `multi-select share is ${Math.round(share * 100)}% (${multi} of ${n}); aim for 15–35%`,
      })
    }
  }
  return { errors, warnings, questions }
}

/** Problems with one question taken from <fileObjective>.json; empty when it is valid. */
function checkQuestion(q: unknown, fileObjective: string): string[] {
  if (!isObj(q)) return ['question must be an object']
  const errs: string[] = []
  for (const k of Object.keys(q)) if (!FIELDS.includes(k)) errs.push(`unknown field "${k}"`)
  for (const k of FIELDS) if (!(k in q)) errs.push(`missing field "${k}"`)

  const idMatch = typeof q.id === 'string' ? /^(\d\.\d)-\d{3}$/.exec(q.id) : null
  if (!idMatch) errs.push('id must look like "<objective>-NNN", e.g. "3.2-007"')
  if (typeof q.objective !== 'string' || !isObjectiveId(q.objective)) {
    errs.push(`objective ${JSON.stringify(q.objective)} is not a blueprint objective`)
  } else {
    if (q.objective !== fileObjective) errs.push(`objective ${q.objective} does not match the file ${fileObjective}.json`)
    if (idMatch && idMatch[1] !== q.objective) errs.push(`id prefix ${idMatch[1]} does not match objective ${q.objective}`)
  }
  if (q.type !== 'single' && q.type !== 'multi') errs.push('type must be "single" or "multi"')
  if (!Number.isInteger(q.pick)) errs.push('pick must be an integer')
  if (!isText(q.stem)) errs.push('stem must be non-empty text')
  if (!isText(q.explanation)) errs.push('explanation must be non-empty text')

  const options = Array.isArray(q.options) && q.options.every(isText) ? (q.options as string[]) : null
  if (!options) errs.push('options must be an array of non-empty text')
  else if (new Set(options.map(spaces)).size !== options.length) errs.push('duplicate option') // case-sensitive: code distractors may differ only in case

  const answer = Array.isArray(q.answer) ? (q.answer as unknown[]) : null
  if (!answer) errs.push('answer must be an array of option indices')
  else {
    const valid = (a: unknown) => Number.isInteger(a) && (a as number) >= 0 && (!options || (a as number) < options.length)
    if (!answer.every(valid)) errs.push('answer indices must be integers pointing at options')
    if (new Set(answer).size !== answer.length) errs.push('answer indices must be unique')
  }

  const nOptions = options?.length ?? 0
  const nAnswers = answer?.length ?? 0
  if (q.type === 'single') {
    if (nAnswers !== 1) errs.push('single: needs exactly 1 answer')
    if (q.pick !== 1) errs.push('single: pick must be 1')
    if (options && nOptions < 3) errs.push('single: needs at least 3 options')
  } else if (q.type === 'multi') {
    if (nAnswers < 2) errs.push('multi: needs at least 2 answers')
    if (answer && q.pick !== nAnswers) errs.push(`multi: pick must equal the number of answers (${nAnswers})`)
    if (options && nOptions < 4) errs.push('multi: needs at least 4 options')
  }

  if (!isObj(q.whyWrong)) errs.push('whyWrong must be an object of option index -> note')
  else if (options && answer) {
    const notes = q.whyWrong
    options.forEach((_, i) => {
      const note = notes[String(i)]
      if (answer.includes(i)) {
        if (note !== undefined) errs.push(`whyWrong: option ${i} is correct and must not have a note`)
      } else if (!isText(note)) errs.push(`whyWrong: option ${i} is wrong and needs a non-empty note`)
    })
    for (const k of Object.keys(notes)) {
      if (!/^\d+$/.test(k) || Number(k) >= options.length) errs.push(`whyWrong: key "${k}" is not an option index`)
    }
  }

  if (!Array.isArray(q.refs) || q.refs.length === 0) errs.push('refs: needs at least one ServiceNow reference')
  else q.refs.forEach((r: unknown, i) => {
    const problem = checkRef(r)
    if (problem) errs.push(`refs[${i}]: ${problem}`)
  })
  return errs
}

function checkRef(r: unknown): string | undefined {
  if (!isObj(r)) return 'must be { "title", "url" }'
  const extra = Object.keys(r).find((k) => k !== 'title' && k !== 'url')
  if (extra) return `unknown field "${extra}"`
  if (!isText(r.title)) return 'needs a title'
  let url: URL
  try {
    url = new URL(String(r.url))
  } catch {
    return `${JSON.stringify(r.url)} is not a URL`
  }
  if (url.protocol !== 'https:') return 'must use https'
  if (!(ALLOWED_REF_HOSTS as readonly string[]).includes(url.hostname)) {
    return `host ${url.hostname} is not allowed; use ${ALLOWED_REF_HOSTS.join(', ')}`
  }
}

/** Reads every file in `dir` (dotfiles such as .gitkeep aside); unreadable files become errors. */
export function readBank(dir: string): { files: Record<string, unknown>; errors: Issue[] } {
  const files: Record<string, unknown> = {}
  const errors: Issue[] = []
  for (const file of readdirSync(dir).filter((f) => !f.startsWith('.')).sort()) {
    if (!file.endsWith('.json')) {
      errors.push({ file, message: 'not a .json file, so the app would never load it' })
      continue
    }
    try {
      files[file] = JSON.parse(readFileSync(join(dir, file), 'utf8'))
    } catch (e) {
      errors.push({ file, message: `invalid JSON: ${(e as Error).message}` })
    }
  }
  return { files, errors }
}

// CLI: node scripts/validate-questions.ts
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { files, errors: readErrors } = readBank(fileURLToPath(new URL('../src/data/questions/', import.meta.url)))
  const report = validateBank(files)
  const errors = [...readErrors, ...report.errors]
  const show = (i: Issue) => `  ${i.file}${i.id ? ` ${i.id}` : ''}: ${i.message}`
  if (report.warnings.length) console.warn(`${report.warnings.length} warning(s):\n${report.warnings.map(show).join('\n')}`)
  if (errors.length) {
    console.error(`${errors.length} error(s):\n${errors.map(show).join('\n')}`)
    process.exit(1)
  }
  console.log(`${report.questions} question(s) in ${Object.keys(files).length} file(s): no errors`)
}
