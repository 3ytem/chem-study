# Chem Study

A quiet, character-free study app for chemistry review: **short lessons + spaced-repetition practice**. It is an alternate take on the *chem-with-akari* review site — same chemistry notes, no anime tutor, no voice, no faces. Just the material.

## Run it

No build step, no dependencies.

```bash
open index.html          # macOS
# or serve it:
python3 -m http.server 8000
```

Then open http://localhost:8000.

## What's inside

- **5 topics, 24 lesson sections, 99 questions** — Measurement & Problem Solving, Properties & States of Matter, Atoms & Elements, Nomenclature, Chemical Composition.
- **Learn mode** — each topic's sections render the full board content (rules, worked examples, tables, trees, the periodic-table group map), with neutral intros replacing the original tutor commentary. Sections can be marked studied.
- **Smart practice** — a Leitner-style scheduler. Due questions come first, then new ones. Correct answers move a question out to 1 → 2 → 4 → 8 → 16 → 32 days; misses bring it back immediately. Hints count as "hard" (stay at a short interval).
- **Flashcards** — question on the front, answer on the back, honest self-grading. Unlike Quizlet, the grade changes the real review schedule.
- **Cram test** — every question shuffled; counts toward your accuracy stats but leaves the schedule untouched.
- **Keyboard-first** — `1–9` pick an option, `Enter` submit/next, `H` hint, `Space` flip a flashcard, `1/2` grade flashcards, `Esc` exit.
- **Forgiving answers** — typed answers accept format variants (`1×10⁻⁷`, `1 x 10^-7`, `1e-7`), flag near-misses as possible typos, and blanks use per-blank accept/reject lists. Open questions grade on keyword groups with a self-grade fallback.
- **Local only** — progress lives in `localStorage` (`chemstudy.v1`). No accounts, no network calls, no fonts fetched. Dark and light themes included.

## Files

| File | Purpose |
|---|---|
| `index.html` | Shell, top bar, footer, modal. |
| `style.css` | Design system and all views (paper/ink, dark mode, print-safe type). |
| `data.js` | Generated content: topics, neutral lesson intros, original board HTML, 99 questions. |
| `engine.js` | Pure logic: answer normalization/matching, scheduling, queues, stats (also runs in Node). |
| `app.js` | Views, routing (`#/`, `#/t/<topic>`, `#/t/<topic>/l/<n>`), quiz/flashcard/summary flow. |
| `tools/build-data.mjs` | Rebuilds `data.js` from `../chem-with-akari/data.js`. |
| `tools/test-engine.mjs` | 234 assertions over the full question set and scheduler. |

## Content pipeline

The lesson boards and questions are adapted from the [chem-with-akari](https://3ytem.github.io/chem-with-akari/) review set (Chemistry section). Lesson intros were rewritten to remove the tutor persona; question text, explanations, and hints are kept intact.

```bash
node tools/build-data.mjs     # regenerate data.js from ../chem-with-akari/data.js
node tools/test-engine.mjs    # verify every question grades as expected
```
