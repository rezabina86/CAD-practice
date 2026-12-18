import { useState } from 'react'
import type { Scope } from './lib/practice.ts'
import { Exam } from './screens/Exam.tsx'
import { Practice } from './screens/Practice.tsx'
import { Review } from './screens/Review.tsx'
import { Stats } from './screens/Stats.tsx'
import { useProgress } from './store/progress.ts'
import { UpdateBanner } from './UpdateBanner.tsx'

const TABS = ['Practice', 'Exam', 'Review', 'Stats'] as const
type Tab = (typeof TABS)[number]

export default function App() {
  const [tab, setTab] = useState<Tab>(() => (useProgress.getState().exam ? 'Exam' : 'Practice'))
  // set by a "Practise" button on Stats; cleared when a tab is chosen from the tab bar
  const [practiceScope, setPracticeScope] = useState<Scope>()
  const practise = (scope: Scope) => {
    setPracticeScope(scope)
    setTab('Practice')
    window.scrollTo(0, 0)
  }
  return (
    <>
      <UpdateBanner />
      <header>
        <h1>CADPrep</h1>
      </header>
      <main>
        {tab === 'Practice' && <Practice initialScope={practiceScope} />}
        {tab === 'Exam' && <Exam />}
        {tab === 'Review' && <Review />}
        {tab === 'Stats' && <Stats onPractise={practise} />}
        <footer className="muted">Version {__APP_VERSION__}</footer>
      </main>
      <nav>
        {TABS.map((t) => (
          <button
            key={t}
            aria-current={t === tab ? 'page' : undefined}
            onClick={() => {
              setPracticeScope(undefined)
              setTab(t)
            }}
          >
            {t}
          </button>
        ))}
      </nav>
    </>
  )
}
