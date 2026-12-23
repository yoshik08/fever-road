// Contact sheet from existing shots: node tests/sheet.mjs out cols name1 name2 ...
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { shotDir } from './harness.mjs';

export async function sheet(out, cols, items, cell = 640, quality = 86) {
  const { chromium } = await import('playwright');
  const b = await chromium.launch({ headless: true, channel: 'chromium' });
  try {
    const page = await b.newPage();
    const list = items
      .map((i) => (typeof i === 'string' ? { file: i, label: i } : i))
      .filter((i) => existsSync(`${shotDir}${i.file}.jpg`))
      .map((i) => ({ label: i.label, src: `data:image/jpeg;base64,${readFileSync(`${shotDir}${i.file}.jpg`).toString('base64')}` }));
    const data = await page.evaluate(
      async ({ list, cols, cell, quality }) => {
        const imgs = await Promise.all(list.map(async (l) => { const im = new Image(); im.src = l.src; await im.decode(); return im; }));
        const h = Math.round((cell * imgs[0].height) / imgs[0].width);
        const c = document.createElement('canvas');
        c.width = cols * cell;
        c.height = Math.ceil(imgs.length / cols) * h;
        const x = c.getContext('2d');
        imgs.forEach((im, i) => {
          const px = (i % cols) * cell;
          const py = Math.floor(i / cols) * h;
          x.drawImage(im, px, py, cell, h);
          x.font = '600 15px system-ui';
          const w = x.measureText(list[i].label).width;
          x.fillStyle = '#000c';
          x.fillRect(px, py, w + 14, 22);
          x.fillStyle = '#fff';
          x.fillText(list[i].label, px + 7, py + 16);
        });
        return c.toDataURL('image/jpeg', quality / 100);
      },
      { list, cols, cell, quality },
    );
    writeFileSync(`${shotDir}${out}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
  } finally {
    await b.close();
  }
}

if (process.argv[1]?.endsWith('sheet.mjs')) {
  const [, , out, cols, ...names] = process.argv;
  await sheet(out, Number(cols), names);
}
