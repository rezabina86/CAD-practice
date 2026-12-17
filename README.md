# CADPrep

A minimal offline PWA for practising the ServiceNow **Certified Application Developer (CAD)** exam.
The UI is deliberately plain: the product is the question bank, built from the official blueprint (KB0011498, January 2026).

**Live:** https://rezabina86.github.io/CAD-practice/. On iPhone, open it in Safari and use Add to Home Screen.

- Design: [docs/CADPrep-Design.md](docs/CADPrep-Design.md)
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
  store/progress.ts     Zustand store, saved under the permanent key "cadprep-v1"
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
