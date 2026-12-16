# runsCloud

Hands-on cloud engineering practice: Linux missions in the browser, then Azure labs in your own account. AWS follows.

## Run it

Needs Node 22.23.4 or newer.

```
npm install
npm run build
npm run preview
```

`npm run dev` also works, but search needs a build first.

## Test it

| Command | What it checks |
|---|---|
| `npm test` | The Linux simulator, every mission solution, and lab data |
| `npm run e2e` | Pages in a browser with no window: accessibility, phone and desktop, dark and light, and the main tasks. Build first. Before the first run: `npx playwright install chromium-headless-shell` |
| `python tests/check_test.py` | The Azure check script, with made-up answers |

## Where things are

| Path | What it holds |
|---|---|
| `src/sim/` | The simulated Linux server and its missions |
| `src/sim/guides.ts` | The guided steps of every mission: story, words, command, and what the answer means |
| `src/sim/coach.ts` | Decides whether a step is done, and writes the tips |
| `src/data/topics.ts` | The roadmap: three levels, their stages and every topic lesson |
| `src/data/guide.ts` | The command guide: use, work situation, picture and replay for each command |
| `src/data/courses.ts` | The Linux modules, and the order of all tasks |
| `src/data/units.ts` | For every mission and lab: goals, what to know first, three ideas, and the quiz |
| `src/sim/starter-missions.ts` | Short trainings that teach one skill each |
| `src/data/pictures.ts` | Icons, and the picture of each mission and lab |
| `src/data/demo.ts` | The small server that plays the replays, so their output is always real |
| `src/data/labs.ts` | The Azure labs. The build fails if one has no source, cost or clean-up step. |
| `src/data/tiers.ts` | Beginner, Intermediate and Advanced: who each is for and when to move on |
| `src/data/roadmap.ts` | Planned labs and skill demand |
| `public/labs/` | Terraform files and `check.py`, which the learner runs locally |
| `docs/phase-0-plan.md` | Research, decisions, and what is tested or unknown |

## Rules for labs

- Check every command, price and limit against official documentation, and link it.
- A lab stays `untested` until somebody has run it from start to finish in a real account.
- Never ask for or store cloud credentials.

## Rules for missions

- Every task has five parts: Overview, Learn, Quiz, Practice, Recap. A new mission needs a place in `courses.ts` and a unit in `units.ts`.
- What a unit lists under `need` must come earlier in the course.
- Every mission has a guide. Each step is one command, one reason, and one sentence about the answer.
- A step that changes something has a test of the server itself, so any correct way counts.
- `npm test` runs all steps in order. The last step must solve the mission.

## Put it on Vercel

Import the repository and choose the Astro preset. Vercel's free Hobby plan is for personal, non-commercial use. Its content may be used to train AI models unless you opt out in the account settings.

## Design rules

The look is soft and quiet, so long reading stays comfortable. Colours are in `src/styles/tokens.css`.

- The page is warm off-white and tiles are a little lighter. Nothing is pure black or pure white.
- Green does the main thing on a page and marks finished work. Grey buttons do everything else. Red means broken.
- A level has one light tint: blue for Beginner, amber for Intermediate, purple for Advanced. Put `data-line="beginner"` on an element and everything inside uses it. The level name is always written too.
- Light mode is the default. Dark and Auto are choices in the Appearance window. Dark is charcoal with dimmed text.
- The streak, the calendar and the skill bars come from finished work in this browser. Nothing is made up.
- Type is Archivo, set wide for page titles. Commands use Atkinson Hyperlegible Mono.
