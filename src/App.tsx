import { useState } from 'react'
import { Exam } from './screens/Exam.tsx'
import { Practice } from './screens/Practice.tsx'
import { useProgress } from './store/progress.ts'
import { UpdateBanner } from './UpdateBanner.tsx'

const TABS = ['Practice', 'Exam', 'Review', 'Stats'] as const
type Tab = (typeof TABS)[number]

function Placeholder({ title, part }: { title: string; part: string }) {
  return (
    <section>
      <h2>{title}</h2>
      <p className="muted">Coming in {part}.</p>
    </section>
  )
}

export default function App() {
  const [tab, setTab] = useState<Tab>(() => (useProgress.getState().exam ? 'Exam' : 'Practice'))
  return (
    <>
      <UpdateBanner />
      <header>
        <h1>CADPrep</h1>
      </header>
      <main>
        {tab === 'Practice' && <Practice />}
        {tab === 'Exam' && <Exam />}
        {tab === 'Review' && <Placeholder title="Review" part="P4" />}
        {tab === 'Stats' && <Placeholder title="Stats" part="P4" />}
        <footer className="muted">Version {__APP_VERSION__}</footer>
      </main>
      <nav>
        {TABS.map((t) => (
          <button key={t} aria-current={t === tab ? 'page' : undefined} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </nav>
    </>
  )
}
