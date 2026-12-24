# FEVER ROAD: spec

You drive one car down a road through a dream that never stops mutating. Every 20-40 s of simulation time reality *flips*: world, physics,
colours, music and car turn into something absurd. Three verbs, steer, boost, jump, and a fourth one, slip, that has to be won.
The story is five finite nights (`src/nights.ts`); the endless dream lives beside it.

Original concept, all assets procedural. No downloads, no fonts, no samples, no models.

## The dream's own rules (theme glue)

- **Lucidity**: three eyes. A crash closes one. Close all three and the Lull pulls you under: in a story night the same dream
  starts again at once, an endless dream ends.
  Surviving a flip opens one again.
- **Fever**: a body temperature, 37.0 to 42.0 °C. Near misses, air time and smashes raise it; it is
  the score multiplier, and it feeds bloom, saturation and extra music layers.
  Reaching 42.0 starts **DELIRIUM**: eight seconds of smashing straight through everything.
- **Dream code**: a seed such as `VELVET-OTTER-42:3`. The suffix is the *dream depth* (how much of the
  flip pool is unlocked), so one code always replays the same dream for anyone, whatever they own.
- **Shards**: rare pickups and challenge rewards. They unlock flips (depth), cars and colour moods by
  themselves at thresholds. There is no shop and no menu to visit.

## What it is about

Robin drove all night, ill, to the sister he had not spoken to for a year, and collapsed on her doorstep. For five nights he has been driving in her
spare bed. Wren sits beside it and tells him everything she remembers, and the fever turns each story into a dream. **The Lull**, a porcelain mask with
doll's hands, holds him there by five strings and changes the dream whenever he comes close to waking. All text is in `src/story.ts`.

- A **night** is a route of six dreams and a boss. `campaign.ts` builds a run from any stop, `FlipDirector` takes the route. A stop keeps its seed.
- Checkpoint at every dream. `Sim.again()` restarts the current one from a snapshot taken at its start; doors stay open.
- Each boss cuts a string and gives a power: slip, light magnet and directions, shout, fourth eye. Powers also work in endless dreams.
- Every regular dream has one **door** (`memory` in the code), offered twice per visit. Every two open in a night take one hit off its boss, down to two.
- **Behind the doors** (`src/doors.ts` has the text and, at the top, the whole plot; `scenes/doors.ts` stages it, `scenes/doorsets.ts` builds the three
  sets). Thirty chapters of 7 to 14 s, one per story dream. `doorFilm(chapters, open)` makes a film of any of them. A chapter whose door is shut is told by
  the Lull: same scene, cold grade, dolls on strings and in jerks, and a text that is not true. `Film.marks` lets a key jump to the next door.
  Watched from the night result, from the title (everything up to the last open door) and one by one from the collection. The fifth night plays before the
  road home, and with all thirty open `KNOCK` follows the finale.
- **Films** (`src/scenes`) are pure functions of time on sets with their own lamps. The bedroom set is also the background of all menus.
- After night 5: last string, the doors, `flips/morning.ts`, `scenes/finale.ts`, credits.

**Lesson** (`src/sim/lesson.ts`): steer, jump, boost, near miss, ramp, eyes, fever, door. Each step repeats until it
works, nothing hurts, and the text names the player's own keys.

**Boost** has no fuel. Holding pulls the car towards `cruise * phys.boost`, every press is a `kick` of 5 m/s, and lights, rings and near misses `shove()`.
All of it fades from 55 m/s above cruise.

**The HUD** is a small 3D scene of its own (`render/toys.ts`, lettering in `render/letters.ts`): toys on strings, drawn at most 75 times a second into an
8-bit target with MSAA and laid over the finished frame, after pictures have been taken. `ui/hud.ts` only feeds `ToyState` and does the talking.

**Tricks on the eye** (`flips/illusions.ts`): form constants as stripes and hexagons on the visual cortex, drawn in (log r, angle) after Bressloff, Cowan
and others (2001); drift discs with the brightness order of Kitaoka and Ashida (2003); a stereogram with s = P (1 - mu z) / (1 - mu z / 2) after Thimbleby,
Inglis and Witten (1994). The warp pass uses the form constants for the fever (`Post.trip`). Strong stripes are weakened with distance and in calm mode.

