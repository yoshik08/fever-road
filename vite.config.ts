import { existsSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');
const version = (JSON.parse(read('./package.json')) as { version: string }).version;

/** A copy of the project inside the project (a git worktree) borrows the packages of the one around it. */
const packages = ['.', '..', '../..', '../../..'].map((up) => `${up}/node_modules`).find((at) => existsSync(new URL(`${at}/three/package.json`, import.meta.url))) ?? './node_modules';

/** What ships besides our own work, with the licences that have to travel along. */
const SHIPPED: readonly (readonly [string, string])[] = [['three', 'LICENSE'], ['postprocessing', 'LICENSE.md']];

const notices = (): Plugin => ({
  name: 'notices',
  generateBundle() {
    const parts = SHIPPED.map(([name, file]) => {
      const p = JSON.parse(read(`${packages}/${name}/package.json`)) as { version: string; license: string; homepage?: string };
      return `${name} ${p.version} (${p.license})${p.homepage ? `\n${p.homepage}` : ''}\n\n${read(`${packages}/${name}/${file}`).trim()}`;
    });
    this.emitFile({ type: 'asset', fileName: 'THIRD-PARTY-NOTICES.txt', source: `FEVER ROAD contains the following open source software.\n\n${parts.join(`\n\n${'-'.repeat(72)}\n\n`)}\n` });
  },
});

/** The game talks to nobody. This way the browser holds it to that. */
const sealed = (): Plugin => ({
  name: 'sealed',
  transformIndexHtml: (html) => html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'" />`),
});

// `vite build` makes the test build in dist, `vite build --mode web` the one for players in dist-web.
export default defineConfig(({ mode }) => ({
  base: './',
  server: { open: false, host: '127.0.0.1' },
  preview: { open: false, host: '127.0.0.1' },
  define: { __WORKSHOP__: JSON.stringify(mode !== 'web'), __VERSION__: JSON.stringify(version) },
  build: { target: 'es2022', chunkSizeWarningLimit: 2000, outDir: mode === 'web' ? 'dist-web' : 'dist' },
  plugins: mode === 'web' ? [notices(), sealed()] : [notices()],
}));
