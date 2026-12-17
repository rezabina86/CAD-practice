# CADPrep

A minimal offline PWA for practising the ServiceNow Certified Application Developer (CAD) exam.
The UI is deliberately plain: the question bank is the product. The design is in `docs/CADPrep-Design.md`, and the parts and their status are in `docs/CADPrep-Plan.md`.

## Commands

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # Vitest
npm run check    # type-check + lint + validate questions + tests + build; run before every commit
```

## Rules

- **The official CAD blueprint (KB0011498, Jan 2026) is the source of truth** for domains, weights and objectives. Third-party weightings are wrong.
- **Questions are original.**
  - Never copy from exam dumps or paid question banks. Free sample sets are only for topic ideas.
  - Every question needs an explanation, a `whyWrong` note for each wrong option, and at least one ServiceNow docs/developer reference.
  - Check every question against the current-release docs.
- **Question ids are permanent**, because progress is keyed by them. Fix a question in place. Never renumber an id or reuse a deleted one.
- **One objective per file:** `src/data/questions/<objective>.json`. A question-bank part touches only its own objective files.
- **The storage key `cadprep-v1` never changes.** To change the saved format, add a `migrate()` step.
- **Write logic test-first:** scoring, building a mock exam, SRS and the validator.
- **One part = one session = one branch = one PR**, small enough to review in one sitting. Parts don't edit `docs/CADPrep-Plan.md`; the planning session ticks it after each merge.
- **Keep the UI minimal:** plain CSS, no animation libraries. Modelled on `~/Developer/Seedlang`, minus the polish.
