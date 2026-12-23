# FEVER ROAD

An endless drive through a dream that never stops mutating. Every 20 to 40 seconds reality flips: the world,
the physics, the music and your car become something else. You steer, you boost, you jump. That is all.

Everything is made at runtime: geometry, textures, skies, lettering, music. There are no asset files.

## Play

```
npm install
npm run build
npm run preview      # then open the address it prints
```

`npm run dev` starts a development server instead. Neither opens a browser by itself.

| | Keyboard | Gamepad | Touch |
| --- | --- | --- | --- |
| Steer | Arrows or A D | Left stick, d-pad | Hold the left or right side |
| Boost | Shift, Down, S or X | Right trigger, RB or X | Hold both sides |
| Jump | Space, Up or W | A or B | Swipe up |
| New dream, at any time | R | Y or View | |
| Pause | Esc or P | Menu | |

Also: T drives the same dream again after waking, F9 takes a photograph, F3 shows the debug overlay.

## How it works on you

- **Three eyes** are your lucidity. A crash closes one, surviving a flip opens one. Close all three and you wake up.
- **Fever** runs from 37 to 42 degrees and multiplies your score. Near misses, air time and lights raise it.
  At 42 you are delirious: for eight seconds you go straight through everything.
- **Shards** unlock flips, cars and colour moods by themselves. There is no shop.
- **Dream codes** such as `VELVET-OTTER-42:3` replay the same dream on any machine. The number is how deep the
  dream goes, that is, how many flips it may use.
- **Tonight's dream** is one road a day, the same for everyone. Your best drive haunts it as a ghost.
- The title screen can hear you typing.

## Comfort

The first launch asks. **Calm mode** replaces violent wipes with slow ones, steadies the camera and limits how
fast any part of the screen may change brightness. `tests/calm.mjs` measures it: at most 2 flashes in any second
on the eight harshest flips, where the accessibility guideline allows 3. It lowers the risk; it is not a medical guarantee.

## Add a flip

Create `src/flips/<id>.ts`. That is the whole registration.

```ts
import { defineFlip } from './types';

export default defineFlip({
  id: 'soup', name: 'Soup of the Day', tagline: 'it was yesterday', twist: 'The one-line rule for the codex.',
  order: 38, car: 'tub',
  palette: { /* sun, fog, hazard, edge, accent, road */ },
  sky: 'return mix(vec3(1.), vec3(0.), d.y);',             // GLSL, direction in d
  road: { halfWidth: 8, edge: 'soft', shape: { /* curves */ }, surface: 'o.alb = vec3(.2);' },
  physics: { gravity: 30 }, music: { /* bpm, scale, instruments */ },
  build(w) { w.terrain({ /* ... */ }); w.props({ /* ... */ }); w.skin('block', { /* ... */ }); },
  tick(g, dt) { /* gameplay: simulation time and g.flip.rng only */ },
  update(w, dt) { /* looks */ },
});
```

`SPEC.md` lists every flip, car and modifier, and explains road space, determinism and warm-up.

## Checks

All headless, on the production build, through a Chromium that lives inside `node_modules`.

```
PLAYWRIGHT_BROWSERS_PATH=0 npx playwright install chromium --no-shell
npm run check                # 60 s drive, timing, feel, input, saves, seeds, audio
npm run leak                 # 20 flips and back, memory within 2
npm run shots                # one picture per flip, contact sheet, transition bursts
node tests/jank.mjs [ids]    # slow frames in transitions, with their cause
node tests/calm.mjs          # flash meter for calm mode
node tests/fair.mjs          # crash rates per flip, simulated
node tests/quality.mjs       # presets side by side
node tests/ui.mjs            # every screen
node tests/extras.mjs        # secrets, ghosts, photographs
```

Stack: Vite 8, TypeScript 7, three.js 0.187.0, postprocessing 6.39.6. Keep those two pinned together: three 0.188 is
outside the range postprocessing supports.
