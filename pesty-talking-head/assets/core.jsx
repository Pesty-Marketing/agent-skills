// pesty-talking-head core: beats, speaker layers, layouts, backgrounds, headline, captions, chapters, SFX.
// build.py concatenates: core.jsx + scenes.jsx + <video>/composition.jsx, then EV.render(Piece).
// Runs on the pesty-video engine (window.EV) and kit (window.KIT).
const { useVideo, Scene, M, Easing, count, typed, stagger } = EV;
const K = KIT, C = KIT.C, F = KIT.F;
const W = 1920, H = 1080;
const META = JSON.parse(document.getElementById('th-meta').textContent);   // {srcW, srcH, cut: bool, face: {x,y}}
const CUTS = META.cuts || [];
const WORDS = META.words || [];                                            // [[word, at, until], ...] on the edited timeline

// The kit's icon set (pesty-video kit.js IC, 74 lucide icons). The kit draws nothing for any other name.
const KNOWN_ICONS = new Set(('layout-dashboard user-plus user users clipboard-check activity mail message-square message-square-text shield-check shield database gauge plug server ' +
  'log-out log-in panel-left chevron-right chevron-down chevron-left chevron-up arrow-right arrow-left download upload lock send external-link link ' +
  'rotate-ccw refresh-cw x check plus minus search scan-search tablet smartphone monitor triangle-alert info circle-help check-circle x-circle ban globe ' +
  'calendar clock circle-dollar-sign map-pin trash-2 home file-text folder eye pencil filter bar-chart trending-up star bell phone list-checks zap ' +
  'book-open image copy more-horizontal flag target settings play').split(' '));
const _Ic = KIT.Ic;
K.Ic = (p) => { if (!KNOWN_ICONS.has(p.n)) throw new Error(`Unknown icon "${p.n}"`); return _Ic(p); };
function plan() {}

// ---------------------------------------------------------------------------
// Beats: find times by the words actually spoken (Whisper word timings).
//   B.W(/phrase/)     when the first word of the match is spoken
//   B.W(/phrase/, 1)  the second match
//   B.E(/phrase/)     when the last word of the match ends
// A phrase that matches nothing throws, so the render fails loudly.
// ---------------------------------------------------------------------------
function makeBeats() {
  const flat = WORDS.map((x) => x[0]).join(' ');
  const starts = []; let pos = 0;
  for (const x of WORDS) { starts.push(pos); pos += x[0].length + 1; }
  const idxAt = (ch) => { let lo = 0, hi = starts.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (starts[m] <= ch) lo = m; else hi = m - 1; } return lo; };
  function find(re, n) {
    const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    let m, k = 0;
    while ((m = g.exec(flat))) { if (k++ === n) return [idxAt(m.index), idxAt(m.index + Math.max(0, m[0].length - 1))]; if (m[0] === '') g.lastIndex++; }
    throw new Error(`Beat not found in transcript: ${re} (match #${n})`);
  }
  return { W: (re, n = 0) => WORDS[find(re, n)[0]][1], E: (re, n = 0) => WORDS[find(re, n)[1]][2] };
}
const B = makeBeats();
const w = (re, n) => B.W(re, n);          // shorthand used in compositions
const e = (re, n) => B.E(re, n);

// ---------------------------------------------------------------------------
// Zones: which layout the speaker is in from a time on. [t, layout, theme?]
//   'full'        raw camera, full frame (A-roll: hooks, transitions, asides)
//   'stage-right' speaker cut out of the background, standing at the right; visual on the left
//   'stage-left'  the mirror
//   'pip'         raw camera in a corner circle; the visual gets the whole stage
//   'off'         speaker hidden; full-screen visual (chapter cards, end card)
// theme: 'light' (default) | 'dark' for the background behind cut-out and visuals.
// ---------------------------------------------------------------------------
const LAYOUTS = ['full', 'stage-right', 'stage-left', 'pip', 'off'];
function checkZones(zs) {
  zs.forEach((z, i) => {
    if (!LAYOUTS.includes(z[1])) throw new Error(`Unknown layout "${z[1]}" (use ${LAYOUTS.join(', ')})`);
    if (z[2] && !['light', 'dark'].includes(z[2])) throw new Error(`Unknown theme "${z[2]}"`);
    if (!(z[0] >= 0) || (i && z[0] <= zs[i - 1][0])) throw new Error(`Zones must start at 0 and increase: ${JSON.stringify(zs.map((x) => x[0]))}`);
    if (z[1].startsWith('stage') && !META.cut) throw new Error('Stage layouts need the cut-out: run scripts/cutout.sh first');
  });
  window.__ZONES = zs.map((z) => [+z[0].toFixed(3), z[1], z[2] || 'light']);
  return zs;
}
function zoneAt(T, zs) { let i = 0; for (let k = 0; k < zs.length; k++) if (zs[k][0] <= T) i = k; return i; }
const themeOf = (z) => z[2] || 'light';

