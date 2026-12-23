# FEVER ROAD

![The Lull holds Robin by his strings, and Wren reads to him](press/cover.jpg)

You have been asleep for five nights, and something would like to keep it that way. It holds you by five strings. Every night is a road
through six dreams with somebody waiting at the end. Win, and a string is cut and a part of you wakes up: hands, ears, voice, eyes.

Somewhere in every dream there is a door. Drive straight through it: behind it is something you have locked away, and whoever waits at the end gets weaker.
After the fifth night there is only the road home. There is also an endless dream, for when you just want to drive.

Everything is made at runtime: geometry, textures, skies, lettering, music. There are no asset files.

## Play

```
npm install
npm run build
npm run preview      # then open the address it prints
```

`npm run dev` starts a development server instead. Neither opens a browser by itself.

The first "Fall asleep" plays the opening (press twice to skip) and then a lesson: eight small things, one at a time, in your own keys.
Enter skips it. Settings brings both back.

| | Keyboard and mouse | Gamepad | Phone or tablet |
| --- | --- | --- | --- |
| Steer | Arrows or A D | Left stick, d-pad | Lean it like a steering wheel |
| Boost | Shift, right click or Down | Right trigger | Right thumb: hold it, or hammer it |
| Jump | Space, Up or left click | A | Left thumb |
| Slip, after the first night | E, Ctrl or middle click | X | Flick sideways |
| This dream again, or a new endless one | R | Y | |
| Pause | Esc or P | Menu | The two bars at the top |

On a phone, however you hold it at the start is straight ahead. Whoever would rather not lean it steers with the thumbs, under Settings, Phone.

**All of it can be changed** under Settings, Controls: three keys or mouse buttons and one gamepad button for each action,
all of them working at the same time. A key that is already in use moves over and the screen says so. Settings also has
three kinds of steering, soft, normal and sharp.

Also: T drives the same dream again after waking, F9 takes a photograph, F3 shows the debug overlay.

## How it works on you

- **Five nights**, each with a checkpoint at every dream. Finished nights can be driven again for a better rank, S to D.
- **Doors**: one per dream, under a tall golden light, open for good the moment you go through. Every two of a night take a hit off its boss.
  After the night you see what was behind them, tonight's or from the first one on. A door you missed is told by somebody else, and he lies.
- **Eyes**: some dreams play tricks on them, and above 38.7 degrees all of them do. One hides a picture in its sky that you only see by looking through it.
- **Chains**: near misses, rings, smashes and slips add up in a pot that grows with every link. It is paid out when the chain ends by itself.
  A crash takes it. Lights keep it alive.
- **Slip** takes you sideways straight through things. Two charges, near misses bring them back faster.
- **Ramps** carry the car through their rings by themselves. Steering in the air still works.
- **Boost** has no fuel. Hold it for a steady push, or hammer it: every press is a kick, and they add up. Lights and rings push as well.
- **Momentum**: clean driving slowly makes the car faster, near misses more so, a crash costs most of it. Speed from a boost
  or a hill fades slowly. Fast corners push the car outwards.
- **Three eyes** are your lucidity. A crash closes one, surviving a flip opens one, and so do 14 seconds of clean driving. Close all three and you are pulled under: back to the start of the dream in a story night, out of it in an endless one.
- **Fever** runs from 37 to 42 degrees and multiplies your score. Near misses, air time and lights raise it.
  At 42 you are delirious: for eight seconds you go straight through everything.
- **Shards** unlock flips, cars and colour moods by themselves. There is no shop.
- **Dream codes** such as `VELVET-OTTER-42:3` replay the same dream on any machine. The number is how deep the
  dream goes, that is, how many flips it may use.
- **Tonight's dream** is one road a day, the same for everyone. Your best drive haunts it as a ghost.
- The title screen can hear you typing.
- **The shelf** in the bedroom fills up with sixteen things that Wren finds about the house while you sleep. Each stands for something you did.

## What it needs

Chrome or Edge on a computer with a graphics card is what it is made for. Firefox draws the same picture but stutters while it builds each new dream, and says so before the first
drive. Without a graphics card the picture gets coarser by itself. Nothing is sent anywhere: the build for players carries a policy that makes the browser refuse every connection.

## Publish

```
npm run build:web            # makes dist-web and fever-road-web.zip, index.html at the top
```

That is the version for players: no debug handle, no overlay, licences included. Company name, contact and links go into `src/company.ts`; empty ones stay hidden.
Pictures and text for the page are in `press/`.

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
npm run check                # everything below that can pass or fail, about four minutes
npm run leak                 # 20 flips and back, memory within 2
npm run shots                # one picture per flip, contact sheet, transition bursts
node tests/jank.mjs [ids]    # slow frames in transitions, with their cause
node tests/calm.mjs          # flash meter for calm mode
node tests/fair.mjs          # crash rates per flip, simulated
node tests/ride.mjs          # every ramp in every dream, steering and momentum, in numbers
node tests/story.mjs [part]  # lesson, controls, doors and the way home, played through
node tests/human.mjs         # how far three clumsy driver models get in a night
node tests/moments.mjs       # frame times around the one-off moments
node tests/pace.mjs [night]  # all five nights, driven by three clumsy models
node tests/film.mjs <film> 3,8  # stills from an animated scene
node tests/cuts.mjs [mode]   # the changes between dreams, held still
node tests/first.mjs --shots # first launch, played through
node tests/quality.mjs       # presets side by side
node tests/ui.mjs            # every screen
node tests/extras.mjs        # secrets, ghosts, photographs
node tests/shell.mjs [--web] # quick hands, blocked storage, no graphics, privacy, forgetting everything
node tests/sizes.mjs         # every menu at eight window sizes, and whether anything is cut off
node tests/phone.mjs         # leaning, thumbs and the question of an iPhone, with a simulated sensor
node tests/browsers.mjs      # the first minutes in Firefox and in Safari's engine
node tests/boot.mjs          # what a new player waits for
node tests/wake.mjs          # mornings that are not one
node tests/shelf.mjs         # the sixteen things, each earned the way it says
node tests/press.mjs         # cover and pictures for the page
```

Stack: Vite 8, TypeScript 7, three.js 0.187.0, postprocessing 6.39.6. Keep those two pinned together: three 0.188 is
outside the range postprocessing supports.