**Driving.** Steering has two stages (wheel, then car), so a 100 ms tap moves 1.2 m and holding on crosses 8 m in half a second.
Ramps and trampolines are guided flights (`Ride`): the arc is fixed by the gravity of the dream, rings sit exactly on it, and
hands off the wheel the car settles onto their line.

## Architecture

| Layer | Where | Rule |
| --- | --- | --- |
| Simulation | `src/sim` | Fixed 1/120 s step. Never reads the wall clock, the renderer or the visual RNG. |
| Flips | `src/flips/*.ts` | One module per flip, auto-registered. Drop in a file and it exists. |
| Modifiers | `src/flips/mods.ts` | Only physics, palette, camera or effects. Never road, sky or car. |
| World | `src/render/world.ts` | Everything one flip owns on the GPU. Built in slices, warmed up, disposed on exit. |
| Path | `src/render/path.ts` | The road is simulated straight and bent on the GPU by a texture of frames. |
| Post | `src/render/post.ts` | Glow and rays small (`glow.ts`), one pass for bending, colour and film, then the lens at screen resolution (`lens.ts`): edges, sharpness, grain. No blur of any kind, on purpose. |
| Light | `src/render/shade.ts`, `mirror.ts` | Shadows of the sun and the image in the road: the same meshes and shaders drawn again. `palette.shade`, `road.mirror`, `cast` on props switch them off. |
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
(slice, mask, rip, drift, collapse, shatter; bleed in calm mode) over the already warm new world. The Lull itself is drawn into some
of them from a small stage of its own (`render/phantom.ts`). Picture, sound and camera share one moment of impact (`HIT`).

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
- [x] Flip interface, FlipDirector, warm-up spread over frames, 4+ transitions, 8 flips.
- [x] Calm mode and photosensitivity notice.
- [x] No transition frame over 33 ms; same seed gives an identical event log.

### Phase 3: the game
- [x] Score, fever, shards, mini-challenges, versioned save, title / pause / game-over menus.

### Phase 4: the flood
- [x] Table of all flips and car forms below. 30+ flips, 10+ cars, modifiers stacked 0-2.
- [x] Contact sheet; the 5 weakest or most alike redone.

### Phase 5: sound and memory
- [x] Generative score per flip, engine, effects; pre-clipper peak < 1.0; no NaN.
- [x] Codex with "???" and daily seed.

### Phase 6: polish
- [x] Low / High / Ultra with first-launch test. Leak check within 2. README.

### Phase 7: free round
- [x] Bosses, secrets, hidden modes, whatever is wildest.

## The flips

