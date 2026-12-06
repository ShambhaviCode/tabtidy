// Package dist/ into release/tabtidy-<version>.zip for the Chrome Web Store.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
const { version } = JSON.parse(readFileSync(new URL('../dist/manifest.json', import.meta.url), 'utf8'));
mkdirSync(new URL('../release/', import.meta.url), { recursive: true });
const out = `release/tabtidy-${version}.zip`;
// demo.html is the landing-page demo, not part of the extension.
execFileSync('zip', ['-r', '-X', `../${out}`, '.', '-x', 'demo.html', 'assets/demo-*'], { cwd: new URL('../dist/', import.meta.url).pathname, stdio: 'inherit' });
console.log('wrote', out);