// Visual area per layout (where scenes draw). Headline sits at the top of it.
// The visual box per layout. Stage boxes stop ~190 px short of the speaker's side: the cut-out's
// shoulders and hands reach that far in, and anything under them gets hidden.
const AREA = {
  'stage-right': { x: 100, y: 290, w: 950, h: 700 },
  'stage-left': { x: 870, y: 290, w: 950, h: 700 },
  pip: { x: 140, y: 290, w: 1360, h: 700 },
  off: { x: 140, y: 290, w: 1640, h: 700 },
  full: { x: 140, y: 290, w: 1640, h: 700 },
};
const HEAD_AREA = {
  'stage-right': { x: 100, w: 1020 }, 'stage-left': { x: 800, w: 1020 },
  pip: { x: 140, w: 1360 }, off: { x: 140, w: 1640 }, full: { x: 140, w: 1640 },
};
function areaOf(zs, T) { return AREA[zs[zoneAt(T, zs)][1]]; }
// Where a scene that starts at `at` should draw, and on which background: { box: {x,y,w,h}, dark }.
function frameOf(zs, at) { const z = zs[zoneAt(at + 0.01, zs)]; return { box: AREA[z[1]], dark: themeOf(z) === 'dark', layout: z[1] }; }

// ---------------------------------------------------------------------------
// Speaker layers
// ---------------------------------------------------------------------------
const HEADS = new Set();
function seekVid(v, t) {
  return new Promise((res) => {
    const go = () => {
      const t2 = Math.min(Math.max(0, t), (v.duration || 1e6) - 0.04);
      if (Math.abs(v.currentTime - t2) < 0.004 && !v.seeking) return res();
      const done = () => { clearTimeout(to); res(); };
      const to = setTimeout(done, 6000);
      v.addEventListener('seeked', done, { once: true });
      v.currentTime = t2;
    };
    if (v.readyState >= 2) go(); else v.addEventListener('loadeddata', go, { once: true });
  });
}
// The exporter screenshots after seek(); make seek wait for every speaker video frame.
const _wrap = setInterval(() => {
  const ev = window.__EV;
  if (ev && ev.seek && !ev.seek.__th) {
    const orig = ev.seek;
    const s = async (t) => { await Promise.all([...HEADS].map((v) => seekVid(v, t))); return orig(t); };
    s.__th = true; ev.seek = s;
  }
}, 15);
function useHeadVideo() {
  const { T, playing, exporting } = useVideo();
  const ref = React.useRef(null);
  React.useEffect(() => { const v = ref.current; HEADS.add(v); return () => HEADS.delete(v); }, []);
  React.useEffect(() => {
    const el = ref.current; if (!el || exporting) return;
    if (playing) {
      if (el.paused) { el.currentTime = T; el.play().catch(() => {}); }
      else if (Math.abs(el.currentTime - T) > 0.2) el.currentTime = T;
    } else { if (!el.paused) el.pause(); if (Math.abs(el.currentTime - T) > 0.04) el.currentTime = T; }
  }, [T, playing]);
  return ref;
}