| # | Flip | Kind | Driving twist | Geometry or shader of its own | Colour mood | Silhouette | Car |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | **Falling Asleep** (`home`) | home | The one place that never changes. Enjoy it while it lasts. | quilted bed-landscape terrain, pillow mountains, bowing lamps | violet night, orange lamps | curved street lamps, sleeping moon | dreamer |
| 1 | **Medusa Drift** (`jelly`) | normal | Weak gravity, no railings. Jellyfish on the road are trampolines; hold jump to drift. | jellyfish lathes with swimming tentacles, spiral-galaxy sky, looping ribbon | violet, cyan, magenta | bells and trailing threads | rocket |
| 2 | **The Chrome Stare** (`iris`) | normal | The eye drags you towards whatever it looks at. When it blinks, you are free. | raymarched-looking eye sky, chrome dunes, mirrored obelisks | white, chrome, ember iris | one enormous iris | toaster |
| 3 | **Gravity Slip** (`canyon`) | normal | Drive all the way round the walls. Down moves, and drags you with it. Follow the bright seam for speed. | closed tube with windows, orbiting ring gates, neon city | indigo, cyan, hot pink | rings within rings | dreamer |
| 4 | **Nocturne in Asphalt** (`piano`) | normal | Every lane is a key. Each new note you drive over is worth points, so weave a melody between the hammers. | keyboard road shader, metronomes, hammers, staff-line sky | burgundy, ivory, gold | swinging metronomes | piano |
| 5 | **Breakfast at Terminal Velocity** (`cereal`) | normal | You are three centimetres long. The milk has swell: take off from the crests and beware of the spoon. | rolling milk, torus loops, spoons, kitchen-window sky | peach milk, cobalt, primaries | loops and spoon bowls | duck |
| 6 | **The Drowned District** (`drowned`) | normal | You can swim: every tap of jump is a stroke. Currents push sideways, whales pass overhead. | flooded tower blocks, swaying kelp, animated whales, caustics | teal, green, lamp amber | whales over towers | angler |
| 7 | **Candle Continent** (`wax`) | normal | The road is melting from its edges inwards. Wade into the bright wax and it drags you down. | dripping terrain, leaning candles, melting sun, melt warp | crimson, cream, orange | bent candles | teapot |
| 8 | **Paper Weather** (`origami`) | normal | The world unfolds only as you arrive. Your plane glides for as long as you hold jump. | flat-shaded folding land, trees that stand up, cranes, pleated road | indigo road, paper pastels | paper cones and cranes | paper |
| 9 | **Dunes of Unhour** (`clocks`) | normal | Time thickens beside every giant clock. Use the slow seconds to thread what comes next. | dunes, half-buried clocks with reversed hands, hourglasses | sand gold, teal | clock faces in sand | bed |
| 10 | **It Rains Upwards** (`storm`) | normal | Lightning strikes ahead and freezes into bridges. Cross the gaps on them before you fall into the rain. | sea far below, umbrellas, cloud pillars, frozen-lightning bridge shader | navy, white, yellow | umbrellas, forked bolts | umbrella |
| 11 | **Aisle Infinity** (`market`) | normal | Your trolley has one bad wheel. It pulls to a side, then changes its mind. | bending shelves with procedural goods, signs, ceiling grid sky | mint, white, primaries | two endless shelves | cart |
| 12 | **The Living Room, Continued** (`parlour`) | normal | Carpet builds static. When your socks crackle, jump: the spark clears the road ahead. | woven rug shader, lamp forest, armchairs, damask wallpaper sky | oxblood, brass, sage | standard lamps | sofa |
| 13 | **Department of Elsewhere** (`office`) | normal | Stamps fall in triplicate. The red circle on the floor is where the next one lands. | cubicles, cabinet towers, paper storm, stamps | carpet green, putty | filing towers | chair |
| 14 | **Open Wide** (`molar`) | normal | A bite runs down the jaw towards you. Be in the gaps between teeth when it arrives. | teeth lofts, biting jaw rows, throat tunnel | raspberry, ivory | rows of teeth | skate |
| 15 | **Inside Joke** (`pulse`) | normal | You are on an X-ray. Every heartbeat shoves you forward and sends a swell down the vessel: leave its crest to fly. | X-ray tube: rib, spine and nerve shader, film-rim props, beating heart | black, bone blue, ember | ribs on film | pill |
| 16 | **Nan Dimension** (`knit`) | normal | The scarf is unravelling from both edges. It gets narrower the longer you drive on it. | stitch shader on road and sky, yarn planets, needles, loose threads | nordic red, green, navy, cream | yarn balls, needles | slipper |
| 17 | **Tilt** (`pinball`) | normal | Nothing hurts here. Everything flings. Bounce off as much as you can. | playfield inserts shader, pop bumpers, wire ramps, segment-digit backglass | royal blue, red, yellow | mushroom bumpers | ball |
| 18 | **The Overdue Library** (`library`) | normal | The page tells you which way to go. Read it: the walls only pop up when it is nearly too late. | printed-page road, leaning shelf canyon, flying books, pop-up walls | parchment, oak, leather | book canyon | pen |
| 19 | **Spore Cathedral** (`fungus`) | normal | Mushrooms are trampolines, one after another. A clean chain of bounces never touches the moss. | spotted caps with glowing gills, mycelium shader | bottle green, amber, coral | giant mushrooms | nautilus |
| 20 | **Cul-de-sac Forever** (`suburb`) | normal | The street curls up into a ring, so the road ahead hangs overhead. Sprinklers throw you across lawns. | ring world, repeated houses, flamingos, sprinklers | lawn green, sky blue, brick | street curling overhead | mower |
| 21 | **Low Memory** (`voxel`) | normal | You only exist in whole numbers. The car snaps between five lanes; tap to move one over. | 1100-column bar-chart land, sprite enemies, pixel post | candy violet, blue, lime | cubes | voxel |
| 22 | **Unfinished Painting** (`ink`) | normal | The road is being painted a moment before you reach it. You see only as far as the brush. | brush-stroke road drawn ahead, ink pines and rocks, paper sky | paper white, ink black, vermilion | brush strokes, red sun | pen |
| 23 | **Borrowed Altitude** (`balloons`) | normal | Planks hang from balloons with sky between them. Hold jump to hang in the air; updraughts lift you. | gored balloons, rope bridge planks, cloud islands | cobalt, white, saturated gores | balloons | umbrella |
| 24 | **God's Wristwatch** (`gears`) | normal | The road is three conveyor belts. Left races, right crawls, and the cross-belts shove you sideways. | extruded gears, pistons, belt shader | brass, petrol teal | toothed wheels | windup |
| 25 | **The Lake Remembers** (`ice`) | normal | Almost no grip. Sliding sideways makes you faster, so drift on purpose. | cracked ice with something under it, spires, aurora curtains, lanterns | ice blue, aurora green, magenta | spires and curtains | sled |
| 26 | **Standing Ovation** (`theatre`) | normal | Stay in the spotlight. Applause pays by the second and warms your fever; the dark pays nothing. | 720 clapping gloves, tiers, spotlight floor, curtain sky | velvet red, gold | raised hands | moth |
| 27 | **Groovy Convection** (`lava`) | normal | Blobs swell under the road and roll towards you as moving hills. Hit one flat out and you fly. | supergraphic road, lava lamps with in-shader blobs, metaball sky | orange, magenta, purple | lava lamps | sofa |
| 28 | **Power Cut** (`powercut`) | normal | Only your headlights are real. Boost to burn them brighter; the eyes close when the light finds them. | headlight-lit world, blinking eyes, fingered trees | black, warm beam | pairs of eyes | telly |
| 29 | **The Long Fall** (`fall`) | normal | The road is the front of a skyscraper and you are falling down it. Faster and faster. Push off to float. | vertical facade road, neon towers, falling chairs, laundry | midnight, neon cyan, amber | towers seen end-on | anvil |
| 30 | **Train of Thought** (`train`) | normal | You are on the roof. Every carriage ends in a gap, at a steady rhythm: hop, hop, hop. | bending carriages, couplings, telegraph poles, cacti, thought clouds | sunset orange, plum | train to the horizon | suitcase |
| 31 | **Motherboard Savannah** (`circuit`) | normal | One half of the board is live at a time. Drive on the live copper: it is faster, and it pays. | copper trace shader, capacitor giraffes, chip plateaus, resistor trees | sunset gold, black board | component animals | windup |
| 32 | **Choir of Stone** (`choir`) | normal | Each head sings a ring of sound down the road. Jump the ring, or sing along by landing on the beat. | singing stone heads, carved paving, rolling sound rings | dawn blue, stone, amber | tall faces | gramophone |
| 33 | **Surfing the Afternoon** (`tide`) | normal | You ride the face of a wave of sunlight. It always slides you down; the higher you hold, the faster you go. | sloped wave face, curling lip overhead, drifting cups and boats | molten gold to violet | a barrel wave | board |
| 34 | **Egg Situation** (`hen`) | normal | Hens the size of churches lay eggs downhill at you. Boost through a cracked one: the yolk is slippery but fast. | pecking hens, ploughed hills, fried-egg sun | straw, turquoise, yolk | hens the size of barns | egg |
| 35 | **Channel Zero** (`channel`) | normal | Every four seconds the channel changes and everything far ahead swaps sides. Watch the countdown bars. | walls of televisions with live programmes, swapping road patterns | black, test-card colours | stacked sets | telly |
| 36 | **Souvenir** (`globe`) | normal | You are inside a snow globe and someone keeps shaking it. When the bell rings, everything leaves the ground. | toy town that hops, shaken flakes, faces beyond the glass | brick, snow, fir green | crooked houses | sled |
| 37 | **Event Horizon, No Parking** (`horizon`) | normal | The hole hauls you to its side, harder each time it swallows. Rings of light above are your only shortcut. | ray-bent black hole with accretion disc, debris, grid road | black, ember, violet | a ring of light | dreamer |
| 1.5 | **Fort Blanket** (`fort`) | normal | The floor is lava. Bounce from cushion to cushion, every second in the air pays. | sheet tents, shadow puppets, fairy lights | lamp orange, quilt colours | a tent ridge | slipper |
| 4.5 | **The Last Ride** (`fair`) | normal | A roller coaster: slow to the top, very fast down. | big wheels, tents, running horses, coaster track | plum night, bulbs | big wheels | ball |
| 6.5 | **Please Do Not Feed the Exhibits** (`bones`) | normal | A skeleton chases you. Dawdle and she bites, boost keeps her off. | animated skeleton, glass roof, paintings that look | moonlit marble, amber | columns, ribs | cart |
| 7.2 | **Nothing Is Moving** (`opart`) | normal | Wheels that seem to turn and do not, hills that are flat. Only red is real. | drift discs, Riley, Vasarely and Ouchi terrain, cafe wall kerbs | violet, orange, cream | printed wheels | pill |
| 8.2 | **Behind Your Eyelids** (`eyelids`) | normal | Tunnel, spiral, honeycomb, cobweb. The spiral takes the road with it. | form constants from the cortical map, lashes overhead | black, magenta, acid green | sparks | nautilus |
| 9.2 | **Still Loading** (`loading`) | normal | The world is as sharp as the car is fast. | dithered pixel sky and land, missing textures that turn into palms | holiday brochure in few colours | a loading bar | telly |
| 10.2 | **Look Through It** (`magiceye`) | normal | Something is hidden in the sky: look through it. | a real stereogram, posters, a shopping centre in 1993 | pastel, teal, dots | palms in pots | board |
| 7.5 | **Ceiling, With Stars** (`stars`) | normal | Every tenth light in a row draws a line worth a wish. | walking constellations, planets on strings | deep blue, glow green | animals of dots | moth |
| 8.5 | **The Year Turns Over** (`lantern`) | normal | Stay under the dragon: points and speed. | a dragon of ninety pieces, fireworks, lanterns | plum, red, gold | the dragon | gramophone |
| 9.5 | **Wind, With Strings Attached** (`kites`) | normal | Gusts push with the leaves. Hold jump and sail. | giant kites, wind in the grass, leaf storm | autumn gold, sky blue | kites | paper |
| 104 | **The Lull** (`bosslull`) | story boss | Drive through lit windows to hit it, jump strings, dodge fists. | the mask, its hands, a quilt showing through the veil | black, violet, window gold | a face in the dark | dreamer |
| 38 | **The Alarm Clock** (`bossalarm`) | boss | It rings: jump the rings. Hit the red snooze buttons to shut it up, five times. | animated clock with a face, stacks of minutes | purple, red, amber | angry clock | bed |
| 39 | **The Moon Wants It Back** (`bossmoon`) | boss | The moon is eating the road. Jump the bites, and use the trampolines to headbutt it four times. | displaced moon with a working mouth, eaten road slabs | ultramarine, bone | a face in the sky | rocket |
| 40 | **The Final Exam** (`bossexam`) | boss | There are no right answers, only confident ones. Drive through any answer while boosting, five times. | swivelling teacher, answer arches, desks, chalk sky | blackboard green, chalk | teacher at a desk | chair |
| 41 | **Sheep, Uncounted** (`bosssheep`) | boss | Bump sheep. Each one counts, and every five of them shrinks the big one. Hurdles still have to be jumped. | woolly sheep in three sizes, fences, hopping clouds | lavender, meadow | one very large sheep | slipper |
| 42 | **Monday** (`commute`) | secret | Nothing is wrong here. Nothing has ever been wrong here. Please do not boost. | plain dual carriageway that slowly comes apart | grey | street lights | dreamer |
| 43 | **You Were Not Meant To See This** (`backstage`) | secret | The dream before anyone decorated it. Obstacles are only as solid as their labels. | blueprint sky, plywood flats with labels, hazard-striped boxes | blueprint blue, yellow | propped flats | suitcase |

