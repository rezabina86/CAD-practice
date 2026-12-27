# CADPrep · Progress in Practice · Design

Status: **direction chosen 2026-12-27, details awaiting approval**

Practice shows how much of each objective you have done, and one tap continues where you left off.

## 1. The problem

"Whenever I complete a lesson and close the PWA on my iPhone, next time it doesn't show me my progress and I don't know where to continue."

- **The answers are not lost.** After closing and reopening the Home Screen app, Stats still shows them (checked by the user on the iPhone, 2026-12-27). The user always opens CADPrep from the Home Screen icon, so all progress is in one place.
- **Practice doesn't show them.** The scope picker lists only the number of questions, and the running session is held in memory, so it is gone after closing the app or switching tabs.
- **Practice never says an objective is finished.** Once every question is answered, it repeats the oldest ones without a word.

## 2. What you see

Practice is the home page, and the first thing on it says exactly where to continue:

```
Practice

┌──────────────────────────────────────────────┐
│ CONTINUE HERE                                │
│ 1.1 Decide if an app is a good fit for       │
│     ServiceNow                               │
│ ████████░░░░░░░░░░░░░░░░░░░░░░               │
│ 4 of 15 done · next is question 5            │
│ [               Continue                   ] │
└──────────────────────────────────────────────┘

Or choose what to practise. The numbers show how many questions you have answered.

  All questions                                    19/300
  1. Designing and Creating an Application          19/60
▌    1.1 Decide if an app is a good fit …            4/15   ← highlighted
     1.2 Design and implement a data model         ✓ 15/15
     1.3 Create modules                              0/15
```

**Done means answered at least once**, right or wrong. Missed questions already come back in Review. This is the same number as "Seen" on Stats, so answers given in a mock exam count too.

**Counts.** Every row shows done/total. A finished row gets a ✓, with "finished" as its text for screen readers. Finished rows can still be opened, and work as they do today: least recently seen first.

**The Continue card.** It is always at the top, visible without scrolling on an iPhone, and is the only filled button on the page. It gives the full name of the scope, a plain progress bar, and how many questions are done. The same row is highlighted in the list below, with "continue here" as its text for screen readers. Tapping Continue goes straight to an unanswered question. "Next is question 5" counts your progress through the scope; it is not the question's id, because questions come in random order.

The card points to:

1. the scope you last answered a question in, if it still has unanswered questions
2. otherwise, the next objective in blueprint order with unanswered questions, starting after that scope and wrapping round to 1.1

If nothing has been practised yet, rule 2 starts from 1.1. With 0 done, the card says "Start here" and the button "Start". When it has moved on by rule 2, a line above the name says why: "1.1 is finished. Next:". When all 300 are done there is no button, just the line "You have answered every question. Keep going with Review and mock exams."

**Finishing a scope.** When you submit the last unanswered question in the session's scope, the explanation appears as usual, followed by "You have answered all 15 questions in 1.1." The main button becomes "Continue with 1.3 Create modules" (chosen by rule 2) and a second one says "Keep practising 1.1". The message appears only at that moment, not when you reopen a finished scope.

## 3. What is saved

One new field in the progress store: `lastScope: Scope | null`.

- It is set when an answer is submitted in Practice, so opening a scope by mistake doesn't change it. Exam and Review don't touch it.
- `VERSION` goes from 4 to 5, with a `migrate()` step that sets it to the objective of your most recent answer, so the card is right the first time you open the updated app. Answers from a submitted mock exam are skipped (their `lastAt` equals that exam's `finishedAt`). Answers given in Review can't be told apart, so this first value is a best guess. With no such answer it is `null`. An unknown scope, for example from a hand-edited backup, also becomes `null`. The key `cadprep-v1` stays.
- Export and import include it. Reset clears it.

The counts need no new data: they come from the saved `answers`.

**Not saved:** the question on screen and the session's score. Continue picks an unanswered question from the same scope, which may not be the one you left.

## 4. Code

- `src/lib/practice.ts`: a pure `continueScope(questions, answers, lastScope)` that returns a scope or `null`.
- `src/lib/stats.ts`: `totals`, `domainRows` and `objectiveRows` already give done/total. The picker reuses them.
- `src/store/progress.ts`: `lastScope`, its setter and the migration.
- `src/screens/Practice.tsx`: the Continue card, the highlighted row, the counts and the finished message. Plain CSS.

## 5. Considered and left out

- **Resuming the exact question and score.** More to save and test, for little benefit over Continue.
- **Sync between devices.** It needs a server or an account, and the user studies in one place.
- **More protection for the saved data.** None is needed now. The app already calls `navigator.storage.persist()`, and WebKit [exempts a Home Screen app's own site](https://webkit.org/blog/11338/cname-cloaking-and-bounce-tracking-defense/) from Safari's 7-day clean-up. iOS gives [no absolute guarantee](https://webkit.org/blog/14403/updates-to-storage-policy/), so exporting a backup from Stats now and then is still worthwhile.

## 6. Tests and checks

- Vitest, written first:
  - `continueScope`: nothing practised, a scope part done, an objective finished, a domain finished, wrapping round, everything finished
  - the migration from version 4 (latest answer, mock-exam answers skipped, no answers), an unknown scope, a backup round trip and reset
- In the browser at iPhone size: answer some questions, reload, and check that the card names the right objective without scrolling, its row is highlighted and the counts match; finish an objective and follow "Continue with"; check light and dark mode.
- On the iPhone after deploying (the user): update the app, close it, reopen it and tap Continue.

## 7. Delivery

One part, suggested as **P6 · Progress in Practice**: one session, one branch, one PR. It also adds this document to the list in `README.md`. The planning session adds the part to `docs/CADPrep-Plan.md`.
