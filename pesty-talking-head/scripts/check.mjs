// Pre-render check for <proj>/composition.jsx. Exit 1 on any problem.
//  - every beat regex w(/.../) e(/.../) B.W(/.../) B.E(/.../) matches the spoken words (same flat string as core.jsx)
//  - every icon name is one the kit draws
//  - every media/<file> the composition names exists in <proj>/media/
//  - pacing: no stretch of more than 40 s without a 'full' zone (plain camera), no zone shorter than 1.5 s
//   node check.mjs <project-dir>
import fs from 'node:fs';
import path from 'node:path';
const P = path.resolve(process.argv[2] || '');
const T = JSON.parse(fs.readFileSync(path.join(P, 'build', 'trim.json'), 'utf8'));
const jsx = fs.readFileSync(path.join(P, 'composition.jsx'), 'utf8');
const skill = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const core = fs.readFileSync(path.join(skill, 'assets', 'core.jsx'), 'utf8');
const errs = [], warns = [];
const flat = T.words.map((w) => w[0]).join(' ');

const reLits = [...jsx.matchAll(/\b(?:B\.[WE]|w|e)\(\s*(\/(?:\\\/|[^/\n])+\/[a-z]*)\s*(?:,\s*(\d+))?\)/g)];
for (const m of reLits) {
  const src = m[1], n = m[2] ? +m[2] : 0;
  const body = src.slice(1, src.lastIndexOf('/')), flags = src.slice(src.lastIndexOf('/') + 1);
  let re; try { re = new RegExp(body, flags.includes('g') ? flags : flags + 'g'); } catch (x) { errs.push(`bad regex ${src}: ${x.message}`); continue; }
  const hits = [...flat.matchAll(re)].length;
  if (hits <= n) errs.push(`beat not in the transcript: ${src}${n ? ` (match #${n})` : ''}`);
}
const known = new Set(core.match(/KNOWN_ICONS = new Set\(\('([^)]+)'\)/s)[1].replace(/'\s*\+\s*'/g, ' ').split(/\s+/).filter(Boolean));
const icons = [...jsx.matchAll(/\b(?:n|icon)=["']([a-z0-9-]+)["']/g), ...jsx.matchAll(/\bicon:\s*['"]([a-z0-9-]+)['"]/g)].map((m) => m[1]);
for (const name of icons) if (!known.has(name)) errs.push(`unknown icon "${name}" (see KNOWN_ICONS in assets/core.jsx)`);
for (const m of jsx.matchAll(/['"]media\/([^'"]+)['"]/g)) {
  if (['head.mp4', 'head-cut.webm'].includes(m[1])) continue;
  if (!fs.existsSync(path.join(P, 'media', m[1]))) errs.push(`missing image: media/${m[1]} (put it in ${path.join(P, 'media')})`);
}
// zones: literal [w(/x/), 'layout'] or [12.3, 'layout'] pairs, resolved against the words
const zre = /\[\s*(w\(\s*\/(?:\\\/|[^/\n])+\/[a-z]*\s*(?:,\s*\d+)?\)|[\d.]+)\s*(?:[-+]\s*[\d.]+)?\s*,\s*'(full|stage-right|stage-left|pip|off)'/g;
const zs = [];
for (const m of jsx.matchAll(zre)) {
  let t;
  if (/^[\d.]+$/.test(m[1])) t = +m[1];
  else {
    const mm = m[1].match(/\/((?:\\\/|[^/\n])+)\/([a-z]*)\s*(?:,\s*(\d+))?/); const re = new RegExp(mm[1], mm[2].includes('g') ? mm[2] : mm[2] + 'g');
    const hit = [...flat.matchAll(re)][+(mm[3] || 0)]; if (!hit) continue;
    const idx = flat.slice(0, hit.index).split(' ').length - 1; t = T.words[Math.max(0, idx)][1];
  }
  zs.push([t, m[2]]);
}
zs.sort((a, b) => a[0] - b[0]);
let lastFull = 0;
zs.forEach((z, i) => {
  const next = i + 1 < zs.length ? zs[i + 1][0] : T.total;
  if (next - z[0] < 1.5 && i + 1 < zs.length) warns.push(`zone '${z[1]}' at ${z[0].toFixed(1)}s lasts ${(next - z[0]).toFixed(1)}s (under 1.5 s reads as a glitch)`);
  if (z[1] === 'full') { if (z[0] - lastFull > 40) warns.push(`${(z[0] - lastFull).toFixed(0)} s without plain camera before ${z[0].toFixed(1)}s (aim for 20-40 s)`); lastFull = next; }
});
if (zs.length && T.total - lastFull > 40) warns.push(`${(T.total - lastFull).toFixed(0)} s without plain camera at the end`);
console.log(`${path.basename(P)}: ${T.words.length} words, ${reLits.length} beats, ${icons.length} icons, ${zs.length} zones checked`);
if (warns.length) console.log(warns.map((x) => '  ! ' + x).join('\n'));
if (errs.length) { console.error(errs.map((x) => '  ✗ ' + x).join('\n')); process.exit(1); }
console.log('  ✓ beats found, icons known, images present');