## Car forms

| Form | Voice | In its own words |
| --- | --- | --- |
| **The Dreamer** (`dreamer`) | motor | You have never owned this car. You know where the dent is. |
| **Shopping Trolley** (`cart`) | cart | One wheel has opinions. |
| **The Sofa** (`sofa`) | purr | Top speed: nap. |
| **Rubber Duck** (`duck`) | squeak | Unsinkable. Unthinkable. |
| **Rocket** (`rocket`) | jet | It is, in fact, rocket science. |
| **Capsule** (`pill`) | hum | Take one. Then the road takes you. |
| **Office Chair** (`chair`) | cart | Ergonomic until the first corner. |
| **Paper Plane** (`paper`) | paper | Folded from a letter you never sent. |
| **Clawfoot Tub** (`tub`) | bubble | Bubbles are load-bearing. |
| **Pinball** (`ball`) | hum | You are not driving. You are being played. |
| **Anglerfish** (`angler`) | bubble | The headlight is also the bait. |
| **Baby Grand** (`piano`) | organ | Well-tempered. The road is not. |
| **Toaster** (`toaster`) | hum | Setting: nine. |
| **The Bed** (`bed`) | purr | You never actually left it. |
| **Walking Teapot** (`teapot`) | clockwork | Short, stout, and doing two hundred. |
| **Low-Res Racer** (`voxel`) | organ | Rendered in the past tense. |
| **Lost Slipper** (`slipper`) | purr | The other one is ahead of you. Always. |
| **Moth** (`moth`) | paper | It only wants to be near the light. |
| **Snail, Turbocharged** (`nautilus`) | jet | Home is where the boost is. |
| **Umbrella** (`umbrella`) | paper | Also works the other way up. |
| **Ride-On Mower** (`mower`) | motor | The neighbours have started a petition. |
| **Fountain Pen** (`pen`) | paper | Mightier than the guard rail. |
| **Wind-Up Beetle** (`windup`) | clockwork | Fully wound. Emotionally too. |
| **Night Sled** (`sled`) | purr | Pulled by something polite. |
| **Roller Skate** (`skate`) | cart | Size forty-four hundred. |
| **Anvil** (`anvil`) | hum | Aerodynamics: declined. |
| **Unclaimed Suitcase** (`suitcase`) | cart | Contents: unknown. Ticking: yes. |
| **Gramophone** (`gramophone`) | organ | Drives in the key of the road. |
| **Surfboard, Occupied** (`board`) | bubble | The dog has better balance than you. |
| **Eggcup** (`egg`) | squeak | Came first. |
| **Portable Telly** (`telly`) | hum | You are on every channel. |

