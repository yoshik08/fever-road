// npm run check. Timing runs alone so nothing skews it; the parts that do not care share the machine.
import { spawn } from 'node:child_process';
import { root } from './harness.mjs';

const run = (...parts) =>
  new Promise((done) => {
    const p = spawn(process.execPath, parts[0].endsWith('.mjs') ? [`tests/${parts[0]}`, ...parts.slice(1)] : ['tests/check.mjs', ...parts], { cwd: root, env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: '0' }, windowsHide: true });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => {
      console.log(`--- ${parts.join(' + ')}\n${out}`);
      done(code ?? 1);
    });
  });

const first = await run('drive');
const rest = await Promise.all([run('save', 'seed'), run('feel', 'audio')]);
rest.push(...(await Promise.all([run('ride.mjs'), run('story.mjs', 'controls'), run('story.mjs', 'home')])), await run('story.mjs', 'lesson'));
process.exitCode = [first, ...rest].some((c) => c !== 0) ? 1 : 0;
