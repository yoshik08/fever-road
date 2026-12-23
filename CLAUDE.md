# FEVER ROAD

Vite + TypeScript + Three.js 0.187.0 + postprocessing 6.39.6 (pinned; three 0.188 is out of range).

## Hard rules
- Stay inside this folder. Never touch anything outside it (npm's own cache is fine).
- NEVER open a visible window. Headless Playwright only, `channel: 'chromium'`.
- `PLAYWRIGHT_BROWSERS_PATH=0` for the Playwright install and every test run.
- Test the production build through Vite's `preview()` API, closed in a `finally`.
- Simulation code (`src/sim`, `tick` in flips) uses only the gameplay RNG and simulation time.
- Everything procedural. No asset downloads.
- After a restart or in a new chat read SPEC.md first.

## Commands
```
npm install
PLAYWRIGHT_BROWSERS_PATH=0 npx playwright install chromium --no-shell
npm run dev          # dev server, never opens a browser
npm run build        # type check + production build
npm run preview      # serve dist
npm run check        # headless: 60 s drive, FPS, flips, seed diff, audio (run build first)
npm run shots        # headless: screenshots into ./test-shots
npm run leak         # headless: 20-flip leak check
```

Debug: F3 overlay; `?debug=1` exposes `window.__FEVER_DEBUG__`.
Add a flip: create `src/flips/<id>.ts` with a default export of `defineFlip({...})`. Nothing else.
