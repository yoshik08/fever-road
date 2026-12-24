# FEVER ROAD

Vite + TypeScript + Three.js 0.187.0 + postprocessing 6.39.6 (pinned; three 0.188 is out of range).

## Hard rules
- Stay inside this folder. Never touch anything outside it (npm's own cache is fine).
- NEVER open a visible window. Headless Playwright only, `channel: 'chromium'`.
- `PLAYWRIGHT_BROWSERS_PATH=0` for the Playwright install and every test run.
- Test the production build through Vite's `preview()` API, closed in a `finally`.
- Simulation code (`src/sim`, `tick` in flips) uses only the gameplay RNG and simulation time.
- Everything procedural. No asset downloads.
- Timing tests need the machine to themselves: never build or run a second browser next to them.
- After a restart, compaction or in a new chat read SPEC.md. Working notes, where there are any, are in `notes/`, which is not part of the repository; `notes/plan.md` first.
- This repository is public. Nothing about people, their computers or their phones goes into files or commit messages.

## Commands
```
npm install
PLAYWRIGHT_BROWSERS_PATH=0 npx playwright install chromium --no-shell
npm run dev          # dev server, never opens a browser
npm run build        # type check + production build
npm run preview      # serve dist
npm run check        # headless: 60 s drive, FPS, feel, input, saves, seed diff, audio (run build first)
npm run shots        # headless: screenshots into ./test-shots
npm run leak         # headless: 20-flip leak check
node tests/jank.mjs  # headless: slow frames in transitions, with cause
node tests/calm.mjs  # headless: flash meter for calm mode (name the dreams, at most ten at a time)
node tests/fixes.mjs # headless: one check for every bug of the review
node tests/fuzz.mjs  # no browser: hours of driving against the rules
node tests/duel.mjs dist-before dist home storm  # what a picture costs in two builds
node tests/ride.mjs  # headless: every ramp in every dream, steering numbers
node tests/story.mjs # headless: lesson, controls, windows, ending (or one part by name)
node tests/peek.mjs jelly iris --t=6   # headless: quick look at some flips
node tools/readme.mjs # writes the moving pictures of README.md from docs/readme/shots
```

Debug: F3 overlay; `?debug=1` exposes `window.__FEVER_DEBUG__`.
Add a flip: create `src/flips/<id>.ts` with a default export of `defineFlip({...})`. Nothing else.
