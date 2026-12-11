// Open a built video.html and write what the composition declared:
//   build/sfx.json     the sound hits (window.__SFX)        -> sfx_mix.py
//   out/cues.csv       the SFX cue sheet, for review before mixing
//   out/chapters.txt   YouTube chapter timestamps (window.__CHAPTERS)
//   build/zones.json   the layout changes (window.__ZONES), for render.sh qa
//   node dump.mjs <project-dir>
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
const { launchBrowser, openVideo } = await import(path.join(os.homedir(), '.agents/skills/pesty-video/scripts/lib.mjs'));
const P = path.resolve(process.argv[2] || '');
const B = path.join(P, 'build'), O = path.join(P, 'out');
fs.mkdirSync(O, { recursive: true });
const browser = await launchBrowser();
try {
  const v = await openVideo(browser, path.join(B, 'video.html'));
  await v.page.evaluate(() => window.__EV.seek(1));
  const { sfx, ch, zones } = await v.page.evaluate(() => ({ sfx: window.__SFX, ch: window.__CHAPTERS, zones: window.__ZONES }));
  if (zones) fs.writeFileSync(path.join(B, 'zones.json'), JSON.stringify(zones));
  if (!Array.isArray(sfx) || !sfx.length) throw new Error('window.__SFX is empty: call setSfx() in the composition');
  fs.writeFileSync(path.join(B, 'sfx.json'), JSON.stringify(sfx));
  const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  fs.writeFileSync(path.join(O, 'cues.csv'), 'time,sound,why\n' + sfx.map(([k, t, l]) => `${t.toFixed(2)},${k},"${(l || '').replace(/"/g, "'")}"`).join('\n') + '\n');
  const errs = [];
  if (ch && ch.length) {
    if (ch[0][0] !== 0) errs.push('first chapter must start at 0:00');
    if (ch.length < 3) errs.push(`YouTube needs at least 3 chapters (have ${ch.length})`);
    ch.forEach((c, i) => { const next = i + 1 < ch.length ? ch[i + 1][0] : Infinity; if (next - c[0] < 10) errs.push(`chapter "${c[1]}" is shorter than 10 s`); });
    fs.writeFileSync(path.join(O, 'chapters.txt'), ch.map(([t, title]) => `${mmss(t)} ${title}`).join('\n') + '\n');
  }
  console.log(`${sfx.length} sound hits -> out/cues.csv${ch && ch.length ? `, ${ch.length} chapters -> out/chapters.txt` : ', no chapters declared'}`);
  if (errs.length) console.error(errs.map((e) => '  ! ' + e).join('\n'));
} finally { await browser.close(); }
