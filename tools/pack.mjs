// Packs dist-web into fever-road-web.zip with index.html at the top, as itch.io and most hosts want it: npm run build:web
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { crc32, deflateRawSync } from 'node:zlib';

const root = new URL('../dist-web/', import.meta.url);
const list = (dir = '') => readdirSync(new URL(dir, root)).flatMap((n) => (statSync(new URL(dir + n, root)).isDirectory() ? list(`${dir}${n}/`) : [dir + n]));
const files = list().sort((a, b) => Number(b === 'index.html') - Number(a === 'index.html') || a.localeCompare(b));
if (files[0] !== 'index.html') throw new Error('dist-web has no index.html: run the web build first');

const parts = [];
const central = [];
let at = 0;
for (const name of files) {
  const data = readFileSync(new URL(name, root));
  const packed = deflateRawSync(data, { level: 9 });
  const id = Buffer.from(name);
  // The same fields twice: in front of the file and in the list at the end. The date is fixed, so equal builds give equal archives.
  const common = Buffer.alloc(26);
  common.writeUInt16LE(20, 0);
  common.writeUInt16LE(0x0800, 2);
  common.writeUInt16LE(8, 4);
  common.writeUInt16LE(0, 6);
  common.writeUInt16LE(0x21, 8);
  common.writeUInt32LE(crc32(data), 10);
  common.writeUInt32LE(packed.length, 14);
  common.writeUInt32LE(data.length, 18);
  common.writeUInt16LE(id.length, 22);
  parts.push(Buffer.from([0x50, 0x4b, 3, 4]), common, id, packed);
  const tail = Buffer.alloc(14);
  tail.writeUInt32LE(at, 10);
  central.push(Buffer.from([0x50, 0x4b, 1, 2, 20, 0]), common, tail, id);
  at += 30 + id.length + packed.length;
}
const index = Buffer.concat(central);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(index.length, 12);
end.writeUInt32LE(at, 16);
const out = new URL('../fever-road-web.zip', import.meta.url);
writeFileSync(out, Buffer.concat([...parts, index, end]));
console.log(`fever-road-web.zip: ${files.length} files, ${(statSync(out).size / 1024).toFixed(0)} KB`);
for (const f of files) console.log(`  ${f}`);