// Raw camera boxes. Jump cuts inside a zone are hidden by alternating zoom levels; each shot pushes in slowly.
const RAW = {
  full: { x: 0, y: 0, w: W, h: H, z: 1.0, r: 0 },
  pip: { x: 1520, y: 690, w: 300, h: 300, z: 1.6, r: 150 },
};
const BUMP = [1.0, 1.16, 1.0, 1.28];
function shotOf(T, zs) {
  const zi = zoneAt(T, zs), z0 = zs[zi][0];
  let n = 0, s0 = z0, s1 = zi + 1 < zs.length ? zs[zi + 1][0] : 1e9;
  for (const c of CUTS) { if (c <= z0 + 0.15) continue; if (c > T) { s1 = Math.min(s1, c); break; } n++; s0 = c; }
  return { zi, n, s0, s1 };
}
function RawHead({ zs }) {
  const { T } = useVideo();
  const ref = useHeadVideo();
  const zi = zoneAt(T, zs), name = zs[zi][1], prev = zi ? zs[zi - 1][1] : name;
  const into = Math.min(1, Math.max(0, (T - zs[zi][0]) / 0.45));
  const vis = (n) => n === 'full' || n === 'pip';
  // fade the raw layer in/out when switching between raw and stage/off layouts
  const op = vis(name) ? (vis(prev) ? 1 : into) : (vis(prev) ? 1 - into : 0);
  const L0 = RAW[vis(name) ? name : prev] || RAW.full, Lp = RAW[vis(prev) ? prev : name] || RAW.full;
  const p = vis(name) && vis(prev) ? Easing.easeInOutCubic(into) : 1;
  const L = {}; for (const k in L0) L[k] = Lp[k] + (L0[k] - Lp[k]) * p;
  const sh = shotOf(T, zs);
  const z = L.z * (name === 'full' ? BUMP[sh.n % BUMP.length] : 1) * (1 + 0.04 * Math.min(1, (T - sh.s0) / Math.max(1.5, sh.s1 - sh.s0)));
  const cs = Math.max(L.w / META.srcW, L.h / META.srcH) * z, vw = META.srcW * cs, vh = META.srcH * cs;
  const F0 = META.face || { x: 0.5, y: 0.4 };
  const left = Math.min(0, Math.max(L.w - vw, L.w / 2 - F0.x * vw));
  const top = Math.min(0, Math.max(L.h - vh, L.h / 2 - F0.y * vh));
  return (
    <div style={{ position: 'absolute', left: L.x, top: L.y, width: L.w, height: L.h, overflow: 'hidden', borderRadius: L.r, opacity: op,
      boxShadow: L.r > 4 ? '0 24px 60px rgba(0,35,48,0.35), 0 0 0 6px #fff' : 'none', background: '#000' }}>
      <video ref={ref} src="media/head.mp4" muted playsInline preload="auto" style={{ position: 'absolute', left, top, width: vw, height: vh, display: 'block' }} />
    </div>
  );
}
// Cut-out speaker standing at the bottom of the frame, on one side.
const CUT_H = 990;                       // rendered height of the source frame
function cutX(name) { return name === 'stage-left' ? 430 : 1490; }   // where the face sits horizontally
function CutHead({ zs }) {
  const { T } = useVideo();
  const ref = useHeadVideo();
  const zi = zoneAt(T, zs), name = zs[zi][1], prev = zi ? zs[zi - 1][1] : name;
  const st = (n) => n.startsWith('stage');
  const into = Math.min(1, Math.max(0, (T - zs[zi][0]) / 0.45));
  const op = st(name) ? (st(prev) ? 1 : into) : (st(prev) ? 1 - into : 0);
  const x0 = cutX(st(prev) ? prev : name), x1 = cutX(st(name) ? name : prev);
  const fx = x0 + (x1 - x0) * Easing.easeInOutCubic(into);
  const cs = CUT_H / META.srcH, vw = META.srcW * cs;
  const F0 = META.face || { x: 0.5, y: 0.4 };
  const rise = (1 - Easing.easeOutCubic(st(name) && !st(prev) ? into : 1)) * 60;
  return (
    <div style={{ position: 'absolute', left: fx - F0.x * vw, top: H - CUT_H + rise, width: vw, height: CUT_H, opacity: op, pointerEvents: 'none' }}>
      <video ref={ref} src="media/head-cut.webm" muted playsInline preload="auto" style={{ width: vw, height: CUT_H, display: 'block' }} />
    </div>
  );
}
function Speaker({ zs }) {
  return <>{META.cut ? <CutHead zs={zs} /> : null}<RawHead zs={zs} /></>;
}

