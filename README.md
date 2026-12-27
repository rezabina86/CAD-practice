# CADPrep

A minimal offline PWA for practising the ServiceNow **Certified Application Developer (CAD)** exam.
The UI is deliberately plain: the product is the question bank, built from the official blueprint (KB0011498, January 2026).

**Live:** https://rezabina86.github.io/CAD-practice/. It works offline once loaded.

## Features

- **Practice.** A card at the top shows where to continue, with how much of it you have done. Or pick all questions, a domain or an objective; each shows how many of its questions you have answered. After each answer you see whether it was right, the explanation, why each wrong option is wrong, and ServiceNow docs references.
- **Mock exam.** 60 questions weighted like the real exam (12/12/12/12/6/6), least-seen first, with a 90-minute timer, flags, and a result per domain followed by a full review. A running exam survives a reload.
- **Review.** Every answered question, from Practice, a mock exam or Review itself, becomes an FSRS card (wrong = Again, right = Good). Review asks the cards that are due, missed ones first.
- **Ask AI.** In Practice and Review, hand a hard question to Claude, ChatGPT, Copilot or Gemini, with the explanation in English, German or Persian. Before you answer, the prompt asks the AI to explain the question without giving the answer; after, it includes the right answer, yours, the explanation and the docs. The app copies the prompt and opens the chat (ChatGPT gets it prefilled); **Share…** sends it to an AI app where the browser supports it. There's no API key and no network code: nothing leaves the device except what you paste or share.
- **Stats.** Accuracy and questions seen per domain and objective, your 3 weakest objectives with a button to practise each, and mock exam history.
- **Backup.** Export progress as `cadprep-progress-YYYY-MM-DD.json`, import it to restore, or reset everything.

## On iPhone

Open the live URL in Safari, tap Share, then **Add to Home Screen**. The app then opens full screen and works offline.
When an update is ready, a banner offers to reload; it never interrupts a mock exam.

**Back up your progress.** Progress lives on the device only, and the Home Screen app keeps its own storage, separate from Safari.
On the Stats tab, **Export progress** opens the share sheet: save the file to Files or iCloud Drive.
To restore it, or to move to another device, use **Import progress** in the app you want it in. Import checks the file and asks before replacing anything.

- Design: [docs/CADPrep-Design.md](docs/CADPrep-Design.md); Ask AI: [docs/AskAI-Design.md](docs/AskAI-Design.md); Progress in Practice: [docs/Progress-Design.md](docs/Progress-Design.md)
- Plan, with its parts and their status: [docs/CADPrep-Plan.md](docs/CADPrep-Plan.md)
- Rules for working on it: [CLAUDE.md](CLAUDE.md)

## Commands

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest
npm run validate   # check the question bank
npm run check      # type-check + lint + validate + test + build; run before every commit
npm run preview    # serve the build at /CAD-practice/, as on GitHub Pages, with the service worker
```

The validator runs under Node's built-in type stripping, so it needs Node 22.18 or later (CI uses 24).

## Structure

```
src/
  data/
    types.ts            Question type, blueprint (domains, objectives, targets), domainOf()
    questions.ts        loader: QUESTIONS, QUESTION_BY_ID, countByDomain()
    questions/          one <objective>.json per objective, each a JSON array of questions
  lib/                  logic, tested with Vitest: scoring, practice, exam, srs (FSRS), stats, backup, askAi
  store/progress.ts     Zustand store, saved under the permanent key "cadprep-v1"; its migrate() upgrades older saves
  components/           QuestionView (one question with its feedback), AskAi (Ask AI row), Backup (export, import, reset)
  screens/              one screen per tab
  App.tsx               tab shell: Practice, Exam, Review, Stats
  UpdateBanner.tsx      "Update available" banner (service worker in prompt mode)
scripts/
  validate-questions.ts question-bank validator, run by `npm run check` and CI
public/                 icons
.github/workflows/      `npm run check` on every PR; deploy to GitHub Pages from main
```

## Adding questions

Write them in `src/data/questions/<objective>.json`, for example `3.2.json`, following the schema in the design doc.
The loader picks up new files automatically, with no manifest to edit. `npm run validate` must report no errors.
Its warnings (an objective below its planned count, or a domain whose multi-select share is outside 15–35%) are fine while the bank is growing.
