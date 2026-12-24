// Parts of pictures, enlarged without smoothing: node tests/crop.mjs <out> <zoom> file:x,y,w,h ... (files from test-shots, without .jpg)
import { readFileSync, writeFileSync } from 'node:fs';
import { shotDir } from './harness.mjs';

const [out, zoom, ...parts] = process.argv.slice(2);
const { chromium } = await import('playwright');
const b = await chromium.launch({ headless: true, channel: 'chromium' });
try {
  const page = await b.newPage();
  const list = parts.map((p) => {
    const [file, at] = p.split(':');
    return { file, at: at.split(',').map(Number), src: `data:image/jpeg;base64,${readFileSync(`${shotDir}${file}.jpg`).toString('base64')}` };
  });
  const data = await page.evaluate(async ({ list, zoom }) => {
    const imgs = await Promise.all(list.map(async (l) => { const im = new Image(); im.src = l.src; await im.decode(); return im; }));
    const cols = Math.min(list.length, 3);
    const [w, h] = [Math.max(...list.map((l) => l.at[2])) * zoom + 4, Math.max(...list.map((l) => l.at[3])) * zoom + 4];
    const c = Object.assign(document.createElement('canvas'), { width: cols * w, height: Math.ceil(list.length / cols) * h });
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    list.forEach((l, i) => {
      const [px, py] = [(i % cols) * w, Math.floor(i / cols) * h];
      x.drawImage(imgs[i], ...l.at, px, py, l.at[2] * zoom, l.at[3] * zoom);
      x.font = '600 14px system-ui';
      x.fillStyle = '#000c';
      x.fillRect(px, py, x.measureText(l.file).width + 10, 20);
      x.fillStyle = '#fff';
      x.fillText(l.file, px + 5, py + 15);
    });
    return c.toDataURL('image/jpeg', 0.92);
  }, { list, zoom: Number(zoom) });
  writeFileSync(`${shotDir}${out}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
} finally {
  await b.close();
}
