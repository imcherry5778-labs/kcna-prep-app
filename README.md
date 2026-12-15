# KCNA Prep · Field Guide

A study tool for the **Kubernetes and Cloud Native Associate (KCNA)** exam — 463 practice questions, 131 flashcards, 36 concept deep-dives, a cram sheet, timed exam simulations, and a CNCF landscape reference.

**Live demo:** https://fmanimashaun.github.io/kcna-prep-app/

> This is a personal study tool first — built for one person to pass the exam. But everything is client-side, so you can fork it, host your own copy on GitHub Pages in ~5 minutes, and have your own private prep site with cross-device sync.

---

## Features

- **463 practice questions** with detailed explanations, split into 5 practice exams of 60 questions mixed by the current exam weights (44 / 28 / 16 / 12%), plus 6 review sets with the rest. Answer options are balanced in length, so the longest one is no hint.
- **Study mode for every set** — no clock, the answer and explanation right after each question, Korean on demand, and a question strip showing what you got right and wrong. Each answer is saved as you go. Study runs are labelled in the history and don't count as exam scores.
- **Timed exam mode** — the dress rehearsal: 60 questions, 90-minute countdown, question navigator with in-exam flagging, no feedback or Korean until you submit, review-answers screen.
- **Free practice mode** — filter by domain, source, only-unanswered, only-previously-wrong; shuffle the deck; instant feedback.
- **36 concept deep-dives** in the Revise tab — each with summary, key points, common traps, and related terms. Write your own notes alongside the curated set.
- **"Learn more" panel** below every explanation — surfaces 1–2 concepts from the same domain (keyword-matched to the question) as collapsible inline cards.
- **131 flashcards** with three-tier spaced review (Again / Learning / Known).
- **Cram sheet** — the whole syllabus on one page, for the last days before the exam.
- **Section quizzes** — 179 short recall questions right below the text they ask about: 3 per concept in Revise, 4–10 per cram sheet section. Explanation and Korean after each answer, a score per section, and a retry for the wrong ones. They are separate from the 463 practice questions and don't count in the dashboard.
- **Korean on demand** — everything is in English by default, like the exam. A button (or the `K` key) shows the Korean translation of one question, concept, flashcard or cram sheet section. It is hidden during timed exams.
- **CNCF landscape reference** organized by category for fast recall.
- **Live dashboard** — questions attempted, overall accuracy, data-driven "weak areas" (your 3 lowest-accuracy domains), exam-run history, days-until-exam countdown, recent answers list.
- **Per-user progress tracking** — multiple people can share the same browser without mixing results. Each user picks their own exam date when they sign in.
- **Question flagging** — mark any question whose answer or explanation looks wrong with a written reason; flagged items pile up on your dashboard. One click opens a pre-filled GitHub issue against the fork's own repo so the question bank can be corrected.
- **Review past attempts anytime** — every exam run and every recent answer is clickable from the dashboard, so you can revisit a question without restarting practice.
- **Optional cross-device sync** via a private GitHub Gist — open the app on your phone, tablet, or another laptop and see the same progress (including your exam date and flags).
- **Export and import** — save your progress to a file and restore it in any browser.
- **No backend, no accounts, no tracking** — everything runs in your browser. The Gist sync talks directly to github.com; nothing else.

---

## Using the app

