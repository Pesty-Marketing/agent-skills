// pesty-talking-head scenes: 12 motion-graphic scenes that fill the visual side of the frame.
// Concatenated after core.jsx (uses its globals: M, C, F, K, R, surface, focusRing, Pill, IconTile, ink, sub, frameOf, count, typed, stagger, Easing).
//
// Contract: function Scene({ T, zs, at, until, ...props })
//   - `at` / `until` = when the scene appears / leaves. Beat props are times (use w(/phrase/)); parts reveal when their words are said.
//   - Draws only inside box = frameOf(zs, at).box, scales to it, works on light and dark themes.
//   - ONE red (C.brand) focus object per scene; everything else ink / neutral / teal.
// Scenes: Photo, Device, List, ScriptBox, Stat, Bars, ProfileCard, Pipeline, People, Roadmap, Calendar, Metaphor, EndCard.

// ---- shared helpers --------------------------------------------------------
const rootStyle = (box, op) => ({ position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h, opacity: op });
const hair = (d) => (d ? 'rgba(255,255,255,0.30)' : 'rgba(0,35,48,0.22)');      // thin neutral lines
const soft = (d) => (d ? 'rgba(255,255,255,0.08)' : C.n100);                     // muted fills
const bt = (t, at, i, step = 1.5) => (t != null ? t : at + 0.4 + i * step);      // beat with fallback
// The speaker-side margin lives in core.jsx AREA; scenes use frameOf as is.
const sceneFrame = (zs, at) => frameOf(zs, at);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const centerCol = { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' };

// Red rounded-rect outline that draws itself. Pixel rect inside a positioned parent.
function RedBox({ T, at, x, y, w, h, r = 16, pad = 8 }) {
  const d = M.draw(T, at, at + 0.7); if (d <= 0) return null;
  const X = x - pad, Y = y - pad, Wd = w + pad * 2, Hd = h + pad * 2;
  return <svg style={{ position: 'absolute', left: X - 4, top: Y - 4, width: Wd + 8, height: Hd + 8, overflow: 'visible', pointerEvents: 'none' }}>
    <rect x={4} y={4} width={Wd} height={Hd} rx={r} fill={`rgba(217,4,41,${(0.08 * d).toFixed(3)})`} stroke={C.brand} strokeWidth={4} pathLength={1}
      strokeDasharray={1} strokeDashoffset={(1 - d).toFixed(4)} strokeLinecap="round" /></svg>;
}

// ---- 1. Photo --------------------------------------------------------------
// A real object / document in a tilted rounded frame, optional red mark on one part, optional caption pill.
// props: src, ratio (w/h of the image, default 1.4), mark {x,y,w,h,at} (fractions), caption, captionAt
// <Photo T={T} zs={ZS} at={w(/box of cookies/)} until={...} src="media/cookies.jpg" ratio={1.5} mark={{x:.3,y:.4,w:.3,h:.2,at:w(/radar/)}} caption="The cookie box" />
function Photo({ T, zs, at, until, src, ratio = 1.4, mark, caption, captionAt }) {
  const op = M.fade(T, at, until, 0.3); if (op <= 0) return null;
  const { box, dark } = sceneFrame(zs, at);
  const capH = caption ? 100 : 0;
  const fw = Math.min(box.w * 0.92, (box.h - capH - 30) * ratio), fh = fw / ratio;
  return (
    <div style={{ ...rootStyle(box, op), ...centerCol }}>
      <div style={{ position: 'relative', width: fw, height: fh, transform: `rotate(-2deg) scale(${(0.94 + 0.06 * Easing.easeOutCubic(clamp01((T - at) / 0.5))).toFixed(4)})`, ...M.enter(T, at, 0.5, 24) }}>
        <div style={{ position: 'absolute', inset: 0, borderRadius: R, overflow: 'hidden', background: '#fff', border: `${dark ? 3 : 2}px solid ${dark ? 'rgba(255,255,255,0.35)' : '#fff'}`, boxShadow: '0 30px 70px rgba(0,0,0,0.30)' }}>
          <img src={src} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        </div>
        {mark ? <RedBox T={T} at={mark.at} x={mark.x * fw} y={mark.y * fh} w={mark.w * fw} h={mark.h * fh} /> : null}
      </div>
      {caption ? <div style={{ marginTop: 30, ...M.enter(T, captionAt != null ? captionAt : at + 0.6) }}><Pill dark={dark}>{caption}</Pill></div> : null}
    </div>
  );
}

// ---- 2. Device -------------------------------------------------------------
// Phone or browser window holding a screenshot; red mark on part of it; optional slow scroll of a tall image.
// props: kind 'phone'|'browser', src, ratio (image w/h; tall images < 1), url (browser), mark {x,y,w,h,at} (fractions of the IMAGE),
//        scroll {at, until, to?} (to = fraction 0..1 of the way down, default 1), caption
// <Device T={T} zs={ZS} at={...} until={...} kind="browser" url="google.com/maps" src="media/maps.png" ratio={0.55} scroll={{at:t1, until:t2}} mark={{x:.1,y:.3,w:.6,h:.12,at:t3}} />
function Device({ T, zs, at, until, kind = 'browser', src, ratio, url = '', mark, scroll, caption }) {
  const op = M.fade(T, at, until, 0.3); if (op <= 0) return null;
  const { box, dark } = sceneFrame(zs, at);
  const phone = kind === 'phone';
  const rt = ratio || (phone ? 0.46 : 1.6);
  const capH = caption ? 96 : 0;
  const H0 = box.h - capH - 10;
  let fw, fh, vx, vy, vw, vh, bar = 0;
  if (phone) { fh = H0; fw = Math.min(box.w, fh * 0.49); const bz = 14; vx = bz; vy = bz; vw = fw - 2 * bz; vh = fh - 2 * bz; }
  else { fw = Math.min(box.w, 1100); fh = H0; bar = 66; vx = 0; vy = bar; vw = fw; vh = fh - bar; }
  const iw = vw, ih = vw / rt, maxS = Math.max(0, ih - vh);
  const sc = scroll ? M.glide(T, scroll.at, scroll.until, 0, maxS * (scroll.to != null ? scroll.to : 1), Easing.easeInOutSine) : 0;
  const bezel = dark ? '#2A4550' : C.ink;
  return (
    <div style={{ ...rootStyle(box, op), ...centerCol }}>
      <div style={{ position: 'relative', width: fw, height: fh, ...M.enter(T, at, 0.5, 26) }}>
        {phone
          ? <div style={{ position: 'absolute', inset: 0, borderRadius: 58, background: bezel, boxShadow: `0 30px 70px rgba(0,0,0,0.35)${dark ? ', 0 0 0 2px rgba(255,255,255,0.3)' : ''}` }} />
          : <div style={{ position: 'absolute', inset: 0, ...surface(dark) }} />}
        <div style={{ position: 'absolute', left: vx, top: vy, width: vw, height: vh, overflow: 'hidden', borderRadius: phone ? 44 : `0 0 ${R}px ${R}px`, background: '#fff' }}>
          <div style={{ position: 'absolute', left: 0, top: -sc, width: iw, height: ih }}>
            <img src={src} style={{ width: iw, height: ih, display: 'block' }} />
            {mark ? <RedBox T={T} at={mark.at} x={mark.x * iw} y={mark.y * ih} w={mark.w * iw} h={mark.h * ih} /> : null}
          </div>
        </div>
        {phone ? <div style={{ position: 'absolute', left: fw / 2 - 52, top: 24, width: 104, height: 28, borderRadius: 99, background: bezel }} /> : (
          <div style={{ position: 'absolute', left: 0, top: 0, right: 0, height: bar, display: 'flex', alignItems: 'center', gap: 14, padding: '0 24px', borderBottom: `1.5px solid ${hair(dark)}` }}>
            {[0, 1, 2].map((i) => <div key={i} style={{ width: 16, height: 16, borderRadius: 99, background: hair(dark) }} />)}
            <div style={{ flex: 1, marginLeft: 16, height: 44, borderRadius: 99, background: soft(dark), display: 'flex', alignItems: 'center', gap: 12, padding: '0 20px', fontFamily: F.body, fontWeight: 600, fontSize: 28, color: sub(dark), whiteSpace: 'nowrap', overflow: 'hidden' }}>
              <K.Ic n="lock" s={24} w={2} color={sub(dark)} />{url}</div>
          </div>)}
      </div>
      {caption ? <div style={{ marginTop: 28, ...M.enter(T, at + 0.7) }}><Pill dark={dark}>{caption}</Pill></div> : null}
    </div>
  );
}

// ---- 3. List ---------------------------------------------------------------
// Numbered list / chapter list. The item being talked about is a red pill; earlier ones go muted with a check.
// props: items [{text, at}] (2-6 items, short), title (optional small label above)
// <List T={T} zs={ZS} at={t0} until={t9} items={[{text:'Audit your profile', at:w(/audit/)}, {text:'Fix the categories', at:w(/categor/)}]} />
function List({ T, zs, at, until, items, title }) {
  const op = M.fade(T, at, until, 0.3); if (op <= 0) return null;
  const { box, dark } = sceneFrame(zs, at);
  const n = items.length, gap = 22, titleH = title ? 80 : 0;
  const rh = Math.min(112, (box.h - titleH - gap * (n - 1)) / n), rw = Math.min(box.w, 1000);
  const times = items.map((it, i) => bt(it.at, at, i, 2));
  let cur = -1; times.forEach((t, i) => { if (T >= t) cur = i; });
  return (
    <div style={{ ...rootStyle(box, op), ...centerCol }}>
      <div style={{ width: rw }}>
        {title ? <div style={{ height: titleH, fontFamily: F.head, fontWeight: 700, fontSize: 34, letterSpacing: '0.14em', textTransform: 'uppercase', color: sub(dark), ...M.enter(T, at + 0.1) }}>{title}</div> : null}
        {items.map((it, i) => {
          const hot = i === cur, done = i < cur, shown = T >= times[i];
          if (!shown) return <div key={i} style={{ height: rh, marginTop: i ? gap : 0 }} />;
          return (
            <div key={i} style={{ height: rh, marginTop: i ? gap : 0, borderRadius: 999, display: 'flex', alignItems: 'center', gap: 28, padding: `0 ${rh * 0.28}px 0 ${rh * 0.14}px`,
              background: hot ? C.brand : soft(dark), border: hot ? 'none' : `1.5px solid ${hair(dark)}`, color: hot ? '#fff' : ink(dark), opacity: done ? 0.55 : 1,
              boxShadow: hot ? '0 18px 44px rgba(217,4,41,0.30)' : 'none', ...M.enter(T, times[i], 0.45, 22) }}>
              <div style={{ width: rh * 0.72, height: rh * 0.72, borderRadius: '50%', flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: hot ? 'rgba(255,255,255,0.22)' : (dark ? 'rgba(255,255,255,0.14)' : '#fff'), fontFamily: F.head, fontWeight: 800, fontSize: 40 }}>
                {done ? <K.Ic n="check" s={40} w={3} color={ink(dark)} /> : i + 1}</div>
              <div style={{ fontFamily: F.head, fontWeight: 700, fontSize: 46, letterSpacing: '-0.01em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it.text}</div>
            </div>);
        })}
      </div>
    </div>
  );
}

// ---- 4. ScriptBox ----------------------------------------------------------
// A card with a small label and a quote typed out; the key phrase gets a red underline once fully typed.
// props: label, text, keyPhrase (substring of text), typeAt (default at+0.5), cps (default 22), icon (default message-square)
// <ScriptBox T={T} zs={ZS} at={t0} until={t9} label="What to say" text="I noticed your Maps listing is missing hours." keyPhrase="missing hours" typeAt={w(/noticed/)} />
function ScriptBox({ T, zs, at, until, label, text, keyPhrase, typeAt, cps = 22, icon = 'message-square' }) {
  const op = M.fade(T, at, until, 0.3); if (op <= 0) return null;
  const { box, dark } = sceneFrame(zs, at);
  const t0 = typeAt != null ? typeAt : at + 0.5;
  const shown = typed(T, t0, text, cps), doneAt = t0 + text.length / cps;
  const size = text.length > 130 ? 42 : text.length > 80 ? 50 : 60;
  const ki = keyPhrase ? text.indexOf(keyPhrase) : -1;
  const segs = ki < 0 ? [[text, 0, false]] : [[text.slice(0, ki), 0, false], [keyPhrase, ki, true], [text.slice(ki + keyPhrase.length), ki + keyPhrase.length, false]];
  const ul = M.draw(T, doneAt + 0.1, doneAt + 0.6);
  const piece = (s, st) => { const k = Math.max(0, Math.min(s.length, shown.length - st)); return <><span>{s.slice(0, k)}</span><span style={{ color: 'transparent' }}>{s.slice(k)}</span></>; };
  return (
    <div style={{ ...rootStyle(box, op), ...centerCol }}>
      <div style={{ width: Math.min(box.w, 1040), padding: '44px 56px 56px', ...surface(dark), ...M.enter(T, at, 0.5, 24) }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, paddingBottom: 24, borderBottom: `1.5px solid ${hair(dark)}`, marginBottom: 36 }}>
          <K.Ic n={icon} s={36} w={2} color={sub(dark)} />
          <div style={{ fontFamily: F.head, fontWeight: 700, fontSize: 32, letterSpacing: '0.12em', textTransform: 'uppercase', color: sub(dark) }}>{label}</div>
        </div>
        <div style={{ fontFamily: F.body, fontWeight: 600, fontSize: size, lineHeight: 1.32, color: ink(dark), letterSpacing: '-0.01em' }}>
          <span style={{ fontFamily: F.head, fontWeight: 800, color: dark ? C.teal300 : C.teal400 }}>“</span>
          {segs.map(([s, st, key], i) => key
            ? <span key={i} style={{ position: 'relative', fontWeight: 700 }}>{piece(s, st)}
                <span style={{ position: 'absolute', left: 0, right: 0, bottom: '-0.04em', height: '0.1em', borderRadius: 99, background: C.brand, transformOrigin: '0 50%', transform: `scaleX(${ul.toFixed(4)})` }} /></span>
            : <span key={i}>{piece(s, st)}</span>)}
          <span style={{ fontFamily: F.head, fontWeight: 800, color: dark ? C.teal300 : C.teal400, opacity: shown.length >= text.length ? 1 : 0 }}>”</span>
        </div>
      </div>
    </div>
  );
}

// ---- 5a. Stat --------------------------------------------------------------
// Hero count-up number with label and an optional comparison line.
// props: to, from (0), prefix, suffix, decimals (0), label, was (string, e.g. "was 12"), wasAt, countFor (seconds, 1.4), hot (red number, default true)
// <Stat T={T} zs={ZS} at={w(/97/)} until={...} from={97} to={63} prefix="#" label="Gulf Shore Pest on the local list" was="was #97" wasAt={w(/63/)} />
function Stat({ T, zs, at, until, to, from = 0, prefix = '', suffix = '', decimals = 0, label, was, wasAt, countFor = 1.4, hot = true }) {
  const op = M.fade(T, at, until, 0.3); if (op <= 0) return null;
  const { box, dark } = sceneFrame(zs, at);
  const v = M.glide(T, at + 0.3, at + 0.3 + countFor, from, to, Easing.easeOutCubic);
  const num = decimals ? v.toFixed(decimals) : Math.round(v).toLocaleString('en-US');
  const len = (prefix + num + suffix).length, size = len <= 4 ? 220 : len <= 6 ? 190 : len <= 8 ? 150 : 120;
  return (
    <div style={{ ...rootStyle(box, op), ...centerCol, textAlign: 'center' }}>
      <div style={{ fontFamily: F.head, fontWeight: 800, fontSize: size, lineHeight: 1, letterSpacing: '-0.04em', color: hot ? C.brand : ink(dark), fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', ...M.pop(T, at, 0.5) }}>
        {prefix}{num}<span style={{ fontSize: '0.6em', letterSpacing: '-0.02em' }}>{suffix}</span></div>
      <div style={{ marginTop: 34, fontFamily: F.body, fontWeight: 600, fontSize: 48, lineHeight: 1.2, color: ink(dark), maxWidth: box.w * 0.9, textWrap: 'balance', ...M.enter(T, at + 0.8) }}>{label}</div>
      {was ? <div style={{ marginTop: 34, ...M.enter(T, bt(wasAt, at, 1, 2.5)) }}><Pill dark={dark} style={{ height: 72, fontSize: 36, color: sub(dark) }}>{was}</Pill></div> : null}
    </div>
  );
}

// ---- 5b. Bars --------------------------------------------------------------
// 2-6 bars growing on beats with values; one bar red.
// props: bars [{label, value, at}], focus (index, default last), prefix, suffix, title (optional)
// <Bars T={T} zs={ZS} at={t0} until={t9} bars={[{label:'Before', value:12, at:t1}, {label:'After', value:41, at:t2}]} suffix=" leads" />
function Bars({ T, zs, at, until, bars, focus, prefix = '', suffix = '', title }) {
  const op = M.fade(T, at, until, 0.3); if (op <= 0) return null;
  const { box, dark } = sceneFrame(zs, at);
  const n = bars.length, f = focus != null ? focus : n - 1, mx = Math.max(...bars.map((b) => b.value));
  const titleH = title ? 70 : 0, labH = 92, valH = 70, ch = box.h - titleH - labH - valH, slot = box.w / n, bw = Math.min(190, slot * 0.58);
  return (
    <div style={rootStyle(box, op)}>
      {title ? <div style={{ height: titleH, textAlign: 'center', fontFamily: F.head, fontWeight: 700, fontSize: 34, letterSpacing: '0.14em', textTransform: 'uppercase', color: sub(dark), ...M.enter(T, at + 0.1) }}>{title}</div> : null}
      <div style={{ position: 'absolute', left: 0, right: 0, top: titleH + valH + ch, height: 2, background: hair(dark) }} />
      {bars.map((b, i) => {
        const t = bt(b.at, at, i, 2), d = M.draw(T, t, t + 0.9), h = Math.max(0.001, (b.value / mx) * ch * d), hot = i === f;
        const val = Math.round(b.value * d);
        return (
          <div key={i} style={{ position: 'absolute', left: slot * i + (slot - bw) / 2, width: bw, top: 0, height: box.h, opacity: T >= t ? 1 : 0 }}>
            <div style={{ position: 'absolute', left: 0, right: 0, top: titleH + valH + ch - h - valH - 12, height: valH, textAlign: 'center', fontFamily: F.head, fontWeight: 800, fontSize: 54, lineHeight: `${valH}px`, color: hot ? C.brand : ink(dark), whiteSpace: 'nowrap' }}>{prefix}{val}{suffix}</div>
            <div style={{ position: 'absolute', left: 0, right: 0, bottom: labH + 0, top: titleH + valH + ch - h, borderRadius: `${R}px ${R}px 0 0`, background: hot ? C.brand : (dark ? C.teal300 : C.ink), boxShadow: hot ? '0 18px 44px rgba(217,4,41,0.28)' : 'none' }} />
            <div style={{ position: 'absolute', left: -slot * 0.2, right: -slot * 0.2, bottom: 0, height: labH, paddingTop: 22, textAlign: 'center', fontFamily: F.body, fontWeight: 600, fontSize: 32, lineHeight: 1.2, color: ink(dark) }}>{b.label}</div>
          </div>);
      })}
    </div>
  );
}

// ---- 6. ProfileCard --------------------------------------------------------
// Google Business Profile style card. Fields reveal on beats; `focus` field is red with a red ring.
// props: name, rating (4.8), reviews (214), category, address, hours, focus ('name'|'rating'|'reviews'|'category'|'address'|'hours'),
//        beats {name, rating, reviews, category, address, hours} (times; missing ones follow in order)
// <ProfileCard T={T} zs={ZS} at={t0} until={t9} name="Orlando Pest Pros" rating={4.8} reviews={214} category="Pest control service" address="123 Main St, Orlando FL" hours="Open · Closes 6 PM" focus="reviews" beats={{rating: w(/stars/)}} />
const STAR = 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z';
function Stars({ T, at, rating, dark, hot, s = 58 }) {
  const col = hot ? C.brand : ink(dark);
  return <div style={{ display: 'flex', gap: 6 }}>{[0, 1, 2, 3, 4].map((k) => {
    const fr = clamp01(rating - k), t = stagger(at, k, 0.12);
    return <div key={k} style={{ position: 'relative', width: s, height: s, ...M.pop(T, t, 0.4) }}>
      <svg viewBox="0 0 24 24" width={s} height={s} style={{ position: 'absolute', inset: 0 }}><path d={STAR} fill={dark ? 'rgba(255,255,255,0.14)' : C.n200} stroke="none" /></svg>
      <div style={{ position: 'absolute', left: 0, top: 0, height: s, width: s * fr, overflow: 'hidden' }}>
        <svg viewBox="0 0 24 24" width={s} height={s}><path d={STAR} fill={col} /></svg></div></div>;
  })}</div>;
}
function ProfileCard({ T, zs, at, until, name, rating, reviews, category, address, hours, focus, beats = {} }) {
  const op = M.fade(T, at, until, 0.3); if (op <= 0) return null;
  const { box, dark } = sceneFrame(zs, at);
  const order = ['name', 'rating', 'reviews', 'category', 'address', 'hours'];
  const tm = {}; order.forEach((k, i) => { tm[k] = bt(beats[k], at, i, 1.1); });
  const Row = ({ id, children }) => {
    if (T < tm[id]) return <div style={{ minHeight: 84 }} />;
    const hot = focus === id, ring = M.draw(T, tm[id] + 0.3, tm[id] + 0.7);
    return <div style={{ minHeight: 84, display: 'flex', alignItems: 'center', gap: 20, padding: '6px 22px', margin: '0 -22px', borderRadius: 18, color: hot ? C.brand : ink(dark),
      boxShadow: hot ? `0 0 0 ${(3 * ring).toFixed(2)}px ${C.brand}` : 'none', ...M.enter(T, tm[id], 0.45, 16) }}>{children}</div>;
  };
  const txt = { fontFamily: F.body, fontWeight: 600, fontSize: 38, lineHeight: 1.2 };
  const ic = (n, id) => <K.Ic n={n} s={42} w={2} color={focus === id ? C.brand : sub(dark)} />;
  return (
    <div style={{ ...rootStyle(box, op), ...centerCol }}>
      <div style={{ width: Math.min(box.w, 1000), padding: '40px 56px 44px', ...surface(dark), ...M.enter(T, at, 0.5, 24) }}>
        <Row id="name"><IconTile n="home" s={78} dark={dark} hot={false} />
          <div style={{ fontFamily: F.head, fontWeight: 800, fontSize: 58, letterSpacing: '-0.02em', lineHeight: 1.05 }}>{name}</div></Row>
        <div style={{ display: 'flex', alignItems: 'center', gap: 0 }}>
          <Row id="rating"><div style={{ fontFamily: F.head, fontWeight: 800, fontSize: 56 }}>{rating.toFixed(1)}</div><Stars T={T} at={tm.rating + 0.1} rating={rating} dark={dark} hot={focus === 'rating'} /></Row>
          <div style={{ width: 44 }} />
          <Row id="reviews"><div style={{ fontFamily: F.head, fontWeight: 700, fontSize: 40 }}>({reviews} reviews)</div></Row>
        </div>
        <Row id="category"><div style={txt}>{category}</div></Row>
        <Row id="address">{ic('map-pin', 'address')}<div style={txt}>{address}</div></Row>
        <Row id="hours">{ic('clock', 'hours')}<div style={txt}>{hours}</div></Row>
      </div>
    </div>
  );
}

// ---- 7. Pipeline -----------------------------------------------------------
// 3-6 steps as icon tiles joined by arrows that draw on; each node lights up on its beat. Wraps to 2 rows above 4 steps.
// props: steps [{icon, label, at}], focus (index of the red node, default last)
// <Pipeline T={T} zs={ZS} at={t0} until={t9} steps={[{icon:'search', label:'Search', at:t1}, {icon:'map-pin', label:'Maps', at:t2}, {icon:'phone', label:'Call', at:t3}]} focus={2} />
function Pipeline({ T, zs, at, until, steps, focus }) {
  const op = M.fade(T, at, until, 0.3); if (op <= 0) return null;
  const { box, dark } = sceneFrame(zs, at);
  const n = steps.length, f = focus != null ? focus : n - 1, per = n <= 4 ? n : Math.ceil(n / 2), rows = Math.ceil(n / per);
  const cw = box.w / per, S = 140, half = S / 2;
  const cyOf = (r) => (rows === 1 ? box.h * 0.42 : r === 0 ? 140 : 520);
  const pos = steps.map((_, i) => ({ x: cw * ((i % per) + 0.5), y: cyOf(Math.floor(i / per)) }));
  const times = steps.map((s, i) => bt(s.at, at, i, 1.8));
  const lc = dark ? 'rgba(255,255,255,0.6)' : C.n400;
  const arrows = steps.slice(1).map((_, k) => {
    const i = k + 1, a = pos[k], b = pos[i], d = M.draw(T, times[i] - 0.5, times[i]); if (d <= 0) return null;
    const wrap = Math.floor(k / per) !== Math.floor(i / per);
    let path, hx, hy;
    if (!wrap) { path = `M ${a.x + half + 16} ${a.y} H ${b.x - half - 16}`; hx = b.x - half - 16; hy = b.y; }
    else { const r1 = a.x + half + 16, bx = a.x + cw * 0.42, ym = (a.y + b.y) / 2 + 20, l = b.x - cw * 0.42; path = `M ${r1} ${a.y} H ${bx} V ${ym} H ${l} V ${b.y} H ${b.x - half - 16}`; hx = b.x - half - 16; hy = b.y; }
    return <g key={k}><path d={path} fill="none" stroke={lc} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={(1 - d).toFixed(4)} />
      <polyline points={`${hx - 14},${hy - 12} ${hx},${hy} ${hx - 14},${hy + 12}`} fill="none" stroke={lc} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" opacity={d > 0.92 ? 1 : 0} /></g>;
  });
  return (
    <div style={rootStyle(box, op)}>
      <svg style={{ position: 'absolute', left: 0, top: 0, width: box.w, height: box.h, overflow: 'visible' }}>{arrows}</svg>
      {steps.map((s, i) => {
        const on = T >= times[i], p = pos[i];
        return (
          <div key={i} style={{ position: 'absolute', left: p.x - cw / 2, width: cw, top: p.y - half, ...centerCol, justifyContent: 'flex-start' }}>
            <div style={{ width: S, height: S, borderRadius: R, flex: 'none', ...(on ? M.pop(T, times[i], 0.45) : { border: `2px dashed ${hair(dark)}`, opacity: 0.8 }) }}>
              {on ? <IconTile n={s.icon} s={S} hot={i === f} dark={dark} /> : null}</div>
            <div style={{ marginTop: 18, padding: '0 14px', textAlign: 'center', fontFamily: F.head, fontWeight: 700, fontSize: 36, lineHeight: 1.15, color: ink(dark), opacity: on ? 1 : 0.35 }}>{s.label}</div>
          </div>);
      })}
    </div>
  );
}

// ---- 8. People -------------------------------------------------------------
// Field of person circles; on hotAt a given number turn red one by one, with a counter + label.
// props: cols (10), rows (4), hot (how many turn red), hotAt, label ("of 40 never call back"), counter (show the count, default true), popFor
// <People T={T} zs={ZS} at={t0} until={t9} cols={10} rows={4} hot={12} hotAt={w(/three in ten/)} label="of 40 callers hang up" />
function People({ T, zs, at, until, cols = 10, rows = 4, hot = 3, hotAt, label, counter = true }) {
  const op = M.fade(T, at, until, 0.3); if (op <= 0) return null;
  const { box, dark } = sceneFrame(zs, at);
  const total = cols * rows, labH = 120;
  const cell = Math.min((box.w * 0.94) / cols, (box.h - labH - 20) / rows), d = cell * 0.78;
  const gw = cell * cols, gh = cell * rows, gx = (box.w - gw) / 2, gy = ((box.h - labH - gh) / 2);
  const step = Math.min(0.2, 2.4 / Math.max(1, hot)), t0 = hotAt != null ? hotAt : at + 1.5;
  const hotIdx = {}; for (let k = 0; k < hot; k++) hotIdx[Math.floor(((k + 0.5) * total) / hot)] = k;
  const nowHot = Math.max(0, Math.min(hot, Math.floor((T - t0) / step) + 1));
  return (
    <div style={rootStyle(box, op)}>
      {Array.from({ length: total }, (_, i) => {
        const r = Math.floor(i / cols), c = i % cols, k = hotIdx[i], isHot = k != null && T >= t0 + k * step;
        const bump = isHot ? Math.sin(Math.PI * clamp01((T - (t0 + k * step)) / 0.35)) * 0.22 : 0;
        return <div key={i} style={{ position: 'absolute', left: gx + c * cell + (cell - d) / 2, top: gy + r * cell + (cell - d) / 2, width: d, height: d, borderRadius: '50%',
          display: 'flex', alignItems: 'center', justifyContent: 'center', background: isHot ? C.brand : (dark ? '#1E3A45' : C.teal100), transform: `scale(${(1 + bump).toFixed(3)})`,
          ...(isHot ? {} : M.pop(T, stagger(at + 0.1, i, 0.02), 0.4)) }}>
          <K.Ic n="user" s={Math.round(d * 0.5)} w={2} color={isHot ? '#fff' : (dark ? C.teal200 : C.ink)} /></div>;
      })}
      {T >= t0 + 0.2 && label ? <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: labH, ...centerCol, ...M.enter(T, t0 + 0.2) }}>
        <Pill dark={dark} style={{ height: 88, fontSize: 44, padding: '0 40px' }}>
          {counter ? <span style={{ color: C.brand, fontSize: 56, fontWeight: 800, minWidth: 64, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{nowHot}</span> : null}{label}</Pill></div> : null}
    </div>
  );
}

// ---- 9. Roadmap ------------------------------------------------------------
// Horizontal timeline: line draws left to right, milestone dots pop on beats; one milestone is red.
// props: milestones [{date, text, at}] (3-5), focus (index, default last)
// <Roadmap T={T} zs={ZS} at={t0} until={t9} milestones={[{date:'Dec', text:'Audit', at:t1}, {date:'Jan', text:'Fix profiles', at:t2}, {date:'Mar', text:'Top 3 in Maps', at:t3}]} />
function Roadmap({ T, zs, at, until, milestones, focus }) {
  const op = M.fade(T, at, until, 0.3); if (op <= 0) return null;
  const { box, dark } = sceneFrame(zs, at);
  const n = milestones.length, f = focus != null ? focus : n - 1, lw = box.w / n, ly = box.h * 0.5;
  const xs = milestones.map((_, i) => lw * (i + 0.5)), times = milestones.map((m, i) => bt(m.at, at, i, 2));
  let ext = xs[0];
  milestones.forEach((_, i) => { if (i) ext = Math.max(ext, xs[i - 1] + (xs[i] - xs[i - 1]) * M.draw(T, times[i] - 0.7, times[i])); });
  return (
    <div style={rootStyle(box, op)}>
      <div style={{ position: 'absolute', left: xs[0], width: xs[n - 1] - xs[0], top: ly - 1.5, height: 3, background: dark ? 'rgba(255,255,255,0.12)' : C.n200 }} />
      <div style={{ position: 'absolute', left: xs[0], width: Math.max(0, ext - xs[0]), top: ly - 3, height: 6, borderRadius: 99, background: dark ? '#fff' : C.ink }} />
      {milestones.map((m, i) => {
        const on = T >= times[i], hot = i === f, ds = hot ? 68 : 48;
        if (!on) return null;
        return (
          <div key={i} style={{ position: 'absolute', left: xs[i] - lw / 2, width: lw, top: 0, height: box.h }}>
            <div style={{ position: 'absolute', left: lw / 2 - ds / 2, top: ly - ds / 2, width: ds, height: ds, borderRadius: '50%', background: hot ? C.brand : (dark ? '#fff' : C.ink),
              boxShadow: hot ? `0 0 0 10px rgba(217,4,41,0.20)` : `0 0 0 6px ${dark ? '#0B1A20' : '#F4F3EF'}`, ...M.pop(T, times[i], 0.45) }} />
            <div style={{ position: 'absolute', left: 0, right: 0, bottom: box.h - ly + 64, textAlign: 'center', fontFamily: F.head, fontWeight: 800, fontSize: 68, letterSpacing: '-0.02em', color: hot ? C.brand : ink(dark), ...M.enter(T, times[i] + 0.1) }}>{m.date}</div>
            <div style={{ position: 'absolute', left: 8, right: 8, top: ly + 64, textAlign: 'center', fontFamily: F.body, fontWeight: 600, fontSize: 38, lineHeight: 1.25, color: ink(dark), textWrap: 'balance', ...M.enter(T, times[i] + 0.2) }}>{m.text}</div>
          </div>);
      })}
    </div>
  );
}

// ---- 10. Calendar ----------------------------------------------------------
// Month grid; days get marked on beats; one day is red.
// props: title ("December"), startDay (weekday of the 1st, 0=Sun), days (31), marks [{day, kind:'dot'|'cross'|'fill', at}], focus (day number: its mark is red)
// <Calendar T={T} zs={ZS} at={t0} until={t9} title="December" startDay={2} marks={[{day:9, kind:'cross', at:t1}, {day:16, kind:'fill', at:t2}]} focus={16} />
function Calendar({ T, zs, at, until, title, startDay = 0, days = 31, marks = [], focus }) {
  const op = M.fade(T, at, until, 0.3); if (op <= 0) return null;
  const { box, dark } = sceneFrame(zs, at);
  const rows = Math.ceil((startDay + days) / 7), hdr = 84, dn = 52, pad = 28;
  const cw = (Math.min(box.w, 1060) - pad * 2) / 7, ch = Math.min(110, (box.h - hdr - dn - pad * 2) / rows), cs = Math.min(cw, ch) * 0.82;
  const mk = {}; marks.forEach((m, i) => { mk[m.day] = { ...m, t: bt(m.at, at, i, 1.6) }; });
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return (
    <div style={{ ...rootStyle(box, op), ...centerCol }}>
      <div style={{ width: cw * 7 + pad * 2, height: hdr + dn + ch * rows + pad * 2, position: 'relative', ...surface(dark), ...M.enter(T, at, 0.5, 24) }}>
        <div style={{ position: 'absolute', left: pad + 8, top: pad - 4, height: hdr, fontFamily: F.head, fontWeight: 800, fontSize: 60, letterSpacing: '-0.02em', color: ink(dark), lineHeight: `${hdr}px` }}>{title}</div>
        {names.map((nm, c) => <div key={c} style={{ position: 'absolute', left: pad + c * cw, width: cw, top: pad + hdr, height: dn, textAlign: 'center', fontFamily: F.body, fontWeight: 600, fontSize: 28, lineHeight: `${dn}px`, color: sub(dark) }}>{nm}</div>)}
        {Array.from({ length: days }, (_, i) => {
          const day = i + 1, p = startDay + i, c = p % 7, r = Math.floor(p / 7), m = mk[day], on = m && T >= m.t, hot = on && focus === day;
          const col = hot ? C.brand : ink(dark), fill = on && m.kind === 'fill';
          return (
            <div key={day} style={{ position: 'absolute', left: pad + c * cw, width: cw, top: pad + hdr + dn + r * ch, height: ch, ...centerCol }}>
              {fill ? <div style={{ position: 'absolute', width: cs, height: cs, borderRadius: '50%', background: hot ? C.brand : (dark ? '#fff' : C.ink), ...M.pop(T, m.t, 0.4) }} /> : null}
              <div style={{ position: 'relative', fontFamily: F.head, fontWeight: 700, fontSize: 38, color: fill ? (dark && !hot ? C.ink : '#fff') : (on && m.kind === 'cross' ? sub(dark) : ink(dark)) }}>{day}</div>
              {on && m.kind === 'dot' ? <div style={{ position: 'absolute', bottom: ch * 0.06, width: 16, height: 16, borderRadius: '50%', background: col, ...M.pop(T, m.t, 0.4) }} /> : null}
              {on && m.kind === 'cross' ? <svg style={{ position: 'absolute', width: cs, height: cs }} viewBox="0 0 10 10">
                {[['1.5,1.5', '8.5,8.5'], ['8.5,1.5', '1.5,8.5']].map(([a, b], k) => { const d = M.draw(T, m.t + k * 0.12, m.t + k * 0.12 + 0.3); const [x1, y1] = a.split(','), [x2, y2] = b.split(',');
                  return <line key={k} x1={x1} y1={y1} x2={+x1 + (x2 - x1) * d} y2={+y1 + (y2 - y1) * d} stroke={col} strokeWidth={0.45} strokeLinecap="round" />; })}</svg> : null}
            </div>);
        })}
      </div>
    </div>
  );
}

// ---- 11. Metaphor ----------------------------------------------------------
// Two big icon tiles with a connector glyph; the right side (the metaphor) is red.
// props: left {icon, label}, right {icon, label}, glyph ('=', '→', 'vs'), beats [left, glyph, right, caption], caption
// <Metaphor T={T} zs={ZS} at={t0} until={t9} left={{icon:'map-pin', label:'Google Business Profile'}} right={{icon:'home', label:'Your storefront'}} glyph="=" beats={[t1,t2,t3,t4]} caption="Customers judge it before they walk in" />
function Metaphor({ T, zs, at, until, left, right, glyph = '=', beats = [], caption }) {
  const op = M.fade(T, at, until, 0.3); if (op <= 0) return null;
  const { box, dark } = sceneFrame(zs, at);
  const [tl, tg, tr, tc] = [bt(beats[0], at, 0, 1.4), bt(beats[1], at, 1, 1.4), bt(beats[2], at, 2, 1.4), bt(beats[3], at, 3, 1.4)];
  const S = Math.min(280, (box.w - 260) / 2);
  const side = (o, t, hot) => (
    <div style={{ width: S + 60, ...centerCol, ...M.pop(T, t, 0.5), opacity: undefined }}>
      <div style={{ opacity: clamp01((T - t) * 3), ...centerCol }}>
        <div style={{ width: S, height: S, borderRadius: R + 8, ...centerCol, background: hot ? C.brand : (dark ? 'rgba(255,255,255,0.10)' : C.ink), boxShadow: hot ? '0 24px 60px rgba(217,4,41,0.30)' : '0 24px 60px rgba(0,35,48,0.15)' }}>
          <K.Ic n={o.icon} s={Math.round(S * 0.5)} w={1.8} color="#fff" /></div>
        <div style={{ marginTop: 28, textAlign: 'center', fontFamily: F.head, fontWeight: 800, fontSize: 44, lineHeight: 1.12, letterSpacing: '-0.015em', color: ink(dark), textWrap: 'balance' }}>{o.label}</div>
      </div></div>);
  return (
    <div style={{ ...rootStyle(box, op), ...centerCol }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0, marginTop: caption ? -40 : 0 }}>
        {side(left, tl, false)}
        <div style={{ width: 140, textAlign: 'center', fontFamily: F.head, fontWeight: 800, fontSize: glyph.length > 1 && /^[a-z]+$/i.test(glyph) ? 80 : 150, color: sub(dark), marginTop: -70, ...M.pop(T, tg, 0.4) }}>{glyph}</div>
        {side(right, tr, true)}
      </div>
      {caption ? <div style={{ marginTop: 44, ...M.enter(T, tc) }}><Pill dark={dark} style={{ height: 76, fontSize: 36 }}>{caption}</Pill></div> : null}
    </div>
  );
}

// ---- 12. EndCard -----------------------------------------------------------
// Final 'off' zone: logo, big line, red button, URL, subscribe line; elements stagger in.
// props: title, button, url, subline
// <EndCard T={T} zs={ZS} at={t0} until={t9} title="Book a 15-minute call" button="Book a time" url="pestymarketing.com/call" subline="Subscribe for weekly pest marketing breakdowns" />
function EndCard({ T, zs, at, until, title, button, url, subline }) {
  const op = M.fade(T, at, until, 0.3); if (op <= 0) return null;
  const { box, dark } = sceneFrame(zs, at);
  return (
    <div style={{ ...rootStyle(box, op), ...centerCol, textAlign: 'center' }}>
      <div style={M.enter(T, at + 0.1)}><K.Logo white={dark} height={84} /></div>
      <div style={{ marginTop: 40, fontFamily: F.head, fontWeight: 800, fontSize: 118, lineHeight: 1.02, letterSpacing: '-0.03em', color: ink(dark), whiteSpace: 'nowrap', ...M.enter(T, at + 0.4, 0.55, 26) }}>{title}</div>
      <div style={{ marginTop: 44, ...M.pop(T, at + 0.9, 0.5) }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 20, height: 112, padding: '0 56px', borderRadius: 999, background: C.brand, color: '#fff', fontFamily: F.head, fontWeight: 800, fontSize: 52, boxShadow: '0 20px 50px rgba(217,4,41,0.35)' }}>
          {button}<K.Ic n="arrow-right" s={52} w={2.4} color="#fff" /></div></div>
      <div style={{ marginTop: 34, fontFamily: F.body, fontWeight: 600, fontSize: 44, color: ink(dark), ...M.enter(T, at + 1.4) }}>{url}</div>
      <div style={{ marginTop: 22, fontFamily: F.body, fontWeight: 500, fontSize: 32, color: sub(dark), ...M.enter(T, at + 1.9) }}>{subline}</div>
    </div>
  );
}
