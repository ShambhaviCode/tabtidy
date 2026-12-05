// Post-build checks for the MV3 bundle: manifest present, every file the
// manifest references exists, no remote code, and report sizes.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
const manifest = JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8'));
const refs = [
  manifest.action.default_popup,
  manifest.background.service_worker,
  ...Object.values(manifest.icons),
  ...Object.values(manifest.action.default_icon),
];
const missing = refs.filter((f) => !existsSync(join(dist, f)));
if (missing.length) {
  console.error('Missing files referenced by manifest:', missing);
  process.exit(1);
}
if (!existsSync(join(dist, 'workspace.html'))) {
  console.error('workspace.html missing');
  process.exit(1);
}

let total = 0;
const offenders = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p);
    else {
      total += st.size;
      if (/\.(js|html)$/.test(name)) {
        const src = readFileSync(p, 'utf8');
        // MV3 forbids remotely hosted code; flag any script/style pulled from the network.
        if (/<script[^>]+src=["']https?:/i.test(src) || /import\(["']https?:/.test(src) || /\beval\(/.test(src)) offenders.push(p);
      }
    }
  }
};
walk(dist);
if (offenders.length) {
  console.error('Possible remote code or eval in:', offenders);
  process.exit(1);
}
console.log(`dist OK: ${(total / 1024).toFixed(0)} KB total, manifest v${manifest.version}, permissions: ${manifest.permissions.join(', ')}`);
