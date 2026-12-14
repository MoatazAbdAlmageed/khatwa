---
name: khatwa
description: Turn any topic, link, PDF, book chapter or code area into a step-by-step interactive lesson page — one step at a time, questions that lock "next", tries, a score, diagrams and hands-on widgets — in Arabic or English, with right-to-left text handled. Use when someone wants to learn or teach something as a lesson, a game or an interactive tutorial.
argument-hint: "<topic | URL | file path | code path> [output folder]"
---

# Khatwa (خطوة): any topic → a playable lesson

The goal is that the learner **understands** the material well enough to explain it, not that a page exists.
Each lesson is one HTML file plus a shared `assets/` folder. It opens straight from disk (`file://`), works offline,
and needs no build step and no inline scripts.

## 1. Read the source

- **A link:** fetch it. If it is thin or behind a login, say so and ask for the text.
- **A file** (PDF, Markdown, notes): read all of it; long PDFs in page ranges.
- **A code area:** read the real code. Every file, function, command and number in the lesson must exist; run what you can.
- **Only a topic:** offer to build it from general knowledge and say so in the meta line (`المصدر: معرفة عامة`).

If the material needs more than one lesson, tell the user in 3–5 lines what each lesson covers and wait for an OK.

## 2. Plan the story

- One lesson = 10–30 minutes, **6–12 steps**. Bigger material → several lessons, in reading order.
- Pick **one concrete thing** and follow it through the material: a request, a customer, a file, a decision, a worked
  example. Every step moves it forward.
- Order: start → follow it → a closer look → **at least one "what if"** step (failure, exception, opposite case) →
  hands-on → summary.

## 3. Create the file

```sh
<skill folder>/scripts/new-lesson.sh <output folder> <lesson-name>
```

It copies the engine into `<output folder>/assets/` and starts `<lesson-name>.html` from `templates/lesson.html`.
Default output folder: `./lessons` in the current directory, unless the user names one.
Open the template once: its markup is the format.

## 4. Write it

**Page:** `<html lang="ar" dir="rtl" class="booting">` for Arabic, `lang="en" dir="ltr"` for English.
`<main>` holds `<h1>`, `<p class="meta">` (time · steps · source), then the steps. `data-home` on `<main>` is where ✕ goes.

**Each step:** `<section class="step" data-tag="…" data-trail="emoji + where the story is" data-say="optional guide line">`.
Tags in Arabic: ابدأ · تابعه · نظرة أقرب · حالة · جرّب بإيدك · الخلاصة (English: Start · Follow it · Closer look ·
What if · Try it · Summary). Start, What if and Summary give the guide character a fitting line by themselves.
When the story picks things up along the way (headers on a request, rows in a cart), give those steps
`data-collect="what was picked up"`: a strip under the trail lists everything collected so far.
`data-collected` on `<main>` names that strip (default "اللي جمّعته لحد دلوقتي" / "Collected so far").
Diagrams get extra `classDef`s by setting `window.KHATWA_CLASSES` in a script loaded before `lesson.js`.

**Widgets.** Steps with a `.quiz`, `.order` or `.type` keep "next" locked until it is solved. Wrong answers cost one of 3 tries.
Use at least 4 per lesson, spread across the steps:

| Widget | Markup | Use it for |
|---|---|---|
| Choice | `.quiz` › `.q`, 2–4 `<button>`, exactly one `data-correct`, `.reason` | "what happens if", "why", "which applies here" |
| Order | `.order` › `.q`, `<ol>` in the **right** order (shuffled on screen), `.reason` | steps of a flow, a sequence |
| Type | `.type data-answer="a\|b"` › `.q`, `.reason` | one key term (Arabic letter forms and case are normalised) |
| Switch | `.toggle data-values="0\|1" data-captions="off\|on"` (+ `data-required`) | a state that flips: on/off, cache hit/miss |
| Reveal | `.reveal` › `<button>`, `.hidden` (+ `data-required`) | "guess first, then look" |

**Make choices hard to guess.** A learner who has not understood the step should not be able to pick the answer from its shape:
- Every wrong option is a mistake someone who half-read the step would really make: a near-miss, the right idea in the
  wrong place, a common misconception, or a true fact that doesn't answer *this* question. Never jokes, never obviously silly.
- Same length and same shape for all options: if the right one carries a "because …", so do the wrong ones.
  The right answer is often **not** the longest; the checker fails a lesson where it is clearly the longest.
- No giveaway words: avoid "always / never / at all" only in wrong options, and don't echo the question's wording only in the right one.
- Options are shuffled on screen, so don't write "both of the above".
Questions test understanding (apply it to a new case, predict what happens), not recall of a word.
Don't repeat the same question as an earlier step.

**Boxes:** `.box.goal` (what you'll know by the end, in step 1), `.box.task` (hands-on), `.box.say`
(one sentence the learner could say in a meeting, in the summary). End with `<button class="restart"></button>`.

**Code:** real excerpts only, short, with the path above in `<p class="path">`. Explanations go **outside** the code
block, never as comments you invented inside it.

**Diagrams:** every flow or architecture gets a Mermaid diagram, never ASCII art:
`<div class="diagram"><pre class="mermaid">flowchart LR …</pre></div>`.
- Node classes: `user server data good cache decision external ai bad muted`, plus an emoji per node.
- Highlight the path that matters with `linkStyle 0,2 stroke:#67e8f9,stroke-width:3px`. The index counts every edge
  in source order; an index past the last edge breaks the diagram (the check catches it).
- More than ~6 nodes in a row: stack them in `subgraph`s and link the subgraphs.
- Keep labels short; break long ones with `<br/>`.

## 5. Language and direction

- Write the way the learner talks. Arabic: short sentences, the dialect the user writes in (Egyptian if unsure);
  English technical terms stay in English, in `<code>` when they are code.
- The engine keeps Latin words, numbers and formulas inside Arabic in the right order on its own, and diagram labels
  pick their own direction. You still must:
  - never put Arabic inside a code block (the check flags it; add `data-arabic-ok` on a parent only for real code that
    contains Arabic strings);
  - avoid symbols that flip in right-to-left text, like `≤` or `→`, in Arabic sentences: write the words instead;
  - start a sentence or a parenthesis with an Arabic word when it mixes both languages.
- Proof-read the Arabic before checking: plurals and word forms must be real Arabic, not English plurals in Arabic
  letters. "بحثات" is wrong: write "عمليات البحث" (searches) or "كلمات البحث" (the typed terms). When unsure of a plural,
  rephrase with a noun you are sure of (عمليات / مرات / طلبات + the singular). The check fails on known wrong words;
  a page adds its own with `window.KHATWA_AVOID = { 'wrong': 'write this instead' }` in a script loaded before `lesson.js`.
- Every URL in the text is a link: `<a href="URL" target="_blank"><code>URL</code></a>`.

## 6. Accuracy and copyright

- Every fact is checked against the source or the code. If you could not verify something, say so in the lesson.
- Books and articles: teach the ideas in your own words. At most one short quote (under 15 words, attributed) per lesson.
- Mark plans and proposals as plans, not decisions.

## 7. Check it

```sh
<skill folder>/scripts/check.sh <lesson.html> [screenshot.png]
```

It loads the page in headless Chrome, prints the problems the engine found (`problems: []` means clean) and saves a
screenshot of every step at once. **Look at the screenshot**: jumbled right-to-left text, cut-off labels and crowded
diagrams don't show up as errors. Fix, re-run, repeat. Without Chrome, open `<lesson>.html?all=1` in a browser.

## 8. Hand it over

Give the full path of the lesson and how to open it. In a few lines: what it covers and how many steps and questions.