## Modifiers

| Modifier | Kind | Line |
| --- | --- | --- |
| **Moon Rules** (`moon`) | physics | gravity took the night off |
| **Leaden** (`lead`) | physics | everything weighs more here |
| **Buttered** (`butter`) | physics | steering is now a request |
| **Rubberised** (`rubber`) | physics | what lands must leave |
| **Running Late** (`late`) | physics | you were expected yesterday |
| **Extra Jumps** (`wings`) | physics | two more where that came from |
| **Side Wind** (`gale`) | physics | someone left the window open |
| **Developed Wrong** (`negative`) | palette | the film was in backwards |
| **Heat Vision** (`thermal`) | palette | you can see who is lying |
| **Noir** (`noir`) | palette | it was that kind of night |
| **Cheap Print** (`riso`) | palette | three inks, no refunds |
| **Upside Down** (`flipped`) | camera | the blood goes to your head |
| **Seasick** (`roll`) | camera | the horizon has let go |
| **Out of Body** (`crow`) | camera | you, from slightly above you |
| **Ant Lens** (`bumper`) | camera | very close, very fast |
| **Deja Vu** (`echo`) | effects | this has happened before |
| **Kaleidoscope** (`kaleido`) | effects | too much of everything |
| **Inked** (`comic`) | effects | someone is drawing you |
| **Late Night Tape** (`tape`) | effects | recorded over a wedding |
| **Mirrored Edges** (`mirror`) | effects | the sides agree with each other |
| **Shrunk** (`tiny`) | effects | you feel smaller than usual |
| **Overgrown** (`vast`) | effects | you had a big dinner |
