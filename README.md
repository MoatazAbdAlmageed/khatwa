# Khatwa (خطوة)

A [Claude Code](https://claude.com/claude-code) skill that turns any topic, link, PDF, book chapter or code area into a
step-by-step interactive lesson: one step at a time, questions that lock "next", three tries, a score, Mermaid diagrams
and hands-on widgets. Arabic or English, with right-to-left text handled.

Each lesson is a single HTML file plus a shared `assets/` folder. It opens straight from disk, works offline and needs
no build step.

| Start | Wrong answer | Right answer |
|---|---|---|
| ![Start](docs/1-start.png) | ![Wrong](docs/2-wrong.png) | ![Right](docs/3-right.png) |

| Diagram + order widget | Switch, dark mode | Phone |
|---|---|---|
| ![Diagram](docs/4-diagram-order.png) | ![Toggle](docs/5-toggle-dark.png) | ![Phone](docs/6-phone.png) |

Try a finished lesson: [examples/how-dns-works.html](examples/how-dns-works.html) (download the repo and open it in a browser).

## Inspiration

Khatwa is inspired by [Bugsy](https://bugsy.mohamed-raslan.com/ar), the wonderful site by Mohamed Raslan. I learned a lot
from it and loved the way it teaches, so I wanted to have the same thing for any new topic I want to study and understand.

## Install

As a plugin, from inside Claude Code:

```
/plugin marketplace add MoatazAbdAlmageed/khatwa
/plugin install khatwa@khatwa
```

Or with the skills CLI:

```sh
npx skills add MoatazAbdAlmageed/khatwa
```

Or by hand: copy `skills/khatwa/` to `~/.claude/skills/khatwa/` (all projects) or `.claude/skills/khatwa/` (one project).

## Use

```
/khatwa how DNS works
/khatwa https://example.com/article
/khatwa ./docs/chapter-3.pdf
/khatwa src/billing ./lessons
```

Or just ask: "make me a lesson about …". Lessons go to `./lessons` unless you name a folder.

The check step (`scripts/check.sh`) uses headless Chrome or Chromium to catch problems and screenshot the lesson.
Without it, open `<lesson>.html?all=1` in a browser to see every step at once.

## Licenses

- Cairo and Poppins fonts: SIL Open Font License 1.1, see [skills/khatwa/assets/fonts/OFL.txt](skills/khatwa/assets/fonts/OFL.txt).
- Mermaid: MIT.
- Everything else: MIT, see [LICENSE](LICENSE).
