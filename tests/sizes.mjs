// Every menu at every size, and whether anything is cut off: node tests/sizes.mjs [720 | phone | ...]
import { session, shotDir, sleep } from './harness.mjs';
import { sheet } from './sheet.mjs';

const SIZES = { 720: [1280, 720], 800: [1280, 800], 768: [1366, 768], 1080: [1920, 1080], wide: [2560, 1080], '4k': [3840, 2160], small: [960, 600], phone: [844, 390] };
const only = process.argv.slice(2);
const PICTURED = ['720', 'phone', 'wide'];
let bad = 0;
const names = [];
await session(async (page) => {
  const run = (fn, a) => page.evaluate(fn, a);
  // Somebody in the middle of it: everything has something to show.
  await run(() => {
    const s = window.__FEVER_DEBUG__.game.save;
    s.nights = 2;
    s.shelf.push('duck', 'toaster', 'rocket', 'suitcase');
    for (const id of ['cereal', 'fort', 'suburb', 'piano', 'jelly', 'iris']) { s.memories.push(id); s.seen[id] = 2; }
    s.results = { 1: { score: 48213, rank: 'A', unders: 2, seconds: 380, windows: 5 }, 2: { score: 91234, rank: 'S', unders: 0, seconds: 420, windows: 6 } };
    window.__FEVER_DEBUG__.game.rest('title');
  });
  const click = (text) => run((text) => { const b = [...document.querySelectorAll('button')].find((b) => b.textContent.includes(text) && b.offsetParent); if (!b) throw new Error(`no button "${text}"`); b.click(); }, text);
  const WAYS = {
    title: [], nights: ['Five nights'], endless: ['Just dream'], code: ['Just dream', 'Dream code'], codex: ['Doors and dreams'], shelf: ['Doors and dreams', 'The shelf'],
    settings: ['Settings and controls'], controls: ['Settings and controls', 'every key'], about: ['Settings and controls', 'Small print'],
  };
  /** Anything to press or read that is cut off, by the window or by its own frame. */
  const cut = () => run(() => {
    const out = [];
    const layer = document.querySelector('.layer');
    for (const e of layer.querySelectorAll('button, p, b, h2, li, output, .head, a')) {
      const r = e.getBoundingClientRect();
      if (r.width === 0 || getComputedStyle(e).visibility === 'hidden') continue;
      if (r.left < -1 || r.right > innerWidth + 1) out.push(`${e.tagName} "${e.textContent.trim().slice(0, 24)}" leaves the side`);
      // Up and down may scroll, but only inside something that does.
      let box = e.parentElement;
      while (box && box !== layer && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
      const scrolls = box && box !== layer && box.scrollHeight > box.clientHeight + 1;
      if (!scrolls && (r.top < -1 || r.bottom > innerHeight + 1)) out.push(`${e.tagName} "${e.textContent.trim().slice(0, 24)}" is off the screen`);
    }
    const card = layer.querySelector('.card, .wide, .result');
    const over = card ? card.scrollHeight - card.clientHeight : 0;
    return { out: [...new Set(out)], over };
  });
  for (const [name, [w, h]] of Object.entries(SIZES)) {
    if (only.length && !only.includes(name)) continue;
    await page.setViewportSize({ width: w, height: h });
    const lines = [];
    const visit = async (screen) => {
      await sleep(130);
      const { out, over } = await cut();
      if (out.length) { bad++; lines.push(`${screen}: ${out.slice(0, 3).join('; ')}${out.length > 3 ? ` and ${out.length - 3} more` : ''}`); }
      else if (over > 2 && !['codex', 'controls'].includes(screen)) lines.push(`${screen} scrolls by ${over} px`);
      if (PICTURED.includes(name) || only.length) { const f = `size-${name}-${screen}`; await page.screenshot({ path: `${shotDir}${f}.jpg`, type: 'jpeg', quality: 82 }); names.push({ file: f, label: `${name} ${screen}`, group: name }); }
    };
    for (const [screen, way] of Object.entries(WAYS)) {
      await run(() => { const g = window.__FEVER_DEBUG__.game; if (g.phase !== 'title') g.rest('title'); });
      for (let i = 0; i < 5 && (await run(() => document.body.dataset.screen)) !== 'title'; i++) { await page.keyboard.press('Escape'); await sleep(60); }
      for (const b of way) await click(b);
      await visit(screen);
    }
    await run(() => { const d = window.__FEVER_DEBUG__; d.immortal(true); d.autopilot(true); d.night(2, 1); });
    await sleep(900);
    await run(() => window.__FEVER_DEBUG__.game.pause(true));
    await visit('pause');
    await run(() => window.__FEVER_DEBUG__.game.pause(false));
    console.log(`${lines.some((l) => !l.includes('scrolls')) ? 'FAIL' : 'ok  '} ${name} (${w}x${h})${lines.length ? `\n       ${lines.join('\n       ')}` : ''}`);
  }
}, { limit: 110 });
for (const g of new Set(names.map((n) => n.group))) await sheet(`sizes-${g}`, g === 'wide' ? 2 : 3, names.filter((n) => n.group === g), g === 'wide' ? 900 : 640);
process.exitCode ||= bad ? 1 : 0;
