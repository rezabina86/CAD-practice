import { useRef, useState } from 'react'
import { backupFileName, parseBackup, toBackup } from '../lib/backup.ts'
import { progressData, useProgress, type ProgressData } from '../store/progress.ts'

const describe = (d: ProgressData) =>
  `${Object.keys(d.answers).length} questions answered, ${d.examHistory.length} mock exams${d.exam ? ', a mock exam in progress' : ''}`

/** Scrolls a confirmation into view when it appears (a stable callback ref, so only on mount). */
const show = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' })

/** Export, import and reset. On iPhone the Home Screen app has its own storage, so the exported file is the backup. */
export function Backup() {
  const [msg, setMsg] = useState('')
  const [pending, setPending] = useState<ProgressData | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const { replace, reset } = useProgress.getState()

  const exportFile = async () => {
    const name = backupFileName()
    const blob = new Blob([toBackup(progressData(useProgress.getState()))], { type: 'application/json' })
    const file = new File([blob], name, { type: 'application/json' })
    // On a phone the share sheet saves to Files or iCloud Drive; a download link does little in a Home Screen app.
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'CADPrep progress' })
        setMsg('Backup shared. Keep the file somewhere safe, such as iCloud Drive.')
      } catch {
        /* share sheet closed */
      }
      return
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    a.click()
    URL.revokeObjectURL(a.href)
    setMsg(`Downloaded ${name}.`)
  }

  const readFile = async (f: File) => {
    setConfirmReset(false)
    try {
      setPending(parseBackup(await f.text()))
      setMsg('')
    } catch (e) {
      setPending(null)
      setMsg((e as Error).message)
    }
  }

  return (
    <>
      <h3>Backup</h3>
      <p className="muted">
        Progress is saved on this device only. Export it now and then, and import the file to restore it or move to another
        device.
      </p>
      <div className="actions">
        <button className="secondary" onClick={exportFile}>
          Export progress
        </button>
        <button className="secondary" onClick={() => input.current?.click()}>
          Import progress
        </button>
        <button className="secondary bad" onClick={() => {
            setPending(null)
            setConfirmReset(true)
          }}>
          Reset progress
        </button>
        <input
          ref={input}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) void readFile(f)
          }}
        />
      </div>
      {pending && (
        <div ref={show} className="summary confirm-box" role="alertdialog" aria-label="Confirm import">
          <p>
            Replace your progress ({describe(progressData(useProgress.getState()))}) with this backup ({describe(pending)})?
          </p>
          <div className="actions">
            <button
              className="primary"
              onClick={() => {
                replace(pending)
                setPending(null)
                setMsg('Progress imported.')
              }}
            >
              Replace progress
            </button>
            <button className="secondary" onClick={() => setPending(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {confirmReset && (
        <div ref={show} className="summary confirm-box" role="alertdialog" aria-label="Confirm reset">
          <p>Delete all answers, review cards and mock exam history? This can't be undone, so export a backup first if you might want it.</p>
          <div className="actions">
            <button
              className="primary danger"
              onClick={() => {
                reset()
                setConfirmReset(false)
                setMsg('Progress reset.')
              }}
            >
              Reset progress
            </button>
            <button className="secondary" onClick={() => setConfirmReset(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {msg && (
        <p role="status" className="muted">
          {msg}
        </p>
      )}
    </>
  )
}