// ---------------------------------------------------------------------------
// Backgrounds (behind cut-out speaker and visuals). Crossfade on theme change.
//   light: off-white, halftone dots, a grid that fades out toward the middle
//   dark : deep slate, dot texture, vignette
// ---------------------------------------------------------------------------
const BG = { light: '#F4F3EF', dark: '#0B1A20' };
function BgLayer({ theme }) {
  if (theme === 'dark') return (
    <div style={{ position: 'absolute', inset: 0, background: BG.dark }}>
      <div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(rgba(255,255,255,0.10) 1.4px, transparent 1.6px)', backgroundSize: '22px 22px' }} />
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 75% 70% at 50% 45%, transparent 35%, rgba(0,0,0,0.65) 100%)' }} />
    </div>
  );
  const fadeMid = 'radial-gradient(ellipse 55% 50% at 50% 50%, transparent 30%, #000 85%)';
  return (
    <div style={{ position: 'absolute', inset: 0, background: BG.light }}>
      <div style={{ position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(rgba(0,35,48,0.09) 1px, transparent 1px), linear-gradient(90deg, rgba(0,35,48,0.09) 1px, transparent 1px)',
        backgroundSize: '96px 96px', maskImage: fadeMid, WebkitMaskImage: fadeMid }} />
      <div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(rgba(0,35,48,0.10) 1.1px, transparent 1.3px)', backgroundSize: '9px 9px',
        maskImage: 'linear-gradient(160deg, #000 0%, transparent 45%, transparent 60%, #000 100%)', WebkitMaskImage: 'linear-gradient(160deg, #000 0%, transparent 45%, transparent 60%, #000 100%)' }} />
    </div>
  );
}
function Background({ zs }) {
  const { T } = useVideo();
  const zi = zoneAt(T, zs), th = themeOf(zs[zi]), prev = zi ? themeOf(zs[zi - 1]) : th;
  const p = Math.min(1, Math.max(0, (T - zs[zi][0]) / 0.45));
  return <>
    <BgLayer theme={prev} />
    {prev !== th ? <div style={{ position: 'absolute', inset: 0, opacity: p }}><BgLayer theme={th} /></div> : null}
  </>;
}
const ink = (dark) => (dark ? '#fff' : C.ink);
const sub = (dark) => (dark ? C.teal200 : C.n600);

