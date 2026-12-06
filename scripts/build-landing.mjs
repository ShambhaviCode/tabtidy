// Assemble the static landing site in site/: landing page + live demo (the real
// extension UI built from dist/, which runs on sample tabs outside Chrome).
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
const root = new URL('../', import.meta.url).pathname;
if (!existsSync(`${root}dist/popup.html`)) throw new Error('Run `npm run build` first');
rmSync(`${root}site`, { recursive: true, force: true });
mkdirSync(`${root}site/demo`, { recursive: true });
cpSync(`${root}landing`, `${root}site`, { recursive: true });
for (const f of ['demo.html', 'popup.html', 'workspace.html', 'assets', 'icons']) cpSync(`${root}dist/${f}`, `${root}site/demo/${f}`, { recursive: true });
cpSync(`${root}public/icons/icon-128.png`, `${root}site/icon-128.png`);
mkdirSync(`${root}site/fonts`, { recursive: true });
cpSync(`${root}node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2`, `${root}site/fonts/geist-latin-wght-normal.woff2`);
cpSync(`${root}node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2`, `${root}site/fonts/bricolage-grotesque-latin-wght-normal.woff2`);
console.log('site/ ready');
