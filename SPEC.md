# FEVER ROAD: spec

You drive one car down an endless road through a dream that never stops mutating.
Every 20-40 s of simulation time reality *flips*: world, physics, colours, music and car
turn into something absurd. Three verbs only: steer, boost, jump.

Original concept, all assets procedural. No downloads, no fonts, no samples, no models.

## The dream's own rules (theme glue)

- **Lucidity**: three eyes. A crash closes one. Close all three and *you wake up* (game over).
  Surviving a flip opens one again.
- **Fever**: a body temperature, 37.0 to 42.0 °C. Near misses, air time and smashes raise it; it is
  the score multiplier, and it feeds bloom, saturation and extra music layers.
  Reaching 42.0 starts **DELIRIUM**: eight seconds of smashing straight through everything.
- **Dream code**: a seed such as `VELVET-OTTER-42:3`. The suffix is the *dream depth* (how much of the
  flip pool is unlocked), so one code always replays the same dream for anyone, whatever they own.
- **Shards**: rare pickups and challenge rewards. They unlock flips (depth), cars and colour moods by
  themselves at thresholds. There is no shop and no menu to visit.

## Architecture

| Layer | Where | Rule |
| --- | --- | --- |
| Simulation | `src/sim` | Fixed 1/120 s step. Never reads the wall clock, the renderer or the visual RNG. |
| Flips | `src/flips/*.ts` | One module per flip, auto-registered. Drop in a file and it exists. |
| Modifiers | `src/flips/mods.ts` | Only physics, palette, camera or effects. Never road, sky or car. |
| World | `src/render/world.ts` | Everything one flip owns on the GPU. Built in slices, warmed up, disposed on exit. |
| Path | `src/render/path.ts` | The road is simulated straight and bent on the GPU by a texture of frames. |
| Post | `src/render/post.ts` | One merged EffectPass (warp, bloom, grade, rays, grain, vignette, tone map). |
| Audio | `src/audio` | Generative; lookahead scheduler; one master bus with a real clipper. |
| UI | `src/ui` | DOM overlay with its own stroke font. |

**Road space.** Gameplay happens on a straight strip: `s` metres along, `x` across, `y` up.
A 256-sample texture of positions and quaternions maps road space to the world, in the vertex shader
for everything drawn and in TypeScript for the camera. Loops, corkscrews, tubes and vertical drops are
therefore free for gameplay code, and scenery wraps forward on the GPU with no CPU cost.

**Determinism.** Two root RNG streams, `gameplay` and `visual`. Each flip gets a fork of the gameplay
stream by index, so nothing drawn can shift a spawn. Slow motion and hitstop scale how fast real time
feeds the accumulator; they never change a step.

**Flip = base + 0..2 modifiers.** The base owns road, sky and car.

**Transition.** At the flip the last frame of the old world is captured in HDR and torn away
(shatter, liquid wipe, portal zoom, colour bleed, and more) over the already warm new world.

## Definition of done

### Phase 1: the drive
- [x] Endless curved road, car, scenery and sky, all procedural.
- [x] Keyboard, gamepad (deadzone) and touch (`touch-action: none`), pause on blur, clamped dt.
- [x] Coyote time 100 ms, jump buffer 120 ms, inner crash box, outer near-miss box.
- [x] Body roll, nose pitch, suspension squash, FOV kick, sparks.
- [x] HalfFloat composer, `NoToneMapping`, one ToneMappingEffect last, one merged EffectPass.
- [x] F3 overlay, `?debug=1` hook, headless check with FPS, p95 and console errors.
- [x] High at 1080p: p95 < 18 ms, < 150 draw calls.

### Phase 2: flips
- [ ] Flip interface, FlipDirector, warm-up spread over frames, 4+ transitions, 8 flips.
- [ ] Calm mode and photosensitivity notice.
- [ ] No transition frame over 33 ms; same seed gives an identical event log.

### Phase 3: the game
- [ ] Score, fever, shards, mini-challenges, versioned save, title / pause / game-over menus.

### Phase 4: the flood
- [ ] Table of all flips and car forms below. 30+ flips, 10+ cars, modifiers stacked 0-2.
- [ ] Contact sheet; the 5 weakest or most alike redone.

### Phase 5: sound and memory
- [ ] Generative score per flip, engine, effects; pre-clipper peak < 1.0; no NaN.
- [ ] Codex with "???" and daily seed.

### Phase 6: polish
- [ ] Low / High / Ultra with first-launch test. Leak check within 2. README.

### Phase 7: free round
- [ ] Bosses, secrets, hidden modes, whatever is wildest.

