# CADPrep · Design

Status: **approved 2026-12-17**

A minimal offline PWA for practising the ServiceNow **Certified Application Developer (CAD)** exam.
The UI is deliberately plain. The product is the question bank and the practice loop.
Modelled on `~/Developer/Seedlang` (Vite + React PWA, FSRS, GitHub Pages), with all the visual polish removed.

## 1. Source of truth: the official blueprint

[CAD Exam Blueprint, KB0011498](https://learning.servicenow.com/lxp/en/credentials/certified-application-developer-mainline-exam-blueprint?id=kb_article_view&sys_kb_id=0013c38497bbb294e7b47b70f053afb4), updated January 2026.

- 60 questions in 90 minutes. Single-answer questions have at least 3 options. Multiple-select questions have at least 4 options, say how many answers to pick, and give no partial credit.
- The cut score is not published and is not always 70%. The app shows 70% only as a rough guide.
- Questions come from ServiceNow training, the product documentation and the developer site.

| # | Domain | Weight | Objectives |
|---|---|---|---|
| 1 | Designing and Creating an Application | 20% | 1.1 Decide if an app is a good fit for ServiceNow · 1.2 Design and implement a data model · 1.3 Create modules · 1.4 Use application scope |
| 2 | Application User Interface | 20% | 2.1 Create, design and customise forms · 2.2 Add or remove fields on forms and tables · 2.3 Client-side scripts · 2.4 Server-side scripts · 2.5 Record Producer as the app's UI |
| 3 | Security and Restricting Access | 20% | 3.1 Restrict access to applications and modules · 3.2 Create, test and debug Access Controls · 3.3 GlideSystem methods for security · 3.4 Application scope protecting app artifacts |
| 4 | Application Automation | 20% | 4.1 Workflow and Flow Designer · 4.2 Application properties · 4.3 Events, scheduled jobs and utility Script Includes · 4.4 Sending and receiving email |
| 5 | Working with External Data | 10% | 5.1 Import CSV or Excel data · 5.2 REST integration, including testing and debugging |
| 6 | Managing Applications | 10% | 6.1 Download and install applications · 6.2 Delegated development and code review · 6.3 ServiceNow Git integration |

There are 22 objectives in total. Third-party sites publish other weights (for example Managing Applications at 25%). Ignore them and use this table.

## 2. Question bank

- **About 300 original questions**, split by domain weight: 60 + 60 + 60 + 60 + 30 + 30, spread evenly over each domain's objectives. Roughly 20–25% are multiple-select.
- **Original wording only.** Never copy from exam dumps (dumpsarena, examcademy and the like); using them breaks ServiceNow's test-security policy. Never copy from paid banks either (Udemy, MeasureUp). Free sample sets (Certland, CertMage, ServiceNow Community) are used only to see which topics get tested.
- **Every question** has:
  - an explanation of why the right answer is right
  - a short note on why each wrong option is wrong
  - at least one reference to docs.servicenow.com, developer.servicenow.com or ServiceNow University
  - a check against the current-release docs
- **Legacy topics that the blueprint still names** (legacy Workflow, Studio) are kept, and the explanation says what replaced them.

### Schema

The schema lives in `src/data/questions/<objective>.json`, one file per objective, so sessions never edit the same file.

```jsonc
{
  "id": "3.2-007",               // permanent; progress is keyed by it
  "objective": "3.2",            // the domain is derived from it
  "type": "single",              // or "multi"
  "pick": 1,                     // number of answers to choose (multi: 2 or more)
  "stem": "…",
  "options": ["…", "…", "…", "…"],
  "answer": [2],                 // indices into options
  "explanation": "…",
  "whyWrong": { "0": "…", "1": "…", "3": "…" },
  "refs": [{ "title": "Access control list rules", "url": "https://www.servicenow.com/docs/…" }]
}
```

`npm run check` runs `scripts/validate-questions.ts`. It checks:

- the schema
- that ids are unique and their prefix matches the objective
- that every answer index is valid
- that the option counts follow the blueprint rules
- that no stem appears twice
- that every reference uses https on an allowed ServiceNow host
- that the bank meets its per-objective targets (reported as warnings until the bank is complete)

## 3. Modes

1. **Practice.** Pick a domain or objective, or "all". Questions come one at a time. After each answer you see whether it was right, the explanation, why each wrong option is wrong, and the references.
2. **Mock exam.**
   - 60 questions weighted like the real exam (12 / 12 / 12 / 12 / 6 / 6), drawn from questions seen least often.
   - 90-minute countdown. You can flag questions and move back and forth.
   - Multiple-select answers must match exactly to score. The exam submits itself when time runs out.
   - The result shows the total and a percentage per domain, followed by a full review with explanations.
3. **Review (FSRS).** Every answered question becomes an FSRS card: a wrong answer rates *Again*, a right one *Good*. Review shows the cards that are due, missed ones first.
4. **Stats.**
   - Accuracy per domain and per objective
   - Your 3 weakest objectives, each with a "practise this" button
   - Mock-exam history
   - Progress export and import as a JSON file, which also works as an iPhone backup

## 4. Tech

- Vite, React and TypeScript. vite-plugin-pwa runs in *prompt* mode, so an update never interrupts an exam. The app also uses ts-fsrs and Zustand, saved to localStorage.
- Plain CSS, a system font, and light and dark modes through `prefers-color-scheme`. No Tailwind, Motion or confetti.
- `npm test` runs Vitest. Logic (scoring, building a mock exam, SRS, the validator) is written test-first.
- `npm run check` runs the type-check, oxlint, the question validator, the tests and the production build.
- The storage key `cadprep-v1` never changes. Changes to the saved format go through `migrate()`.

## 5. Publishing

- A public GitHub repo, `rezabina86/CAD-practice`. GitHub Actions deploys `main` to GitHub Pages at `https://rezabina86.github.io/CAD-practice/`, using the same workflow as Seedlang.
- On iPhone, install it from Safari with Add to Home Screen.
- Creating the repo and the first push need the user's OK.

## 6. Delivery

See `docs/CADPrep-Plan.md`. Each part runs in its own session, with its own worktree, branch and PR, and each PR is small enough to review in one sitting.
