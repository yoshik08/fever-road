// Many hands, one computer. At most three browsers at a time draw pictures, and whoever measures time has the machine alone.
// While a program runs that goes first, nobody starts anything. Every copy of the project (worktrees too) shares the same slots.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SLOTS = 3;
const place = join(tmpdir(), 'fever-road-slots');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const mine = new Set();

/** Whose lock this is, or null. Whoever has died does not hold anything. */
function holder(name) {
  let pid;
  try {
    pid = Number(readFileSync(join(place, name), 'utf8').split(' ')[0]);
  } catch {
    return null;
  }
  try {
    if (pid) process.kill(pid, 0);
    return pid || -1;
  } catch {
    rmSync(join(place, name), { force: true });
    return null;
  }
}

function take(name) {
  if (holder(name) !== null) return false;
  try {
    writeFileSync(join(place, name), `${process.pid} ${process.argv.slice(1).join(' ')}`, { flag: 'wx' });
    mine.add(name);
    return true;
  } catch {
    return false;
  }
}

const drop = (name) => {
  mine.delete(name);
  rmSync(join(place, name), { force: true });
};
process.on('exit', () => [...mine].forEach(drop));

/** Programs that go first, by the name of their file: one a line in `.yield` beside package.json. That file stays on the computer it is about. */
const GO_FIRST = ['../.yield', '../../../../.yield'].flatMap((at) => {
  try {
    return readFileSync(new URL(at, import.meta.url), 'utf8').split('\n').map((l) => l.trim()).filter(Boolean);
  } catch {
    return [];
  }
});

/** Is somebody using this computer for something that does not want company? */
export function playing() {
  if (process.platform !== 'win32') return false;
  return GO_FIRST.some((exe) => {
    try {
      // The list cuts names after 25 letters.
      return String(execFileSync('tasklist', ['/FI', `IMAGENAME eq ${exe}`, '/NH'], { windowsHide: true, timeout: 5000 })).toLowerCase().includes(exe.slice(0, 25).toLowerCase());
    } catch {
      return false;
    }
  });
}

/** Resolves to a function that gives the place back. `alone` waits until everybody else has finished and keeps them out. */
export async function slot(alone) {
  mkdirSync(place, { recursive: true });
  if (playing()) throw new Error('Somebody is using this computer (see .yield). No browsers now; do something else or try again later.');
  const names = Array.from({ length: SLOTS }, (_, i) => `slot${i}`);
  const t0 = Date.now();
  let told = false;
  for (;;) {
    if (alone) {
      if (take('gate')) {
        // Newcomers look at the gate again after they have sat down, so a moment is enough for them to leave.
        await wait(400);
        while (names.some((n) => holder(n) !== null)) await wait(300);
        // The card needs a moment to get cool and quick again.
        await wait(1500);
        if (told) console.log(`(waited ${((Date.now() - t0) / 1000).toFixed(0)} s for the machine)`);
        return () => drop('gate');
      }
    } else if (holder('gate') === null) {
      const n = names.find(take);
      if (n) {
        if (holder('gate') === null) {
          if (told) console.log(`(waited ${((Date.now() - t0) / 1000).toFixed(0)} s for a place)`);
          return () => drop(n);
        }
        drop(n);
      }
    }
    told = true;
    // `FEVER_FIRST=1` is for the one everybody else waits for: it looks more often, so the next free place is its own.
    await wait(process.env.FEVER_FIRST === '1' ? 40 : 500 + Math.random() * 500);
  }
}
