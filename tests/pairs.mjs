// Two galleries next to each other: node tests/pairs.mjs <tag before> <tag after> [--cell=640] dream dream ... (pictures from tests/gallery.mjs)
import { sheet } from './sheet.mjs';

const args = process.argv.slice(2);
const cell = Number(args.find((a) => a.startsWith('--cell='))?.slice(7) ?? 640);
const [a, b, ...ids] = args.filter((x) => !x.startsWith('--'));
for (let i = 0; i < ids.length; i += 6) {
  await sheet(`pair-${b}-${i / 6 + 1}`, 4, ids.slice(i, i + 6).flatMap((id) => [{ file: `g-${a}-${id}`, label: `${id} ${a}` }, { file: `g-${b}-${id}`, label: `${id} ${b}` }]), cell, 86);
  console.log(`pair-${b}-${i / 6 + 1}`);
}
