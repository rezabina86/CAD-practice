# CADPrep · Plan

Status: **complete 2026-12-18**: all 14 parts merged (PRs #1–#14), 300 questions. Follow-up P5 (Ask AI) approved 2026-12-19, in progress.

Each part runs in its own session, with its own worktree, branch (`part/<id>-<slug>`) and PR against `main`. A part starts only after the parts it depends on are merged. The planning session ticks the status here after each merge; parts don't edit this file, which keeps parallel PRs free of conflicts.

Legend: ☐ to do · ◐ in progress · ☑ merged

## App

| Part | What | Depends on | Status |
|---|---|---|---|
| P1 | **Scaffold.** Vite, React, TS and PWA in prompt mode. GitHub Pages deploy workflow. `Question` types. `scripts/validate-questions.ts` with tests. Question loader (`import.meta.glob` over `src/data/questions/*.json`). App shell with four tabs (Practice, Exam, Review, Stats) as placeholders. Zustand store skeleton with `cadprep-v1` and `migrate()`. `npm run check` and README. | — | ☑ |
| P2 | **Practice mode.** Choose a domain, objective or all. One question at a time. Exact-match scoring for single and multi answers. Feedback panel with the explanation, why each wrong option is wrong, and references. Every answer is recorded in the store. | P1 | ☑ |
| P3 | **Mock exam.** Weighted builder (12/12/12/12/6/6, least-seen first), written test-first. 90-minute timer, flagging and navigation, submit when time runs out, results per domain, full review. History saved. | P2 | ☑ |
| P4 | **Review and Stats.** FSRS cards (wrong = Again, right = Good) and a due queue with misses first. Stats: accuracy per domain and objective, the 3 weakest objectives with a "practise" button, mock history. JSON export and import. | P3 | ☑ |
| P5 | **Ask AI.** In Practice and Review, a row to send the question to Claude, ChatGPT, Copilot or Gemini in English, German or Persian. It copies a tutor prompt and opens the chosen AI (prefilled where supported), with a Share button where available. Design: `docs/AskAI-Design.md`. | P4 | ◐ |

## Question bank

There are about 30 questions per part, one JSON file per objective. Each part touches only its own objective files, so all of them can run in parallel once P1 is merged.

| Part | Objectives | Questions | Status |
|---|---|---|---|
| Q1 | 1.1 good fit · 1.2 data model | 15 + 15 | ☑ |
| Q2 | 1.3 modules · 1.4 application scope | 15 + 15 | ☑ |
| Q3 | 2.1 forms · 2.2 fields · 2.5 Record Producer | 12 + 12 + 12 | ☑ |
| Q4 | 2.3 client scripts · 2.4 server scripts | 12 + 12 | ☑ |
| Q5 | 3.1 app/module access · 3.2 Access Controls | 15 + 15 | ☑ |
| Q6 | 3.3 GlideSystem security · 3.4 scope protection | 15 + 15 | ☑ |
| Q7 | 4.1 Workflow and Flow Designer · 4.2 app properties | 15 + 15 | ☑ |
| Q8 | 4.3 events, scheduled jobs, Script Includes · 4.4 email | 15 + 15 | ☑ |
| Q9 | 5.1 CSV/Excel import · 5.2 REST | 15 + 15 | ☑ |
| Q10 | 6.1 install apps · 6.2 delegated development · 6.3 Git | 10 + 10 + 10 | ☑ |

Total: 300. Each Q part:

1. Read the current docs for its objectives, and use free sample sets only to see which topics get tested.
2. Write original questions to the schema in `docs/CADPrep-Design.md`. Roughly a quarter are multiple-select.
3. Make sure `npm run check` passes.
4. List any question it is unsure of in the PR description.

## Waves

The waves keep the number of open PRs reviewable.

1. P1 alone.
2. P2 + Q1–Q4.
3. P3 + Q5–Q8.
4. P4 + Q9–Q10.
