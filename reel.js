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
  function text(ctx, str, x, y, { size = 48, font = BODY, weight = 800, color = C.ink, align = 'left', alpha = 1, base = 'alphabetic', maxW = 0 } = {}) {
    if (alpha <= 0 || !str) return;
    ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = base;
    ctx.font = `${font === DISPLAY ? '' : weight + ' '}${size}px ${font}`;
    if (maxW) { let s = size; while (s > 20 && ctx.measureText(str).width > maxW) { s -= 2; ctx.font = `${font === DISPLAY ? '' : weight + ' '}${s}px ${font}`; } }
    ctx.fillText(str, x, y); ctx.restore();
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
    ctx.restore();
  }

  // ---------- scenes ----------
  function paper(ctx, color = C.paper) { ctx.fillStyle = color; ctx.fillRect(0, 0, W, H); }
  const LOGO_HOME = { x: W / 2, y: H / 2, r: 170 };   // first and last frame: the logo alone on paper
  function intro(ctx, a, t) {
    paper(ctx);
    const up = ease(t, BEAT * 1, BEAT * 2);           // logo moves up on beat 2
    const y = lerp(LOGO_HOME.y, 560, up), r = lerp(LOGO_HOME.r, 150, up);
    logoStamp(ctx, a, W / 2, y, r);
    riseText(ctx, 'Rasa rumah,', W / 2, 900, t, BEAT * 2, { size: 150, font: DISPLAY, color: C.ink, align: 'center' });
    riseText(ctx, 'di London.', W / 2, 1060, t, BEAT * 3, { size: 150, font: DISPLAY, color: C.sambal, align: 'center' });
    riseText(ctx, 'Home-cooked Indonesian food', W / 2, 1180, t, BEAT * 4, { size: 50, weight: 800, color: C.soft, align: 'center' });
    const k = ease(t, BEAT * 5, BEAT);
    chip(ctx, a.open ? 'Pre-order open' : 'Next batch soon', W / 2, 1250 + (1 - k) * 30, { alpha: k, align: 'center', size: 46 });
  }
  const PLATE = { x: W / 2, y: 840, r: 430 };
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
      const lines = wrap(ctx, s.name, W - 160, 112, DISPLAY), top = 1560 - (lines.length - 1) * 112;
      lines.forEach((l, j) => text(ctx, l, 80, top + j * 112, { size: 112, font: DISPLAY, color: C.white, alpha: k }));
      ctx.restore();
      chip(ctx, s.line, 80, 1630, { alpha: ease(local, BEAT * 1, BEAT), size: 48 });
      return;
    }
    // phone-sized photos sit on a round plate, so they stay sharp (and round, like the stamps)
    paper(ctx, PLATE_BG[i % PLATE_BG.length]);
    const { x, y, r } = PLATE;
    ctx.save(); ctx.shadowColor = 'rgba(43,29,22,.22)'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 24;
    ctx.fillStyle = C.white; ctx.beginPath(); ctx.arc(x, y, r + 24, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
    ctx.translate(x, y); ctx.rotate((i % 2 ? -1 : 1) * 0.06 * clamp(local / (SHOT + BEAT * 2))); ctx.translate(-x, -y);
    cover(ctx, s.img, x - r, y - r, r * 2, r * 2, z, fx, 0.5); ctx.restore();
    ctx.save(); ctx.translate(0, (1 - k) * 40);
    const lines = wrap(ctx, s.name, W - 160, 118, DISPLAY);
    lines.slice(0, 2).forEach((l, j) => text(ctx, l, W / 2, 1460 + j * 118, { size: 118, font: DISPLAY, color: C.ink, alpha: k, align: 'center' }));
    ctx.restore();
    chip(ctx, s.line, W / 2, 1480 + Math.min(2, lines.length) * 118 - 40, { alpha: ease(local, BEAT * 1, BEAT), size: 50, align: 'center' });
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
    paper(ctx, C.butter);
    riseText(ctx, a.open ? 'Pre-order' : 'Next batch', 80, 520, l, BEAT * 1, { size: 170, font: DISPLAY, color: C.ink });
    riseText(ctx, a.open ? 'now.' : 'soon.', 80, 690, l, BEAT * 2, { size: 170, font: DISPLAY, color: C.sambal });
    const lines = wrap(ctx, a.title, W - 160, 56, BODY, 800);
    lines.slice(0, 2).forEach((ln, j) => riseText(ctx, ln, 80, 800 + j * 70, l, BEAT * 3, { size: 56, weight: 800, color: C.ink }));
    if (a.closes && a.open) { riseText(ctx, 'Order before', 80, 1010, l, BEAT * 4, { size: 44, weight: 700, color: C.soft }); riseText(ctx, a.closes, 80, 1080, l, BEAT * 4.5, { size: 64, weight: 900, color: C.ink }); }
    const dk = ease(l, BEAT * 6, BEAT);
    if (a.deal) { ctx.save(); ctx.translate(80, 1160); ctx.rotate((-4 * Math.PI / 180) * dk); chip(ctx, a.deal, 0, 0, { alpha: dk, size: 52 }); ctx.restore(); }
    // three round photo stamps land on beats 8, 9, 10
    a.shots.slice(0, 3).forEach((s, j) => {
      const k = ease(l, BEAT * (7.5 + j), BEAT * 0.9); if (k <= 0) return;
      const cx = 250 + j * 290, cy = 1560, r = 125 * lerp(1.25, 1, k);
      ctx.save(); ctx.globalAlpha = k; ctx.fillStyle = C.white; ctx.beginPath(); ctx.arc(cx, cy, r + 10, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip(); cover(ctx, s.img, cx - r, cy - r, r * 2, r * 2); ctx.restore();
    });
  }
  function pickupScene(ctx, a, t) {
    const l = t - CH[2].a;
    paper(ctx, C.mint);
    riseText(ctx, 'Pick up', 80, 520, l, BEAT * 1, { size: 170, font: DISPLAY, color: C.ink });
    riseText(ctx, 'in London.', 80, 690, l, BEAT * 2, { size: 170, font: DISPLAY, color: C.sambal });
    (a.pickups.length ? a.pickups : [{ label: 'Pick-up points in the app' }]).forEach((pk, j) => {
      const at = BEAT * (3.5 + j * 1.5), k = ease(l, at, BEAT * 1.2); if (k <= 0) return;
      const y = 830 + j * 250;
      ctx.save(); ctx.globalAlpha = k; ctx.translate((1 - k) * 60, 0);
      ctx.fillStyle = C.white; rr(ctx, 80, y, W - 160, 210, 48); ctx.fill();
      ctx.fillStyle = C.sambal; ctx.beginPath(); ctx.arc(185, y + 105, 58, 0, Math.PI * 2); ctx.fill();
      // map pin
      ctx.fillStyle = C.white; ctx.beginPath(); ctx.arc(185, y + 92, 24, Math.PI, 0); ctx.lineTo(185, y + 140); ctx.closePath(); ctx.fill();
      ctx.fillStyle = C.sambal; ctx.beginPath(); ctx.arc(185, y + 92, 9, 0, Math.PI * 2); ctx.fill();
      text(ctx, pk.label, 280, y + 95, { size: 56, weight: 900, maxW: W - 400 });
      text(ctx, pk.when || '', 280, y + 160, { size: 42, weight: 700, color: C.soft, maxW: W - 400 });
      ctx.restore();
    });
  }
  function joyScene(ctx, a, t) {
    const l = t - CH[3].a;
    paper(ctx, C.blush);
    riseText(ctx, 'Collect', 80, 470, l, BEAT * 0.8, { size: 170, font: DISPLAY, color: C.ink });
    riseText(ctx, 'stamps.', 80, 640, l, BEAT * 1.6, { size: 170, font: DISPLAY, color: C.sambal });
    // the Joy Card
    const ck = ease(l, BEAT * 1, BEAT * 1.4), cx = 80, cy = 760 + (1 - ck) * 80, cw = W - 160, chh = 620;
    ctx.save(); ctx.globalAlpha = ck;
    ctx.fillStyle = C.sambal; rr(ctx, cx, cy, cw, chh, 60); ctx.fill();
    text(ctx, 'Joy Card', cx + 60, cy + 120, { size: 84, font: DISPLAY, color: C.white });
    text(ctx, 'One stamp for every order', cx + 60, cy + 185, { size: 40, weight: 800, color: 'rgba(255,255,255,.85)' });
    const n = a.stamps, cols = n <= 6 ? 3 : 4, gap = (cw - 120) / cols, r = Math.min(70, gap / 2 - 14);
    for (let j = 0; j < n; j++) {
      const sx = cx + 60 + gap * (j % cols) + gap / 2, sy = cy + 330 + Math.floor(j / cols) * 175;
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
    const lines = wrap(ctx, `${n} stamps = ${a.reward}`, W - 160, 52, BODY, 900);
    lines.slice(0, 2).forEach((ln, j) => text(ctx, ln, 80, 1500 + j * 66, { size: 52, weight: 900, alpha: rk }));
  }
  function endScene(ctx, a, t) {
    const l = t - CH[3].b; // 0..3
    paper(ctx);
    // the logo settles back to where the reel began, so the loop is seamless
    const back = ease(l, BEAT * 3.5, BEAT * 2);
    const y = lerp(600, LOGO_HOME.y, back), r = lerp(150, LOGO_HOME.r, back);
    logoStamp(ctx, a, W / 2, y, r);
    const out = 1 - ease(l, BEAT * 3, BEAT * 1.5);
    riseText(ctx, 'Order on', W / 2, 960, l, BEAT * 0.5, { size: 64, weight: 800, color: C.soft, align: 'center', alpha: out });
    riseText(ctx, a.url, W / 2, 1060, l, BEAT * 1, { size: 62, weight: 900, color: C.ink, align: 'center', alpha: out, maxW: W - 120 });
    const k = ease(l, BEAT * 1.5, BEAT) * out;
    chip(ctx, a.ig, W / 2, 1140, { alpha: k, align: 'center', size: 48, bg: C.ink });
  }
  // The chapter bar: four segments that fill as the reel moves, so the viewer always knows where they are.
  function chapterBar(ctx, t) {
    const vis = ease(t, CH[0].a - BEAT, BEAT) * (1 - ease(t, CH[3].b - BEAT * 0.5, BEAT));
    if (vis <= 0) return;
    const x0 = 60, gap = 14, w = (W - 120 - gap * 3) / 4, y = 96;
    ctx.save(); ctx.globalAlpha = vis;
    CH.forEach((c, j) => {
      const x = x0 + j * (w + gap), fill = clamp((t - c.a) / (c.b - c.a)), cur = t >= c.a && t < c.b;
      ctx.fillStyle = 'rgba(43,29,22,.22)'; rr(ctx, x, y, w, 12, 6); ctx.fill();
      if (fill > 0) { ctx.fillStyle = cur ? C.sambal : C.ink; rr(ctx, x, y, Math.max(12, w * fill), 12, 6); ctx.fill(); }
    });
    const c = CH.find((x) => t >= x.a && t < x.b);
    if (c) {
      const i = CH.indexOf(c), k = ease(t, c.a, BEAT) * (1 - ease(t, c.b - BEAT * 0.6, BEAT * 0.5));
      ctx.save(); ctx.globalAlpha *= k; ctx.font = `900 40px ${BODY}`;
      const label = `0${i + 1} · ${c.label}`, tw = ctx.measureText(label).width + 48;
      ctx.fillStyle = 'rgba(255,255,255,.92)'; rr(ctx, 60, 136, tw, 66, 33); ctx.fill();
      ctx.fillStyle = C.ink; ctx.textBaseline = 'middle'; ctx.fillText(label, 84, 171);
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
    { at: CH[2].a, cx: () => W / 2, cy: () => 1560 },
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
        if (b === 0 && i < 2) continue; // let the logo breathe on the first beat
        const n = scale[(figure[i] + rot[b % 4]) % scale.length];
        bell(tt, n, i % 2 ? 0.12 : 0.2, ending ? 3 : 1.1);
        if (drums) { if (i % 2 === 0) kick(tt, i % 4 === 0 ? 0.9 : 0.55); shaker(tt + BEAT / 4, i % 2 ? 0.06 : 0.09); }
      }
    }
    // An accent bell on every cut, and a stamp thud for each Joy Card stamp.
    CUTS.forEach((c) => bell(c.at, 96, 0.16, 0.9));
    for (let i = 1; i < Math.round((CH[0].b - CH[0].a) / shotLen); i++) bell(CH[0].a + i * shotLen, 91, 0.12, 0.7);
    for (let j = 0; j < stamps; j++) kick(CH[3].a + BEAT * 2.2 + j * BEAT * 0.5 + 0.02, j === stamps - 1 ? 1 : 0.7);
    return ac.startRendering();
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

  window.SUJReel = { W, H, BPM, DURATION, prepare, draw, music, wav, pickShots };
})();
