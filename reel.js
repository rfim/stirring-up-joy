/* Stirring Up Joy batch reel: a 36 s, 9:16 promo video drawn on a canvas from the current batch.
 * Every frame is a pure function of time (draw(ctx, t, assets)), so the same code renders the reel
 * frame by frame offline and records it live in the kitchen. Timed to a 120 BPM grid: one beat every
 * 0.5 s, every cut and word lands on a beat. One visual language: round stamps and the round iris
 * between shots. The last frame matches the first, so the reel loops. */
(function () {
  const W = 1080, H = 1920, BPM = 120, BEAT = 60 / BPM, DURATION = 36;
  const C = { paper: '#faf6f1', ink: '#2b1d16', sambal: '#e0532e', butter: '#fbe7a6', mint: '#d6efdd', blush: '#f9d9cf', sky: '#d8e8f6', white: '#ffffff', soft: '#7a6a60' };
  const DISPLAY = '"Lilita One", "Nunito", system-ui, sans-serif', BODY = '"Nunito", system-ui, sans-serif';
  // Chapters (seconds). The intro and end card sit outside the chapter bar.
  const CH = [
    { id: 'menu', label: 'Menu', a: 4, b: 16 },
    { id: 'order', label: 'Pre-order', a: 16, b: 22 },
    { id: 'pickup', label: 'Pick up', a: 22, b: 28 },
    { id: 'joy', label: 'Joy Card', a: 28, b: 33 },
  ];
  
  // ---------- easing: everything settles, nothing overshoots ----------
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const outQuint = (x) => 1 - Math.pow(1 - clamp(x), 5);
  const inOutCubic = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const p = (t, start, dur) => clamp((t - start) / dur);           // linear progress
  const ease = (t, start, dur) => outQuint(p(t, start, dur));       // eased progress
  const lerp = (a, b, k) => a + (b - a) * k;

  // ---------- data from the batch config ----------
  const money = (n) => '£' + (Math.round(n * 100) % 100 ? (+n).toFixed(2) : String(Math.round(n)));
  function closesText(iso) {
    if (!iso) return '';
    try { return new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Europe/London' }).replace(',', '').replace(':00', '').replace(' am', ' am').replace(' pm', ' pm'); } catch { return ''; }
  }
  // Up to 6 shots, taken round-robin across categories so every part of the menu shows. Items sharing
  // one photo (martabak flavours) become one shot: "Martabak manis · 7 flavours · from £15".
  function pickShots(cfg, skip = new Set()) {
    const items = (cfg.menu || []).filter((m) => m.available !== false && m.photo && !skip.has(m.photo));
    const byPhoto = new Map();
    for (const m of items) { if (!byPhoto.has(m.photo)) byPhoto.set(m.photo, []); byPhoto.get(m.photo).push(m); }
    const cats = [];
    for (const [photo, list] of byPhoto) {
      const cat = list[0].category || '';
      let c = cats.find((x) => x.cat === cat); if (!c) cats.push((c = { cat, shots: [] }));
      const sameCat = items.filter((m) => m.photo === photo);
      const allOfCat = (cfg.menu || []).filter((m) => m.available !== false && (m.category || '') === cat);
      const many = sameCat.length > 2;
      c.shots.push(many
        ? { photo, name: cat || sameCat[0].name, line: `${allOfCat.length} flavours · from ${money(Math.min(...allOfCat.map((m) => +m.price || 0)))}`, groupKey: cat }
        : { photo, name: list[0].name, line: money(list[0].price) + (list[0].unit || ''), desc: list[0].desc });
    }
    const out = [], seenGroups = new Set();
    for (let round = 0; out.length < 6 && round < 12; round++) {
      for (const c of cats) {
        const s = c.shots[round]; if (!s || out.length >= 6) continue;
        if (s.groupKey) { if (seenGroups.has(s.groupKey)) continue; seenGroups.add(s.groupKey); }
        out.push(s);
      }
    }
    return out;
  }
  function loadImage(src) {
    return new Promise((res) => {
      const img = new Image();
      if (/^https?:/.test(src) && !src.startsWith(location.origin)) img.crossOrigin = 'anonymous';
      img.onload = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => res(img));
      img.onerror = () => res(null);
      img.src = src;
    });
  }
  // Sharpness: the strongest edges (99th percentile of a Laplacian) on a 256 px greyscale copy.
  // Photos cut from a video or enlarged from a thumbnail score far below real photos.
  function sharpness(img) {
    try {
      const n = 256, c = document.createElement('canvas'); c.width = c.height = n;
      const x = c.getContext('2d', { willReadFrequently: true }); cover(x, img, 0, 0, n, n);
      const d = x.getImageData(0, 0, n, n).data, g = new Float32Array(n * n);
      for (let i = 0; i < n * n; i++) g[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
      const hist = new Uint32Array(1024); let k = 0;
      for (let y = 1; y < n - 1; y++) for (let xx = 1; xx < n - 1; xx++) { const i = y * n + xx; hist[Math.min(1023, Math.abs(4 * g[i] - g[i - 1] - g[i + 1] - g[i - n] - g[i + n]) | 0)]++; k++; }
      let acc = 0; for (let v = 0; v < 1024; v++) { acc += hist[v]; if (acc >= k * 0.99) return v; }
      return 1023;
    } catch { return Infinity; } // a photo we can't read is kept
  }
  async function prepare(cfg, opts = {}) {
    cfg = cfg || {};
    try { await Promise.all([document.fonts.load(`80px ${DISPLAY}`), document.fonts.load(`900 40px ${BODY}`), document.fonts.load(`700 40px ${BODY}`)]); } catch {}
    const photos = [...new Set((cfg.menu || []).filter((m) => m.available !== false && m.photo).map((m) => m.photo))];
    const loaded = new Map((await Promise.all(photos.map(async (src) => [src, await loadImage(src)]))).filter(([, img]) => img));
    const scores = [...loaded].map(([src, img]) => [src, sharpness(img)]);
    const best = Math.max(0, ...scores.map(([, v]) => v).filter(Number.isFinite));
    const soft = new Set(scores.filter(([, v]) => v < best * 0.35).map(([src]) => src));
    const missing = photos.filter((src) => !loaded.has(src));
    // Use only sharp photos when there are at least 3 of them; otherwise use every photo we have.
    let shots = pickShots(cfg, new Set([...soft, ...missing]));
    if (shots.length < 3) shots = pickShots(cfg, new Set(missing));
    // 6, 4 or 3 shots so each shot is a whole number of beats in the 12 s menu chapter.
    shots = shots.slice(0, shots.length >= 6 ? 6 : shots.length >= 4 ? 4 : 3);
    shots.forEach((s) => (s.img = loaded.get(s.photo) || null));
    const good = shots.filter((s) => s.img);
    return {
      shots: good.length ? good : [{ name: cfg.title || 'This batch', line: '', img: null }],
      shotLen: (CH[0].b - CH[0].a) / Math.max(3, good.length),
      softPhotos: [...soft],
      logo: await loadImage(opts.logo || 'icon-512.png'),
      open: cfg.open !== false,
      title: cfg.title || '',
      closes: closesText(cfg.closesAt),
      deal: cfg.deal && +cfg.deal.off && +cfg.deal.minItems ? `${money(cfg.deal.off)} off ${cfg.deal.minItems}+ items` : '',
      pickups: (cfg.pickups || []).slice(0, 3),
      stamps: Math.max(2, Math.min(8, +(cfg.reward && cfg.reward.stamps) || 6)),
      reward: (cfg.reward && cfg.reward.label) || 'a free portion',
      url: opts.url || 'rfim.github.io/stirring-up-joy',
      ig: '@StirringUp_Joy',
    };
  }

  // ---------- drawing helpers ----------
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
  function cover(ctx, img, x, y, w, h, zoom = 1, fx = 0.5, fy = 0.5) {
    if (!img) { ctx.fillStyle = C.blush; ctx.fillRect(x, y, w, h); return; }
    const s = Math.max(w / img.width, h / img.height) * zoom, iw = img.width * s, ih = img.height * s;
    ctx.drawImage(img, x + (w - iw) * fx, y + (h - ih) * fy, iw, ih);
  }
  // Self-review: while SUJReel.review() runs, every caption and pill records where it lands on screen,
  // so frames can be checked against Instagram's safe area instead of by eye.
  let REC = null;
  function record(ctx, str, x0, y0, x1, y1) {
    if (!REC || ctx.globalAlpha < 0.5) return;
    const m = ctx.getTransform(), pts = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => [(m.a * x + m.c * y + m.e) / REC.scale, (m.b * x + m.d * y + m.f) / REC.scale]);
    REC.boxes.push({ str, x0: Math.min(...pts.map((q) => q[0])), x1: Math.max(...pts.map((q) => q[0])), y0: Math.min(...pts.map((q) => q[1])), y1: Math.max(...pts.map((q) => q[1])) });
  }
  function text(ctx, str, x, y, { size = 48, font = BODY, weight = 800, color = C.ink, align = 'left', alpha = 1, base = 'alphabetic', maxW = 0 } = {}) {
    if (alpha <= 0 || !str) return;
    ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = base;
    ctx.font = `${font === DISPLAY ? '' : weight + ' '}${size}px ${font}`;
    let s = size;
    if (maxW) { while (s > 20 && ctx.measureText(str).width > maxW) { s -= 2; ctx.font = `${font === DISPLAY ? '' : weight + ' '}${s}px ${font}`; } }
    ctx.fillText(str, x, y);
    const w = ctx.measureText(str).width, left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    record(ctx, str, left, base === 'middle' ? y - s * 0.5 : y - s * 0.78, left + w, base === 'middle' ? y + s * 0.5 : y + s * 0.24);
    ctx.restore();
  }
  function wrap(ctx, str, maxW, size, font, weight) {
    ctx.font = `${font === DISPLAY ? '' : weight + ' '}${size}px ${font}`;
    const words = String(str).split(/\s+/), lines = []; let cur = '';
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur); return lines;
  }
  // A word that rises into place on its beat.
  function riseText(ctx, str, x, y, t, at, opts) {
    const k = ease(t, at, BEAT * 1.2);
    if (k <= 0) return;
    ctx.save(); ctx.translate(0, (1 - k) * 36); text(ctx, str, x, y, { ...opts, alpha: k * (opts.alpha ?? 1) }); ctx.restore();
  }
  function logoStamp(ctx, a, cx, cy, r, alpha = 1) {
    if (alpha <= 0) return;
    ctx.save(); ctx.globalAlpha *= alpha;
    ctx.fillStyle = C.white; ctx.beginPath(); ctx.arc(cx, cy, r + r * 0.07, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    if (a.logo) ctx.drawImage(a.logo, cx - r, cy - r, r * 2, r * 2); else { ctx.fillStyle = C.sambal; ctx.fill(); }
    ctx.restore(); ctx.restore();
  }
  // The round iris between scenes: the next scene grows out of a circle, edged with a sambal ring.
  function iris(ctx, k, cx, cy, drawNext) {
    if (k <= 0) return;
    const R = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) + 40, r = R * inOutCubic(k);
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip(); drawNext(); ctx.restore();
    if (k < 1) { ctx.save(); ctx.strokeStyle = C.sambal; ctx.lineWidth = 18 * (1 - k) + 4; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
  }
  function chip(ctx, str, x, y, { bg = C.sambal, color = C.white, size = 40, alpha = 1, align = 'left' } = {}) {
    if (alpha <= 0 || !str) return;
    ctx.save(); ctx.globalAlpha *= alpha; ctx.font = `900 ${size}px ${BODY}`;
    const w = ctx.measureText(str).width + size * 1.1, h = size * 1.7, x0 = align === 'center' ? x - w / 2 : x;
    ctx.fillStyle = bg; rr(ctx, x0, y, w, h, h / 2); ctx.fill();
    ctx.fillStyle = color; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(str, x0 + size * 0.55, y + h / 2 + 2);
    record(ctx, str, x0, y, x0 + w, y + h);
    ctx.restore();
  }

  // ---------- London backdrop: sky, drifting clouds, a skyline that pans slowly, drizzle, a bus ----------
  // Everything is drawn from t, so it stays frame-exact. Landmarks are generic silhouettes.
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  function sky(ctx, top, bottom) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(1, bottom); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  function clouds(ctx, t, alpha) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 4; i++) {
      const span = W + 700, x = ((hash(i) * span + (t / DURATION) * span) % span) - 350, y = 230 + hash(i + 9) * 520, sc = 0.7 + hash(i + 3) * 0.7;
      ctx.beginPath();
      [[0, 0, 70], [70, -30, 90], [160, 0, 72], [90, 30, 80], [-60, 20, 52]].forEach(([dx, dy, r]) => { ctx.moveTo(x + dx * sc + r * sc, y + dy * sc); ctx.arc(x + dx * sc, y + dy * sc, r * sc, 0, Math.PI * 2); });
      ctx.fill();
    }
    ctx.restore();
  }
  // Back layer: landmarks. Front layer: terraced houses with chimneys. Both pan, the front a bit faster.
  const STRIP = 2200;
  function landmarks(ctx, x0, base) {
    const tri = (x, w, h) => { ctx.moveTo(x, base); ctx.lineTo(x + w / 2, base - h); ctx.lineTo(x + w, base); };
    ctx.beginPath();
    // clock tower
    ctx.rect(x0 + 60, base - 430, 70, 430); ctx.rect(x0 + 52, base - 470, 86, 50); tri(x0 + 52, 86, 600);
    // a big wheel
    ctx.moveTo(x0 + 520, base); ctx.lineTo(x0 + 470, base); ctx.lineTo(x0 + 560, base - 160); ctx.lineTo(x0 + 650, base); ctx.closePath();
    // the shard
    ctx.moveTo(x0 + 800, base); ctx.lineTo(x0 + 880, base - 560); ctx.lineTo(x0 + 900, base - 540); ctx.lineTo(x0 + 960, base); ctx.closePath();
    // a dome with a lantern
    ctx.rect(x0 + 1080, base - 170, 220, 170); ctx.moveTo(x0 + 1100, base - 170); ctx.arc(x0 + 1190, base - 170, 90, Math.PI, 0); ctx.rect(x0 + 1180, base - 300, 20, 50);
    // the bullet-shaped tower
    ctx.moveTo(x0 + 1440, base); ctx.bezierCurveTo(x0 + 1400, base - 300, x0 + 1450, base - 420, x0 + 1490, base - 430); ctx.bezierCurveTo(x0 + 1530, base - 420, x0 + 1580, base - 300, x0 + 1540, base); ctx.closePath();
    // a bridge with two towers
    ctx.rect(x0 + 1700, base - 300, 60, 300); ctx.rect(x0 + 1960, base - 300, 60, 300); ctx.rect(x0 + 1700, base - 240, 320, 22); ctx.rect(x0 + 1700, base - 110, 320, 30);
    tri(x0 + 1692, 76, 360); tri(x0 + 1952, 76, 360);
    ctx.fill();
    // the wheel's rim and spokes
    ctx.save(); ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(x0 + 560, base - 300, 170, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 4;
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; ctx.moveTo(x0 + 560, base - 300); ctx.lineTo(x0 + 560 + Math.cos(a) * 170, base - 300 + Math.sin(a) * 170); }
    ctx.stroke(); ctx.restore();
  }
  const ROW = 1100; // 11 houses, then the row repeats
  function terraces(ctx, x0, base) {
    ctx.beginPath();
    for (let i = 0; i < 11; i++) {
      const x = x0 + i * 100, h = 120 + hash(i + 40) * 70;
      ctx.rect(x, base - h, 100, h);
      ctx.moveTo(x, base - h); ctx.lineTo(x + 50, base - h - 46); ctx.lineTo(x + 100, base - h); // roof
      if (i % 2) ctx.rect(x + 66, base - h - 60, 14, 40);                                         // chimney
    }
    ctx.fill();
  }
  function skyline(ctx, t, color, alpha) {
    ctx.save(); ctx.fillStyle = color; ctx.strokeStyle = color;
    // Both layers move in whole cycles over the reel, so the last frame matches the first.
    ctx.save(); ctx.globalAlpha = alpha * 0.55; const sway = Math.sin((t / DURATION) * Math.PI * 2) * 40, k = 0.5;
    ctx.translate(W / 2 - 1040 * k + sway, H - 150); ctx.scale(k, k); landmarks(ctx, 0, 0); ctx.restore();
    ctx.globalAlpha = alpha; const xf = -((t / DURATION) * ROW * 2 % ROW); for (let r = 0; r < 3; r++) terraces(ctx, xf + r * ROW, H);
    ctx.restore();
  }
  function drizzle(ctx, t, alpha) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = 0; i < 70; i++) {
      const sp = 900 + hash(i) * 500, y = ((hash(i + 7) * (H + 200) + t * sp) % (H + 200)) - 100, x = hash(i + 13) * (W + 300) - y * 0.18;
      ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 42);
    }
    ctx.stroke(); ctx.restore();
  }
  // A red double-decker crossing the bottom of the frame.
  function bus(ctx, x, y) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#d7261e'; rr(ctx, 0, 0, 420, 190, 26); ctx.fill();
    ctx.fillStyle = '#fbe7a6'; ctx.fillRect(0, 92, 420, 10);
    ctx.fillStyle = '#2b3a4a'; for (let k = 0; k < 5; k++) { rr(ctx, 28 + k * 76, 22, 60, 54, 10); ctx.fill(); if (k) { rr(ctx, 28 + k * 76, 114, 60, 46, 10); ctx.fill(); } }
    rr(ctx, 28, 112, 54, 70, 8); ctx.fill();
    ctx.fillStyle = '#2b1d16'; [96, 336].forEach((wx) => { ctx.beginPath(); ctx.arc(wx, 190, 32, 0, Math.PI * 2); ctx.fill(); });
    ctx.fillStyle = '#9aa3ad'; [96, 336].forEach((wx) => { ctx.beginPath(); ctx.arc(wx, 190, 12, 0, Math.PI * 2); ctx.fill(); });
    ctx.restore();
  }
  // A light paper grain over everything, so flat colour doesn't look like a slide deck.
  let grainPat = null;
  function grain(ctx) {
    if (!grainPat) {
      const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d'), d = g.createImageData(160, 160);
      for (let i = 0; i < d.data.length; i += 4) { const v = hash(i) * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 22; }
      g.putImageData(d, 0, 0); grainPat = ctx.createPattern(c, 'repeat');
    }
    ctx.save(); ctx.fillStyle = grainPat; ctx.globalCompositeOperation = 'overlay'; ctx.fillRect(0, 0, W, H); ctx.restore();
  }
  function backdrop(ctx, t, { top, bottom, city = 'rgba(43,29,22,1)', cityAlpha = 0.13, cloud = 0.55, rain = 0 }) {
    sky(ctx, top, bottom); clouds(ctx, t, cloud); if (rain) drizzle(ctx, t, rain); skyline(ctx, t, city, cityAlpha);
  }
  const DAWN = { top: '#fde3cf', bottom: C.paper }; // first and last frame share it, so the loop is seamless

  // ---------- scenes ----------
  function paper(ctx, color = C.paper) { ctx.fillStyle = color; ctx.fillRect(0, 0, W, H); }
  const LOGO_HOME = { x: W / 2, y: H / 2, r: 170 };   // first and last frame: the logo alone on paper
  function intro(ctx, a, t) {
    backdrop(ctx, t, DAWN);
    const up = ease(t, BEAT * 1, BEAT * 2);           // logo moves up on beat 2
    const y = lerp(LOGO_HOME.y, 560, up), r = lerp(LOGO_HOME.r, 150, up);
    logoStamp(ctx, a, W / 2, y, r);
    riseText(ctx, 'Rasa rumah,', W / 2, 900, t, BEAT * 2, { size: 150, font: DISPLAY, color: C.ink, align: 'center' });
    riseText(ctx, 'di London.', W / 2, 1060, t, BEAT * 3, { size: 150, font: DISPLAY, color: C.sambal, align: 'center' });
    riseText(ctx, 'Home cooking,', W / 2, 1170, t, BEAT * 4, { size: 48, weight: 800, color: C.soft, align: 'center' });
    riseText(ctx, 'minus the 14-hour flight.', W / 2, 1228, t, BEAT * 4.3, { size: 48, weight: 800, color: C.soft, align: 'center' });
    const k = ease(t, BEAT * 5, BEAT);
    chip(ctx, a.open ? 'Pre-order open' : 'Next batch soon', W / 2, 1280 + (1 - k) * 30, { alpha: k, align: 'center', size: 46 });
  }
  const PLATE = { x: W / 2, y: 820, r: 400 };
  const PLATE_BG = [C.butter, C.mint, C.blush, C.sky];
  function menuShot(ctx, a, i, t, local) {
    const s = a.shots[i % a.shots.length], SHOT = a.shotLen;
    const z = 1.04 + 0.08 * clamp(local / (SHOT + BEAT * 2)), fx = i % 2 ? 0.45 : 0.55;
    const k = ease(local, BEAT * 0.5, BEAT * 1.2);
    if (s.img && Math.min(s.img.width, s.img.height) >= 1000) {
      // a big photo fills the frame
      cover(ctx, s.img, 0, 0, W, H, z, fx, 0.5);
      const g = ctx.createLinearGradient(0, H * 0.48, 0, H); g.addColorStop(0, 'rgba(43,29,22,0)'); g.addColorStop(1, 'rgba(43,29,22,.86)');
      ctx.fillStyle = g; ctx.fillRect(0, H * 0.48, W, H * 0.52);
      ctx.save(); ctx.translate(0, (1 - k) * 40);
      const lines = wrap(ctx, s.name, W - 160, 112, DISPLAY), top = 1400 - (lines.length - 1) * 112;
      lines.forEach((l, j) => text(ctx, l, 80, top + j * 112, { size: 112, font: DISPLAY, color: C.white, alpha: k }));
      ctx.restore();
      chip(ctx, s.line, 80, 1450, { alpha: ease(local, BEAT * 1, BEAT), size: 48 });
      return;
    }
    // phone-sized photos sit on a round plate, so they stay sharp (and round, like the stamps)
    backdrop(ctx, t, { top: '#ffffff', bottom: PLATE_BG[i % PLATE_BG.length], cityAlpha: 0.1, cloud: 0.35 });
    const { x, y, r } = PLATE;
    ctx.save(); ctx.shadowColor = 'rgba(43,29,22,.22)'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 24;
    ctx.fillStyle = C.white; ctx.beginPath(); ctx.arc(x, y, r + 24, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
    ctx.translate(x, y); ctx.rotate((i % 2 ? -1 : 1) * 0.06 * clamp(local / (SHOT + BEAT * 2))); ctx.translate(-x, -y);
    cover(ctx, s.img, x - r, y - r, r * 2, r * 2, z, fx, 0.5); ctx.restore();
    ctx.save(); ctx.translate(0, (1 - k) * 40);
    const lines = wrap(ctx, s.name, W - 160, 104, DISPLAY), n = Math.min(2, lines.length);
    lines.slice(0, 2).forEach((l, j) => text(ctx, l, W / 2, 1360 + j * 104, { size: 104, font: DISPLAY, color: C.ink, alpha: k, align: 'center' }));
    ctx.restore();
    chip(ctx, s.line, W / 2, 1360 + (n - 1) * 104 + 44, { alpha: ease(local, BEAT * 1, BEAT), size: 48, align: 'center' });
  }
  function menuScene(ctx, a, t) {
    const SHOT = a.shotLen, local = t - CH[0].a, i = Math.floor(local / SHOT);
    menuShot(ctx, a, i, t, local - i * SHOT);
    // the next shot opens through a round iris on the last beat of each shot
    const into = local - i * SHOT - (SHOT - BEAT);
    if (into > 0 && i + 1 < Math.round((CH[0].b - CH[0].a) / SHOT)) {
      iris(ctx, into / BEAT, PLATE.x, PLATE.y, () => menuShot(ctx, a, i + 1, t, into - BEAT));
    }
  }
  function orderScene(ctx, a, t) {
    const l = t - CH[1].a;
    backdrop(ctx, t, { top: '#fff8e6', bottom: C.butter });
    riseText(ctx, a.open ? 'Pre-order.' : 'Next batch', 80, 520, l, BEAT * 1, { size: 170, font: DISPLAY, color: C.ink, maxW: W - 160 });
    riseText(ctx, a.open ? 'No queueing.' : 'soon.', 80, 690, l, BEAT * 2, { size: 170, font: DISPLAY, color: C.sambal, maxW: W - 160 });
    riseText(ctx, a.open ? 'Very un-British of us, we know.' : 'We’ll let you know. Politely.', 80, 770, l, BEAT * 2.6, { size: 44, weight: 800, color: C.soft });
    const lines = wrap(ctx, a.title, W - 160, 56, BODY, 800);
    lines.slice(0, 1).forEach((ln, j) => riseText(ctx, ln, 80, 880 + j * 70, l, BEAT * 3, { size: 56, weight: 800, color: C.ink, maxW: W - 160 }));
    if (a.closes && a.open) { riseText(ctx, 'Order before', 80, 1010, l, BEAT * 4, { size: 44, weight: 700, color: C.soft }); riseText(ctx, a.closes, 80, 1080, l, BEAT * 4.5, { size: 64, weight: 900, color: C.ink }); }
    const dk = ease(l, BEAT * 6, BEAT);
    if (a.deal) { ctx.save(); ctx.translate(80, 1160); ctx.rotate((-4 * Math.PI / 180) * dk); chip(ctx, a.deal, 0, 0, { alpha: dk, size: 52 }); ctx.restore(); }
    // three round photo stamps land on beats 8, 9, 10
    a.shots.slice(0, 3).forEach((s, j) => {
      const k = ease(l, BEAT * (7.5 + j), BEAT * 0.9); if (k <= 0) return;
      const cx = 250 + j * 290, cy = 1430, r = 125 * lerp(1.25, 1, k);
      ctx.save(); ctx.globalAlpha = k; ctx.fillStyle = C.white; ctx.beginPath(); ctx.arc(cx, cy, r + 10, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip(); cover(ctx, s.img, cx - r, cy - r, r * 2, r * 2); ctx.restore();
    });
  }
  function pickupScene(ctx, a, t) {
    const l = t - CH[2].a;
    backdrop(ctx, t, { top: '#c9d6e2', bottom: '#e6eef2', city: '#33475b', cityAlpha: 0.2, cloud: 0.7, rain: 0.35 });
    riseText(ctx, 'Mind the', 80, 520, l, BEAT * 1, { size: 170, font: DISPLAY, color: C.ink });
    riseText(ctx, 'pick-up.', 80, 690, l, BEAT * 2, { size: 170, font: DISPLAY, color: C.sambal });
    // the bus drives through on the second half of the chapter
    bus(ctx, lerp(W + 40, -460, inOutCubic(p(l, BEAT * 5, BEAT * 6.5))), H - 300);
    (a.pickups.length ? a.pickups : [{ label: 'Pick-up points in the app' }]).forEach((pk, j) => {
      const at = BEAT * (3.5 + j * 1.5), k = ease(l, at, BEAT * 1.2); if (k <= 0) return;
      const y = 800 + j * 235;
      ctx.save(); ctx.globalAlpha = k; ctx.translate((1 - k) * 60, 0);
      // a street-name plate: white, black inner rule, red route mark
      ctx.fillStyle = C.white; rr(ctx, 80, y, W - 160, 205, 18); ctx.fill();
      ctx.strokeStyle = C.ink; ctx.lineWidth = 5; rr(ctx, 94, y + 14, W - 188, 177, 10); ctx.stroke();
      ctx.fillStyle = C.sambal; ctx.beginPath(); ctx.arc(185, y + 102, 58, 0, Math.PI * 2); ctx.fill();
      // map pin
      ctx.fillStyle = C.white; ctx.beginPath(); ctx.arc(185, y + 92, 24, Math.PI, 0); ctx.lineTo(185, y + 140); ctx.closePath(); ctx.fill();
      ctx.fillStyle = C.sambal; ctx.beginPath(); ctx.arc(185, y + 92, 9, 0, Math.PI * 2); ctx.fill();
      text(ctx, pk.label.toUpperCase(), 280, y + 98, { size: 52, weight: 900, maxW: W - 400 });
      text(ctx, pk.when || '', 280, y + 160, { size: 42, weight: 700, color: C.soft, maxW: W - 400 });
      ctx.restore();
    });
    chip(ctx, 'Rain or shine. Mostly rain.', 80, 1500, { bg: 'rgba(255,255,255,.9)', color: C.ink, size: 42, alpha: ease(l, BEAT * 8, BEAT) });
  }
  function joyScene(ctx, a, t) {
    const l = t - CH[3].a;
    backdrop(ctx, t, { top: '#fde0d4', bottom: C.blush });
    riseText(ctx, 'Collect', 80, 530, l, BEAT * 0.8, { size: 170, font: DISPLAY, color: C.ink });
    riseText(ctx, 'stamps.', 80, 700, l, BEAT * 1.6, { size: 170, font: DISPLAY, color: C.sambal });
    // the Joy Card
    const ck = ease(l, BEAT * 1, BEAT * 1.4), cx = 80, cy = 790 + (1 - ck) * 80, cw = W - 160, chh = 560;
    ctx.save(); ctx.globalAlpha = ck;
    ctx.fillStyle = C.sambal; rr(ctx, cx, cy, cw, chh, 60); ctx.fill();
    text(ctx, 'Joy Card', cx + 60, cy + 120, { size: 84, font: DISPLAY, color: C.white });
    text(ctx, 'One stamp for every order', cx + 60, cy + 185, { size: 40, weight: 800, color: 'rgba(255,255,255,.85)' });
    const n = a.stamps, cols = n <= 6 ? 3 : 4, gap = (cw - 120) / cols, r = Math.min(70, gap / 2 - 14);
    for (let j = 0; j < n; j++) {
      const sx = cx + 60 + gap * (j % cols) + gap / 2, sy = cy + 300 + Math.floor(j / cols) * 155;
      ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 6; ctx.setLineDash([14, 10]); ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      // one stamp per half beat; the last one is the reward and gets the only bounce in the reel
      const at = BEAT * 2.2 + j * BEAT * 0.5, last = j === n - 1;
      const k = clamp((l - at) / (BEAT * 0.6)); if (k <= 0) continue;
      const sc = last ? 1 + 0.5 * Math.pow(1 - k, 2) - 0.12 * Math.sin(k * Math.PI) : lerp(1.4, 1, outQuint(k));
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(-0.14); ctx.scale(sc, sc); ctx.globalAlpha = ck * clamp(k * 2);
      ctx.fillStyle = last ? C.butter : C.white; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      if (last) text(ctx, 'FREE', 0, 4, { size: r * 0.62, font: DISPLAY, color: C.sambal, align: 'center', base: 'middle' });
      else if (a.logo) { ctx.beginPath(); ctx.arc(0, 0, r - 8, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(a.logo, -r + 8, -r + 8, (r - 8) * 2, (r - 8) * 2); }
      ctx.restore();
    }
    ctx.restore();
    const rk = ease(l, BEAT * 2.4 + n * BEAT * 0.5, BEAT);
    const lines = wrap(ctx, `${n} stamps = ${a.reward}`, W - 160, 48, BODY, 900);
    lines.slice(0, 2).forEach((ln, j) => text(ctx, ln, 80, 1425 + j * 60, { size: 48, weight: 900, alpha: rk }));
    chip(ctx, 'Loyalty, rewarded in sambal.', 80, 1425 + Math.min(2, lines.length) * 60 - 16, { bg: 'rgba(255,255,255,.9)', color: C.ink, size: 38, alpha: ease(l, BEAT * 2.4 + n * BEAT * 0.5 + BEAT, BEAT) });
  }
  function endScene(ctx, a, t) {
    const l = t - CH[3].b; // 0..3
    backdrop(ctx, t, DAWN);
    // the logo settles back to where the reel began, so the loop is seamless
    const back = ease(l, BEAT * 3.5, BEAT * 2);
    const y = lerp(600, LOGO_HOME.y, back), r = lerp(150, LOGO_HOME.r, back);
    logoStamp(ctx, a, W / 2, y, r);
    const out = 1 - ease(l, BEAT * 3, BEAT * 1.5);
    riseText(ctx, 'Pre-order at', W / 2, 960, l, BEAT * 0.5, { size: 64, weight: 800, color: C.soft, align: 'center', alpha: out });
    riseText(ctx, a.url, W / 2, 1060, l, BEAT * 1, { size: 62, weight: 900, color: C.ink, align: 'center', alpha: out, maxW: W - 300 });
    const k = ease(l, BEAT * 1.5, BEAT) * out;
    chip(ctx, a.ig, W / 2, 1140, { alpha: k, align: 'center', size: 48, bg: C.ink });
  }
  // The chapter bar is a route line: four stops that fill as the reel moves, so the viewer always knows where they are.
  function chapterBar(ctx, t) {
    const vis = ease(t, CH[0].a - BEAT, BEAT) * (1 - ease(t, CH[3].b - BEAT * 0.5, BEAT));
    if (vis <= 0) return;
    const x0 = 90, x1 = W - 90, y = 272, seg = (x1 - x0) / CH.length;
    const prog = CH.reduce((acc, c, j) => (t >= c.b ? j + 1 : t >= c.a ? j + (t - c.a) / (c.b - c.a) : acc), 0);
    ctx.save(); ctx.globalAlpha = vis; ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(43,29,22,.22)'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
    ctx.strokeStyle = C.sambal; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + seg * prog, y); ctx.stroke();
    for (let j = 0; j <= CH.length; j++) {
      const sx = x0 + seg * j, done = prog >= j;
      ctx.fillStyle = C.white; ctx.strokeStyle = done ? C.sambal : 'rgba(43,29,22,.45)'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(sx, y, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    const c = CH.find((x) => t >= x.a && t < x.b);
    if (c) {
      const i = CH.indexOf(c), k = ease(t, c.a, BEAT) * (1 - ease(t, c.b - BEAT * 0.6, BEAT * 0.5));
      ctx.save(); ctx.globalAlpha *= k; ctx.font = `900 36px ${BODY}`;
      const label = `Stop ${i + 1} · ${c.label}`, tw = ctx.measureText(label).width + 44;
      ctx.fillStyle = 'rgba(255,255,255,.92)'; rr(ctx, 60, 300, tw, 60, 30); ctx.fill();
      ctx.fillStyle = C.ink; ctx.textBaseline = 'middle'; ctx.fillText(label, 82, 332);
      record(ctx, label, 60, 300, 60 + tw, 360);
      ctx.restore();
    }
    ctx.restore();
  }

  function scene(ctx, a, t) {
    if (t < CH[0].a) return intro(ctx, a, t);
    if (t < CH[1].a) return menuScene(ctx, a, t);
    if (t < CH[2].a) return orderScene(ctx, a, t);
    if (t < CH[3].a) return pickupScene(ctx, a, t);
    if (t < CH[3].b) return joyScene(ctx, a, t);
    return endScene(ctx, a, t);
  }
  // Scene changes open through the iris on the beat before each boundary.
  const CUTS = [
    { at: CH[0].a, cx: () => W / 2, cy: () => 560 },
    { at: CH[1].a, cx: () => PLATE.x, cy: () => PLATE.y },
    { at: CH[2].a, cx: () => W / 2, cy: () => 1430 },
    { at: CH[3].a, cx: () => W - 185, cy: () => 1080 },
    { at: CH[3].b, cx: () => W / 2, cy: () => 1100 },
  ];
  function draw(ctx, t, a, scale = 1) {
    t = clamp(t, 0, DURATION - 1e-6);
    ctx.save(); ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const cut = CUTS.find((c) => t >= c.at - BEAT && t < c.at);
    scene(ctx, a, t);
    if (cut) iris(ctx, (t - (cut.at - BEAT)) / BEAT, cut.cx(), cut.cy(), () => scene(ctx, a, cut.at + 1e-4));
    chapterBar(ctx, t);
    grain(ctx);
    ctx.restore();
  }

  // Instagram Reels draw their own bar at the top, the caption and buttons at the bottom and a column of
  // buttons on the right, over the video. Words must stay clear of them (and of the frame's edges).
  const SAFE = { top: 250, bottom: 1600, left: 48, right: W - 48, rightColumn: W - 130, columnFrom: 1000 };
  function inTransition(t, a) {
    if (CUTS.some((c) => t >= c.at - BEAT && t < c.at)) return true;
    const local = t - CH[0].a;
    return local >= 0 && t < CH[0].b && local % a.shotLen >= a.shotLen - BEAT;
  }
  // Draws each beat's middle frame (off screen) and returns every word that lands somewhere Instagram covers.
  function review(ctx, a, step = BEAT / 2) {
    const problems = [];
    for (let t = step / 2; t < DURATION; t += step) {
      if (inTransition(t, a)) continue;
      REC = { scale: ctx.getTransform().a || 1, boxes: [] };
      draw(ctx, t, a, REC.scale);
      for (const b of REC.boxes) {
        const why = b.y0 < SAFE.top ? 'under Instagram’s top bar' : b.y1 > SAFE.bottom ? 'under the caption and buttons' : b.x0 < SAFE.left || b.x1 > SAFE.right ? 'off the edge' : b.y1 > SAFE.columnFrom && b.x1 > SAFE.rightColumn ? 'under the like and comment buttons' : '';
        if (why) problems.push({ t: +t.toFixed(2), text: b.str, why, box: [b.x0, b.y0, b.x1, b.y1].map(Math.round) });
      }
      REC = null;
    }
    return problems;
  }
  // Paints Instagram's covered areas on a frame, for contact sheets.
  function guides(ctx, scale = 1) {
    ctx.save(); ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.fillStyle = 'rgba(255,0,80,.18)';
    ctx.fillRect(0, 0, W, SAFE.top); ctx.fillRect(0, SAFE.bottom, W, H - SAFE.bottom); ctx.fillRect(SAFE.rightColumn, SAFE.columnFrom, W - SAFE.rightColumn, SAFE.bottom - SAFE.columnFrom);
    ctx.restore();
  }

  // ---------- music: a 36 s, 120 BPM loop written in code (no samples, free to use) ----------
  // Pentatonic gamelan-like bells over a soft kick, shaker and bass. Drums enter on the first cut
  // (4 s) and leave at the end card, and the tail decays to silence so the loop is clean.
  async function music(sampleRate = 44100, stamps = 6, shotLen = 2) {
    const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const ac = new Ctx(2, Math.ceil(DURATION * sampleRate), sampleRate);
    const master = ac.createGain(); master.gain.value = 0.8;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ac.destination);
    const noise = ac.createBuffer(1, sampleRate, sampleRate); { const d = noise.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; } }
    const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
    function bell(time, midi, vel = 0.22, len = 1.2) {
      [[1, 1], [2.76, 0.35], [5.4, 0.12]].forEach(([ratio, amp]) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = hz(midi) * ratio;
        g.gain.setValueAtTime(0, time); g.gain.linearRampToValueAtTime(vel * amp, time + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, time + len / ratio);
        o.connect(g); g.connect(master); o.start(time); o.stop(time + len + 0.05);
      });
    }
    function kick(time, vel = 0.9) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.setValueAtTime(130, time); o.frequency.exponentialRampToValueAtTime(42, time + 0.18);
      g.gain.setValueAtTime(vel, time); g.gain.exponentialRampToValueAtTime(0.0001, time + 0.32);
      o.connect(g); g.connect(master); o.start(time); o.stop(time + 0.35);
    }
    function shaker(time, vel = 0.08) {
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise; f.type = 'highpass'; f.frequency.value = 7000;
      g.gain.setValueAtTime(vel, time); g.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);
      s.connect(f); f.connect(g); g.connect(master); s.start(time, (time * 13) % 0.8); s.stop(time + 0.08);
    }
    function bass(time, midi, len) {
      const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'triangle'; o.frequency.value = hz(midi); f.type = 'lowpass'; f.frequency.value = 600;
      g.gain.setValueAtTime(0, time); g.gain.linearRampToValueAtTime(0.32, time + 0.02); g.gain.setTargetAtTime(0.0001, time + len * 0.7, 0.08);
      o.connect(f); f.connect(g); g.connect(master); o.start(time); o.stop(time + len + 0.3);
    }
    function pad(time, notes, len, vel = 0.05) {
      notes.forEach((m) => {
        const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
        o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = (m % 3 - 1) * 6; f.type = 'lowpass'; f.frequency.value = 900;
        g.gain.setValueAtTime(0, time); g.gain.linearRampToValueAtTime(vel, time + 0.4); g.gain.setValueAtTime(vel, time + len - 0.4); g.gain.linearRampToValueAtTime(0, time + len);
        o.connect(f); f.connect(g); g.connect(master); o.start(time); o.stop(time + len + 0.05);
      });
    }
    // Progression per 2 s bar (4 beats): C, Am, F, G, in C pentatonic flavour.
    const prog = [[48, [60, 64, 67]], [45, [57, 60, 64]], [41, [57, 60, 65]], [43, [55, 59, 62]]];
    const scale = [72, 74, 76, 79, 81, 84, 86, 88];
    // A fixed bell figure, 8 eighth notes per bar, rotated per chord so it follows the harmony.
    const figure = [0, 2, 4, 2, 5, 4, 2, 1], rot = [0, 4, 3, 1];
    const bars = DURATION / (BEAT * 4);
    for (let b = 0; b < bars; b++) {
      const t0 = b * BEAT * 4, [root, chord] = prog[b % 4];
      const drums = t0 >= CH[0].a && t0 < CH[3].b, ending = t0 >= CH[3].b;
      pad(t0, chord, BEAT * 4, ending ? 0.035 : 0.05);
      if (!ending) bass(t0, root, BEAT * 1.5), bass(t0 + BEAT * 2, root, BEAT * 1.5);
      for (let i = 0; i < 8; i++) {
        const tt = t0 + i * BEAT / 2;
        if (ending && i > 0) break;
        if (b === 0) continue; // the first bar belongs to the chimes
        const n = scale[(figure[i] + rot[b % 4]) % scale.length];
        bell(tt, n, i % 2 ? 0.12 : 0.2, ending ? 3 : 1.1);
        if (drums) { if (i % 2 === 0) kick(tt, i % 4 === 0 ? 0.9 : 0.55); shaker(tt + BEAT / 4, i % 2 ? 0.06 : 0.09); }
      }
    }
    // The Westminster quarter chimes (1793, public domain): the first change opens the reel, another closes it.
    [76, 74, 72, 67].forEach((m, k) => bell(0.25 + k * BEAT, m, 0.22, 1.6));
    [72, 76, 74, 67].forEach((m, k) => bell(CH[3].b + BEAT * 1.5 + k * BEAT, m, 0.2, k === 3 ? 2.4 : 1.6));
    // An accent bell on every cut, and a stamp thud for each Joy Card stamp.
    CUTS.forEach((c) => bell(c.at, 96, 0.16, 0.9));
    for (let i = 1; i < Math.round((CH[0].b - CH[0].a) / shotLen); i++) bell(CH[0].a + i * shotLen, 91, 0.12, 0.7);
    for (let j = 0; j < stamps; j++) kick(CH[3].a + BEAT * 2.2 + j * BEAT * 0.5 + 0.02, j === stamps - 1 ? 1 : 0.7);
    // Sound effects, also written in code: a whoosh as each iris opens, drizzle under the pick-up chapter,
    // and the bus rumbling through with a polite double toot.
    function whoosh(time, len = BEAT, vel = 0.22) {
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.2;
      f.frequency.setValueAtTime(300, time); f.frequency.exponentialRampToValueAtTime(3200, time + len);
      g.gain.setValueAtTime(0.0001, time); g.gain.exponentialRampToValueAtTime(vel, time + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, time + len);
      s.connect(f); f.connect(g); g.connect(master); s.start(time); s.stop(time + len + 0.05);
    }
    CUTS.forEach((c) => whoosh(c.at - BEAT));
    for (let i = 1; i < Math.round((CH[0].b - CH[0].a) / shotLen); i++) whoosh(CH[0].a + i * shotLen - BEAT, BEAT, 0.14);
    { // rain
      const s = ac.createBufferSource(), hp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise; s.loop = true; hp.type = 'highpass'; hp.frequency.value = 1200; lp.type = 'lowpass'; lp.frequency.value = 7000;
      const a0 = CH[2].a, b0 = CH[2].b;
      g.gain.setValueAtTime(0.0001, a0 - BEAT); g.gain.exponentialRampToValueAtTime(0.06, a0 + BEAT); g.gain.setValueAtTime(0.06, b0 - BEAT); g.gain.exponentialRampToValueAtTime(0.0001, b0 + BEAT * 0.5);
      s.connect(hp); hp.connect(lp); lp.connect(g); g.connect(master); s.start(a0 - BEAT); s.stop(b0 + BEAT);
    }
    { // the bus: a low engine that swells as it passes, then two toots
      const t0 = CH[2].a + BEAT * 5, t1 = t0 + BEAT * 6.5, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(48, t0); o.frequency.linearRampToValueAtTime(62, (t0 + t1) / 2); o.frequency.linearRampToValueAtTime(44, t1);
      f.type = 'lowpass'; f.frequency.value = 260;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.12, (t0 + t1) / 2); g.gain.exponentialRampToValueAtTime(0.0001, t1);
      o.connect(f); f.connect(g); g.connect(master); o.start(t0); o.stop(t1 + 0.05);
      [0, 0.22].forEach((d) => {
        const h = t0 + BEAT * 3 + d;
        [415, 523].forEach((hz) => {
          const ho = ac.createOscillator(), hg = ac.createGain(), hf = ac.createBiquadFilter();
          ho.type = 'square'; ho.frequency.value = hz; hf.type = 'lowpass'; hf.frequency.value = 1800;
          hg.gain.setValueAtTime(0.0001, h); hg.gain.exponentialRampToValueAtTime(0.05, h + 0.02); hg.gain.setValueAtTime(0.05, h + 0.14); hg.gain.exponentialRampToValueAtTime(0.0001, h + 0.18);
          ho.connect(hf); hf.connect(hg); hg.connect(master); ho.start(h); ho.stop(h + 0.2);
        });
      });
    }
    // Loudness for Instagram: bring the mix to about -14 LUFS (approximated by RMS) with peaks under -1 dBFS.
    const out = await ac.startRendering();
    let sq = 0, peak = 0, n = 0;
    for (let c = 0; c < out.numberOfChannels; c++) { const d = out.getChannelData(c); for (let i = 0; i < d.length; i++) { const v = d[i]; sq += v * v; if (Math.abs(v) > peak) peak = Math.abs(v); n++; } }
    const rms = Math.sqrt(sq / n) || 1e-6;
    let gain = Math.pow(10, -15 / 20) / rms;
    if (peak * gain > 0.89) gain = 0.89 / peak;
    for (let c = 0; c < out.numberOfChannels; c++) { const d = out.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= gain; }
    return out;
  }
  function wav(buffer) {
    const ch = buffer.numberOfChannels, n = buffer.length, sr = buffer.sampleRate, out = new DataView(new ArrayBuffer(44 + n * ch * 2));
    const w = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true);
    out.setUint32(24, sr, true); out.setUint32(28, sr * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, n * ch * 2, true);
    const data = []; for (let c = 0; c < ch; c++) data.push(buffer.getChannelData(c));
    let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const v = clamp(data[c][i], -1, 1); out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
    return new Blob([out], { type: 'audio/wav' });
  }

  // The drawing kit, shared with the share cards (share.js) so everything looks like one brand.
  const kit = { C, DISPLAY, BODY, rr, cover, text, chip, wrap, logoStamp, backdrop, grain, loadImage, money, DAWN };
  window.SUJReel = { W, H, BPM, DURATION, SAFE, prepare, draw, music, wav, pickShots, review, guides, kit };
})();
