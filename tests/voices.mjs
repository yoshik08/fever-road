// What the voices are written on, over bright and dark dreams, and the false awakening: node tests/voices.mjs [dream ...] [--wake, only the awakening]
import { session, shot, sleep } from './harness.mjs';
import { sheet } from './sheet.mjs';

const only = process.argv.slice(2).filter((a) => a !== '--wake');
const SAY = [['', 'You have been driving for either four minutes or since birth.'], ['plain', 'Drink a bit of this. Just a bit.'], ['lull', 'He is asleep. He likes it here. Ask anybody.'], ['memory', 'We had the window open that night, and you said the road sounded like the sea.']];
const names = [];
const { errors } = await session(async (page) => {
  await page.evaluate(() => { const d = window.__FEVER_DEBUG__; d.immortal(true); d.autopilot(true); d.night(1, 0); });
  await sleep(1500);
  for (const id of process.argv.includes('--wake') ? [] : only.length ? only : ['ice', 'iris', 'lava']) {
    await page.evaluate((id) => window.__FEVER_DEBUG__.flip(id, [], { cut: true }), id);
    await sleep(5200);
    for (const [kind, text] of SAY) {
      await page.evaluate(([kind, text]) => { const c = document.querySelector('.hud .caption'); c.textContent = text; c.className = `caption on ${kind}`; }, [kind, text]);
      await sleep(380);
      const n = `voice-${id}-${kind || 'dream'}`;
      await page.screenshot({ path: `test-shots/${n}.jpg`, type: 'jpeg', quality: 92, clip: { x: 240, y: 560, width: 1120, height: 340 } });
      names.push({ file: n, label: `${id} ${kind || 'dream'}` });
    }
  }
  const woke = [];
  // Only endless dreams have false awakenings. The real way in: the next dream is marked, and the road ends early.
  await page.evaluate(() => window.__FEVER_DEBUG__.start('VOICES:3'));
  await sleep(1500);
  await page.evaluate(async () => {
    const d = window.__FEVER_DEBUG__;
    const i = d.sim.flip.plan.index + 1;
    d.sim.director.at(i).falseWake = true;
    d.sim.director.force(i, d.flipDef('globe'), [], 60);
    d.game.prepareNext();
    await d.until(() => d.game.next?.ready, 15000);
    d.sim.flip.plan = { ...d.sim.flip.plan, duration: d.sim.flip.t };
    await d.until(() => d.game.falseWake > 0, 5000);
  });
  for (const [i, wait] of [[0, 300], [1, 650], [2, 850], [3, 550], [4, 500], [5, 1050], [6, 400], [7, 900]]) {
    await sleep(wait);
    await shot(page, `falsewake-${i}`, 90);
    woke.push({ file: `falsewake-${i}`, label: `false awakening ${i}` });
  }
  if (names.length) await sheet('voices', 4, names, 560);
  await sheet('falsewake', 3, woke, 760);
}, { width: 1600, height: 900, limit: 100 });
console.log(errors.length ? errors.slice(0, 3).join('\n') : 'no errors');