// ---------------------------------------------------------------------------
// Headline: 6–7 words at the top of the visual area; the key phrase gets a red underline.
//   <Headline T={T} zs={zs} at={w(/phrase/)} until={...} text="Most leads die on hold" mark="die on hold" />
// ---------------------------------------------------------------------------
function Headline({ T, zs, at, until, text, mark, size = 86, markAt }) {
  const op = M.fade(T, at, until == null ? 1e9 : until, 0.25); if (op <= 0) return null;
  const z = zs[zoneAt(at + 0.01, zs)], A = HEAD_AREA[z[1]], dark = themeOf(z) === 'dark';
  const words = text.split(' ').length;
  if (words > 9) throw new Error(`Headline too long (${words} words, max 9): "${text}"`);
  const i = mark ? text.indexOf(mark) : -1;
  if (mark && i < 0) throw new Error(`Headline mark "${mark}" is not in "${text}"`);
  const ul = M.draw(T, markAt != null ? markAt : at + 0.45, (markAt != null ? markAt : at + 0.45) + 0.45);
  const parts = i < 0 ? [text] : [text.slice(0, i), mark, text.slice(i + mark.length)];
  return (
    <div style={{ position: 'absolute', left: A.x, top: 80, width: A.w, opacity: op, fontFamily: F.head, fontWeight: 800, fontSize: size, lineHeight: 1.08,
      letterSpacing: '-0.025em', color: ink(dark), textWrap: 'balance', ...M.enter(T, at, 0.4, 18) }}>
      {parts.map((s, k) => k === 1 ? (
        <span key={k} style={{ position: 'relative', whiteSpace: 'nowrap' }}>{s}
          <span style={{ position: 'absolute', left: 0, right: 0, bottom: '-0.08em', height: '0.11em', borderRadius: 99, background: C.brand, transformOrigin: '0 50%', transform: `scaleX(${ul.toFixed(4)})` }} />
        </span>) : <span key={k}>{s}</span>)}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Captions: 1–3 words, big, current word highlighted; shown only on raw full-frame zones.
// ---------------------------------------------------------------------------
function phrases() {
  const out = []; let cur = [];
  const flush = () => { if (cur.length) out.push(cur); cur = []; };
  WORDS.forEach((x, i) => {
    const len = cur.reduce((a, y) => a + y[0].length + 1, 0);
    if (cur.length && (cur.length >= 3 || len + x[0].length > 16 || x[1] - cur[cur.length - 1][2] > 0.35)) flush();
    cur.push(x);
    if (/[,.!?]$/.test(x[0])) flush();
  });
  flush();
  return out.map((p, i) => ({ words: p, at: p[0][1], until: Math.min(p[p.length - 1][2] + 0.3, out[i + 1] ? out[i + 1][0][1] : 1e9) }));
}
const PHRASES = phrases();
function Captions({ zs, keys = [], on = ['full'] }) {
  const v = useVideo(), T = v.T;
  if (!v.cc) return null;
  const name = zs[zoneAt(T, zs)][1];
  if (!on.includes(name)) return null;
  const KEYS = new RegExp('^(' + keys.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')$', 'i');
  const p = PHRASES.find((x) => T >= x.at && T < x.until); if (!p) return null;
  const pop = Easing.easeOutBack(Math.min(1, (T - p.at) / 0.18));
  return (
    <div style={{ position: 'absolute', left: 260, width: 1400, top: 955, transform: `translateY(-50%) scale(${(0.88 + 0.12 * pop).toFixed(3)})`, display: 'flex', justifyContent: 'center', gap: 16, pointerEvents: 'none' }}>
      {p.words.map((x, i) => {
        const shown = T >= x[1], cur = shown && (i === p.words.length - 1 || T < p.words[i + 1][1]);
        const key = keys.length && KEYS.test(x[0].replace(/[^A-Za-z0-9'$%-]/g, ''));
        return <span key={i} style={{ fontFamily: F.head, fontWeight: 800, fontSize: 70, lineHeight: 1, textTransform: 'uppercase', color: '#fff', padding: '8px 14px 4px', borderRadius: 14,
          background: cur ? (key ? C.brand : C.ink) : 'transparent', opacity: shown ? 1 : 0, WebkitTextStroke: cur ? '0' : '3px #002330', paintOrder: 'stroke fill',
          textShadow: cur ? 'none' : '0 6px 18px rgba(0,0,0,0.45)' }}>{x[0]}</span>;
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared visual primitives (Kallaway shape rules: 20px radius, thin strokes,
// circles = people, pills = emphasis, red = the one focus object)
// ---------------------------------------------------------------------------
const R = 20;
const surface = (dark) => dark
  ? { background: '#13262E', border: '1.5px solid rgba(255,255,255,0.10)', borderRadius: R, boxShadow: '0 24px 60px rgba(0,0,0,0.45)' }
  : { background: '#fff', border: '1.5px solid rgba(0,35,48,0.08)', borderRadius: R, boxShadow: '0 24px 60px rgba(0,35,48,0.12)' };
const focusRing = { boxShadow: `0 0 0 3px ${C.brand}, 0 24px 60px rgba(217,4,41,0.22)` };
function Pill({ children, hot, dark, style }) {
  return <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12, height: 64, padding: '0 28px', borderRadius: 999, fontFamily: F.head, fontWeight: 700, fontSize: 32,
    background: hot ? C.brand : (dark ? 'rgba(255,255,255,0.08)' : '#fff'), color: hot ? '#fff' : ink(dark), border: hot ? 'none' : `1.5px solid ${dark ? 'rgba(255,255,255,0.14)' : 'rgba(0,35,48,0.12)'}`, ...style }}>{children}</div>;
}
function IconTile({ n, hot, dark, s = 76 }) {
  return <div style={{ width: s, height: s, borderRadius: R, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', background: hot ? C.brand : (dark ? 'rgba(255,255,255,0.10)' : C.ink) }}>
    <K.Ic n={n} s={Math.round(s * 0.5)} w={1.8} color="#fff" /></div>;
}
function Avatar({ src, name, s = 96, hot, dark }) {
  const ini = (name || '?').split(' ').map((x) => x[0]).slice(0, 2).join('');
  return <div style={{ width: s, height: s, borderRadius: '50%', flex: 'none', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: dark ? '#1E3A45' : C.teal100, color: ink(dark), fontFamily: F.head, fontWeight: 700, fontSize: s * 0.36,
    boxShadow: hot ? `0 0 0 4px ${C.brand}` : `0 0 0 3px ${dark ? 'rgba(255,255,255,0.15)' : '#fff'}` }}>
    {src ? <img src={src} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : ini}</div>;
}
function Sticker({ T, at, until, x, y, rot = -3, children, hot }) {
  const op = M.fade(T, at, until, 0.15); if (op <= 0) return null;
  const pp = Easing.easeOutBack(Math.min(1, Math.max(0, (T - at) / 0.32)));
  return <div style={{ position: 'absolute', left: x, top: y, opacity: op, transform: `scale(${(0.4 + 0.6 * pp).toFixed(3)}) rotate(${rot}deg)`, transformOrigin: '0 50%',
    padding: '16px 28px', borderRadius: R, background: hot ? C.brand : '#fff', color: hot ? '#fff' : C.ink, fontFamily: F.head, fontWeight: 800, fontSize: 56,
    boxShadow: '0 20px 50px rgba(0,0,0,0.28)', whiteSpace: 'nowrap' }}>{children}</div>;
}

// ---------------------------------------------------------------------------
// Chapters: a full-screen card ('off' zone) + YouTube chapter list.
//   chapter(t, title) registers a chapter; <ChapterCard T at n title/> draws the card.
// ---------------------------------------------------------------------------
window.__CHAPTERS = window.__CHAPTERS || [];
function chapters(list) { window.__CHAPTERS = list.map(([t, title]) => [+Math.max(0, t).toFixed(2), title]); }
function ChapterCard({ T, at, until, n, title, dark = true }) {
  const op = M.fade(T, at, until, 0.3); if (op <= 0) return null;
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: op, display: 'flex', flexDirection: 'column', justifyContent: 'center', paddingLeft: 180 }}>
      <div style={{ fontFamily: F.head, fontWeight: 700, fontSize: 38, letterSpacing: '0.16em', textTransform: 'uppercase', color: C.brand, ...M.enter(T, at + 0.1) }}>Part {n}</div>
      <div style={{ fontFamily: F.head, fontWeight: 800, fontSize: 120, lineHeight: 1.02, letterSpacing: '-0.03em', color: ink(dark), maxWidth: 1400, marginTop: 24, ...M.enter(T, at + 0.25, 0.55, 26) }}>{title}</div>
      <div style={{ height: 8, width: 220, borderRadius: 99, background: C.brand, marginTop: 40, transformOrigin: '0 50%', transform: `scaleX(${M.draw(T, at + 0.5, at + 1.0).toFixed(3)})` }} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// SFX cue list. Every layout change gets a whoosh; add hits as [kind, t, label].
// kinds: whoosh, pop, stamp, ticks, ding, click (scripts/sfx_mix.py)
// scripts/dump.mjs writes the cue sheet (out/cues.csv) from this list before mixing.
// ---------------------------------------------------------------------------
function setSfx(zs, hits) {
  const out = zs.slice(1).map((z) => ['whoosh', z[0] - 0.12, `layout → ${z[1]}`]).concat((hits || []).map((h) => [h[0], h[1], h[2] || '']));
  window.__SFX = out.filter((h) => isFinite(h[1])).map((h) => [h[0], +h[1].toFixed(3), h[2]]).sort((a, b) => a[1] - b[1]);
}

// One call per composition: the whole frame stack in the right order.
function Stage({ zs, children, keys, captions = true }) {
  return <>
    <Background zs={zs} />
    <Speaker zs={zs} />
    {children}
    {captions ? <Captions zs={zs} keys={keys} /> : null}
  </>;
}
