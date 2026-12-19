import { useRef, useState } from 'react'
import type { Question } from '../data/types.ts'
import { askUrl, buildPrompt, LANGUAGES, PROVIDERS, providerById, type Language, type ProviderId } from '../lib/askAi.ts'
import { useProgress } from '../store/progress.ts'

interface AskAiProps {
  question: Question
  selected: readonly number[]
  /** after the answer is shown: "Explain the answer"; before: "Explain the question" (no answer in the prompt) */
  revealed: boolean
}

/** Hands the question to an AI chat (docs/AskAI-Design.md). Practice and Review only, never the mock exam. */
export function AskAi(props: AskAiProps) {
  // a fresh row (no old notice) for every question and for each mode
  return <AskAiRow key={`${props.question.id}:${props.revealed}`} {...props} />
}

const pasteKey = () => (/Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent) ? '⌘V' : 'Ctrl+V')

function AskAiRow({ question, selected, revealed }: AskAiProps) {
  const settings = useProgress((s) => s.settings)
  const setSettings = useProgress((s) => s.setSettings)
  const [notice, setNotice] = useState('')
  const [fallback, setFallback] = useState('')
  const box = useRef<HTMLTextAreaElement>(null)
  const provider = providerById(settings.provider)
  const prompt = () =>
    buildPrompt(question, { mode: revealed ? 'explain-answer' : 'explain-question', selected, language: settings.language })

  // Safari allows the clipboard and pop-ups only during the click itself: no await before window.open.
  const ask = () => {
    const text = prompt()
    let copied: Promise<void>
    try {
      copied = navigator.clipboard.writeText(text)
    } catch (e) {
      copied = Promise.reject(e)
    }
    window.open(askUrl(provider, text), '_blank', 'noopener')
    setFallback('')
    if (provider.prefill) {
      setNotice(`Opened ${provider.name} with your question.`)
      copied.catch(() => {})
      return
    }
    copied.then(
      () => setNotice(`Prompt copied: paste it into ${provider.name} with ${pasteKey()}.`),
      () => {
        setNotice(`Opened ${provider.name}. Copy the prompt below and paste it there.`)
        setFallback(text)
      },
    )
  }

  const share = () => {
    const text = prompt()
    navigator.share({ text }).catch((e: unknown) => {
      if (e instanceof DOMException && e.name === 'AbortError') return // the user closed the share sheet
      setNotice('Sharing did not work. Copy the prompt below instead.')
      setFallback(text)
    })
  }

  const copyFallback = () => {
    box.current?.select()
    navigator.clipboard.writeText(fallback).then(
      () => setNotice('Prompt copied.'),
      () => setNotice(document.execCommand('copy') ? 'Prompt copied.' : `The prompt is selected: copy it with ${pasteKey().replace('V', 'C')}.`),
    )
  }

  return (
    <div className="ask-ai">
      <div className="ask-row">
        <select
          aria-label="AI chat"
          value={settings.provider}
          onChange={(e) => setSettings({ provider: e.target.value as ProviderId })}
        >
          {PROVIDERS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Explanation language"
          value={settings.language}
          onChange={(e) => setSettings({ language: e.target.value as Language })}
        >
          {LANGUAGES.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
        <button className="secondary" onClick={ask}>
          {revealed ? 'Explain the answer' : 'Explain the question'}
        </button>
        {'share' in navigator && (
          <button className="secondary" onClick={share}>
            Share…
          </button>
        )}
      </div>
      {notice && (
        <p className="muted small" role="status">
          {notice}
        </p>
      )}
      {fallback && (
        <div className="ask-fallback">
          <textarea ref={box} readOnly value={fallback} rows={6} onFocus={(e) => e.target.select()} />
          <button className="secondary" onClick={copyFallback}>
            Copy
          </button>
        </div>
      )}
    </div>
  )
}
