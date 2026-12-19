# CADPrep · Ask AI · Design

Status: **approved 2026-12-19**

When a practice question is hard, one tap sends it to the AI chat you prefer, which explains it. The explanation comes in English, German or Persian. CADPrep itself never calls an AI: there is no API key, no cost and no network code. It builds a good prompt and hands it over.

## 1. Where and when

- **Practice and Review only.** The mock exam has no Ask AI, so it stays like the real exam.
- **Before answering:** "Explain the question". The prompt asks the AI to explain what is being asked, plus the concepts and terms involved, and **not to reveal the answer**.
- **After answering:** "Explain the answer". The prompt includes the correct answer, your answer, the app's explanation and the doc references.
- The user approved these defaults with the design.

## 2. Controls

There's one small row under the question:

`[ChatGPT ▾] [English ▾] [Ask AI]` plus `[Share…]` where the browser supports it.

- **AI:** Claude · ChatGPT · Copilot · Gemini
- **Language:** English · German · Persian
- Both choices are remembered in the progress store. The store gets a new `settings` field, with a `VERSION` bump and a `migrate()` step; the key `cadprep-v1` stays.

## 3. How the hand-off works

There's one config table, so a link can be switched on or off in one place when a vendor changes something:

| AI | Opens | Prefill |
|---|---|---|
| ChatGPT | `https://chatgpt.com/?q=<prompt>` | yes (undocumented; fills but doesn't send) |
| Claude | `https://claude.ai/new?q=<prompt>` | yes if the implementation test confirms it, otherwise just `https://claude.ai/new` |
| Copilot | `https://copilot.microsoft.com/` | no (Microsoft disabled `?q=`) |
| Gemini | `https://gemini.google.com/app` | no (official support unconfirmed; switched on only if the implementation test shows it works) |

**Ask AI** does this, all inside the click handler, because Safari only allows clipboard and pop-ups during the click itself:

1. `navigator.clipboard.writeText(prompt)`, started without waiting
2. `window.open(url, '_blank', 'noopener')`
3. A short notice. With prefill it says "Opened ChatGPT with your question". Without it says "Prompt copied: paste it with ⌘V" (`Ctrl+V` on Windows), and the key name is chosen by platform.

**Share…** appears only when `navigator.share` exists: iPhone, Safari on Mac, Chrome on Windows and Android. It opens the system share sheet with the prompt, so on iPhone you can pick the ChatGPT, Copilot, Claude or Gemini app.

It must work in **Chrome and Safari on Mac and Windows** and in the iPhone Home Screen app. If the clipboard is blocked, the prompt appears in a selectable text box with a Copy button as a last resort.

## 4. The prompt

The prompt is built by a pure, tested `buildPrompt(question, { mode, selected, language })`.

```
I'm preparing for the ServiceNow Certified Application Developer (CAD) exam.
Please act as my tutor for this practice question.

Objective 3.2 · Create, test and debug Access Controls
Question: <stem>
A. <option>
B. <option>
…
(Choose two.)                      ← multi-select only

── after answering only ──
Correct answer: B
My answer: A (wrong)
My study app's explanation: <explanation>
ServiceNow docs: <title> – <url>

Please:
1. Explain the concept behind the question in simple terms.
2. Explain why the correct answer is right and why each other option is wrong.
3. Give a short real-world example from a ServiceNow application.
4. Give one tip to remember it for the exam.
Base your answer on current ServiceNow documentation. If you think my study app's answer is wrong, say so and explain why.

── before answering only (replaces the above) ──
Don't tell me which option is correct. Explain what the question is asking,
the concepts and terms involved, and how to reason about the options.
```

**Language** adds one instruction at the end. English adds nothing.

- German: `Please answer in German. Keep ServiceNow product names, API names, field names and UI labels in English.`
- Persian: `Please answer in Persian (فارسی). Keep ServiceNow product names, API names, field names and UI labels in English.`

Technical terms stay in English because the exam is in English.

The prompt holds only question content and nothing personal. Your progress never leaves the device. It is kept well under Claude's ~14,000-character `q` limit and typical URL limits.

## 5. Tests and checks

- Vitest covers `buildPrompt`: both modes, single and multi, right and wrong answers, each language, and no answer leak before answering. It also covers `askUrl(provider, prompt)`, including encoding, and the store migration.
- In the browser, the session tests each AI's link for real: does the text arrive in the box? It records the result in the config table and the PR. It never sends a message on anyone's account.
- Click-through checks: Chrome and Safari layout at desktop and iPhone sizes; Practice and Review have the row and Exam doesn't.

## 6. Delivery

Part **P5 · Ask AI**: one session, one branch, one PR of roughly 200 lines plus tests.
