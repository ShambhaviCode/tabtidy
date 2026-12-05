// Package dist/ into release/tabtidy-<version>.zip for the Chrome Web Store.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
const { version } = JSON.parse(readFileSync(new URL('../dist/manifest.json', import.meta.url), 'utf8'));
mkdirSync(new URL('../release/', import.meta.url), { recursive: true });
const out = `release/tabtidy-${version}.zip`;
execFileSync('zip', ['-r', '-X', `../${out}`, '.'], { cwd: new URL('../dist/', import.meta.url).pathname, stdio: 'inherit' });
console.log('wrote', out);