1. Open the live site (or your fork's URL).
2. **Enter your name.** Progress is saved under that name. Multiple people can share the same browser — each picks their own name on the sign-in screen.
3. **Pick your exam date.** Right after the name screen, set the date you're sitting the exam. The header countdown reads from this. Click the countdown number anytime to change it.
4. Pick a tab:
   - **Dashboard** — where you stand, weak areas, exam countdown, exam-run history, recent answers (all clickable to re-open the question), and flagged questions.
   - **Practice** — *Exam sets*, each as a study run (instant feedback, Korean) or a timed exam (dress rehearsal), and *Free practice* for grinding specific domains. Each answered question shows an explanation, a "Learn more" panel, and a flag button.
   - **Revise** — read concept deep-dives, answer the 3 questions at the end of each, and add your own notes.
   - **Flashcards** — quick recall, three-tier review.
   - **Cram sheet** — condensed notes with a table of contents and a quiz at the end of each section.
   - **Landscape** — CNCF project reference grid.
5. **Found a wrong answer key or shaky question?** Hit the flag button on the question, write a one-line reason, save. It shows up on your dashboard. From there, **Open GitHub issue** pre-fills an issue against the fork's repo with the question id, your reason, and the current options/explanation — no token required, just paste-and-submit.
6. (Optional) Click the **cloud icon** in the header to enable cross-device sync — see [Cross-device sync](#cross-device-sync) below.

---

## Fork it and host your own

The app is a static Vite build. GitHub Pages runs it for free. Here's how to get your own copy live in a few minutes.

### 1. Fork the repo

Click **Fork** at the top of [this repo](https://github.com/fmanimashaun/kcna-prep-app). Name it whatever you want (keep `kcna-prep-app` if you want the same URL shape).

### 2. Enable GitHub Pages

In your fork:

1. Go to **Settings → Pages**.
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. Save. (No other field to fill in.)

> **Heads up:** GitHub may offer you a "Jekyll" workflow template. **Don't pick it** — this app uses a custom Vite workflow that's already included in `.github/workflows/deploy.yml`. If you accidentally merged a Jekyll workflow, delete `.github/workflows/jekyll-gh-pages.yml` from your repo.

### 3. Push any commit to trigger the deploy

Just pushing to `main` runs the workflow. You can:

- Commit something small (like updating this README with your own name), or
- Go to **Actions → Deploy to GitHub Pages → Run workflow** to trigger manually.

Wait ~1 minute, then open:

```
https://<your-github-username>.github.io/<your-repo-name>/
```

### 4. If you renamed the repo

The Vite build needs the base path to match the subpath on GitHub Pages. The workflow (`.github/workflows/deploy.yml`) reads the repo name and full `owner/repo` automatically:

```yaml
env:
  VITE_BASE: /${{ github.event.repository.name }}/
  VITE_ISSUES_REPO: ${{ github.repository }}
```

- `VITE_BASE` makes the asset paths line up with `https://<you>.github.io/<repo>/`.
- `VITE_ISSUES_REPO` is what the **Open GitHub issue** button uses, so flagged questions on your fork file issues against **your** repo, not mine.

No manual change needed — both vars are wired to whatever you called the fork.

---

## Flagging questions and getting them fixed

Question quality matters more than quantity for an exam, so the app has a built-in feedback loop:

1. **In a question's review (free practice, study mode, or after submitting a timed exam)**, click the flag icon. Write a short reason ("answer key looks wrong", "option C is ambiguous", "explanation contradicts the right answer"). Save.
2. The flag is stored on your user record and pushed to your Gist if sync is on. It also surfaces on the Dashboard's **Flagged for review** section.
3. From the dashboard, **Open GitHub issue** opens a pre-filled new-issue page on the fork's repo (read from `VITE_ISSUES_REPO`). It includes the question id, the question text, all options, the current "correct" answer, and your reason. You just hit submit.

**No token needed.** This works the same way as a `mailto:` link — your browser navigates to the new-issue URL with the body pre-filled. GitHub asks you to log in to actually submit.

If you fork the repo, the button automatically targets your fork. If you're using the original at `fmanimashaun/kcna-prep-app`, the issue lands there and I'll review it.

---

## Back up and restore progress

Progress is stored in this browser only. **Export progress** at the bottom of the Dashboard downloads it as a JSON file: exam date, answers, section quiz answers, flashcards, runs, notes, reviewed concepts and flags. The file holds only the current user's progress and never the sync token.

**Import progress**, next to it and on the first screen, restores such a file. The app checks the file, shows what it would replace, and changes nothing until you confirm. Importing replaces all progress saved under that user name. Other users in the browser are not affected.

If you use Gist sync, the imported progress replaces the synced copy too. On a cleared browser, connect sync first and import afterwards, because connecting to an existing Gist replaces the local data.

---

## Cross-device sync

Progress is stored in `localStorage` by default, which means each browser has its own separate data. If you want to pick up from where you left off on your phone, tablet, or another laptop, enable Gist sync.

### Why a Gist?

- No server to run, maintain, or pay for.
- No separate account to sign up for.
- Your data lives in a **private Gist** on your own GitHub account.
- Versioned automatically — GitHub keeps history.
- Works offline: changes queue locally, push when you reconnect.

### Generate a personal access token

1. Go to **https://github.com/settings/tokens/new?description=KCNA+Prep+Sync&scopes=gist** (pre-fills the name and scope).
2. Set an expiration (30–90 days is fine — you can regenerate later).
3. Scopes: **only** `gist` should be checked. No `repo`, no `admin`, nothing else.
4. Click **Generate token** at the bottom.
5. **Copy the token** — GitHub only shows it once.

> **Why `gist`-only?** That scope only lets the token read and write gists. It **cannot** touch your repos, your issues, your account settings, or anything else. Even if you lost the token, the worst someone could do is read/write your gists. Revoke at github.com/settings/tokens the moment you don't need it.

### Connect the app

1. Open the app (on any device).
2. Enter your name.
3. Click the **cloud icon** in the header → **Paste token** → **Connect**.
4. The app searches your gists for one named `kcna-prep-data.json`:
   - If it finds one (from another device), it **pulls** the data and your local state is replaced with it.
   - If not, it **creates** a new private gist and pushes your current local state.

### Use on a second device

1. Open the same URL on your phone / tablet / other laptop.
2. Enter the same name.
3. Paste the same token.
4. Done — you now see the same progress.

Every change (answering a question, finishing an exam set, adding a note) is pushed to the Gist with a 2-second debounce, so rapid clicks don't spam the API. Opening the app pulls the latest state.

### Notes on sync

- **Single source of truth is the Gist.** On pull, the remote overwrites local.
- **Last-write-wins** on simultaneous edits. Realistically not an issue for a personal prep app.
- **Token per device.** The token is stored in `localStorage` on each browser. Paste it once per device, not every session.
- **What syncs:** answered questions, section quiz answers, flashcard ratings, exam-run history, your notes, your reviewed-concept set, your flags, and your exam date — i.e. the entire per-user record.
- **Revoke anytime** at github.com/settings/tokens — the app falls back to localStorage-only when the token is gone.

---

## Customizing content

Data lives in [`src/data/`](src/data/). All files are plain JSON.

### Change the exam date

Each user picks their own exam date when they first sign in (after entering their name). To change it later, click the countdown number in the header — it opens an editor and the new date syncs across devices.

### Add practice questions

Append to `src/data/questions.json`. Schema:

```json
{
  "id": "q0411",
  "d": "k8s",
  "src": "curated",
  "q": "Your question text?",
  "opts": ["A", "B", "C", "D"],
  "correct": 2,
  "expl": "Why the correct answer is correct, and why the others aren't."
}
```

- `d` — domain key: `k8s`, `orch`, `arch`, `obs`, `del`
- `src` — any string (e.g. `curated`, `mine`, `prep`) — filterable in the UI
- `correct` — zero-based index into `opts`

If you add many new questions, regenerate the exam sets so they include the new content:

```bash
node scripts/generate-exam-sets.js
```

### Add section quiz questions

Append to `src/data/section-quiz.json`:

```json
{ "id": "c001-4", "at": "c001", "q": "Your question text?", "opts": ["A", "B", "C", "D"], "correct": 2, "expl": "Why." }
```

`at` is where the question appears: a concept id for the Revise tab, or `cram-<n>` for the cram sheet section `## <n>. …`. If you renumber the cram sheet sections, update `at` too.

### Add flashcards

Append to `src/data/flashcards.json`:

```json
{ "id": "f0084", "d": "k8s", "t": "Term", "def": "Definition" }
```

### Add a curated concept for the Revise tab

Append to `src/data/concepts.json`:

```json
{
  "id": "c017",
  "title": "Your topic",
  "d": "orch",
  "summary": "One-line why it matters.",
  "points": ["First point", "**Second** point with bold"],
  "traps": ["Common misconception"],
  "related": ["related term 1", "related term 2"]
}
```

Supports `**bold**` and `` `code` `` in inline strings.

### Tweak the theme

Colors and font stacks live in `src/utils/theme.js`. CSS variables and animations are in `src/index.css`.

---

## Local development

Requirements: **Node.js 20+** and **npm**.

```bash
# install
npm install

# run dev server (http://localhost:5173 — or the next free port)
npm run dev

# production build (writes to dist/)
npm run build

# preview the production build
npm run preview
```

The GitHub Actions workflow runs `npm ci && npm run build` on every push to `main` with `VITE_BASE` and `VITE_ISSUES_REPO` set automatically from the repo, and deploys the `dist/` output to GitHub Pages.

Local dev doesn't set those env vars, so the asset base is `/` and the **Open GitHub issue** button falls back to the upstream repo (`fmanimashaun/kcna-prep-app`). Set them yourself if you want to test issue posting against your fork:

```bash
VITE_ISSUES_REPO=your-username/your-repo npm run dev
```

---

## Project structure

```
kcna-prep-app/
├── .github/workflows/deploy.yml      # GH Pages build + deploy on push to main
├── scripts/
│   ├── check-ko.js                   # Checks the Korean text against the English
│   └── generate-exam-sets.js         # Splits questions.json into practice exams and review sets
├── src/
│   ├── main.jsx                      # React entry
│   ├── App.jsx                       # Top-level state, routing, sync orchestration
│   ├── index.css                     # Fonts, theme variables, animations
│   ├── data/
│   │   ├── questions.json            # 463 practice questions
│   │   ├── exam-sets.json            # Generated: 5 practice exams + 6 review sets
│   │   ├── flashcards.json           # 131 flashcards
│   │   ├── concepts.json             # 36 curated concept deep-dives
│   │   ├── section-quiz.json         # 179 recall questions for Revise and the cram sheet
│   │   ├── study-notes.md            # Cram sheet
│   │   ├── ko/                       # Korean translations, same ids / headings
│   │   ├── landscape.json            # CNCF landscape reference
│   │   └── config.json               # Domains, weights, sources, pass mark
│   ├── components/
│   │   ├── Header.jsx                # Tabs, user switch, sync indicator, countdown
│   │   ├── Section.jsx, Card.jsx, Filters.jsx
│   │   ├── Dashboard.jsx             # Snapshot, weak areas, exam history, flagged list
│   │   ├── Practice.jsx              # Container: exam sets + free practice
│   │   ├── ExamSets.jsx              # Set picker, timed exam, results
│   │   ├── StudySession.jsx          # Study mode for a set
│   │   ├── QuestionBody.jsx          # Question with instant feedback, shared by study mode, free practice and section quizzes
│   │   ├── FreePractice.jsx          # Untimed filtered practice
│   │   ├── Revise.jsx                # Concept deep-dives + user notes
│   │   ├── SectionQuiz.jsx           # Recall questions below a concept or cram sheet section
│   │   ├── RelatedConcepts.jsx       # "Learn more" panel after explanations
│   │   ├── Flashcards.jsx            # Three-tier flashcard review
│   │   ├── CramSheet.jsx             # Cram sheet, one block per heading
│   │   ├── Landscape.jsx             # CNCF project grid
│   │   ├── FlagButton.jsx            # Per-question flag UI (reason capture)
│   │   ├── QuestionReviewModal.jsx   # Re-open any past answer for review
│   │   ├── UserPrompt.jsx            # First-load name entry
│   │   ├── ExamDatePrompt.jsx        # Per-user exam date capture + edit
│   │   ├── ImportButton.jsx, ImportDialog.jsx  # Restore progress from a file
│   │   └── SyncPanel.jsx             # Gist sync setup modal
│   └── utils/
│       ├── storage.js                # Per-user localStorage schema
│       ├── backup.js                 # Export file format and import checks
│       ├── sync.js                   # Gist API client + sync config
│       ├── ko.jsx                    # Korean toggle: loading, button, K shortcut
│       ├── notes.js                  # Splits the cram sheet by heading
│       ├── quiz.js                   # Section quiz lookup and scores
│       ├── conceptRender.jsx         # Shared markdown + concept matching
│       ├── helpers.js                # Date math (daysUntilExam), shuffling
│       └── theme.js                  # Color tokens, font stacks
└── vite.config.js                    # Uses VITE_BASE env for subpath hosting
```

### Updating the Korean text

Translations live in `src/data/ko/` and store a hash of the English they were made from.

```bash
npm run check:ko              # lists missing, outdated or mismatched translations
npm run check:ko -- --stamp   # after updating the Korean, records the current English
```

After adding or removing questions, also run `node scripts/generate-exam-sets.js`.

---

## Tech stack

- **React 18** with hooks
- **Vite 8** for dev server and build
- **lucide-react** for icons
- **localStorage** + **GitHub Gist API** for persistence
- No other third-party services, no tracking, no analytics.

---

## Contributing

The most useful kind of contribution is **flagging wrong answers** through the in-app flow — the dashboard's **Open GitHub issue** button does the paperwork for you. For code changes, question/concept additions, or anything more involved, see [CONTRIBUTING.md](CONTRIBUTING.md) for the full guide (schemas, smoke tests, PR checklist).

Discussion (study tips, exam strategy, prep questions) lives in [GitHub Discussions](https://github.com/fmanimashaun/kcna-prep-app/discussions). Bug reports go to [Issues](https://github.com/fmanimashaun/kcna-prep-app/issues). Security problems go through [SECURITY.md](SECURITY.md) — don't post them publicly.

Participation is governed by the [Code of Conduct](CODE_OF_CONDUCT.md).

---

## License and attribution

Code is [MIT-licensed](LICENSE) — yours to adapt for your own prep, or any other exam. The engine is generic; replace the data files and it works for anything with multiple-choice questions, flashcards, and concept notes.

Question content is aggregated and rewritten from publicly-available KCNA prep materials (CNCF documentation, kubernetes.io, open-source quizzes, and reference books). If you redistribute or republish that content, please credit the underlying upstream sources.
