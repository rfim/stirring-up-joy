// Stirring Up Joy: pre-order, Joy Card, ratings and admin.
// Data lives in Supabase (see supabase/schema.sql); prices, stamps and
// permissions are enforced there, this page only displays and asks.
(() => {
  const STATUS = { new: 'New', confirmed: 'Confirmed', ready: 'Ready for pick-up', collected: 'Collected', cancelled: 'Cancelled' };
  const OPEN_STATUSES = ['new', 'confirmed', 'ready'];
  const FAN = 'Not Indonesian, I just love the food';
  const PROVINCES = [FAN, 'Indonesian, grew up abroad', 'Aceh', 'Sumatera Utara', 'Sumatera Barat', 'Riau', 'Jambi', 'Sumatera Selatan', 'Bengkulu', 'Lampung', 'Bangka Belitung', 'Kepulauan Riau', 'DKI Jakarta', 'Jawa Barat', 'Banten', 'Jawa Tengah', 'DI Yogyakarta', 'Jawa Timur', 'Bali', 'NTB', 'NTT', 'Kalimantan', 'Sulawesi', 'Maluku', 'Papua'];
  const svg = (d) => `<svg class="ti" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICONS = {
    home: svg('<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>'),
    vote: svg('<path d="M12 21s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z"/>'),
    order: svg('<path d="M3 11h18a9 6 0 0 1-18 0z"/><path d="M2 11h20M10 7c0-2 2-2 2-4M14 7c0-2 2-2 2-4"/>'),
    card: svg('<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="8" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="16" cy="12" r="1.6"/>'),
    mine: svg('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
  };
  const KICONS = {
    recap: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
    // A covered serving dish (cloche): orders are meals on their way.
    orders: svg('<path d="M3 17a9 9 0 0 1 18 0"/><path d="M1.8 17h20.4"/><path d="M4.5 20.5h15"/><path d="M12 8V5.5"/><path d="M10.2 4.8h3.6"/><path d="M6.6 13.6a6 6 0 0 1 3-3.3"/>'),
    cook: svg('<path d="M3 11h18a9 6 0 0 1-18 0z"/><path d="M2 11h20M10 7c0-2 2-2 2-4M14 7c0-2 2-2 2-4"/>'),
    insights: svg('<circle cx="12" cy="12" r="9"/><path d="M12 3v9l6 6"/>'),
    members: svg('<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="8" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="16" cy="12" r="1.6"/>'),
    // A spiral-bound menu card with a crossed fork and knife (our own drawing).
    menu: svg('<rect x="6.5" y="3" width="13.5" height="18" rx="2"/><path d="M4 7h4.5M4 12h4.5M4 17h4.5"/><path d="M10.5 7.5 16.5 14M16.5 7.5 10.5 14"/><path d="M15 6.5l2.5 2.5"/><path d="M11 17.5h5"/>'),
    // Maheera's own mark (small size, from vendor/maheera-panel.js), filled, with a soft glow (.mh-glow in index.html).
    maheera: `<svg class="ti mh-mark" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><path class="mh-mark-shape" fill="currentColor" fill-rule="evenodd" d="M49.31 95.46C49.11 95.31 46.80 93.02 44.19 90.39C41.58 87.76 38.77 84.95 37.95 84.14C35.94 82.18 35.94 82.18 35.14 81.23C33.41 79.19 33.11 78.65 32.51 76.56C32.04 74.94 32.03 73.52 32.47 71.82C32.88 70.23 33.46 69.22 34.98 67.43C35.94 66.29 35.94 66.15 34.89 65.10C33.85 64.06 33.71 64.06 32.57 65.02C30.78 66.54 29.77 67.12 28.18 67.53C26.48 67.97 25.06 67.96 23.44 67.49C21.35 66.89 20.81 66.59 18.77 64.86C17.82 64.06 17.82 64.05 15.86 62.05C15.06 61.23 12.22 58.40 9.56 55.75C4.50 50.72 4.25 50.44 4.25 50.00C4.25 49.56 4.50 49.28 9.56 44.25C12.22 41.60 15.06 38.77 15.86 37.95C17.82 35.95 17.82 35.94 18.77 35.14C20.81 33.41 21.35 33.11 23.44 32.51C25.06 32.04 26.48 32.03 28.18 32.47C29.77 32.88 30.78 33.46 32.57 34.98C33.71 35.94 33.85 35.94 34.90 34.89C35.94 33.85 35.94 33.71 34.98 32.57C33.46 30.78 32.88 29.77 32.47 28.18C32.03 26.48 32.04 25.06 32.51 23.44C33.11 21.35 33.41 20.81 35.14 18.77C35.94 17.82 35.95 17.82 37.95 15.86C38.77 15.06 41.60 12.22 44.25 9.56C49.28 4.50 49.56 4.25 50.00 4.25C50.44 4.25 50.72 4.50 55.75 9.56C58.40 12.22 61.23 15.06 62.05 15.86C64.05 17.82 64.06 17.82 64.86 18.77C66.59 20.81 66.89 21.35 67.49 23.44C67.96 25.06 67.97 26.48 67.53 28.18C67.12 29.77 66.54 30.78 65.02 32.57C64.06 33.71 64.06 33.85 65.10 34.89C66.15 35.94 66.29 35.94 67.43 34.98C69.22 33.46 70.23 32.88 71.82 32.47C73.52 32.03 74.94 32.04 76.56 32.51C78.65 33.11 79.19 33.41 81.23 35.14C82.18 35.94 82.18 35.95 84.14 37.95C84.94 38.77 87.78 41.60 90.44 44.25C95.50 49.28 95.75 49.56 95.75 50.00C95.75 50.44 95.50 50.72 90.44 55.75C87.78 58.40 84.94 61.23 84.14 62.05C82.18 64.05 82.18 64.06 81.23 64.86C79.19 66.59 78.65 66.89 76.56 67.49C74.94 67.96 73.52 67.97 71.82 67.53C70.23 67.12 69.22 66.54 67.43 65.02C66.29 64.06 66.15 64.06 65.11 65.10C64.06 66.15 64.06 66.29 65.02 67.43C66.54 69.22 67.12 70.23 67.53 71.82C67.97 73.52 67.96 74.94 67.49 76.56C66.89 78.65 66.59 79.19 64.86 81.23C64.06 82.18 64.05 82.18 62.05 84.14C61.23 84.94 58.40 87.78 55.75 90.44C53.10 93.10 50.79 95.38 50.61 95.51C50.17 95.82 49.78 95.80 49.31 95.46ZM16.82 82.80C17.08 82.32 17.43 81.77 17.59 81.56C17.76 81.36 18.22 80.74 18.62 80.19C19.71 78.68 21.30 76.91 23.54 74.70C26.59 71.69 27.12 71.38 27.85 72.16C28.58 72.95 28.31 73.41 25.30 76.46C23.09 78.70 21.32 80.29 19.81 81.38C19.26 81.78 18.64 82.24 18.44 82.41C18.23 82.57 17.68 82.92 17.20 83.18L16.35 83.65L16.82 82.80ZM82.74 83.15C82.29 82.90 81.76 82.56 81.55 82.40C81.35 82.24 80.74 81.79 80.19 81.38C78.68 80.28 76.90 78.69 74.70 76.46C71.69 73.41 71.38 72.88 72.16 72.15C72.95 71.42 73.41 71.69 76.46 74.70C78.70 76.91 80.29 78.68 81.38 80.19C81.78 80.74 82.24 81.36 82.41 81.56C82.69 81.91 83.68 83.63 83.60 83.62C83.58 83.62 83.19 83.41 82.74 83.15ZM53.50 63.96C58.82 62.56 62.85 58.41 64.08 53.06C64.41 51.65 64.41 48.35 64.08 46.94C62.82 41.46 58.54 37.18 53.06 35.92C51.65 35.59 48.35 35.59 46.94 35.92C41.46 37.18 37.18 41.46 35.92 46.94C35.59 48.35 35.59 51.65 35.92 53.06C36.76 56.71 39.00 59.95 42.11 62.01C43.87 63.18 45.61 63.84 48.12 64.30C48.30 64.33 49.31 64.34 50.38 64.32C51.96 64.28 52.53 64.22 53.50 63.96ZM48.29 59.62C46.44 59.29 44.12 58.02 42.90 56.69C41.98 55.68 41.20 54.35 40.73 53.00C40.34 51.87 40.32 51.72 40.32 50.00C40.32 48.28 40.34 48.13 40.73 47.00C41.77 43.97 43.97 41.76 46.96 40.74C48.13 40.34 48.27 40.32 50.00 40.32C51.73 40.32 51.87 40.34 53.04 40.74C56.03 41.76 58.23 43.97 59.27 47.00C59.66 48.13 59.68 48.28 59.68 50.00C59.68 51.72 59.66 51.87 59.27 53.00C57.89 57.00 54.47 59.57 50.38 59.69C49.58 59.72 48.65 59.69 48.29 59.62ZM26.18 27.76C24.49 26.46 20.10 21.85 18.62 19.81C18.22 19.26 17.76 18.64 17.59 18.44C17.43 18.23 17.08 17.68 16.82 17.20L16.35 16.35L17.20 16.82C17.68 17.08 18.23 17.43 18.44 17.59C18.64 17.76 19.26 18.22 19.81 18.62C21.32 19.71 23.09 21.30 25.30 23.54C28.31 26.60 28.62 27.12 27.83 27.86C27.33 28.33 26.89 28.31 26.18 27.76ZM72.62 28.16C72.28 28.03 71.89 27.60 71.81 27.24C71.70 26.74 72.29 25.99 74.70 23.54C76.91 21.30 78.68 19.71 80.19 18.62C80.74 18.22 81.36 17.76 81.56 17.59C81.77 17.43 82.32 17.08 82.80 16.82L83.65 16.35L83.18 17.20C82.92 17.68 82.57 18.23 82.41 18.44C82.24 18.64 81.78 19.26 81.38 19.81C79.36 22.60 73.69 28.28 72.97 28.24C72.89 28.23 72.73 28.20 72.62 28.16Z"/></svg>`,
  };
  const AREAS = ['Central London', 'North London', 'East London', 'South London', 'West London', 'Outside London'];
  const S = {
    sb: null, noConfig: false, authUser: null, uid: null, admin: false,
    config: null, configLoaded: false, summary: {}, profile: null, me: null, meLoaded: false, customers: [], custLoaded: false,
    view: 'customer', tab: 'home', ktab: 'cook', kStatus: '', batchFilter: 'current', pin: null, mh: null,
    cart: {}, form: { pSize: 'tbc', aNote: '', name: '', phone: '', pickup: '', note: '', useReward: false, email: '', forWho: 'customer', cName: '', cPhone: '', cEmail: '', cAlg: '', cAlgAsked: false, cReward: false, cId: '', cSocial: '', cNote: '', ship: 'pickup', a1: '', a2: '', aCity: '', aPc: '', aPhone: '', aSafe: '' }, prefilled: false, linkSent: '',
    busy: false, lastOrder: null, rate: {}, wish: null, draft: null, seg: null, fresh: 0, welcome: -1, drawer: false, paySheet: null, invoice: null, member: null, memQ: '', memSort: 'reward', custEdit: null, kn: null, frozen: {}, authMode: 'signin', linkKind: 'confirm', setPw: false, forcePin: false,
  };
  const $ = (s) => document.querySelector(s);
  // Inside the Capacitor app, sign-in links come back through the app's own URL scheme.
  const CAP = window.Capacitor;
  const NATIVE = !!(CAP && typeof CAP.isNativePlatform === 'function' && CAP.isNativePlatform());
  const KITCHEN_EMAIL = 'kitchen@stirringupjoy.app';
  // Served from the website (built by pages.yml), so it works even if the GitHub repo is private.
  const APK_URL = 'https://rfim.github.io/stirring-up-joy/app/stirring-up-joy.apk';
  const IS_IOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const REDIRECT = NATIVE ? 'com.stirringupjoy.app://login' : location.origin + location.pathname;
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => '£' + (Math.round((+n || 0) * 100) / 100).toFixed(2).replace(/\.00$/, '');
  const initial = (s) => esc((s || '?').trim().charAt(0).toUpperCase());
  const fmtDate = (iso, opts) => { try { return new Date(iso).toLocaleString('en-GB', Object.assign({ timeZone: 'Europe/London' }, opts || { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })); } catch { return ''; } };
  const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };

  let toastT, mhSeq = 0, mhPanel = null;
  // ---------- Instagram reel (reel.js draws it; this is the player and recorder) ----------
  // The overlay manages its own DOM so app redraws never touch the canvas while it plays or records.
  const R = { el: null, assets: null, music: null, ac: null, src: null, raf: 0, start: 0, mode: 'idle', rec: null, file: null, url: '' };
  function reelUI(html) { const box = R.el && R.el.querySelector('.reel-ctl'); if (box) box.innerHTML = html; }
  function reelProgress(t) { const bar = R.el && R.el.querySelector('.reel-bar i'); if (bar) bar.style.transform = `scaleX(${Math.min(1, t / SUJReel.DURATION)})`; }
  function reelStop() {
    cancelAnimationFrame(R.raf); R.raf = 0;
    try { R.src && R.src.stop(); } catch {} R.src = null;
  }
  function reelFrame() {
    const t = R.ac.currentTime - R.start, cv = R.el.querySelector('canvas');
    SUJReel.draw(cv.getContext('2d'), t, R.assets, cv.width / SUJReel.W); reelProgress(t);
    if (R.mode === 'recording') reelUI(`<p class="reel-msg">Recording… ${Math.min(36, Math.floor(t))} / 36 s. Keep this screen open.</p>`);
    if (t >= SUJReel.DURATION) { if (R.mode === 'recording') R.rec.stop(); else reelReady(); return; }
    R.raf = requestAnimationFrame(reelFrame);
  }
  function reelPlay(dest) {
    reelStop();
    const src = R.ac.createBufferSource(); src.buffer = R.music; src.connect(R.ac.destination); if (dest) src.connect(dest);
    R.src = src; R.start = R.ac.currentTime + 0.05; src.start(R.start);
    R.raf = requestAnimationFrame(reelFrame);
  }
  function reelReady() {
    reelStop(); R.mode = 'idle';
    const cv = R.el.querySelector('canvas'); SUJReel.draw(cv.getContext('2d'), 5, R.assets, cv.width / SUJReel.W); reelProgress(0);
    const soft = R.assets.softPhotos.length;
    reelUI(`<div class="reel-btns"><button class="btn ghost" data-r="play">▶ Play</button><button class="btn" data-r="save">Save video</button></div>
      <div class="reel-btns"><button class="btn ghost" data-r="cover">Save cover</button><button class="btn ghost" data-r="caption">Copy caption</button></div>
      ${R.file ? `<div class="reel-btns">${navigator.canShare && navigator.canShare({ files: [R.file] }) ? '<button class="btn" data-r="share">Share to Instagram…</button>' : ''}<a class="btn ghost" href="${R.url}" download="${esc(R.file.name)}">Download ${R.file.name.endsWith('.mp4') ? 'MP4' : 'video'}</a></div>` : ''}
      ${R.file && !R.file.name.endsWith('.mp4') ? '<p class="reel-msg">This browser saves WebM. Instagram needs MP4: make the reel on an iPhone or in Chrome on a phone.</p>' : ''}
      ${R.file && R.file.name.endsWith('.mp4') && !/mp4a/.test(R.mime || '') ? '<p class="reel-msg">This browser saved the sound in a format Instagram may refuse. If it does, make the reel on an iPhone.</p>' : ''}
      ${soft ? `<p class="reel-msg">${soft} blurry photo${soft > 1 ? 's were' : ' was'} left out. Upload sharper photos (at least 1000 px wide) to show ${soft > 1 ? 'them' : 'it'}.</p>` : ''}`);
  }
  // The post around the reel: a caption in the house voice, and a cover frame for the grid.
  function reelCaption() {
    const c = cfg(), d = deal();
    const by = c.closesAt ? `Order by ${fmtDate(c.closesAt, { weekday: 'short', day: 'numeric', month: 'short' })}` : '';
    const places = (c.pickups || []).map((p) => String(p.label || '').replace(/\s*\(.*\)/, '')).filter(Boolean);
    const where = places.length ? `Pick up at ${places.length > 1 ? places.slice(0, -1).join(', ') + ' or ' + places.at(-1) : places[0]}.` : '';
    const lines = [
      `Pre-order’s open: ${c.title || 'this batch'}. 🍲`,
      [by && by + '.', where].filter(Boolean).join(' '),
      +d.off && +d.minItems ? `${dealText()}. Very civilised.` : '',
      'Rain or shine (mostly rain), it’s home cooking, minus the 14-hour flight.',
      'Link in bio. Collect a Joy Card stamp with every order.',
      '',
      '#IndonesianFood #LondonFood #MakananIndonesia #IndonesiansInLondon #StirringUpJoy',
    ];
    return lines.filter((l, i) => l || i === lines.length - 2).join('\n');
  }
  function reelCover() {
    const c = document.createElement('canvas'); c.width = SUJReel.W; c.height = SUJReel.H;
    SUJReel.draw(c.getContext('2d'), 3.4, R.assets); // the intro: logo, "Rasa rumah, di London." and the open chip
    c.toBlob(async (blob) => {
      const file = new File([blob], `stirring-up-joy-cover-${(cfg().batchId || 'reel').replace(/[^\w-]/g, '')}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Reel cover' }); return; } catch {} }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast('Cover saved. Pick it as the reel’s cover in Instagram.');
    }, 'image/png');
  }
  function reelMime() {
    // Instagram wants H.264 in MP4, so ask for it by name; a bare video/mp4 can come back as VP9.
    const types = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1.4D401F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/mp4;codecs=avc1', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    return (window.MediaRecorder && types.find((t) => MediaRecorder.isTypeSupported(t))) || '';
  }
  function reelRecord() {
    const mime = reelMime();
    if (!mime) { toast('This browser can’t record video. Try Chrome or Safari.'); return; }
    const cv = R.el.querySelector('canvas'), dest = R.ac.createMediaStreamDestination();
    const stream = new MediaStream([...cv.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]);
    const chunks = [], rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6e6, audioBitsPerSecond: 160e3 });
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      stream.getTracks().forEach((tr) => tr.stop());
      if (R.url) URL.revokeObjectURL(R.url);
      const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm', blob = new Blob(chunks, { type: mime.split(';')[0] });
      R.file = new File([blob], `stirring-up-joy-${(cfg().batchId || 'reel').replace(/[^\w-]/g, '')}.${ext}`, { type: blob.type }); R.url = URL.createObjectURL(blob);
      reelReady(); toast('Your reel is ready.');
    };
    R.rec = rec; R.mime = mime; R.mode = 'recording'; rec.start(1000); reelPlay(dest);
  }
  async function openReel() {
    if (R.el) return;
    const el = document.createElement('div'); el.id = 'reel'; el.className = 'just-open';
    el.innerHTML = `<div class="reel-card-dlg" role="dialog" aria-modal="true" aria-labelledby="reel-title">
      <div class="reel-head"><h2 id="reel-title">Instagram reel</h2><button class="wl-skip" data-r="close">Close</button></div>
      <p class="reel-sub">36 s · 9:16 · made from the published menu of this batch</p>
      <canvas width="720" height="1280" aria-label="Reel preview"></canvas>
      <div class="reel-bar"><i></i></div>
      <div class="reel-ctl"><p class="reel-msg">Making the music and loading the photos…</p></div></div>`;
    document.body.appendChild(el); R.el = el;
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-r]'); if (!b || b.disabled) return;
      const r = b.dataset.r;
      if (r === 'close') closeReel();
      else if (r === 'play') { if (R.ac.state === 'suspended') await R.ac.resume(); R.mode = 'playing'; reelUI('<div class="reel-btns"><button class="btn ghost" data-r="stop">■ Stop</button></div>'); reelPlay(); }
      else if (r === 'stop') reelReady();
      else if (r === 'save') { if (R.ac.state === 'suspended') await R.ac.resume(); reelRecord(); }
      else if (r === 'share') { try { await navigator.share({ files: [R.file], title: 'Stirring Up Joy', text: reelCaption() }); } catch {} }
      else if (r === 'cover') reelCover();
      else if (r === 'caption') { const t = reelCaption(); try { await navigator.clipboard.writeText(t); toast('Caption copied. Paste it under the reel.'); } catch { R.el.querySelector('.reel-ctl').insertAdjacentHTML('beforeend', `<textarea class="reel-cap" readonly rows="7">${esc(t)}</textarea>`); toast('Copy the caption from the box.'); } }
    });
    try {
      R.ac = R.ac || new (window.AudioContext || window.webkitAudioContext)();
      const [assets] = await Promise.all([SUJReel.prepare(cfg(), { url: location.host + location.pathname.replace(/\/$/, '') })]);
      R.assets = assets;
      R.music = await SUJReel.music(44100, assets.stamps, assets.shotLen);
      if (R.el === el) reelReady();
    } catch (err) { console.error(err); reelUI('<p class="reel-msg">This device won’t make the reel, sadly. Another browser might oblige.</p>'); }
  }
  function closeReel() {
    if (!R.el) return;
    if (R.rec && R.rec.state === 'recording') { R.rec.onstop = null; R.rec.stop(); }
    reelStop(); R.mode = 'idle'; R.rec = null; R.el.remove(); R.el = null;
  }
  document.addEventListener('keydown', (e) => { if (R.el && e.key === 'Escape') closeReel(); });
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's' && S.view === 'kitchen' && S.ktab === 'menu' && S.draft) { e.preventDefault(); if (isDirty() && !S.busy) publishDraft(false); }
    if (e.key === 'Escape') { const d = document.getElementById('leavedlg'); if (d) d.remove(); }
  });

  // ---------- allergies (like Bija: "tell us once", flag every dish, tell the kitchen) ----------
  // The UK's 14 allergens. Until each dish has its own list, the kitchen's list applies to every dish:
  // it is one home kitchen, so any dish may contain any of them.
  const ALLERGENS = ['Celery', 'Gluten', 'Crustaceans', 'Eggs', 'Fish', 'Lupin', 'Milk', 'Molluscs', 'Mustard', 'Tree nuts', 'Peanuts', 'Sesame', 'Soya', 'Sulphites'];
  const KITCHEN_ALLERGENS = ['Peanuts', 'Fish', 'Crustaceans', 'Molluscs', 'Eggs', 'Gluten', 'Milk', 'Soya'];
  const kitchenAllergens = () => (Array.isArray(cfg().allergens) && cfg().allergens.length ? cfg().allergens : KITCHEN_ALLERGENS);
  S.diet = (() => { try { return JSON.parse(store.get('suj.diet') || 'null'); } catch { return null; } })();
  const dietHits = () => (S.diet && !S.diet.none ? (S.diet.list || []).filter((a) => kitchenAllergens().includes(a)) : []);
  const dietOther = () => (S.diet && !S.diet.none ? String(S.diet.other || '').trim() : '');
  const dietWarn = () => dietHits().length > 0 || !!dietOther();
  const listText = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a.at(-1) : a[0] || '');
  const ALG_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l9 16H3z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M12 10v4M12 16.6v.2" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  // The nudge (nothing told yet) or the summary (told), wherever people choose food.
  function allergyNudge() {
    if (!S.diet) return `<button class="alg-nudge" data-act="allergy-open"><span class="an-ic">${ALG_ICON}</span><span class="an-tx"><b>Any allergies?</b><small>Tell us once. We’ll flag every dish and tell the kitchen with your order.</small></span><span class="an-go">Tell us</span></button>`;
    if (S.diet.none) return `<button class="alg-nudge told" data-act="allergy-open"><span class="an-ic">✓</span><span class="an-tx"><b>No allergies</b><small>Noted on this phone. Tap to change.</small></span><span class="an-go">Change</span></button>`;
    const mine = [...(S.diet.list || []), ...(dietOther() ? [dietOther()] : [])];
    return `<button class="alg-nudge ${dietWarn() ? 'warn' : 'told'}" data-act="allergy-open"><span class="an-ic">${ALG_ICON}</span><span class="an-tx"><b>Your allergies: ${esc(listText(mine))}</b><small>${dietHits().length ? `${esc(listText(dietHits()))} ${dietHits().length > 1 ? 'are' : 'is'} used in our kitchen, so every dish may contain ${dietHits().length > 1 ? 'them' : 'it'}.` : dietOther() ? 'We’ll check this with the kitchen before we confirm.' : 'None of these are used in our kitchen right now.'}</small></span><span class="an-go">Change</span></button>`;
  }
  // On every dish: either a quiet "Allergens" link, or a clear warning when it clashes with yours.
  const dishAllergen = () => (dietHits().length
    ? `<button class="alg hit" data-act="allergy-open">${ALG_ICON}May contain ${esc(listText(dietHits()))}</button>`
    : `<button class="alg" data-act="allergy-open">${ALG_ICON}Allergens</button>`);
  function openAllergies() {
    if (document.getElementById('allergydlg')) return;
    const pick = new Set(S.diet && !S.diet.none ? S.diet.list || [] : []);
    const el = document.createElement('div'); el.id = 'allergydlg'; el.className = 'just-open';
    const paint = () => el.querySelectorAll('[data-alg]').forEach((b) => b.setAttribute('aria-pressed', String(pick.has(b.dataset.alg))));
    el.innerHTML = `<div class="share-dlg" role="dialog" aria-modal="true" aria-labelledby="al-t">
      <div class="reel-head"><h2 id="al-t">Any allergies?</h2><button class="wl-skip" data-al="close">Close</button></div>
      <p class="reel-msg" style="text-align:left">Tick anything you’re allergic to. We’ll flag every dish and tell the kitchen with your order. It’s saved on this phone.</p>
      <div class="alg-chips" role="group" aria-label="Allergens">${ALLERGENS.map((a) => `<button type="button" data-alg="${esc(a)}" aria-pressed="false">${esc(a)}${kitchenAllergens().includes(a) ? '<i aria-label="used in our kitchen">●</i>' : ''}</button>`).join('')}</div>
      <label class="f">Something else <span class="h">e.g. coriander, chilli</span><input type="text" id="al-other" maxlength="80" value="${esc(S.diet && !S.diet.none ? S.diet.other || '' : '')}"></label>
      <div class="alg-kitchen"><b>Used in our kitchen</b> <span>● ${esc(listText(kitchenAllergens()))}</span><small>Everything is cooked in one home kitchen, so for now every dish may contain any of these. If you’re very allergic, message us before ordering.</small></div>
      <div class="lv-btns"><button class="btn" data-al="save">Save</button><button class="btn ghost" data-al="none">I have no allergies</button></div></div>`;
    document.body.appendChild(el); paint();
    const done = (diet) => { S.diet = diet; store.set('suj.diet', JSON.stringify(diet)); S.form.algOk = false; el.remove(); render(); toast(diet.none ? 'Noted: no allergies.' : dietWarn() ? 'Saved. Dishes that may contain them are flagged.' : 'Saved. Nothing on the menu uses them right now.'); };
    el.addEventListener('click', (e) => {
      if (e.target === el) { el.remove(); return; }
      const c = e.target.closest('[data-alg]'); if (c) { const a = c.dataset.alg; pick.has(a) ? pick.delete(a) : pick.add(a); paint(); return; }
      const b = e.target.closest('[data-al]'); if (!b) return;
      if (b.dataset.al === 'close') el.remove();
      else if (b.dataset.al === 'none') done({ none: true, list: [], other: '' });
      else {
        const other = el.querySelector('#al-other').value.trim();
        if (!pick.size && !other) { done({ none: true, list: [], other: '' }); return; }
        done({ none: false, list: ALLERGENS.filter((a) => pick.has(a)), other });
      }
    });
    el.querySelector('[data-alg]')?.focus();
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.getElementById('allergydlg')?.remove(); });
  // Cashier search: Enter picks the first customer listed (or starts a new one when nobody matches).
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target?.id === 'f-cfind') { e.preventDefault(); document.querySelector('#who-list .who-hit, #who-list .who-new')?.click(); } });
  // The quick ask: on the first dish added, if we don't know yet. Once per visit, never in the way.
  function askAllergiesOnce() {
    let asked = false; try { asked = sessionStorage.getItem('suj.algAsked') === '1'; } catch {}
    if (S.diet || asked || document.getElementById('algask') || S.view !== 'customer') return;
    try { sessionStorage.setItem('suj.algAsked', '1'); } catch {}
    const el = document.createElement('div'); el.id = 'algask'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-labelledby', 'aa-t');
    el.innerHTML = `<span class="an-ic" aria-hidden="true">${ALG_ICON}</span><div class="aa-tx"><b id="aa-t">Quick one: any allergies?</b><small>We’ll flag dishes and tell the kitchen.</small></div>
      <div class="aa-btns"><button class="btn small ghost" data-aa="none">No allergies</button><button class="btn small" data-aa="yes">Yes, pick them</button></div>
      <button class="aa-x" data-aa="later" aria-label="Ask me later">Later</button>`;
    document.body.appendChild(el);
    // Sit just above the cart pill (its resting place, not mid slide-in), so Checkout stays reachable.
    const place = () => { const bar = $('#cartbar'); if (bar && !bar.hidden && bar.offsetHeight) el.style.bottom = (innerHeight - bar.offsetTop + 10) + 'px'; };
    place(); requestAnimationFrame(place); addEventListener('resize', place);
    const close = () => { el.classList.add('leaving'); setTimeout(() => el.remove(), REDUCED ? 0 : 200); };
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-aa]'); if (!b) return;
      if (b.dataset.aa === 'none') { S.diet = { none: true, list: [], other: '' }; store.set('suj.diet', JSON.stringify(S.diet)); close(); render(); toast('Noted: no allergies.'); }
      else if (b.dataset.aa === 'yes') { close(); openAllergies(); }
      else close();
    });
    setTimeout(() => el.querySelector('[data-aa="yes"]')?.focus({ preventScroll: true }), 50);
  }

  // What the kitchen reads first on the order.
  function allergyLine() {
    if (!S.diet) return '';
    if (S.diet.none) return 'No allergies (customer said so).';
    const all = [...(S.diet.list || []), ...(dietOther() ? [dietOther()] : [])];
    return all.length ? `ALLERGIES: ${all.join(', ')}` : '';
  }

  // ---------- sharing: a picture card + a message + a link that opens on the right page ----------
  const PUBLIC_URL = 'https://rfim.github.io/stirring-up-joy/';
  const shareLink = (go, via) => `${NATIVE ? PUBLIC_URL : location.origin + location.pathname}?go=${go}&via=${via}`;
  const firstName = (n) => String(n || '').trim().split(/\s+/)[0];
  const placeList = () => { const p = (cfg().pickups || []).map((x) => String(x.label || '').replace(/\s*\(.*\)/, '')).filter(Boolean); return p.length > 1 ? p.slice(0, -1).join(', ') + ' or ' + p.at(-1) : p[0] || ''; };
  const closesShort = () => (cfg().closesAt ? fmtDate(cfg().closesAt, { weekday: 'short', day: 'numeric', month: 'short' }) : '');
  let shareKit = null;
  async function shareAssets() {
    const key = (cfg().batchId || '') + (cfg().menu || []).length;
    if (!shareKit || shareKit.key !== key) shareKit = { key, assets: await SUJReel.prepare(cfg()) };
    return shareKit.assets;
  }
  async function shareData(kind, id, who) {
    const k = SUJReel.kit, c = cfg(), dl = deal();
    const dealLine = +dl.off && +dl.minItems ? `${money(dl.off)} off every ${+dl.minItems} dishes` : '';
    if (kind === 'menu') {
      const link = shareLink('order', 'menu');
      return { link, data: { link: PUBLIC_URL.replace(/^https?:\/\//, '').replace(/\/$/, ''), open: isOpen(), title: c.title || '', closes: closesShort(), deal: dealLine, places: placeList() },
        text: isOpen() ? `Stirring Up Joy has a pre-order on: ${c.title || 'home-cooked Indonesian food'}. Order by ${closesShort()}, pick up at ${placeList()}. 🍲 ${link}` : `Stirring Up Joy cooks Indonesian food in London in small batches. Next one soon: ${link}` };
    }
    if (kind === 'joy') {
      // who: a customer the kitchen is messaging; otherwise the signed-in customer's own card.
      const kk = card(who || S.me), n = need(), link = shareLink('order', 'joy');
      const joined = who ? who.joinedAt : S.authUser?.created_at;
      const since = joined ? fmtDate(joined, { month: 'short', year: 'numeric' }) : '';
      return { link, data: { link: PUBLIC_URL.replace(/^https?:\/\//, '').replace(/\/$/, ''), name: firstName(who ? who.name : S.me?.name || S.form.name), since, stamps: kk.onCard, need: n, left: n - kk.onCard },
        text: `I’m ${kk.onCard} stamp${kk.onCard === 1 ? '' : 's'} into my Stirring Up Joy Joy Card. Home-cooked Indonesian food in London, and the loyalty is rewarded in sambal. Order with me: ${link}` };
    }
    const o = findOrder(id); if (!o) return null;
    const photo = (lid) => menu().find((m) => m.id === lid)?.photo;
    if (kind === 'order') {
      const link = shareLink('order', 'order');
      const lines = await Promise.all((o.lines || []).map(async (l) => ({ qty: l.qty, name: l.name, img: photo(l.id) ? await k.loadImage(photo(l.id)) : null })));
      const pickup = String(o.pickup || '').split(',')[0];
      const names = (o.lines || []).slice(0, 3).map((l) => l.name.toLowerCase()).join(', ');
      return { link, data: { link: PUBLIC_URL.replace(/^https?:\/\//, '').replace(/\/$/, ''), lines, pickup, closes: isOpen() ? closesShort() : '' },
        text: `Dinner’s sorted: just pre-ordered ${names} from Stirring Up Joy. Fancy some?${isOpen() ? ` Order before ${closesShort()}:` : ''} ${link}` };
    }
    if (kind === 'review') {
      const r = (S.me?.ratings || {})[id]; if (!r) return null;
      const link = shareLink('order', 'review');
      const imgs = await Promise.all([...new Set((o.lines || []).map((l) => photo(l.id)).filter(Boolean))].slice(0, 3).map((src) => k.loadImage(src)));
      return { link, data: { link: PUBLIC_URL.replace(/^https?:\/\//, '').replace(/\/$/, ''), stars: r.stars || 0, comment: String(r.comment || '').trim().slice(0, 180), name: firstName(S.me?.name || S.form.name), place: String(o.pickup || '').split(' · ')[0], imgs: imgs.filter(Boolean) },
        text: `My verdict on Stirring Up Joy: ${'★'.repeat(r.stars || 0)}${r.comment ? ` “${String(r.comment).trim()}”` : ''} Try it yourself: ${link}` };
    }
    return null;
  }
  const SHARE_TITLES = { menu: 'Share this batch', joy: 'Share your Joy Card', order: 'Tell a friend', review: 'Share your review' };
  async function openShare(kind, id) {
    if (document.getElementById('sharedlg')) return;
    const el = document.createElement('div'); el.id = 'sharedlg'; el.className = 'just-open';
    el.innerHTML = `<div class="share-dlg" role="dialog" aria-modal="true" aria-labelledby="sh-t">
      <div class="reel-head"><h2 id="sh-t">${SHARE_TITLES[kind] || 'Share'}</h2><button class="wl-skip" data-sh="close">Close</button></div>
      <div class="share-prev"><p class="reel-msg">Making your card…</p></div><div class="share-ctl"></div></div>`;
    document.body.appendChild(el);
    const close = () => { if (el.dataset.url) URL.revokeObjectURL(el.dataset.url); el.remove(); };
    let sd = null, file = null;
    el.addEventListener('click', async (e) => {
      if (e.target === el) { close(); return; }
      const b = e.target.closest('[data-sh]'); if (!b) return;
      if (b.dataset.sh === 'close') close();
      else if (b.dataset.sh === 'copy' && sd) { try { await navigator.clipboard.writeText(sd.text); toast('Message copied. Paste away.'); } catch { toast(sd.text); } }
      else if (b.dataset.sh === 'share' && file) { try { await navigator.share({ files: [file], text: sd.text, title: 'Stirring Up Joy' }); } catch {} }
    });
    try {
      const [assets, data] = await Promise.all([shareAssets(), shareData(kind, id)]);
      sd = data;
      if (!sd) { close(); return; }
      const canvas = await SUJShare.card(kind, sd.data, assets);
      const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/png'));
      file = new File([blob], `stirring-up-joy-${kind}.png`, { type: 'image/png' });
      const url = URL.createObjectURL(blob); el.dataset.url = url;
      el.querySelector('.share-prev').innerHTML = `<img src="${url}" alt="${esc(SHARE_TITLES[kind] || 'Share card')}" width="1080" height="1350">`;
      const files = navigator.canShare && navigator.canShare({ files: [file] });
      el.querySelector('.share-ctl').innerHTML = `${files ? '<button class="btn" data-sh="share">Share…</button>' : ''}
        <a class="btn ${files ? 'ghost' : ''} wa" href="https://wa.me/?text=${encodeURIComponent(sd.text)}" target="_blank" rel="noopener">WhatsApp</a>
        <a class="btn ghost" href="${url}" download="${file.name}">Save picture</a>
        <button class="btn ghost" data-sh="copy">Copy message</button>
        <p class="reel-msg">${files ? 'Share… sends the picture with the message. ' : 'On a computer, WhatsApp gets the message and link; save the picture to send it too. '}No order codes, prices or phone numbers on it.</p>`;
      el.querySelector('[data-sh="share"], .wa')?.focus();
    } catch (err) { console.error(err); el.querySelector('.share-prev').innerHTML = '<p class="reel-msg">Couldn’t make the picture. The link still works: use Copy message.</p>'; el.querySelector('.share-ctl').innerHTML = '<button class="btn ghost" data-sh="copy">Copy message</button>'; }
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.getElementById('sharedlg')?.remove(); });

  // ---------- kitchen session: locks after 30 minutes without a tap ----------
  const KITCHEN_IDLE = 30 * 60e3;
  // The unlock belongs to the account that entered the PIN; any sign-out or other account needs the PIN again.
  S.kUntil = +store.get('suj.kuntil') || 0; S.kUid = store.get('suj.kuid') || '';
  let kSaved = 0;
  const kitchenOpen = () => S.admin && !!S.uid && S.kUid === S.uid && Date.now() < S.kUntil;
  function touchKitchen() {
    S.kUntil = Date.now() + KITCHEN_IDLE; S.kWarned = false;
    if (S.kUid !== S.uid) { S.kUid = S.uid || ''; store.set('suj.kuid', S.kUid); }
    if (S.kUntil - kSaved > 15e3) { kSaved = S.kUntil; store.set('suj.kuntil', String(S.kUntil)); }
  }
  function clearKitchen() { S.kUntil = 0; S.kUid = ''; kSaved = 0; store.set('suj.kuntil', ''); store.set('suj.kuid', ''); }
  // Log out of the kitchen: sign the account out at once; getting back in needs the shortcut and the PIN.
  function lockKitchen(idle) {
    flushForms(); clearKitchen(); closeReel(); document.getElementById('leavedlg')?.remove();
    S.draft = null; S.draftBase = null; // unsaved menu changes stay on this phone and come back next time
    S.view = 'customer'; S.tab = 'home'; S.member = null; S.invoice = null; S.paySheet = null; S.drawer = false; S.pin = null; S.enter = true;
    S.admin = false; S.customers = []; S.custLoaded = false; S.mh = null; mhSeq++; dropMhPanel();
    S.sb.auth.signOut();
    render(); window.scrollTo({ top: 0 });
    toast(idle ? 'Logged out after 30 quiet minutes. The shortcut and PIN will let you back in.' : 'Logged out of the kitchen.');
  }
  const mmss = (ms) => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
  function tickKitchen() {
    if (!S.admin || !S.kUntil) return;
    const left = S.kUntil - Date.now();
    if (left <= 0) { lockKitchen(true); return; }
    const t = $('#acct .kt-t'); if (t) t.textContent = mmss(left);
    const chip = $('#acct .ktimer'); if (chip) chip.classList.toggle('low', left < 2 * 60e3);
    if (left < 60e3 && !S.kWarned) { S.kWarned = true; toast('Logging you out in a minute. Tap anywhere if you’re still about.'); }
  }
  setInterval(tickKitchen, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tickKitchen(); });
  ['pointerdown', 'keydown'].forEach((ev) => document.addEventListener(ev, (e) => { if (kitchenOpen() && !e.target.closest?.('[data-act="klock"]')) touchKitchen(); }, true));

  // One toast at a time. act = { label, fn } adds a button (Retry) and keeps the toast up longer.
  function toast(msg, act) {
    const t = $('#toast'); clearTimeout(toastT);
    t.textContent = msg;
    if (act) { const b = document.createElement('button'); b.type = 'button'; b.className = 'toast-act'; b.textContent = act.label || 'Retry'; b.addEventListener('click', () => { t.hidden = true; act.fn(); }); t.append(b); }
    t.classList.toggle('has-act', !!act);
    t.hidden = false; placeToast();
    toastT = setTimeout(() => (t.hidden = true), act ? 8000 : 3200);
  }
  // Wide screens show the toast at the bottom: keep it above the dock, the cart pill and the save bar.
  function placeToast() {
    const t = $('#toast'); if (!t || t.hidden) return;
    t.style.bottom = '';
    if (matchMedia('(max-width: 899px)').matches) return;
    let top = innerHeight;
    for (const el of [$('#tabs'), $('#cartbar'), $('#savebar')]) { if (!el || el.hidden) continue; const r = el.getBoundingClientRect(); if (r.height && r.top > innerHeight / 2) top = Math.min(top, r.top); }
    if (top < innerHeight) t.style.bottom = Math.round(innerHeight - top + 12) + 'px';
  }

  // ---------- network ----------
  // Every Supabase request gives up after a while, so nothing spins forever. Photo uploads get longer.
  const NET_WAIT = +window.__sujNetWait || 20e3;
  function netFetch(url, opts = {}) {
    const ctl = new AbortController(), ms = /\/storage\/v1\/object\//.test(String(url)) ? NET_WAIT * 4 : NET_WAIT;
    const t = setTimeout(() => { try { ctl.abort(new DOMException('No reply in time', 'TimeoutError')); } catch { ctl.abort(); } }, ms);
    if (opts.signal) { if (opts.signal.aborted) ctl.abort(opts.signal.reason); else opts.signal.addEventListener('abort', () => ctl.abort(opts.signal.reason), { once: true }); }
    return fetch(url, { ...opts, signal: ctl.signal }).finally(() => clearTimeout(t));
  }
  // What kind of failure: 'offline', 'slow' (no reply in time), 'session' (signed out or expired), 'server', or '' (anything else).
  function netKind(e) {
    if (!e) return '';
    const m = [e.message, e.name, e.context?.name, e.context?.message, e.code].filter(Boolean).join(' '), st = +(e.status || e.context?.status || 0);
    if (/TimeoutError|AbortError|timed out|statement timeout/i.test(m) || e.code === '57014') return 'slow';
    if (!navigator.onLine || /Failed to fetch|NetworkError|Load failed|network request failed|FetchError|Failed to send a request/i.test(m)) return 'offline';
    if (e.code === 'PGRST301' || e.code === 'PGRST303' || st === 401 || /JWT expired|invalid JWT|not_signed_in|session_not_found|Auth session missing/i.test(m)) return 'session';
    if (st >= 500 || /FunctionsRelayError|Bad Gateway|Service Unavailable|upstream connect/i.test(m)) return 'server';
    return '';
  }
  const NET_MSG = {
    offline: 'You’re offline. Check your signal, then try again.',
    slow: 'No reply in time. It may have gone through, so check before trying again.',
    server: 'Our server’s having a moment. Try again in a minute.',
  };
  const sessionMsg = () => S.view === 'kitchen' ? 'The kitchen has logged out. Open it again with the PIN.' : 'You’ve been signed out. Sign in again to carry on.';
  // Loads never throw: a failed read keeps what was on screen and remembers why, for the banner and Retry.
  function loadOk(key, ...res) {
    const bad = res.find((r) => r && r.error);
    if (bad) { console.error(bad.error); S.loadErrs = { ...S.loadErrs, [key]: bad.error }; return false; }
    if (S.loadErrs && S.loadErrs[key]) { const { [key]: _, ...rest } = S.loadErrs; S.loadErrs = rest; }
    return true;
  }
  const loadErr = () => (S.loadErrs ? Object.values(S.loadErrs)[0] : null) || null;
  async function retryLoads() {
    if (S.retrying) return;
    S.retrying = true; paintNet(); render();
    try { await refresh(); } finally { S.retrying = false; render(); }
    if (loadErr()) toast(navigator.onLine ? 'Still can’t reach the kitchen. Try again in a minute.' : NET_MSG.offline);
  }
  // A strip above the page while offline or when data couldn’t load. Painted in place, never animated on redraw.
  function paintNet() {
    const el = $('#netbar'); if (!el) return;
    const err = loadErr(), off = !navigator.onLine, inPage = !!document.querySelector('#main .net-err');
    // The page already says "Couldn’t load this" with Try again: no second message on top.
    const msg = inPage && !off ? '' : off ? 'You’re offline. Showing what we had; we’ll catch up when you’re back.' : err ? (netKind(err) === 'session' ? sessionMsg() : 'Couldn’t reach the kitchen. Some of this may be out of date.') : '';
    const key = msg + (S.retrying ? '1' : '0');
    if (el.dataset.k === key) return;
    el.dataset.k = key;
    const was = !el.hidden; el.hidden = !msg;
    if (!msg) { el.innerHTML = ''; return; }
    el.innerHTML = `<span>${esc(msg)}</span>${!off && err && netKind(err) !== 'session' ? `<button type="button" class="btn small" data-act="net-retry" ${S.retrying ? 'disabled' : ''}>${S.retrying ? 'Trying…' : 'Retry'}</button>` : ''}`;
    if (!was && !REDUCED) { el.classList.remove('slide-in'); void el.offsetWidth; el.classList.add('slide-in'); }
  }
  window.addEventListener('offline', () => paintNet());
  window.addEventListener('online', () => { paintNet(); if (S.sb) refreshSoon(); });

  // ---------- derived data ----------
  const cfg = () => S.config || {};
  const menu = () => (cfg().menu || []);
  const deal = () => ({ minItems: 0, off: 0 });   // no deal promotions for customers; the kitchen discounts an order in Chef mode (Edit order)
  // The batch deal the kitchen sets in Menu & batch (e.g. £1 off every 3 portions). price_order charges it; here it only
  // keeps the totals the same as the database's. Customers see it as a line in their total, never as a promotion.
  const batchDeal = () => { const d = cfg().deal || {}, m = Math.floor(+d.minItems || 0), off = Math.round((+d.off || 0) * 100) / 100; return m >= 2 && off > 0 ? { minItems: m, off } : { minItems: 0, off: 0 }; };
  const batchDealLabel = () => { const d = batchDeal(); return d.off ? `Batch deal (${money(d.off)} off every ${d.minItems})` : 'Batch deal'; };
  // Items still to add for the next deal.off (the deal repeats: £1 off every 3, £2 off every 6...).
  const dealLeft = (qty) => { const m = +deal().minItems || 0; return m ? m - (qty % m) : 0; };
  const dealText = () => { const d = deal(); return +d.off && +d.minItems ? `${money(d.off)} off every ${+d.minItems} items` : ''; };
  const need = () => Math.max(2, +(cfg().reward?.stamps) || 6);
  const ordersOf = (c) => Object.entries((c && c.orders) || {}).map(([id, o]) => ({ id, ...o })).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const stampsOf = (c) => ordersOf(c).filter((o) => o.status === 'collected').length;
  // Fill the address fields from a saved address, without overwriting what someone already typed.
  function fillAddr(a, force) {
    if (!a) return;
    const f = S.form;
    if (!force && (f.a1 || f.aCity || f.aPc)) return;
    Object.assign(f, { a1: a.line1 || '', a2: a.line2 || '', aCity: a.city || '', aPc: a.postcode || '', aPhone: a.phone || '', aSafe: a.safe || '' });
  }
  // Joy Card: the reward is a surprise. Customers see "🎁 Surprise", never "free" or the kitchen's label.
  const giftStamp = (cls, n) => `<div class="${cls} gift" role="img" aria-label="Stamp ${n}: a surprise"><span aria-hidden="true">🎁</span><small aria-hidden="true">Surprise</small></div>`;
  const stampsLeft = (k, n) => `${n - k.onCard} more stamp${n - k.onCard > 1 ? 's' : ''}`;
  function card(c) {
    const stamps = stampsOf(c), redeemed = +(c?.redeemed) || 0, n = need();
    const progress = Math.max(0, stamps - redeemed * n);
    const ready = Math.floor(progress / n);
    return { stamps, redeemed, ready, onCard: ready ? n : progress % n };
  }
  function isOpen() {
    const c = cfg();
    if (!c.open) return false;
    if (c.closesAt && Date.now() > Date.parse(c.closesAt)) return false;
    return true;
  }
  // A frozen portion costs the dish's frozen price when the kitchen set one (Menu & batch), else the usual price.
  const hasFrozenPrice = (m) => m.frozenPrice !== undefined && m.frozenPrice !== null && String(m.frozenPrice).trim() !== '' && +m.frozenPrice >= 0;
  const frozenPrice = (m) => (hasFrozenPrice(m) ? +m.frozenPrice : +m.price);
  // How many of a dish in the bag are frozen (never more than the dish's total). Older saved bags kept true/false.
  const frozenOf = (id) => { const t = S.cart[id] || 0, v = S.frozen[id]; return Math.max(0, Math.min(t, v === true ? t : +v || 0)); };
  function cartLines() {
    // S.cart[id] is the dish's total; S.frozen[id] how many of those are frozen. A dish can be part fresh, part frozen.
    const out = [];
    menu().filter((m) => S.cart[m.id] > 0).forEach((m) => {
      const can = m.freeze !== false, fz = can ? frozenOf(m.id) : 0, fresh = S.cart[m.id] - fz;
      const base = { id: m.id, name: m.name, canFreeze: can, off: !m.available };
      if (fresh > 0) out.push({ ...base, price: +m.price, qty: fresh, frozen: false, prep: m.prep || 'Fresh' });
      if (fz > 0) out.push({ ...base, price: frozenPrice(m), qty: fz, frozen: true, prep: 'Frozen' });
    });
    return out;
  }
  // Postage: settings in Menu & batch (menu_config.data.postage); on at £6 until the kitchen changes it.
  // The server works out the same fee (price_order); this is only what the customer sees first.
  const SIZES = [['normal', 'Normal'], ['medium', 'Medium'], ['large', 'Large']];
  const postage = () => { const p = cfg().postage || {}; return { enabled: p.enabled !== false, sizes: { normal: 3, medium: 5, large: 8, ...(p.sizes || {}) }, note: p.note || '' }; };
  const postOn = () => postage().enabled !== false;
  const shipping = () => (S.form.ship === 'post' && postOn() ? 'post' : 'pickup');
  // The box the customer picked for posting: normal / medium / large, or 'tbc' (let the kitchen choose).
  const boxSize = () => (['normal', 'medium', 'large'].includes(S.form.pSize) ? S.form.pSize : 'tbc');
  const postTbcNow = () => shipping() === 'post' && boxSize() === 'tbc';
  const addrOf = (f) => ({ line1: (f.a1 || '').trim(), line2: (f.a2 || '').trim(), city: (f.aCity || '').trim(), postcode: (f.aPc || '').trim().toUpperCase(), phone: (f.aPhone || '').trim(), safe: (f.aSafe || '').trim(), note: (f.aNote || '').trim() });
  const addrText = (a) => (a ? [a.line1, a.line2, a.city, a.postcode].filter(Boolean).join(', ') : '');
  function totals(lines) {
    const qty = lines.reduce((a, l) => a + l.qty, 0);
    const subtotal = lines.reduce((a, l) => a + l.qty * l.price, 0);
    const d = batchDeal();
    const discount = +d.minItems > 0 ? Math.min(Math.floor(qty / +d.minItems) * (+d.off || 0), subtotal) : 0;
    // Postage: the price of the box they picked (the database charges the same); 'let us choose' adds it later.
    const post = shipping() === 'post' && qty && boxSize() !== 'tbc' ? Math.max(0, +postage().sizes[boxSize()] || 0) : 0;
    return { qty, subtotal, discount, post, total: subtotal - discount + post };
  }
  function closesText() {
    const c = cfg();
    if (!c.closesAt) return '';
    const ms = Date.parse(c.closesAt) - Date.now();
    if (ms <= 0) return 'Pre-order closed';
    const h = Math.floor(ms / 36e5), d = Math.floor(h / 24);
    return 'Closes ' + fmtDate(c.closesAt) + (d >= 1 ? ` · ${d} day${d > 1 ? 's' : ''} left` : ` · ${h} h left`);
  }

  // ---------- rows -> page shapes ----------
  function toOrder(o) {
    return { id: o.id, paidClaimedAt: o.paid_claimed_at || null, paidAt: o.paid_at || null, paidMethod: o.paid_method || '', paidAmount: o.paid_amount == null ? null : +o.paid_amount, code: o.code, batch: o.batch, batchTitle: o.batch_title, lines: o.lines || [], subtotal: +o.subtotal, discount: +o.discount, total: +o.total, pickupId: o.pickup_id, pickup: o.pickup, fulfilment: o.fulfilment || 'pickup', postFee: +o.post_fee || 0, postSize: o.post_size || 'normal', address: o.address || null, kitchenNote: o.kitchen_note || '', packedAt: o.packed_at || null, adjust: +o.adjust || 0, adjustReason: o.adjust_reason || '', note: o.note, useReward: o.use_reward, status: o.status, name: o.name, createdAt: o.created_at };
  }
  function toCustomer(p, os, rs) {
    return {
      id: p.id, name: p.name, phone: p.phone, hometown: p.hometown, area: p.area, redeemed: p.redeemed, address: p.address || {}, social: p.social || '', phone2: p.phone2 || '',
      wishes: Object.fromEntries((p.wishes || []).map((w) => [w, true])), wishOther: p.wish_other,
      orders: Object.fromEntries(os.map((o) => [o.id, toOrder(o)])),
      ratings: Object.fromEntries(rs.map((r) => [r.order_id, { stars: r.stars, dishes: r.dishes || {}, comment: r.comment, at: r.created_at }])),
    };
  }
  const must = (res) => { if (res.error) throw res.error; return res.data; };

  // ---------- loading ----------
  async function loadConfig() {
    const res = await S.sb.from('menu_config').select('data').eq('id', 1).maybeSingle();
    if (!loadOk('config', res)) return;
    const { data } = res;
    S.config = data?.data || null; S.configLoaded = true;
    if (!S.form.pickup && S.config?.pickups?.[0]) S.form.pickup = S.config.pickups[0].id;
    if (!S.cartRestored) {
      S.cartRestored = true;
      try { const c = JSON.parse(store.get('suj.cart') || 'null'); if (c && c.batch === S.config?.batchId && !Object.keys(S.cart).length) { S.cart = c.cart || {}; S.frozen = c.frozen || {}; if (c.note && !S.form.note) S.form.note = c.note; } } catch {}
    }
  }
  async function loadSummary() {
    const res = await S.sb.rpc('dish_rating_summary');
    if (!loadOk('summary', res)) return;
    const { data } = res;
    S.summary = Object.fromEntries((data || []).map((r) => [r.dish_id, { avg: +r.avg_stars, n: r.ratings }]));
  }
  async function loadMe() {
    if (!S.uid) { S.me = null; S.profile = null; S.meLoaded = true; loadOk('me'); return; }
    const [p, o, r] = await Promise.all([
      S.sb.from('profiles').select('*').eq('id', S.uid).maybeSingle(),
      S.sb.from('orders').select('*').eq('user_id', S.uid).order('created_at', { ascending: false }),
      S.sb.from('ratings').select('*').eq('user_id', S.uid),
    ]);
    // A failed read must not look like "no profile, no orders" (that would ask them to start again).
    if (!loadOk('me', p, o, r)) return;
    S.profile = p.data || null;
    const metaName = (S.authUser?.user_metadata?.name || '').trim();
    if (!S.profile && metaName) {
      const ins = await S.sb.from('profiles').insert({ id: S.uid, name: metaName.slice(0, 80) }).select().maybeSingle();
      if (!ins.error) S.profile = ins.data;
    }
    S.me = S.profile ? toCustomer(S.profile, o.data || [], r.data || []) : null;
    S.meLoaded = true;
    const nowStatus = Object.fromEntries(ordersOf(S.me).map((o) => [o.id, o.status]));
    if (S.prevStatus) for (const o of ordersOf(S.me)) if (o.status === 'ready' && S.prevStatus[o.id] && S.prevStatus[o.id] !== 'ready') {
      const msg = `Your order ${o.code} is ready for pick-up: ${o.pickup}`;
      toast(msg);
      try { if (document.hidden && 'Notification' in window && Notification.permission === 'granted') new Notification('Stirring Up Joy', { body: msg, icon: 'icon-192.png' }); } catch {}
    }
    S.prevStatus = nowStatus;
    const seenKey = 'suj.stamps.' + S.uid, now = card(S.me).stamps, seen = store.get(seenKey);
    if (seen === null || seen === '' || now < +seen) store.set(seenKey, String(now));
    else if (now > +seen && now - +seen !== S.fresh) {
      // New stamps since this person last looked: tell them once, and let the card play the moment once.
      S.fresh = now - +seen; S.freshShown = false;
      if (S.tab !== 'card') toast(card(S.me).ready ? 'Your Joy Card is full. 🎁 Surprise! Open your card.' : 'New Joy Card stamp. Open your card to see it.');
    }
    if (!S.busy && S.view === 'customer') { const made = settlePending(); if (made) { S.lastOrder = made; toast(`Your order ${made.code} went through. No need to place it again.`); } }
    if (S.me && !S.prefilled) { S.prefilled = true; if (!S.form.name) S.form.name = S.me.name || ''; if (!S.form.phone) S.form.phone = S.me.phone || ''; fillAddr(S.me.address); }
  }
  async function loadAdmin() {
    if (!S.admin) { loadOk('admin'); return; }
    const [p, o, r] = await Promise.all([
      S.sb.from('profiles').select('*'),
      S.sb.from('orders').select('*').order('created_at', { ascending: false }).limit(5000),
      S.sb.from('ratings').select('*'),
    ]);
    if (!loadOk('admin', p, o, r)) return;
    const os = o.data || [], rs = r.data || [];
    S.packDb = os.some((x) => 'packed_at' in x); // packing ticks live in the database once its packed_at column exists
    S.customers = (p.data || []).map((pr) => toCustomer(pr, os.filter((x) => x.user_id === pr.id), rs.filter((x) => x.user_id === pr.id)));
    // Emails and sign-up dates come from an admin-only function; people who signed up but never ordered get a stub.
    S.kitchenCust = null;
    const em = await S.sb.rpc('admin_member_emails');
    for (const u of em.data || []) {
      // The shared Kitchen account isn't a member, but orders placed on it are real orders: keep them in Orders.
      if (u.email === KITCHEN_EMAIL) { S.kitchenCust = S.customers.find((c) => c.id === u.id) || null; if (S.kitchenCust) S.kitchenCust.name = S.kitchenCust.name || 'Kitchen'; S.customers = S.customers.filter((c) => c.id !== u.id); continue; }
      let c = S.customers.find((x) => x.id === u.id);
      if (!c) { c = toCustomer({ id: u.id, name: '', phone: '', hometown: '', area: '', wishes: [], wish_other: '', redeemed: 0 }, [], []); S.customers.push(c); }
      c.email = isGuestEmail(u.email) ? '' : u.email; c.joinedAt = u.joined_at; c.lastSeen = u.last_sign_in_at;
    }
    S.custLoaded = true;
  }
  let refreshT;
  function refreshSoon() { clearTimeout(refreshT); refreshT = setTimeout(refresh, 400); }
  async function refresh() { await Promise.all([loadConfig(), loadSummary(), loadMe(), loadAdmin()]); render(); }

  // ---------- render ----------
  function render() {
    const active = document.activeElement, aid = active && active.id;
    let selS, selE; try { selS = active.selectionStart; selE = active.selectionEnd; } catch {}
    $('#wrap').classList.toggle('wide', S.view === 'kitchen');
    document.body.dataset.view = S.view;
    renderAccount(); renderTabs();
    // A redraw that is not a page change (data arrived, a tap) must not replay the entrance from invisible.
    if (!S.enter) { $('#main').classList.remove('enter'); document.body.classList.remove('entering'); }
    $('#main').innerHTML = S.view === 'kitchen' ? kitchen() : customer();
    renderCartbar();
    paintDirty();
    if (S.cartRestored) { const c = JSON.stringify({ batch: cfg().batchId, cart: S.cart, frozen: S.frozen, note: S.form.note || '' }); if (c !== S.cartSaved) { S.cartSaved = c; store.set('suj.cart', Object.values(S.cart).some((q) => q > 0) || S.form.note ? c : ''); } }
    renderWelcome();
    renderPin();
    renderPw();
    renderDrawer();
    renderPaySheet();
    renderInvoice();
    afterRender();
    if (aid) { const el = document.getElementById(aid); if (el) { el.focus({ preventScroll: true }); try { if (selS != null) el.setSelectionRange(selS, selE); } catch {} } }
  }
  function renderAccount() {
    const el = $('#acct');
    // Maheera & insights: one glowing mark at the top right, for the kitchen in both Cashier and Chef.
    const mb = $('#mhbtn'), mOn = kitchenOpen() && !S.noConfig;
    mb.hidden = !mOn; mb.dataset.v = 'insights'; if (mOn) { mb.innerHTML = KICONS.maheera; mb.setAttribute('aria-pressed', String(S.view === 'kitchen' && (S.ktab === 'maheera' || S.ktab === 'insights'))); }
    if (S.noConfig) { el.innerHTML = ''; return; }
    const kt = kitchenOpen() ? `<button class="ktimer" data-act="klock" title="Logs out after 30 minutes without a tap. Tap to log out now." aria-label="Log out of the kitchen"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg><span class="kt-t">${mmss(S.kUntil - Date.now())}</span><span class="kt-out">Log out</span></button>` : '';
    el.innerHTML = `${kt}${kitchenOpen() ? `<div class="switch"><button data-act="view" data-v="customer" aria-pressed="${S.view === 'customer'}" title="Take orders at the counter, as customers see it">Cashier</button><button data-act="view" data-v="kitchen" aria-pressed="${S.view === 'kitchen'}" title="The kitchen: orders, cook list, menu">Chef</button></div>` : ''}
      <a class="btn small ghost ig" href="https://www.instagram.com/stirringup_joy/" target="_blank" rel="noopener" aria-label="Stirring Up Joy on Instagram"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".9" fill="currentColor"/></svg><span>Instagram</span></a>
      ${S.authUser ? joyButton() : `<button class="btn small ghost" data-act="tab" data-v="card">Sign in</button>`}`;
  }
  function joyButton() {
    const k = card(S.me), n = need();
    const ready = S.me ? ordersOf(S.me).filter((o) => o.status === 'ready').length : 0;
    const alert = ready + k.ready;
    return `<button class="joybtn" data-act="drawer-open" aria-label="Open your Joy Card and orders" aria-haspopup="dialog">
      <span class="jb-card" aria-hidden="true"><i>Joy</i></span><b>${k.onCard}/${n}</b>${alert ? `<span class="dot">${alert}</span>` : ''}
    </button>`;
  }
  function renderDrawer() {
    const el = $('#drawer');
    const show = S.drawer && !!S.authUser && S.view === 'customer';
    showOverlay(el, show);
    document.body.classList.toggle('drawer-open', show);
    if (!show) return;
    const k = card(S.me), n = need();
    const orders = ordersOf(S.me), active = orders.filter((o) => OPEN_STATUSES.includes(o.status));
    const name = S.me?.name || S.authUser.user_metadata?.name || '';
    const stamps = Array.from({ length: n }, (_, i) => i < k.onCard ? `<span class="ds on">${mascot('cheer', 26)}</span>` : i === n - 1 ? giftStamp('ds', n) : `<span class="ds"></span>`).join('');
    el.innerHTML = `<div class="dr-scrim" data-act="drawer-close"></div>
    <aside class="dr-panel" role="dialog" aria-modal="true" aria-labelledby="dr-title">
      <div class="dr-head">
        <span class="dr-avatar" aria-hidden="true">${esc((name || S.authUser.email || '?').trim().charAt(0).toUpperCase())}</span>
        <div><b id="dr-title">${esc(name || 'Your account')}</b><small>${esc(S.authUser.email || '')}</small></div>
        <button class="dr-x" data-act="drawer-close" aria-label="Close">×</button>
      </div>
      <section class="dr-joy">
        <div class="dr-joy-t"><i>Joy Card</i><span>${k.onCard} of ${n}</span></div>
        <button class="dr-share" data-act="share" data-k="joy">Share my Joy Card</button>
        <div class="dr-stamps" style="--n:${n}">${stamps}</div>
        <small class="dr-next">${k.ready ? '<b>🎁 Surprise!</b> Your card is full. Use it on your next pre-order.' : `${stampsLeft(k, n)} to a 🎁 surprise. Every collected pre-order earns one.`}</small>
        ${k.ready && isOpen() && !ordersOf(S.me).some((o) => o.useReward && OPEN_STATUSES.includes(o.status)) ? '<button class="btn small dr-use" data-act="tab" data-v="order" data-reward="1">Use it on my next order</button>' : ''}
      </section>
      <section class="dr-sec">
        <div class="dr-h"><b>My orders</b><button class="linkish" data-act="tab" data-v="mine">See all</button></div>
        ${active.length ? active.map((o) => `<button class="dr-order" data-act="tab" data-v="mine">
          <span class="dr-pics">${[...new Set((o.lines || []).map((l) => menu().find((m) => m.id === l.id)?.photo).filter(Boolean))].slice(0, 2).map((src) => `<img src="${esc(src)}" alt="">`).join('') || mascot('happy', 34)}</span>
          <span class="dr-o"><b>${esc(o.code)}</b><small>${esc(String(o.pickup || '').split(' · ')[0])} · ${money(o.total)}</small></span>
          <span class="pill ${esc(o.status)}">${STATUS[o.status]}</span>
        </button>`).join('') : `<p class="hint" style="margin:0">No active orders. ${orders.length ? `${orders.length} past order${orders.length > 1 ? 's' : ''}.` : ''}</p>`}
      </section>
      ${NATIVE ? '' : `<section class="dr-sec dr-app">
        <div class="dr-h"><b>Get the app</b></div>
        ${IS_IOS ? `<p class="hint" style="margin:0">On iPhone: open this page in Safari, tap Share, then <b>Add to Home Screen</b>.</p>` : `<a class="btn" href="${APK_URL}" rel="noopener"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>Download for Android (APK)</a>
        <p class="hint" style="margin:0">Open the downloaded file and allow installing from your browser.</p>`}
      </section>`}
      <section class="dr-sec dr-acc">
        <button class="btn ghost" data-act="pw-open">${S.authUser.user_metadata?.has_pin ? 'Change PIN' : 'Set a PIN'}</button>
        <button class="btn ghost" data-act="signout">Sign out</button>
      </section>
    </aside>`;
    setTimeout(() => el.querySelector('.dr-x')?.focus({ preventScroll: true }), 0);
  }
  function renderTabs() {
    const c = card(S.me);
    const tabs = S.view === 'kitchen'
      ? [['recap', 'Recap'], ['orders', 'Orders', allOrders().filter((o) => o.status === 'new' && o.batch === cfg().batchId).length], ['cook', 'Cook list'], ['members', 'Customers'], ['menu', 'Menu & batch']]
      : [['home', 'Home'], ['order', 'Menu'], ['card', 'Joy Card', (S.me ? ordersOf(S.me).filter((o) => o.status === 'ready').length : 0) + c.ready || (S.fresh ? 'new' : 0)], ['vote', 'What should we cook?']];
    const key = S.view === 'kitchen' ? 'ktab' : 'tab';
    const short = { home: 'Home', order: 'Menu', card: 'Joy Card', mine: 'Orders', vote: 'Cook next?', recap: 'Recap', orders: 'Orders', cook: 'Cook', insights: 'Insights', members: 'Members', menu: 'Menu', maheera: 'Maheera' };
    // Cashier: the kitchen taking orders in the shop view. Its Order button is yellow, so it never looks like a customer's phone.
    $('#tabs').className = 'tabs ' + (S.view === 'kitchen' ? 'admin' : 'cust') + (S.view !== 'kitchen' && kitchenOpen() ? ' cashier' : '');
    const qty = totals(cartLines()).qty, bump = qty > (S.lastQty || 0);
    S.lastQty = qty;
    // On phones the middle Order tab is a raised round button with steam (see .tab-order in index.html).
    // In the kitchen the middle Cook tab is the raised button: it steams while there are bags to cook this batch.
    const toCook = S.view === 'kitchen' ? allOrders().filter((o) => o.batch === cfg().batchId && ['new', 'confirmed'].includes(o.status)).length : 0;
    const kfab = `<span class="fab ${toCook ? 'live' : ''}" aria-hidden="true"><svg viewBox="0 0 48 48" class="fab-bowl fab-wok"><path class="steam s1" d="M15 15c-3-4 3-6 0-10"/><path class="steam s2" d="M21 16c-3-4 3-6 0-10"/><path d="M30 6 23.5 21" fill="none" stroke="#f3c45a" stroke-width="2.6" stroke-linecap="round"/><path d="M28.6 4.6l3.6 1.6-1.3 3-3.6-1.6z" fill="#f3c45a"/><path d="M5 22h32c0 8.5-7 14-16 14S5 30.5 5 22z" fill="currentColor"/><path d="M36.5 23.5h8" stroke="#f3c45a" stroke-width="3.4" stroke-linecap="round"/><path d="M12 39.5h18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" opacity=".55"/></svg>${toCook ? `<b class="fab-n">${toCook}</b>` : ''}</span>`;
    const fab = `<span class="fab ${isOpen() ? 'live' : ''} ${bump ? 'bump' : ''}" aria-hidden="true"><svg viewBox="0 0 48 48" class="fab-bowl"><path class="steam s1" d="M18 14c-3-4 3-6 0-10"/><path class="steam s2" d="M24 15c-3-4 3-6 0-10"/><path class="steam s3" d="M30 14c-3-4 3-6 0-10"/><path d="M8 22h32c0 10-7 17-16 17S8 32 8 22z" fill="currentColor"/><rect x="6" y="19" width="36" height="5" rx="2.5" fill="#f3c45a"/></svg>${qty ? `<b class="fab-n">${qty}</b>` : ''}</span>`;
    const cashier = S.view !== 'kitchen' && kitchenOpen();
    // The Cashier button wears the owner's till, simplified: cream till, dark outline, a red drawer handle.
    const TILL = '<svg viewBox="0 0 100 100" class="fab-bowl fab-till" fill="none" stroke="#4a1a10" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M67 22v8"/><rect x="50" y="7" width="34" height="15" rx="4.5" fill="#fff6e0"/><path d="M22 31V15c5 3 11 2 16-3v19" fill="#fffaf2"/><path d="M16 30h68a4 4 0 0 1 4 4v18l6 21v15a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V73l6-21V34a4 4 0 0 1 4-4z" fill="#fffaf2"/><path d="M6.5 73h87"/><g fill="#4a1a10" stroke="none"><circle cx="56" cy="47" r="3.4"/><circle cx="67" cy="47" r="3.4"/><circle cx="78" cy="47" r="3.4"/><circle cx="56" cy="59" r="3.4"/><circle cx="67" cy="59" r="3.4"/><circle cx="78" cy="59" r="3.4"/></g><path d="M20 44h18"/><path d="M43 83h14" stroke="#c2331c"/></svg>';
    const cfab = cashier ? fab.replace(/<svg viewBox="0 0 48 48" class="fab-bowl">[\s\S]*?<\/svg>/, TILL) : fab;
    $('#tabs').innerHTML = S.noConfig ? '' : tabs.map(([id, label, n]) => {
      const isFab = S.view !== 'kitchen' && id === 'order';
      if (S.view === 'kitchen' && id === 'cook') return `<button role="tab" class="tab-cook" data-act="tab" data-v="cook" aria-selected="${S.ktab === 'cook'}"${toCook ? ` aria-label="Cook list, ${toCook} bag${toCook === 1 ? '' : 's'} to cook"` : ''}><span class="fab-wrap">${KICONS.cook}${kfab}</span><span class="tl"><span class="long">${label}</span><span class="short">Cook</span></span></button>`;
      return `<button role="tab" class="${isFab ? 'tab-order' : ''}" data-act="tab" data-v="${id}" aria-selected="${S[key] === id || (id === 'maheera' && S[key] === 'insights')}"${isFab && qty ? ` aria-label="${cashier ? 'Cashier' : 'Order'}, ${qty} in cart"` : ''}>${isFab ? `<span class="fab-wrap">${ICONS.order}${cfab}</span>` : (S.view === 'kitchen' ? KICONS : ICONS)[id] || ''}<span class="tl"><span class="long">${isFab && cashier ? 'Cashier' : label}</span><span class="short">${isFab ? (cashier ? 'Cashier' : 'Order') : short[id] || label}</span></span>${n ? `<span class="dot">${n}</span>` : ''}</button>`;
    }).join('');
  }
  function renderWelcome() {
    const el = $('#welcome');
    const show = S.welcome >= 0 && S.view === 'customer' && !!S.config;
    showOverlay(el, show);
    if (!show) return;
    const c = cfg(), d = deal(), n = need();
    const picks = (c.pickups || []).map((p) => esc(p.label.replace(/\s*\(.*\)/, ''))).join(', ').replace(/, ([^,]*)$/, ' or $1');
    const slides = [
      ['happy', 'Halo! I’m Joy.', `We cook Indonesian home food in London, in small batches. Pre-order before the batch closes and we’ll cook it fresh. No freezer, no fuss.`],
      ['wow', 'Pick up on your way', `Collect your bag at ${picks || 'one of our pick-up points'}.${+d.off && +d.minItems ? ` ${dealText()}.` : ''}`],
      ['cheer', 'Collect Joy Card stamps', `Every order you collect earns a stamp. ${n} stamps get you a 🎁 surprise. We won’t say what; that’s rather the point.`],
    ];
    const i = Math.min(S.welcome, slides.length - 1), [mood, title, body] = slides[i], last = i === slides.length - 1;
    el.innerHTML = `<div class="wl-card" role="dialog" aria-modal="true" aria-labelledby="wl-title">
      <button class="wl-skip" data-act="welcome-done">Skip</button>
      <div class="wl-joy">${mascot(mood, 120)}</div>
      <h2 id="wl-title">${title}</h2>
      <p>${body}</p>
      <div class="wl-dots" aria-hidden="true">${slides.map((_, k) => `<span class="${k === i ? 'on' : ''}"></span>`).join('')}</div>
      <button class="btn" id="wl-next" data-act="${last ? 'welcome-done' : 'welcome-next'}">${last ? 'Start ordering' : 'Next'}</button>
    </div>`;
    setTimeout(() => document.getElementById('wl-next')?.focus({ preventScroll: true }), 0);
  }
  // Overlays animate in once when they open, never on later redraws.
  function showOverlay(el, show) {
    const was = !el.hidden;
    el.hidden = !show;
    if (show && !was && !REDUCED) { el.classList.add('just-open'); clearTimeout(el._jo); el._jo = setTimeout(() => el.classList.remove('just-open'), 800); }
    return show && !was;
  }
  // The PIN pad is built once per opening; key presses only repaint the dots and message (no app redraw).
  function renderPin() {
    const el = $('#pinpad');
    showOverlay(el, !!S.pin);
    if (!S.pin) { el.dataset.built = ''; return; }
    if (el.dataset.built !== '1') {
      el.innerHTML = `<div class="pin-card" role="dialog" aria-modal="true" aria-labelledby="pin-title">
        <button class="wl-skip" data-act="pin-close">Close</button>
        <span class="pin-joy">${mascot('happy', 72)}</span>
        <h2 id="pin-title">Kitchen</h2>
        <div class="pin-dots" aria-live="polite">${'<span></span>'.repeat(6)}</div>
        <p class="pin-msg" role="status"></p>
        <div class="pin-keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map((k) => k ? `<button data-act="pin-key" data-v="${k}" aria-label="${k === 'del' ? 'Delete' : k}">${k === 'del' ? '⌫' : k}</button>` : '<span></span>').join('')}</div>
      </div>`;
      el.dataset.built = '1';
    }
    paintPin();
  }
  function paintPin() {
    const el = $('#pinpad'), p = S.pin;
    if (!p || el.dataset.built !== '1') return;
    const dots = el.querySelector('.pin-dots');
    dots.querySelectorAll('span').forEach((d, i) => d.classList.toggle('on', i < p.code.length));
    dots.setAttribute('aria-label', `${p.code.length} of 6 digits`);
    dots.classList.toggle('checking', !!p.busy);
    if (p.shake) { dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake'); p.shake = false; }
    const msg = el.querySelector('.pin-msg');
    msg.textContent = p.busy ? 'Checking…' : p.msg || 'Enter the kitchen PIN';
    msg.classList.toggle('err', !!p.msg);
    el.querySelectorAll('.pin-keys button').forEach((b) => (b.disabled = !!p.busy));
  }
  async function pinKey(k) {
    const p = S.pin; if (!p || p.busy) return;
    p.msg = ''; p.shake = false;
    if (k === 'del') p.code = p.code.slice(0, -1);
    else if (p.code.length < 6) p.code += k;
    try { navigator.vibrate && navigator.vibrate(8); } catch {}
    paintPin();
    if (p.code.length < 6) return;
    p.busy = true; paintPin();
    // Signed out: the kitchen-login function checks the PIN in the database (one lockout for everyone)
    // and only then hands back a session for the shared Kitchen account. Its password is random; nobody knows it.
    // Signed in: the server checks the PIN and makes this account an admin.
    let data, error;
    if (!S.authUser) {
      let res;
      ({ data: res, error } = await S.sb.functions.invoke('kitchen-login', { body: { pin: p.code } }));
      data = res?.result;
      if (!error && data === 'ok') {
        ({ error } = await S.sb.auth.setSession(res.session));
        if (!error) { p.busy = false; S.pin = null; S.goKitchen = true; render(); return; }
      }
      if (data === 'wrong' || data === 'locked') error = null;
    } else {
      ({ data, error } = await S.sb.rpc('unlock_admin', { pin: p.code }));
    }
    p.busy = false; p.code = '';
    if (!error && data === 'ok') {
      S.pin = null; S.admin = true; touchKitchen(); S.ktab = 'cook';
      viewSplash('kitchen', null, () => { S.view = 'kitchen'; S.enter = true; render(); window.scrollTo({ top: 0 }); });
      await loadAdmin(); render(); toast('Selamat datang di dapur! Welcome to the kitchen.');
      return;
    }
    p.shake = true;
    p.msg = error ? 'Couldn’t check the PIN. Try again.' : data === 'locked' ? 'Too many tries. Have a cuppa and try again in a few minutes.' : data === 'signin' ? 'Sign in first.' : 'Wrong PIN. Try again.';
    paintPin();
  }
  // ---------- motion ----------
  const REDUCED = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } })();
  const PAGE_ANIMS = ['rise', 'slide-l', 'slide-r', 'zoom'];
  // Page changes animate through the #main entrance only; a second cross-fade on top made them feel slow.
  function withTransition(fn) {
    fn();
  }
  // Customer <-> Kitchen: a colour wash grows from the switch that was tapped, the kitchen's steaming bowl
  // (or our logo, going back to the shop) rises in, the new view is drawn underneath, then it all fades away.
  // Transform and opacity only; with reduced motion the view simply changes.
  function viewSplash(to, from, swap) {
    const el = $('#vsplash');
    if (REDUCED || !el || S.splashing) { swap(); return; }
    S.splashing = true;
    const r = from && from.getBoundingClientRect ? from.getBoundingClientRect() : null;
    const x = r ? r.left + r.width / 2 : innerWidth / 2, y = r ? r.top + r.height / 2 : innerHeight / 2;
    const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const blob = el.querySelector('.vs-blob');
    Object.assign(blob.style, { width: `${R * 2}px`, height: `${R * 2}px`, left: `${x - R}px`, top: `${y - R}px` });
    el.querySelector('.vs-mark').innerHTML = to === 'kitchen'
      ? `<svg viewBox="0 0 48 48" class="vs-bowl" aria-hidden="true"><path class="steam s1" d="M18 14c-3-4 3-6 0-10"/><path class="steam s2" d="M24 15c-3-4 3-6 0-10"/><path class="steam s3" d="M30 14c-3-4 3-6 0-10"/><path d="M8 22h32c0 10-7 17-16 17S8 32 8 22z" fill="#ef6a43"/><rect x="6" y="19" width="36" height="5" rx="2.5" fill="#f3c45a"/></svg><b>Dapur</b><small>Chef’s kitchen</small>`
      : `<img src="icon-192.png" alt=""><b>Stirring Up Joy</b><small>Cashier · take orders</small>`;
    el.className = `to-${to}`; el.hidden = false;
    void el.offsetWidth; el.classList.add('go');
    // If the swap throws, still clear the splash: it holds taps while it shows.
    setTimeout(() => { try { swap(); } finally { el.classList.add('out'); } }, 520);
    setTimeout(() => { el.hidden = true; el.className = ''; S.splashing = false; }, 860);
  }
  function afterRender() {
    const main = $('#main');
    mountMhPanel();
    if (S.enter && !REDUCED) {
      main.classList.remove('enter');
      main.dataset.anim = PAGE_ANIMS[Math.floor(Math.random() * PAGE_ANIMS.length)];
      void main.offsetWidth;
      main.classList.add('enter'); document.body.classList.add('entering');
      clearTimeout(S.enterT); S.enterT = setTimeout(() => { main.classList.remove('enter'); document.body.classList.remove('entering'); }, 700);
      countUp(main);
    }
    S.enter = false;
    S.bumpId = null;
    keepMotion();
    paintNet(); placeToast();
  }
  // render() rebuilds the page, which restarts every CSS animation on it. Two fixes, so a redraw is invisible:
  // looping ones (the bobbing Order button, hero blobs, pulses) run on one shared clock, so a rebuilt copy
  // carries on from where the old one was; open-once ones (an editor section unfolding) finish at once
  // when the same thing was already open before the redraw.
  const ONCE = '#main .me-body, #main .dish-ed';
  let onceSeen = new Set();
  const onceKey = (el) => { const a = el.parentElement && el.parentElement.closest('[id], [data-i]'); return el.className.split(' ')[0] + '|' + (a ? a.id || 'i' + a.dataset.i : ''); };
  function keepMotion() {
    if (REDUCED || !document.getAnimations) return;
    const now = new Set();
    document.querySelectorAll(ONCE).forEach((el) => { const k = onceKey(el); now.add(k); if (onceSeen.has(k)) el.getAnimations().forEach((a) => { try { a.finish(); } catch {} }); });
    onceSeen = now;
    for (const a of document.getAnimations()) {
      if (a.startTime === 0) continue;
      const t = a.effect && a.effect.getTiming && a.effect.getTiming();
      if (t && t.iterations === Infinity) try { a.startTime = 0; } catch {}
    }
  }
  function countUp(root) {
    root.querySelectorAll('[data-count]').forEach((el) => {
      const end = +el.dataset.count, money = el.dataset.money === '1', t0 = performance.now(), dur = 900;
      const fmt = (v) => money ? '£' + (Math.round(v * 100) / 100).toFixed(2).replace(/\.00$/, '') : String(Math.round(v));
      const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(end * e); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  }
  // A dish photo flies from the + button to the Order button (or the cart bar).
  function flyToCart(fromEl, id) {
    if (REDUCED || !fromEl) return;
    const target = document.querySelector('.tabs.cust .tab-order .fab') && getComputedStyle(document.querySelector('.tabs.cust .tab-order .fab')).display !== 'none' ? document.querySelector('.tabs.cust .tab-order .fab') : document.querySelector('#checkout .sec-h') || document.querySelector('#cartbar');
    if (!target) return;
    const a = fromEl.getBoundingClientRect(), b = target.getBoundingClientRect();
    const m = menu().find((x) => x.id === id);
    const dot = document.createElement('div');
    dot.className = 'fly';
    if (m?.photo) dot.style.backgroundImage = `url("${m.photo}")`;
    dot.style.left = a.left + a.width / 2 - 22 + 'px'; dot.style.top = a.top + a.height / 2 - 22 + 'px';
    document.body.appendChild(dot);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const anim = dot.animate([
      { transform: 'translate(0,0) scale(.6)', opacity: 0 },
      { transform: `translate(${dx * .35}px, ${Math.min(dy * .2, -60)}px) scale(1.15)`, opacity: 1, offset: .35 },
      { transform: `translate(${dx}px, ${dy}px) scale(.35)`, opacity: .9 },
    ], { duration: 650, easing: 'cubic-bezier(.3,.7,.4,1)' });
    anim.onfinish = () => dot.remove();
  }
  const PAY_METHODS = { bank: 'Bank transfer', revolut: 'Revolut', cash: 'Cash', link: 'Other link' };
  function findOrder(id) {
    for (const c of [...S.customers, ...(S.kitchenCust ? [S.kitchenCust] : [])]) { const o = c.orders?.[id]; if (o) return { ...o, id, name: o.name || c.name, phone: c.phone, customer: c }; }
    const o = S.me?.orders?.[id]; return o ? { ...o, id, name: o.name || S.me.name, phone: S.me.phone } : null;
  }
  function renderPaySheet() {
    const el = $('#paysheet');
    const o = S.paySheet && findOrder(S.paySheet.id);
    showOverlay(el, !!o && S.view === 'kitchen');
    if (el.hidden) return;
    const f = S.paySheet;
    el.innerHTML = `<form class="pin-card sheet" data-form="record-pay" role="dialog" aria-modal="true" aria-labelledby="ps-title">
      <button type="button" class="wl-skip" data-act="pay-close">Close</button>
      <h2 id="ps-title">Record payment</h2>
      <p class="hint" style="margin:0"><span class="code">${esc(o.code)}</span> · ${esc(o.name || '')} · total ${money(o.total)}</p>
      ${postTbc(o) ? '<div class="post-warn" style="width:100%">Postage isn’t set yet, so this total has no postage in it. Set the box on the order first if you can.</div>' : ''}
      ${o.paidClaimedAt ? `<div class="paid-claim" style="width:100%"><b>Customer says paid</b> · ${esc(fmtDate(o.paidClaimedAt))}</div>` : ''}
      <div class="pay-methods" role="radiogroup" aria-label="Payment method">${Object.entries(PAY_METHODS).map(([k, l]) => `<button type="button" role="radio" aria-checked="${f.method === k}" data-act="pay-method" data-v="${k}">${l}</button>`).join('')}</div>
      <label class="f" style="width:100%">Amount received (£)<input type="number" id="ps-amount" data-ps="amount" min="0" step="0.01" value="${esc(f.amount)}" inputmode="decimal"></label>
      <p class="hint ps-diff" id="ps-diff" aria-live="polite">${payDiffText(o, f.amount)}</p>
      <button class="btn" type="submit" id="ps-go" style="width:100%" ${S.busy ? 'disabled' : ''}>${S.busy ? 'Saving…' : payGoText(f.amount)}</button>
    </form>`;
  }
  // The pay sheet says when the amount doesn't match the total, while typing (repainted in place).
  function payDiffText(o, v) {
    const a = parseFloat(v); if (!(a >= 0)) return 'Enter the amount that landed.';
    const d = Math.round((a - o.total) * 100) / 100;
    return !d ? 'Matches the total.' : d < 0 ? `${money(-d)} short of the ${money(o.total)} total. Record it anyway if that’s what landed.` : `${money(d)} more than the ${money(o.total)} total.`;
  }
  const payGoText = (v) => (parseFloat(v) >= 0 ? `Record ${money(parseFloat(v))} & confirm` : 'Record payment & confirm');
  function invoiceText(o) {
    const p = cfg().payment || {};
    return [`INVOICE ${o.code} · Stirring Up Joy`, `Date: ${fmtDate(o.createdAt, { day: 'numeric', month: 'short', year: 'numeric' })}`, `Bill to: ${o.name || ''}`, '',
      ...(o.lines || []).map((l) => `${l.qty} x ${l.name}  ${money(l.qty * l.price)}`),
      ...(o.discount ? [`Batch deal  -${money(o.discount)}`] : []), ...(o.fulfilment === 'post' ? [`Postage  ${o.postFee ? money(o.postFee) : 'free'}`] : []), ...(o.adjust ? [`${o.adjustReason || (o.adjust < 0 ? 'Discount' : 'Adjustment')}  ${o.adjust < 0 ? '-' : '+'}${money(Math.abs(o.adjust))}`] : []), `TOTAL  ${money(o.total)}`, '',
      o.paidAt ? `PAID ${money(o.paidAmount ?? o.total)} by ${PAY_METHODS[o.paidMethod] || 'payment'} on ${fmtDate(o.paidAt, { day: 'numeric', month: 'short' })}` : ['confirmed', 'ready', 'collected'].includes(o.status) ? 'PAID' : p.accountNumber ? `Please pay to ${p.accountName || ''} · ${p.sortCode || ''} · ${p.accountNumber} · reference ${o.code}` : 'Payment details on WhatsApp',
      o.fulfilment === 'post' ? `Post to: ${addrText(o.address)}` : `Pick-up: ${o.pickup}`].join('\n');
  }
  function renderInvoice() {
    const el = $('#invoice');
    const o = S.invoice && findOrder(S.invoice);
    showOverlay(el, !!o);
    document.body.classList.toggle('printing-invoice', !!o);
    if (!o) return;
    const p = cfg().payment || {}, paid = !!o.paidAt || ['confirmed', 'ready', 'collected'].includes(o.status);
    const wa = (o.phone || '').replace(/[^\d]/g, '');
    const kitchen = S.view === 'kitchen';
    el.innerHTML = `<div class="inv-wrap" role="dialog" aria-modal="true" aria-labelledby="inv-title">
      <article class="inv">
        <header class="inv-h">
          <img src="icon-192.png" alt="" width="56" height="56">
          <div><b class="inv-brand">Stirring Up Joy</b><small>Indonesian home cooking · London</small></div>
          <div class="inv-no"><h2 id="inv-title">Invoice</h2>${(cfg().payment || {}).showRef ? `<span class="code">${esc(o.code)}</span>` : ''}</div>
        </header>
        <div class="inv-meta">
          <div><small>Bill to</small><b>${esc(o.name || '')}</b>${o.phone ? `<span>${esc(o.phone)}</span>` : ''}</div>
          <div><small>Date</small><b>${esc(fmtDate(o.createdAt, { day: 'numeric', month: 'short', year: 'numeric' }))}</b><span>${esc(o.batchTitle || '')}</span></div>
          ${o.fulfilment === 'post' ? `<div><small>Post to</small><b>${esc(o.address?.line1 || '')}</b><span>${esc([o.address?.line2, o.address?.city, o.address?.postcode].filter(Boolean).join(', '))}</span></div>` : `<div><small>Pick-up</small><b>${esc(String(o.pickup || '').split(' · ')[0])}</b><span>${esc(String(o.pickup || '').split(' · ').slice(1).join(' · '))}</span></div>`}
        </div>
        <table class="inv-t"><thead><tr><th>Dish</th><th class="num">Qty</th><th class="num">Price</th><th class="num">Amount</th></tr></thead>
          <tbody>${(o.lines || []).map((l) => `<tr><td>${esc(l.name)}${l.frozen ? ' (Frozen)' : ''}</td><td class="num">${l.qty}</td><td class="num">${money(l.price)}</td><td class="num">${money(l.qty * l.price)}</td></tr>`).join('')}</tbody>
          <tfoot>${o.discount || o.adjust || o.fulfilment === 'post' ? `<tr><td colspan="3">Subtotal</td><td class="num">${money(o.subtotal)}</td></tr>` : ''}${o.discount ? `<tr><td colspan="3">Batch deal</td><td class="num">−${money(o.discount)}</td></tr>` : ''}${o.fulfilment === 'post' ? `<tr><td colspan="3">Postage${o.postSize && o.postSize !== 'custom' ? ` (${o.postSize} box)` : ''}</td><td class="num">${o.postFee ? money(o.postFee) : 'Free'}</td></tr>` : ''}${o.adjust ? `<tr><td colspan="3">${esc(o.adjustReason || (o.adjust < 0 ? 'Discount' : 'Adjustment'))}</td><td class="num">${o.adjust < 0 ? '−' : '+'}${money(Math.abs(o.adjust))}</td></tr>` : ''}<tr class="inv-total"><td colspan="3">Total</td><td class="num">${money(o.total)}</td></tr></tfoot>
        </table>
        <div class="inv-pay">
          <span class="inv-stamp ${paid ? 'paid' : ''}">${paid ? 'PAID' : 'UNPAID'}</span>
          <div>${o.paidAt ? `Paid ${money(o.paidAmount ?? o.total)} by ${PAY_METHODS[o.paidMethod] || 'payment'} on ${esc(fmtDate(o.paidAt))}.` : paid ? 'Paid. Cheers!' : p.accountNumber ? payLines(p, o.code).map(([k, x]) => `${k}: <b>${esc(x)}</b>`).join('<br>') : 'Payment details are sent on WhatsApp.'}</div>
        </div>
        <footer class="inv-f">Terima kasih! Follow @StirringUp_Joy so you don’t miss the next batch.</footer>
      </article>
      <div class="inv-actions">
        <button class="btn" data-act="invoice-print">Print / Save PDF</button>
        ${kitchen ? `<button class="btn ok" data-act="msg-open" data-o="${esc(o.id)}" data-k="invoice">Send to customer</button>` : ''}
        <button class="btn ghost" data-act="invoice-copy">Copy as text</button>
        <button class="btn ghost" data-act="invoice-close">Close</button>
      </div>
    </div>`;
  }
  function renderCartbar() {
    const bar = $('#cartbar');
    const t = totals(cartLines());
    const show = S.view === 'customer' && (S.tab === 'order' || S.tab === 'home') && t.qty > 0 && !S.lastOrder;
    const was = !bar.hidden;
    bar.hidden = !show;
    if (!show) return;
    bar.classList.toggle('on-order', S.tab === 'order'); // wide screens show the order panel there instead
    if (!was && !REDUCED) { bar.classList.remove('slide-in'); void bar.offsetWidth; bar.classList.add('slide-in'); }
    const left = dealLeft(t.qty);
    bar.innerHTML = `<div class="in"><span class="cb"><b>${money(t.total)}</b><small>${t.qty} item${t.qty > 1 ? 's' : ''}${t.discount ? ` · ${money(t.discount)} off` : ''}${+deal().off && left > 0 && !t.discount ? ` · ${left} more for ${money(deal().off)} off` : ''}</small></span><button class="btn small" data-act="goto-checkout">Checkout</button></div>`;
  }
  // While loading: placeholders. If the load failed: say so, with Retry, instead of placeholders forever.
  const skeleton = () => loadErr() && !S.retrying
    ? `<div class="empty net-err">${mascot('sleepy', 64)}<p><b>Couldn’t load this.</b><br>${navigator.onLine ? 'The connection’s having a moment.' : 'You’re offline.'} Check your signal and try again.</p><button class="btn small" data-act="net-retry">Try again</button></div>`
    : `<div class="list" aria-busy="true"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div>`;

  // Joy, the sambal-bowl mascot. Moods: happy, wow, cheer, sleepy.
  function mascot(mood = 'happy', size = 56) {
    const ink = '#2e1c12';
    const eyes = mood === 'cheer'
      ? `<path d="M19 37q5-6 10 0M35 37q5-6 10 0" stroke="${ink}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`
      : mood === 'sleepy'
        ? `<path d="M19 37h9M36 37h9" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>`
        : `<circle cx="24" cy="36" r="5" fill="#fff"/><circle cx="40" cy="36" r="5" fill="#fff"/><circle cx="${mood === 'wow' ? 24 : 25}" cy="${mood === 'wow' ? 35.5 : 36.6}" r="2.5" fill="${ink}"/><circle cx="${mood === 'wow' ? 40 : 41}" cy="${mood === 'wow' ? 35.5 : 36.6}" r="2.5" fill="${ink}"/>`;
    const mouth = mood === 'wow'
      ? `<ellipse cx="32" cy="45.5" rx="3" ry="3.6" fill="${ink}"/>`
      : mood === 'sleepy'
        ? `<path d="M29 46q3 2 6 0" stroke="${ink}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`
        : `<path d="M26.5 43.5q5.5 6 11 0" stroke="${ink}" stroke-width="2.6" fill="${mood === 'cheer' ? '#a8321c' : 'none'}" stroke-linecap="round"/>`;
    return `<svg class="mascot" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M22 16c-3-4 3-6 0-10M31 15c-3-4 3-6 0-10" stroke="#c9a27a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <path d="M52 3 41 23" stroke="#8a5a3a" stroke-width="3.4" stroke-linecap="round"/><ellipse cx="53" cy="3.5" rx="4" ry="2.8" transform="rotate(-60 53 3.5)" fill="#8a5a3a"/>
      <path d="M6 26h52c0 17-11.6 31-26 31S6 43 6 26z" fill="#e0532e"/>
      <path d="M12 30h40c-1 6-3 10-6 13" stroke="#f07a55" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>
      <rect x="3.5" y="21.5" width="57" height="8" rx="4" fill="#f3c45a"/>
      ${eyes}<circle cx="16.5" cy="43" r="3.6" fill="#ffa48f" opacity=".85"/><circle cx="47.5" cy="43" r="3.6" fill="#ffa48f" opacity=".85"/>${mouth}
    </svg>`;
  }
  function buddy(mood, html, cls = '') {
    return `<div class="buddy ${cls}">${mascot(mood)}<div class="bubble" role="status">${html}</div></div>`;
  }
  function joyTip(t) {
    const c = cfg(), d = deal(), first = (S.me?.name || '').trim().split(/\s+/)[0];
    const hi = first ? `Hi ${esc(first)}!` : 'Halo, I’m Joy!';
    if (!isOpen()) return ['sleepy', `${hi} This batch has closed, sadly. Tell us <button class="linkish" data-act="tab" data-v="vote">what to cook next</button> and we’ll open a new pre-order soon.`];
    const left = dealLeft(t.qty);
    const by = c.closesAt ? ` before <b>${esc(fmtDate(c.closesAt, { weekday: 'short', day: 'numeric', month: 'short' }))}</b>` : '';
    if (!t.qty) return ['happy', `${hi} Pick your dishes${by}. New to Indonesian food? Every dish says what’s in it, so no nasty surprises (only nice ones).`];
    if (+d.off && !t.discount && left > 0) return ['wow', `Add <b>${left} more dish${left > 1 ? 'es' : ''}</b> and get ${money(d.off)} off. Just saying.`];
    if (t.discount) return ['cheer', `<b>${money(t.discount)} off</b> so far. ${left} more and it’s another ${money(d.off)}. Very civilised.`];
    return ['happy', 'Looking good. Check out whenever you’re ready.'];
  }
  function dealMeter(t) {
    const d = deal(), min = +d.minItems || 0, off = +d.off || 0;
    if (!min || !off) return '';
    const times = Math.floor(t.qty / min), filled = t.qty % min, done = times > 0 && !filled;
    return `<div class="deal-meter ${times ? 'done' : ''}">
      <div class="dm-h"><b>${times ? `${money(Math.min(times * off, t.subtotal))} off unlocked` : `${filled} of ${min} items for ${money(off)} off`}</b><small>${times ? `${min - filled} more for another ${money(off)}` : `${min - filled} to go`}</small></div>
      <div class="dm-bar" aria-hidden="true">${Array.from({ length: min }, (_, i) => `<span class="${i < (done ? min : filled) ? 'on' : ''}"></span>`).join('')}</div>
    </div>`;
  }
  const STEPS = [['new', 'Received', 'We’ve got your order'], ['confirmed', 'Confirmed', 'Paid, and on the cooking list'], ['ready', 'Ready', 'Ready. Come and grab it'], ['collected', 'Collected', 'Selamat makan! Stamp added']];
  function timeline(o) {
    if (o.status === 'cancelled') return `<p class="hint" style="margin:0">This order was cancelled.</p>`;
    const at = STEPS.findIndex((x) => x[0] === o.status);
    return `<ol class="steps">${STEPS.map((x, i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}"><span class="sd"></span><b>${x[1]}</b>${i === at ? `<small>${x[2]}</small>` : ''}</li>`).join('')}</ol>`;
  }

  // Customers use a 6-digit PIN. Supabase stores it as the account password, with a fixed prefix so it meets the password rules.
  const pinToPassword = (pin) => 'suj-pin:' + pin;
  function pinProblem(pin) {
    if (!/^\d{6}$/.test(pin)) return 'Enter 6 digits.';
    if (/^(\d)\1{5}$/.test(pin) || '0123456789012'.includes(pin) || '9876543210987'.includes(pin)) return 'That PIN is a bit obvious. Try another.';
    return '';
  }
  const pinInput = (id, key, label, auto) => `<label class="f">${label}<input type="password" class="pin-input" id="${id}" data-f="${key}" value="${esc(S.form[key] || '')}" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="${auto}" placeholder="••••••" required></label>`;
  function signIn(why) {
    if (S.linkSent) {
      const what = { login: 'a sign-in link', confirm: 'a link to confirm your account', reset: 'a link to choose a new PIN' }[S.linkKind] || 'a link';
      return `<div class="panel" style="display:grid;gap:8px"><b>Check your email</b><span>We sent ${what} to <b>${esc(S.linkSent)}</b>. Open it on this device to carry on. It can take a minute, and do check spam: it likes to hide there.</span><div><button class="btn small ghost" data-act="relink">Use a different email</button></div></div>`;
    }
    const signup = S.authMode === 'signup';
    const google = (window.SUJ_CONFIG || {}).googleSignIn ? `<button type="button" class="btn ghost gbtn" data-act="google" ${S.busy ? 'disabled' : ''}><svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Continue with Google</button><div class="or"><span>or</span></div>` : '';
    const email = `<label class="f">Email<input type="email" id="si-email" data-f="email" value="${esc(S.form.email)}" placeholder="you@example.com" autocomplete="email" required></label>`;
    const name = signup ? `<label class="f">Your name<input type="text" id="si-name" data-f="name" value="${esc(S.form.name)}" autocomplete="name" maxlength="80" required></label>` : '';
    const pin = pinInput('si-pw', 'pw', signup ? 'Choose a 6-digit PIN' : '6-digit PIN', signup ? 'new-password' : 'current-password');
    const pin2 = signup ? pinInput('si-pw2', 'pw2', 'Type the PIN again', 'new-password') : '';
    const hint = signup ? 'Pick your PIN now. We’ll email you a link to confirm your account, then you’re in.' : 'Sign in with your email and your 6-digit PIN.';
    const foot = signup
      ? `<span class="hint">Already have an account?</span><button type="button" class="linkish" data-act="authmode" data-v="signin">Sign in</button>`
      : `<button type="button" class="linkish" data-act="authmode" data-v="signup">New here? Make an account</button><button type="button" class="linkish" data-act="pw-reset">Forgot PIN?</button>`;
    return `<form class="panel signin" data-form="signin-pw">
      <b class="si-title">${esc(signup ? 'Create your account' : why)}</b>
      ${google}
      <p class="si-hint">${hint}</p>
      ${name}${email}${pin}${pin2}
      <button class="btn" type="submit" ${S.busy ? 'disabled' : ''}>${S.busy ? 'Just a tick…' : signup ? 'Create account' : 'Sign in'}</button>
      <div class="si-foot">${foot}</div>
    </form>`;
  }
  function accountPanel() {
    if (!S.authUser) return '';
    const has = !!S.authUser.user_metadata?.has_pin;
    return `<section class="sec panel" style="display:grid;gap:10px">
      <div class="sec-h" style="margin:0"><h3>Your account</h3></div>
      <div class="hint">Signed in as <b style="color:var(--ink)">${esc(S.authUser.email || '')}</b></div>
      <p style="margin:0">${has ? 'You sign in with your email and 6-digit PIN. Forgot it? Sign out and tap Forgot PIN.' : 'Set a 6-digit PIN so you can sign in with your email and PIN.'}</p>
      <div class="row"><button class="btn small" data-act="pw-open">${has ? 'Change PIN' : 'Set a PIN'}</button><button class="btn small ghost" data-act="signout">Sign out</button></div>
    </section>`;
  }
  function renderPw() {
    const el = $('#pwdlg');
    showOverlay(el, !!S.setPw && !!S.authUser);
    if (el.hidden) return;
    el.innerHTML = `<form class="pin-card" data-form="setpw" role="dialog" aria-modal="true" aria-labelledby="pw-title" style="text-align:left;justify-items:stretch">
      ${S.forcePin ? '' : '<button type="button" class="wl-skip" data-act="pw-close">Close</button>'}
      <div style="justify-self:center">${mascot('happy', 64)}</div>
      <h2 id="pw-title" style="text-align:center">${S.forcePin ? (S.authUser.user_metadata?.pin_reset_at ? 'Choose your new PIN' : 'Set your PIN to finish') : 'Choose a PIN'}</h2>
      <p class="hint" style="text-align:center;margin:0">${S.forcePin && S.authUser.user_metadata?.pin_reset_at ? 'You signed in with a one-time PIN from the kitchen. Pick your own 6 digits now.' : `For ${esc(S.authUser.email || 'your account')}`}</p>
      ${pinInput('pw-new', 'pwNew', 'New 6-digit PIN', 'new-password')}
      ${pinInput('pw-again', 'pwAgain', 'Type it again', 'new-password')}
      <button class="btn" type="submit" ${S.busy ? 'disabled' : ''}>${S.busy ? 'Saving…' : 'Save PIN'}</button>
    </form>`;
  }

  // ===== customer =====
  function customer() {
    if (S.noConfig) return `<div class="empty"><b>This site isn't connected to its database yet</b>Add the Supabase URL and anon key to <code>config.js</code>. The README explains each step.</div>`;
    if (!S.configLoaded) return skeleton();
    if (!S.config) return `<div class="empty"><b>No pre-order on just yet</b>${S.admin ? 'Switch to Admin → Menu & batch to add the menu and open a batch.' : 'Follow @StirringUp_Joy on Instagram for the next Open PO.'}</div>`;
    if (S.tab === 'card') return `<div class="joy-layout">${joyCard()}</div>`;
    if (S.tab === 'vote') return tasteOfHome();
    if (S.tab === 'home') return homeView();
    return orderPage();
  }
  function homeView() {
    const c = cfg(), open = isOpen(), d = deal(), n = need();
    const first = (S.me?.name || '').trim().split(/\s+/)[0];
    const k = card(S.me);
    const orders = ordersOf(S.me), active = orders.filter((o) => OPEN_STATUSES.includes(o.status));
    const ready = active.filter((o) => o.status === 'ready').length;
    const latest = active[0] || orders[0];
    const batchPics = [...new Set(menu().filter((m) => m.available && m.photo).map((m) => m.photo))].slice(0, 3);
    const orderPics = [...new Set((latest?.lines || []).map((l) => menu().find((m) => m.id === l.id)?.photo).filter(Boolean))].slice(0, 3);
    const t = totals(cartLines());
    const byRating = (m) => -(S.summary[m.id]?.n || 0);
    const popular = menu().filter((m) => m.available).slice().sort((a, b) => byRating(a) - byRating(b) || (b.photo ? 1 : 0) - (a.photo ? 1 : 0)).slice(0, 8);
    const when = c.closesAt ? fmtDate(c.closesAt, { weekday: 'short', day: 'numeric', month: 'short' }) : '';
    const dots = Array.from({ length: n }, (_, i) => `<i class="${i < k.onCard ? 'on' : ''}"></i>`).join('');
    return `
    <section class="hero-block">
      <span class="hb-c hb-c1"></span><span class="hb-c hb-c2"></span><span class="hb-c hb-c3"></span><span class="hb-c hb-c4"></span>
      <p class="hb-kick">${open ? 'Pre-order is open' : 'Pre-order closed'}</p>
      <h2>Halo${first ? `,<br><b>${esc(first)}!</b>` : '!'}</h2>
      <p class="hb-sub">${open ? `Indonesian home cooking in London. Order before <b>${esc(when)}</b>.` : 'The next batch opens soon. Tell us what to cook in the meantime.'}</p>
    </section>
    ${ready ? `<button class="ready-card" data-act="tab" data-v="mine">${mascot('cheer', 52)}<span><b>Your order’s ready!</b><small>${esc(active.find((o) => o.status === 'ready').pickup)}</small></span><i>›</i></button>` : ''}
    <h3 class="home-h">What are you after today?</h3>
    <div class="home-tiles">
      <button class="ht ht-pink ht-batch" data-act="tab" data-v="order"><span class="ht-pics">${batchPics.map((src) => `<img src="${esc(src)}" alt="" decoding="sync">`).join('')}</span><small>${open ? 'Open pre-order' : 'Closed'}</small><b>Order this batch</b><span>${esc(c.title || '')}</span>${+d.off && +d.minItems ? `<em>${money(d.off)} off ${+d.minItems}+ items</em>` : ''}</button>
      <button class="ht ht-white ht-joy" data-act="tab" data-v="card"><span class="ht-pics"><span class="mini-joy"><i>Joy Card</i>${mascot('cheer', 30)}</span></span><small>Joy Card</small><b>${S.authUser ? `${k.onCard} of ${n} stamps` : 'Collect stamps'}</b><span class="ht-dots">${dots}</span></button>
      <button class="ht ht-white ht-orders" data-act="tab" data-v="mine"><span class="ht-pics">${orderPics.length ? orderPics.map((src) => `<img src="${esc(src)}" alt="" decoding="sync">`).join('') : mascot(active.length ? 'cheer' : 'happy', 64)}</span><small>My orders</small><b>${active.length ? `${active.length} active` : 'Track orders'}</b><span>${ready ? `<i class="ht-flag">${ready} ready for pick-up</i>` : 'Received → Ready → Collected'}</span></button>
      <button class="ht ht-yellow ht-vote" data-act="tab" data-v="vote"><span class="ht-pics">${mascot('wow', 56)}</span><b>What should we cook next?</b><span>Vote for the dishes you’re homesick for</span></button>
    </div>
    ${t.qty ? `<section class="sec">${dealMeter(t)}</section>` : ''}
    <div class="sec">${allergyNudge()}</div>
    <div class="sec sec-h"><h3>Going fast this batch</h3><span class="row" style="gap:14px"><button class="linkish" data-act="share" data-k="menu">Share</button><button class="linkish" data-act="tab" data-v="order">See all</button></span></div>
    <div class="pop-row">${popular.map((m) => { const q = S.cart[m.id] || 0; return `<article class="pop">${thumb(m)}<b>${esc(m.name)}</b><div class="pop-f"><span class="price">${money(m.price)}</span>${q ? `<div class="pop-step" role="group" aria-label="${esc(m.name)}: ${q} in your bag"><button class="ps-minus" data-act="qty" data-id="${esc(m.id)}" data-d="-1" aria-label="Remove one ${esc(m.name)}">−</button><output class="${S.bumpId === m.id ? 'bump' : ''}" aria-live="polite">${q}</output><button class="pop-add has" data-act="qty" data-id="${esc(m.id)}" data-d="1" ${open ? '' : 'disabled'} aria-label="Add one ${esc(m.name)}">+</button></div>` : `<button class="pop-add" data-act="qty" data-id="${esc(m.id)}" data-d="1" ${open ? '' : 'disabled'} aria-label="Add ${esc(m.name)}">+</button>`}</div></article>`; }).join('')}</div>
    <section class="sec">${buddy(...joyTip(t))}</section>`;
  }
  function thumb(m) { return m.photo ? `<img class="thumb" src="${esc(m.photo)}" alt="" decoding="sync">` : `<div class="thumb" aria-hidden="true">${initial(m.name)}</div>`; }
  // ---------- the kitchen takes an order for a customer (phone, stall, WhatsApp) ----------
  // Their number finds their Joy Card, or the server starts one, so the stamp is theirs, not the kitchen's.
  // UK numbers typed as 07…, 7…, +44 7…, +44 (0)7… or 0044 7… are the same person.
  const phoneKey = (p) => { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (d.startsWith('440')) d = '44' + d.slice(3); else if (d.startsWith('0')) d = '44' + d.slice(1); else if (d.length === 10 && d[0] === '7' && !/^\s*\+/.test(p)) d = '44' + d; return d; };
  // Tidy a number when the field is left: UK mobiles become +44 7700 900111; anything else stays as typed.
  function fmtPhone(p) {
    const s = String(p || '').trim(), k = phoneKey(s);
    if (/^447\d{9}$/.test(k)) return `+44 ${k.slice(2, 6)} ${k.slice(6)}`;
    if (/^442\d{9}$/.test(k)) return `+44 ${k.slice(2, 4)} ${k.slice(4, 8)} ${k.slice(8)}`; // London and other 02x: +44 20 7946 0000
    if (/^441\d{8,9}$/.test(k)) return `+44 ${k.slice(2, 6)} ${k.slice(6)}`;
    return s;
  }
  // UK postcodes: SW1A 1AA, N12 0AB, EC1V 9HX… Spaces and case don't matter when typing.
  const pcParts = (v) => String(v || '').replace(/\s+/g, '').toUpperCase().match(/^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})$/);
  const okPc = (v) => !!pcParts(v);
  const fmtPc = (v) => { const m = pcParts(v); return m ? `${m[1]} ${m[2]}` : String(v || '').trim().toUpperCase(); };
  const PC_BAD = 'That postcode doesn’t look right. UK ones look like SW1A 1AA.';
  // Names that are probably the same person: Sari / sari / Sarii, Dewi Lestari / Dewi Lestary.
  const nameKey = (n) => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z\s]/g, '').replace(/\s+/g, ' ').trim();
  function lev(a, b) {
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) { const cur = [i]; for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
    return prev[b.length];
  }
  function similarName(x, y) {
    const a = nameKey(x), b = nameKey(y);
    if (a.length < 3 || b.length < 3) return false;
    return a === b || lev(a, b) <= (Math.max(a.length, b.length) >= 7 ? 2 : 1);
  }
  // Existing customers who look like the one being typed: same number (either of theirs), Instagram or email,
  // or a very similar name. Strong matches first; "why" says what matched.
  function lookalikes(v, exceptId) {
    const ph = [v.phone, v.phone2].map(phoneKey).filter((k) => k.length >= 8), so = socialKey(v.social), em = String(v.email || '').trim().toLowerCase();
    const out = [];
    for (const c of S.customers || []) {
      if (c.id === exceptId) continue;
      const why = [];
      if (ph.length && [c.phone, c.phone2].some((x) => ph.includes(phoneKey(x)))) why.push('same number');
      if (so && socialKey(c.social) === so) why.push('same Instagram');
      if (em && String(c.email || '').toLowerCase() === em) why.push('same email');
      const strong = why.length > 0;
      if (similarName(v.name, c.name)) why.push(nameKey(v.name) === nameKey(c.name) ? 'same name' : 'similar name');
      if (why.length) out.push({ c, why, strong });
    }
    return out.sort((a, b) => b.strong - a.strong).slice(0, 3);
  }
  // How the kitchen reaches a customer: WhatsApp first, else their Instagram or Threads username. Never their email.
  const handleOf = (v) => { const h = String(v || '').trim().replace(/^https?:\/\/(www\.)?(instagram\.com|threads\.net)\/@?/i, '').replace(/\/$/, ''); return h ? (h.startsWith('@') ? h : '@' + h) : ''; };
  const contactOf = (c) => (c && (c.phone ? fmtPhone(c.phone) : handleOf(c.social))) || '';
  const custLine = (c) => [c.phone ? fmtPhone(c.phone) : '', handleOf(c.social), c.address?.postcode].filter(Boolean).join(' · ');
  // Cashier (the kitchen logged in, in the shop view) always orders for a customer; Customer mode is always yourself.
  const forCustomer = () => kitchenOpen();
  const socialKey = (s) => String(s || '').trim().toLowerCase().replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, '');
  const isGuestEmail = (e) => /@members\.stirringupjoy\.app$/i.test(e || '');
  function matchMember() {
    if (S.form.cId) return (S.customers || []).find((c) => c.id === S.form.cId) || null;
    const f = S.form, em = (f.cEmail || '').trim().toLowerCase(), ph = phoneKey(f.cPhone), so = socialKey(f.cSocial), cs = S.customers || [];
    // The same order as the kitchen-order function: email, then number, then Instagram.
    return (em && cs.find((c) => (c.email || '').toLowerCase() === em)) || (ph.length >= 8 && cs.find((c) => [c.phone, c.phone2].some((x) => phoneKey(x) === ph))) || (so && cs.find((c) => socialKey(c.social) === so)) || null;
  }
  // Cashier's customer search: one box for a name, a WhatsApp number (any format, any part) or an @Instagram/Threads handle.
  const lastOrderAt = (c) => ordersOf(c).reduce((t, o) => (o.createdAt > t ? o.createdAt : t), '');
  function findCustomers(q) {
    q = String(q || '').trim(); const lq = q.toLowerCase(), digits = q.replace(/\D/g, ''), so = socialKey(q), cs = S.customers || [];
    if (!q) return cs.filter((c) => lastOrderAt(c)).sort((a, b) => (lastOrderAt(b) > lastOrderAt(a) ? 1 : -1)).slice(0, 5);
    const dk = digits.length >= 3 ? (digits.length >= 8 ? phoneKey(q) : digits) : '';
    const hit = (c) => (lq.length >= 2 && (String(c.name || '').toLowerCase().includes(lq) || similarName(lq, c.name)))
      || (dk && [c.phone, c.phone2].some((x) => phoneKey(x).includes(dk) || String(x || '').replace(/\D/g, '').includes(dk)))
      || (so.length >= 2 && socialKey(c.social).includes(so)) || (lq.length >= 3 && String(c.email || '').toLowerCase().includes(lq));
    return cs.filter(hit).slice(0, 6);
  }
  // In "new customer" mode, the people already on the list that the typed details look like (up to 5).
  function suggestions() {
    const f = S.form;
    if (f.cId || !f.cNew) return [];
    const q = (f.cName || '').trim().toLowerCase(), d = (f.cPhone || '').replace(/\D/g, ''), so = socialKey(f.cSocial);
    if (q.length < 2 && d.length < 4 && so.length < 3) return [];
    const dk = d.length >= 4 ? phoneKey(f.cPhone).slice(-Math.min(d.length, 9)) : '';
    return (S.customers || []).filter((c) => (q.length >= 2 && (String(c.name || '').toLowerCase().includes(q) || similarName(q, c.name))) || (dk && phoneKey(c.phone).includes(dk)) || (so.length >= 3 && socialKey(c.social).includes(so))).slice(0, 5);
  }
  const custRow = (c) => { const k = card(c); return `<button type="button" role="option" class="who-hit" data-act="cust-pick" data-id="${esc(c.id)}"><span class="who-av" aria-hidden="true">${esc((c.name || '?').trim().charAt(0).toUpperCase())}</span><span class="who-t"><b>${esc(c.name || contactOf(c) || 'Customer')}</b><small>${esc(contactOf(c) || 'No contact yet')}${c.address?.postcode ? ` · ${esc(c.address.postcode)}` : ''}</small></span><span class="who-joy" title="Joy Card">${k.ready ? '🎁' : `${k.onCard}/${need()}`}</span></button>`; };
  // The search results under the box: recent customers before typing, matches while typing, and always a way to add someone new.
  function findList() {
    const q = String(S.form.cFind || '').trim(), rows = findCustomers(q);
    const head = q ? (rows.length ? `${rows.length === 6 ? 'Best matches' : `${rows.length} found`}` : `No one matches “${esc(q)}”`) : (rows.length ? 'Recent customers' : '');
    return `${head ? `<small class="who-h">${head}</small>` : ''}${rows.map(custRow).join('')}
      <button type="button" class="who-new" data-act="cust-new"><span aria-hidden="true">+</span><span><b>${q ? `New customer “${esc(q)}”` : 'New customer'}</b><small>Not on the list yet? Start their Joy Card</small></span></button>`;
  }
  function suggestList() {
    const rows = suggestions();
    if (!rows.length) return '';
    return `<div class="cust-sugg" role="listbox" aria-label="Existing customers"><small>Already a customer? Tap to use their card</small>${rows.map((c) => `<button type="button" role="option" data-act="cust-pick" data-id="${esc(c.id)}"><b>${esc(c.name || contactOf(c) || 'Customer')}</b><span>${esc(custLine(c))}</span></button>`).join('')}</div>`;
  }
  function pickCustomer(id) {
    const c = (S.customers || []).find((x) => x.id === id); if (!c) return;
    Object.assign(S.form, { cId: c.id, cName: c.name || '', cPhone: c.phone || '', cEmail: c.email || '', cSocial: c.social || '', cReward: false });
    fillAddr(c.address, true);
    if (addrText(c.address) && postOn() && S.form.ship !== 'post' && !(cfg().pickups || []).length) S.form.ship = 'post';
  }
  function memberMatch() {
    const m = matchMember(), ph = phoneKey(S.form.cPhone);
    if (m) {
      const cc = card(m);
      const typed = S.form.cName.trim(), odd = !S.form.cId && typed && m.name && !similarName(typed, m.name) && !nameKey(m.name).split(' ').includes(nameKey(typed).split(' ')[0]);
      return `<div class="cust-hit"><b>${S.form.cId ? 'Customer' : 'Joy Card found'}: ${esc(m.name || m.email || 'member')}</b>${S.form.cId ? '<button type="button" class="linkish" data-act="cust-clear">Not them? Change</button>' : `<button type="button" class="btn small" data-act="cust-pick" data-id="${esc(m.id)}">Use ${esc((m.name || 'their').split(' ')[0])}’s card</button>`}${odd ? `<span class="cust-odd" role="alert">That number belongs to ${esc(m.name)}, not ${esc(typed)}. The order goes on ${esc(m.name.split(' ')[0])}’s card. Check the number if that’s wrong.</span>` : ''}<span>${cc.onCard} of ${need()} stamps${cc.ready ? ' · reward ready' : ''}. This order’s stamp goes on their card.</span>
        ${cc.ready ? `<label class="check"><input type="checkbox" id="f-creward" data-f="cReward" ${S.form.cReward ? 'checked' : ''}><span><b>Use their Joy Card reward</b><br><small class="hint">${esc(cfg().reward?.label || 'a surprise')}. Taken off at pick-up.</small></span></label>` : ''}</div>`;
    }
    const like = S.form.cName.trim() ? lookalikes({ name: S.form.cName }).filter((x) => !x.strong) : [];
    const likeHtml = like.length ? `<div class="cust-like"><span>Already on the list with a similar name:</span>${like.map(({ c }) => `<button type="button" class="btn small ghost" data-act="cust-pick" data-id="${esc(c.id)}">It’s ${esc(c.name)}${custLine(c) ? ` · ${esc(custLine(c))}` : ''}</button>`).join('')}</div>` : '';
    if (ph.length >= 8 || socialKey(S.form.cSocial)) return `<div class="cust-hit new"><b>New member</b><span>We’ll start a Joy Card for them. The stamp lands when they collect.</span>${likeHtml}</div>`;
    if (likeHtml) return `<div class="cust-hit new">${likeHtml}</div>`;
    return `<p class="hint" style="margin:0">Their number finds their Joy Card, or starts one.</p>`;
  }
  // Who the order will go to, shown right above the button, so a wrong card is caught before placing.
  function custTo() {
    const f = S.form, m = matchMember(), name = f.cName.trim();
    if (!m && !name) return '<span class="hint">Pick the customer above, or add a new one.</span>';
    const pk = (cfg().pickups || []).find((x) => x.id === f.pickup), cc = m ? card(m) : null;
    const where = shipping() === 'post' ? (f.aPc.trim() ? `Post to ${fmtPc(f.aPc)}` : 'Post · no address yet') : pk ? pk.label : 'No pick-up point yet';
    const reach = m ? contactOf(m) : fmtPhone(f.cPhone) || handleOf(f.cSocial);
    return `<small>Goes to</small><b>${esc(m ? m.name || contactOf(m) || 'Customer' : name)}</b><span>${esc([reach, m ? `Joy Card ${cc.onCard} of ${need()}` : 'New Joy Card', where].filter(Boolean).join(' · '))}</span>`;
  }
  const placeLabel = (t) => { const m = matchMember(), n = String((m && m.name) || S.form.cName || '').trim().split(' ')[0]; return `${n ? `Place order for ${n}` : 'Place their order'} · ${money(t.total)}${postTbcNow() ? ' + postage' : ''}`; };
  // Repaint the parts of the kitchen checkout that follow the customer fields, without a render.
  function paintKOrder() {
    // Only repaint what changed, so a tap that lands as a field is left (and its number tidied) isn't swallowed.
    const set = (id, html) => { const el = document.getElementById(id); if (el && el._h !== html) { el._h = html; el.innerHTML = html; } };
    set('cust-match', memberMatch()); set('cust-sugg', suggestList()); set('cust-to', custTo()); set('who-list', findList());
    const t = totals(cartLines()), btn = document.querySelector('#checkout [data-act=place]'); if (btn && !S.busy) btn.textContent = placeLabel(t);
    const st = document.getElementById('sum-tot'); if (st) st.textContent = money(t.total);
    const cb = document.querySelector('#cartbar .cb b'); if (cb) cb.textContent = money(t.total);
  }
  function kDone() {
    const o = S.kLast, first = (o.name || '').split(' ')[0];
    return `<div class="panel kdone" role="status">
      <div class="kd-top">${mascot('cheer', 56)}<div><small>Order placed</small><h4><span class="code">${esc(o.code)}</span></h4><p>For <b>${esc(o.name)}</b> · ${money(o.total)}${o.postTbc ? ' + postage' : ''} · ${esc(o.where)}</p></div></div>
      <p class="hint" style="margin:0">${o.created ? 'New Joy Card started. ' : ''}It’s in Orders as new. The stamp lands when they collect.</p>
      <div class="row"><button class="btn ok" data-act="msg-open" data-o="${esc(o.id)}" data-c="${esc(o.cid)}">Message ${esc(first || 'them')}</button><button class="btn ghost" data-act="invoice-open" data-o="${esc(o.id)}">Invoice</button><button class="btn ghost" data-act="kdone">Next order</button></div>
    </div>`;
  }
  function custFields() {
    const f = S.form, m = f.cId ? matchMember() : null;
    const extras = `<div class="alg-warn"><b>Ask about allergies</b>
        <label class="f" style="margin:0">Allergies <span class="h">Leave empty if none.</span><input type="text" id="f-calg" data-f="cAlg" value="${esc(f.cAlg)}" placeholder="e.g. peanuts, sesame" maxlength="120"></label>
        <label class="check"><input type="checkbox" id="f-calgasked" data-f="cAlgAsked" ${f.cAlgAsked ? 'checked' : ''}><span>I asked them about allergies.</span></label></div>
      <label class="f">Kitchen note <span class="h">Only the kitchen sees this: courier, “atas nama…”, when they’ll collect</span><input type="text" id="f-cnote" data-f="cNote" value="${esc(f.cNote)}" autocomplete="off" maxlength="500"></label>`;
    // 1. A customer is picked: show who, with a way to change.
    if (m) {
      const k = card(m);
      return `<section class="who who-picked" aria-label="Who it’s for"><small class="who-step">Who’s it for?</small>
        <div class="who-card"><span class="who-av" aria-hidden="true">${esc((m.name || '?').trim().charAt(0).toUpperCase())}</span><span class="who-t"><b>${esc(m.name || contactOf(m) || 'Customer')}</b><small>${esc([contactOf(m), m.address?.postcode].filter(Boolean).join(' · ') || 'No contact yet')}</small><small>Joy Card ${k.onCard} of ${need()}${k.ready ? ' · 🎁 reward ready' : ''}</small></span><button type="button" class="btn small ghost" data-act="cust-clear">Change</button></div>
        ${k.ready ? `<label class="check"><input type="checkbox" id="f-creward" data-f="cReward" ${f.cReward ? 'checked' : ''}><span><b>Use their Joy Card reward</b><br><small class="hint">${esc(cfg().reward?.label || 'a surprise')}. Taken off at pick-up.</small></span></label>` : ''}
      </section>${extras}`;
    }
    // 2. Someone new: their details, with a warning if they look like someone already on the list.
    if (f.cNew) {
      return `<section class="who who-newform" aria-label="New customer"><div class="who-step-row"><small class="who-step">New customer</small><button type="button" class="linkish" data-act="cust-search">← Search instead</button></div>
        <div class="grid2">
          <label class="f">Name<input type="text" id="f-cname" data-f="cName" value="${esc(f.cName)}" autocomplete="off" maxlength="80"></label>
          <label class="f">WhatsApp number<input type="tel" id="f-cphone" data-f="cPhone" value="${esc(f.cPhone)}" placeholder="+44 7…" autocomplete="off" maxlength="30" inputmode="tel"></label>
        </div>
        <label class="f">Instagram or Threads username <span class="h">If they didn’t give a WhatsApp number</span><input type="text" id="f-csocial" data-f="cSocial" value="${esc(f.cSocial)}" autocomplete="off" maxlength="60" placeholder="@handle"></label>
        <div id="cust-sugg">${suggestList()}</div>
        <label class="f">Email <span class="h">Optional. Lets them sign in later and see their card</span><input type="email" id="f-cemail" data-f="cEmail" value="${esc(f.cEmail)}" autocomplete="off" maxlength="120"></label>
        <div id="cust-match">${memberMatch()}</div>
      </section>${extras}`;
    }
    // 3. Search first: one box, results as you type, recent customers before you do.
    return `<section class="who" aria-label="Who it’s for"><label class="who-step" for="f-cfind">Who’s it for?</label>
      <div class="who-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><input type="search" id="f-cfind" data-f="cFind" value="${esc(f.cFind || '')}" placeholder="Name, number or @handle" autocomplete="off" enterkeyhint="search" aria-describedby="who-tip" aria-controls="who-list"></div>
      <p class="hint" id="who-tip">Search by any part of a name, number or handle. Pick them, or add someone new.</p>
      <div id="who-list" class="who-list" role="listbox" aria-label="Customers">${findList()}</div>
    </section>${extras}`;
  }


  function addrFields() {
    const f = S.form, ac = forCustomer() ? 'off' : '', p = postage();
    const fr = cartLines().some((l) => l.frozen), probs = checkoutProblems();
    return `<div class="grid2">
        <label class="f">Address<input type="text" id="f-a1" data-f="a1" value="${esc(f.a1)}" autocomplete="${ac || 'address-line1'}" maxlength="120" aria-describedby="err-f-a1">${ferr('f-a1', probs)}</label>
        <label class="f">Flat or building <span class="h">Optional</span><input type="text" id="f-a2" data-f="a2" value="${esc(f.a2)}" autocomplete="${ac || 'address-line2'}" maxlength="120"></label>
        <label class="f">Town or city<input type="text" id="f-acity" data-f="aCity" value="${esc(f.aCity)}" autocomplete="${ac || 'address-level2'}" maxlength="60" aria-describedby="err-f-acity">${ferr('f-acity', probs)}</label>
        <label class="f">Postcode<input type="text" id="f-apc" data-f="aPc" value="${esc(f.aPc)}" autocomplete="${ac || 'postal-code'}" maxlength="12" style="text-transform:uppercase" aria-describedby="err-f-apc">${ferr('f-apc', probs)}</label>
      </div>
      <div class="grid2">
        <label class="f">Phone for the courier <span class="h">Optional, if not your WhatsApp</span><input type="tel" id="f-aphone" data-f="aPhone" value="${esc(f.aPhone)}" autocomplete="${ac || 'tel'}" maxlength="30"></label>
        <label class="f">Safe place <span class="h">Optional</span><input type="text" id="f-asafe" data-f="aSafe" value="${esc(f.aSafe)}" placeholder="e.g. with the concierge" maxlength="120"></label>
      </div>
      <label class="f">Postage notes <span class="h">Optional: courier, delivery day, anything we should know</span><textarea id="f-anote" data-f="aNote" rows="2" maxlength="200" placeholder="e.g. Royal Mail Tracked only, please. Not Evri.">${esc(f.aNote || '')}</textarea></label>
      <fieldset class="box-pick"><legend>Box size</legend>
        ${[['normal', 'Normal', 'Most orders'], ['medium', 'Medium', 'A bigger order'], ['large', 'Large', 'A feast'], ['tbc', 'Not sure', 'We’ll choose and tell you']].map(([k, l, h]) => `<label class="bx ${boxSize() === k ? 'on' : ''}"><input type="radio" name="psize" id="f-psize-${k}" data-f="pSize" value="${k}" ${boxSize() === k ? 'checked' : ''}><b>${l}</b><span class="bx-p">${k === 'tbc' ? 'Price later' : money(p.sizes[k])}</span><small>${h}</small></label>`).join('')}
      </fieldset>
      <div class="post-extra" role="note">${boxSize() === 'tbc' ? '<b>Postage is extra.</b> We’ll pick the box and courier and message you the total before you pay.' : `<b>${money(p.sizes[boxSize()])} postage</b> for a ${boxSize()} box. If your order needs a bigger one, we’ll message you before changing it.`} ${esc(p.note || 'We post it in an insulated box.')}${fr ? ' Frozen dishes go in the freezer as soon as they land.' : ''}</div>`;
  }

  // ---------- checkout checks (customer order) ----------
  // What still stops a customer's order, worked out from S.form and the bag. The Place button lists it,
  // each field says its own problem next to it (once touched, or after a tap on Place), and placeOrder
  // refuses while anything is left. The database checks the same things again (price_order).
  const UK_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/;
  function phoneProblem(v) {
    const s = String(v || '').replace(/[\s\-().]/g, '');
    if (!s) return 'Add your WhatsApp number so we can confirm your order.';
    if (!/^\+?\d+$/.test(s)) return 'Digits only, please. A + at the start is fine.';
    if (/^(\+|00)/.test(s)) {
      const d = s.replace(/^(\+|00)/, '');
      if (d.startsWith('44')) return d.slice(2).replace(/^0/, '').length === 10 ? '' : 'A UK number has 10 digits after +44, like +44 7700 900123.';
      return d.length >= 8 && d.length <= 15 ? '' : 'That number looks short. Include the country code, like +62 812 3456 7890.';
    }
    if (s.startsWith('0')) return s.length === 11 ? '' : 'A UK number has 11 digits, like 07700 900123.';
    return 'Start with 07… or +44, or + and your country code.';
  }
  const fmtPostcode = (v) => String(v || '').toUpperCase().replace(/\s+/g, '').replace(/^(.+)(\d[A-Z]{2})$/, '$1 $2');
  function postcodeProblem(v) {
    const s = String(v || '').trim().toUpperCase().replace(/\s+/g, ' ');
    if (!s) return 'Add the postcode.';
    return UK_POSTCODE.test(s) ? '' : 'That doesn’t look like a UK postcode. It’s like SW1A 1AA.';
  }
  // [field id, message next to the field, short words for "Still needed: …"]
  function checkoutProblems() {
    if (forCustomer()) return [];
    const f = S.form, P = [], lines = cartLines();
    const gone = lines.filter((l) => l.off);
    if (gone.length) P.push(['soldout', `${listText(gone.map((l) => l.name))} ${gone.length > 1 ? 'have' : 'has'} sold out since you added ${gone.length > 1 ? 'them' : 'it'}. Take ${gone.length > 1 ? 'them' : 'it'} out of your bag to carry on.`, 'a sold-out dish out of your bag']);
    if (!String(f.name || '').trim()) P.push(['f-name', 'Add your name so we know whose bag it is.', 'your name']);
    const ph = phoneProblem(f.phone);
    if (ph) P.push(['f-phone', ph, String(f.phone || '').trim() ? 'a WhatsApp number that works' : 'your WhatsApp number']);
    if (shipping() === 'post') {
      const a = addrOf(f);
      if (!a.line1) P.push(['f-a1', 'Add the first line of the address.', 'the address']);
      if (!a.city) P.push(['f-acity', 'Add the town or city.', 'the town or city']);
      const pc = postcodeProblem(f.aPc);
      if (pc) P.push(['f-apc', pc, a.postcode ? 'a postcode that works' : 'the postcode']);
    } else if (!(cfg().pickups || []).some((x) => x.id === f.pickup)) P.push(['pickups', 'Choose where you’ll pick it up.', 'a pick-up point']);
    if (dietWarn() && !f.algOk) P.push(['f-algok', 'Please read the allergy note and tick to confirm.', 'the allergy tick']);
    return P;
  }
  const errShown = (id) => S.tried || !!(S.touched && S.touched[id]);
  // The message slot under a field. paintCheckout() fills it in place while people type.
  function ferr(id, probs) {
    const p = probs.find((x) => x[0] === id), on = !!p && errShown(id);
    return `<span class="ferr" id="err-${id}" data-err="${id}" ${on ? '' : 'hidden'}>${on ? esc(p[1]) : ''}</span>`;
  }
  const placeWhy = (probs) => (probs.length ? `Still needed: ${probs.map((p) => p[2]).join(', ')}.` : '');
  function whereText() {
    if (shipping() === 'post') { const a = addrOf(S.form); return a.postcode ? `Post to ${fmtPostcode(a.postcode)}` : 'Post · address below'; }
    const p = (cfg().pickups || []).find((x) => x.id === S.form.pickup);
    return p ? `Pick up · ${p.label}${p.when ? `, ${p.when}` : ''}` : 'Pick up · choose a point below';
  }
  function paintCheckout() {
    const box = document.getElementById('checkout');
    if (!box || forCustomer()) return;
    const probs = checkoutProblems();
    box.querySelectorAll('[data-err]').forEach((el) => {
      const id = el.dataset.err, p = probs.find((x) => x[0] === id), on = !!p && errShown(id);
      el.hidden = !on; el.textContent = on ? p[1] : '';
      const inp = document.getElementById(id);
      if (inp) { if (on) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid'); }
      el.closest('.f, .pickups-box, .alg-warn')?.classList.toggle('bad', on);
    });
    const why = document.getElementById('place-why'); if (why) why.textContent = placeWhy(probs);
    const w = document.getElementById('sum-where'); if (w) w.textContent = whereText();
  }
  // Show what's missing instead of sending: the first problem gets the focus.
  function showProblems(probs) {
    S.tried = true; S.orderErr = null; document.querySelector('#checkout .order-err')?.remove(); paintCheckout();
    const [id, msg] = probs[0];
    toast(msg);
    const el = document.getElementById(id === 'pickups' ? 'err-pickups' : id === 'soldout' ? 'err-soldout' : id);
    const target = id === 'pickups' ? document.querySelector('#checkout input[name=pickup]') : el;
    if (el) el.scrollIntoView({ block: 'center', behavior: REDUCED ? 'auto' : 'smooth' });
    if (target && target.focus) target.focus({ preventScroll: true });
  }

  function orderPage() {
    const c = cfg(), open = isOpen();
    if (S.lastOrder) return confirmation(S.lastOrder);
    const cats = [];
    for (const m of menu()) if (!cats.includes(m.category || 'Menu')) cats.push(m.category || 'Menu');
    const d = deal();
    const lines = cartLines(), t = totals(lines);
    const cc = card(S.me), probs = t.qty ? checkoutProblems() : [];
    return `
    <section class="poster hero">
      <div class="halal" aria-label="Halal">HALAL<br>FOOD</div>
      <div class="kick">Stirring Up Joy</div>
      <h2>${open ? 'Open<br>Pre-Order' : 'Pre-Order<br>Closed'}</h2>
      <div class="crave">Fancy some Indonesian?</div>
      <div class="batch">${esc(c.title || '')}</div>
      <div class="meta">
        ${c.closesAt ? `<span class="chip ${open ? 'hot' : ''}">${esc(closesText())}</span>` : ''}
        ${+d.off && +d.minItems ? `<span class="chip ok">${dealText()}</span>` : ''}
      </div>
    </section>
    <section class="menu-head">
      <span class="hb-c hb-c1"></span><span class="hb-c hb-c3"></span>
      <p class="hb-kick">${open ? 'Open pre-order' : 'Pre-order closed'}</p>
      <h2>Menu</h2>
      <p>${esc(c.title || '')}</p>
      <div class="meta">${c.closesAt ? `<span class="chip ${open ? 'hot' : ''}">${esc(closesText())}</span>` : ''}${+d.off && +d.minItems ? `<span class="chip ok">${dealText()}</span>` : ''}</div>
    </section>
    ${buddy(...joyTip(t), 'sec')}
    <div class="sec">${allergyNudge()}</div>
    <div class="order-layout">
    <nav class="catnav" aria-label="Menu sections">${cats.map((cat, i) => `<button class="c${i % 4}" data-act="jump" data-v="cat-${i}">${esc(cat)}<small>${menu().filter((m) => (m.category || 'Menu') === cat).length}</small></button>`).join('')}</nav>
    <div class="menu-col">
    ${cats.map((cat, i) => `
      <section class="sec cat" id="cat-${i}">
        <div class="sec-h"><h3>${esc(cat)}</h3></div>
        <div class="menu">
          ${menu().filter((m) => (m.category || 'Menu') === cat).map((m) => {
            const q = S.cart[m.id] || 0, off = !m.available || !open;
            const rr = S.summary[m.id];
            return `<article class="dish ${m.available ? '' : 'off'}">
              ${thumb(m)}
              <div style="min-width:0">
                <h4>${esc(m.name)} <span class="price">${money(m.price)}</span>${m.unit ? `<span class="unit">${esc(m.unit)}</span>` : ''}</h4>
                <p>${esc(m.desc || '')}</p>
                <p class="dish-tags"><span class="frz">${esc(m.prep || 'Fresh')}${m.freeze !== false ? ' or ❄ Frozen' : ''}</span>${m.note ? `<span class="dish-note">${esc(m.note)}</span>` : ''}</p>
                ${!m.available ? '<p><b>Sold out. It went quickly, sorry.</b></p>' : ''}
                ${rr && rr.n ? `<span class="stars">★ ${rr.avg.toFixed(1)} · ${rr.n} rating${rr.n > 1 ? 's' : ''}</span>` : ''}
                ${dishAllergen()}
              </div>
              ${q && m.freeze !== false ? (() => { const fz = frozenOf(m.id), fr = q - fz, fp = frozenPrice(m); return `<div class="frz-split" role="group" aria-label="${esc(m.name)}: how many ${esc(m.prep || 'fresh')} and how many frozen">
                <div class="fs-row"><span>${esc(m.prep || 'Fresh')}</span><button type="button" data-act="frzq" data-id="${esc(m.id)}" data-k="fresh" data-d="-1" ${fr ? '' : 'disabled'} aria-label="One less ${esc(m.prep || 'fresh')}">−</button><output>${fr}</output><button type="button" data-act="frzq" data-id="${esc(m.id)}" data-k="fresh" data-d="1" ${off || q >= 20 ? 'disabled' : ''} aria-label="One more ${esc(m.prep || 'fresh')}">+</button></div>
                <div class="fs-row frz-on"><span>❄ Frozen${fp !== +m.price ? ` <small>${money(fp)}</small>` : ''}</span><button type="button" data-act="frzq" data-id="${esc(m.id)}" data-k="frozen" data-d="-1" ${fz ? '' : 'disabled'} aria-label="One less frozen">−</button><output>${fz}</output><button type="button" data-act="frzq" data-id="${esc(m.id)}" data-k="frozen" data-d="1" ${off || q >= 20 ? 'disabled' : ''} aria-label="One more frozen">+</button></div>
              </div>`; })() : ''}
              <div class="step" role="group" aria-label="Quantity of ${esc(m.name)}">
                <button data-act="qty" data-id="${esc(m.id)}" data-d="-1" ${q ? '' : 'disabled'} aria-label="Remove one">−</button>
                <output class="${S.bumpId === m.id ? 'bump' : ''}">${q}</output>
                <button data-act="qty" data-id="${esc(m.id)}" data-d="1" ${off ? 'disabled' : ''} aria-label="Add one">+</button>
              </div>
            </article>`;
          }).join('')}
        </div>
      </section>`).join('')}
    </div>
    <aside class="sec checkout-col" id="checkout">
      <div class="sec-h"><h3>${forCustomer() ? 'Their order' : 'Your order'}</h3>${t.qty ? `<small>${t.qty} item${t.qty > 1 ? 's' : ''}</small>` : ''}</div>
      ${!t.qty && forCustomer() && S.kLast ? kDone() : !t.qty ? `${dealMeter(t)}<div class="empty"><b>Nothing in your bag yet</b>Tap + on a dish to add it. ${+d.off && +d.minItems ? `${dealText()}.` : ''}</div>` : !S.authUser ? signIn('Sign in to place your pre-order') : `
      <div class="panel" style="display:grid;gap:14px">
        ${dealMeter(t)}
        <div class="sum">
          ${lines.map((l) => `<div class="sum-line"><span>${l.qty}× ${esc(l.name)}${l.canFreeze ? ` <button type="button" class="frz-t" data-act="frz" data-id="${esc(l.id)}" data-f="${l.frozen ? 1 : 0}" data-q="${l.qty}" aria-pressed="${l.frozen}" title="Frozen or ${esc(menu().find((m) => m.id === l.id)?.prep || 'Fresh')}">${l.frozen ? '❄ Frozen' : esc(l.prep)}</button>` : l.prep !== 'Fresh' ? ` <span class="frz">${esc(l.prep)}</span>` : ''}${l.off ? ` <span class="so-tag">Sold out</span> <button type="button" class="linkish" data-act="cart-drop" data-id="${esc(l.id)}">Remove</button>` : ''}</span><span>${money(l.qty * l.price)}</span></div>`).join('')}
          ${ferr('soldout', probs)}
          ${lines.some((l) => l.canFreeze) ? '<div class="hint"><span>Want some fresh and some frozen? Use the Fresh and ❄ Frozen counts on the dish.</span></div>' : ''}
          ${t.discount ? `<div class="deal"><span>${esc(batchDealLabel())}</span><span>−${money(t.discount)}</span></div>` : ''}${+d.off && +d.minItems ? `<div class="hint"><span>Add ${dealLeft(t.qty)} more item${dealLeft(t.qty) > 1 ? 's' : ''} to get ${t.discount ? 'another ' : ''}${money(d.off)} off</span></div>` : ''}
          ${shipping() === 'post' ? (boxSize() === 'tbc' ? `<div class="post-tbc-line"><span>Postage</span><span>we’ll confirm</span></div>` : `<div><span>Postage (${boxSize()} box)</span><span>${money(t.post)}</span></div>`) : ''}
          <div class="sum-where"><span id="sum-where">${esc(whereText())}</span></div>
          <div class="tot"><span>${postTbcNow() ? 'Total before postage' : 'Total'}</span><span id="sum-tot">${money(t.total)}</span></div>
        </div>
        ${forCustomer() ? custFields() : `<div class="grid2">
          <label class="f">Your name<input type="text" id="f-name" data-f="name" value="${esc(S.form.name)}" autocomplete="name" maxlength="80" aria-describedby="err-f-name">${ferr('f-name', probs)}</label>
          <label class="f">WhatsApp number<input type="tel" id="f-phone" data-f="phone" value="${esc(S.form.phone)}" placeholder="07700 900123" autocomplete="tel" maxlength="30" aria-describedby="err-f-phone">${ferr('f-phone', probs)}</label>
        </div>`}
        <fieldset style="border:0;padding:0;margin:0;display:grid;gap:8px">
          <legend style="font-size:13px;font-weight:600;margin-bottom:6px">${postOn() ? 'Pick up or post?' : 'Pick-up point'}</legend>
          ${postOn() ? `<div class="seg mini" role="group" aria-label="Pick up or post"><button data-act="ship" data-v="pickup" aria-pressed="${shipping() === 'pickup'}">Pick up</button><button data-act="ship" data-v="post" aria-pressed="${shipping() === 'post'}">Post · postage extra</button></div>` : ''}
          ${shipping() === 'post' ? addrFields() : `<div class="pickups">
            ${(c.pickups || []).map((p) => `<label class="pick"><input type="radio" name="pickup" id="pk-${esc(p.id)}" data-f="pickup" value="${esc(p.id)}" ${S.form.pickup === p.id ? 'checked' : ''}><span><b>${esc(p.label)}</b><small>${esc(p.when || '')}</small></span></label>`).join('')}
          </div>${ferr('pickups', probs)}`}
        </fieldset>
        ${forCustomer() ? '' : allergyNudge()}
        ${!forCustomer() && dietWarn() ? `<div class="alg-warn" role="alert"><b>Please read</b><span>${dietHits().length ? `${esc(listText(dietHits()))} ${dietHits().length > 1 ? 'are' : 'is'} used in our kitchen and every dish may contain ${dietHits().length > 1 ? 'them' : 'it'}. We can’t promise any dish is free of ${dietHits().length > 1 ? 'them' : 'it'}.` : ''}${dietOther() ? ` We’ll check “${esc(dietOther())}” with the kitchen before confirming.` : ''}</span>
          <label class="check"><input type="checkbox" id="f-algok" data-f="algOk" ${S.form.algOk ? 'checked' : ''} aria-describedby="err-f-algok"><span>I understand. Please tell the kitchen.</span></label>${ferr('f-algok', probs)}</div>` : ''}
        <label class="f">Special requests <span class="h">Extra sambal, no chilli, a plea for more krupuk…</span><textarea id="f-note" data-f="note" maxlength="500">${esc(S.form.note)}</textarea></label>
        ${cc.ready && !forCustomer() ? `<label class="check"><input type="checkbox" id="f-reward" data-f="useReward" ${S.form.useReward ? 'checked' : ''}><span><b>Use my Joy Card reward</b><br><small class="hint">A surprise from the kitchen. We sort it when you pick up.</small></span></label>` : ''}
        ${S.orderErr && !forCustomer() ? `<div class="order-err" role="alert"><b>${esc(S.orderErr[0])}</b><span>${esc(S.orderErr[1])}</span></div>` : ''}
        ${forCustomer() ? `<div id="cust-to" class="cust-to" aria-live="polite">${custTo()}</div>` : ''}
        <div class="row" style="justify-content:space-between">
          <span class="hint">${forCustomer() ? 'Goes straight into Orders as new. Confirm payment there.' : !open ? 'This batch has closed, so ordering is off. Your bag stays here.' : 'You pay once we confirm on WhatsApp. No rush.'}</span>
          <button class="btn" data-act="place" ${!open || S.busy ? 'disabled' : ''}>${S.busy ? 'Sending…' : forCustomer() ? placeLabel(t) : 'Place pre-order · ' + money(t.total) + (postTbcNow() ? ' + postage' : '')}</button>
          ${forCustomer() || !open ? '' : `<p class="place-why" id="place-why" aria-live="polite">${esc(placeWhy(probs))}</p>`}
        </div>
      </div>`}
    </aside>
    </div>`;
  }
  function waText(o) {
    return `Hi Stirring Up Joy! Pre-order ${o.code}\n${o.lines.map((l) => `${l.qty}x ${l.name}`).join('\n')}\n${o.fulfilment === 'post' ? 'Post to: ' + addrText(o.address) : 'Pick-up: ' + o.pickup}\nTotal: ${money(o.total)}\nName: ${o.name}`;
  }
  const postTbc = (o) => o.fulfilment === 'post' && o.postSize === 'tbc';
  function payPanel(o) {
    if (o.status !== 'new') return '';
    if (postTbc(o) && !o.paidClaimedAt) return `<div class="pay wait"><div class="pay-h"><b>Hold on before paying</b></div><small class="hint">We’re picking the box and courier for your postage. We’ll message you the total (${money(o.total)} plus postage), then you can pay here.</small></div>`;
    const p = cfg().payment || {};
    if (o.paidClaimedAt) return `<div class="pay done"><b>Cheers! We’ll check it’s landed and confirm.</b><small>You told us you paid ${money(o.total)} · ${esc(fmtDate(o.paidClaimedAt))}</small></div>`;
    const row = (label, val) => `<div class="pay-row"><span>${label}</span><b>${esc(val)}</b><button type="button" class="copy-btn" data-act="copyval" data-v="${esc(val)}" aria-label="Copy ${label}">Copy</button></div>`;
    const bank = p.accountNumber ? `${p.accountName ? row('Name', p.accountName) : ''}${p.sortCode ? row('Sort code', p.sortCode) : ''}${row('Account', p.accountNumber)}${row('Reference', o.code)}` : '';
    const link = /^https:\/\//.test(p.link || '') ? `<a class="btn small ghost" href="${esc(p.link)}" target="_blank" rel="noopener">Pay with ${esc(p.linkLabel || 'payment link')}</a>` : '';
    if (!bank && !link) return `<div class="pay"><div class="pay-h"><b>Pay ${money(o.total)}</b></div><small class="hint">We’ll send payment details on WhatsApp.</small></div>`;
    return `<div class="pay">
      <div class="pay-h"><b>Pay ${money(o.total)}</b><small>${bank ? 'Bank transfer' : ''}</small></div>
      ${bank}${link}
      ${p.note ? `<p class="hint" style="margin:0">${esc(p.note)}</p>` : ''}
      <button class="btn" data-act="paid" data-id="${esc(o.id)}" ${S.busy ? 'disabled' : ''}>I’ve paid</button>
    </div>`;
  }
  // ---------- messages to customers (kitchen) ----------
  // One composer for every message: pick a template, edit the preview, then send it on WhatsApp (to their
  // number, or pick the chat yourself), Instagram or Threads (copied first: those apps can't take a message
  // from a link), or just copy it. Templates are editable in Menu & batch; empty means the default.
  const TPL = {
    invoice: ['Payment details', 'Halo {name}! Thanks for your pre-order {code}.\n{items}\n{discount}{postage}{adjust}Total {total}\n\n{pay}'],
    confirm: ['Confirmed', 'Halo {name}! Payment received, your order {code} is confirmed.\n{items}\n{where}\nTerima kasih!'],
    ready: ['Ready', 'Halo {name}! Your order {code} is ready for pick-up: {pickup}.\n{items}\nSee you soon!'],
    posted: ['Posted', 'Halo {name}! Your order {code} is on its way to {address}.\n{items}\nPop the frozen bits straight in the freezer. Selamat makan!'],
    thanks: ['Thanks', 'Terima kasih, {name}! Hope it hit the spot. There’s a new stamp on your Joy Card.'],
    custom: ['Custom', 'Halo {name}! '],
  };
  const tplText = (k) => String((cfg().templates || {})[k] || '').trim() || TPL[k][1];
  function fillTpl(t, o, c) {
    const first = String(o?.name || c?.name || '').trim();
    const items = (o?.lines || []).map((l) => `${l.qty}x ${l.name}${l.frozen ? ' (Frozen)' : ''}`).join('\n');
    const p = cfg().payment || {};
    const pay = p.accountNumber ? payLines(p, o?.code).map(([k, x]) => `${k}: ${x}`).join('\n') : /^https:\/\//.test(p.link || '') ? `Pay here: ${p.link}` : '';
    const post = o?.fulfilment === 'post';
    const showCode = !!p.showRef;   // Payment → Show the order code (off by default): {code} fills in nothing
    const v = { name: first, code: showCode ? o?.code || '' : '', items, order_items: items, total: o ? money(o.total) : '', discount: o?.discount ? `Batch deal -${money(o.discount)}\n` : '',
      postage: post ? `Postage ${o.postSize === 'tbc' ? 'to confirm' : o.postFee ? money(o.postFee) : 'free'}\n` : '', adjust: o?.adjust ? `${o.adjustReason || (o.adjust < 0 ? 'Discount' : 'Adjustment')} ${o.adjust < 0 ? '-' : '+'}${money(Math.abs(o.adjust))}\n` : '', pickup: post ? 'by post' : o?.pickup || '', pickup_location: o?.pickup || '',
      address: addrText(o?.address) || addrText(c?.address), where: post ? `Posting to ${addrText(o.address)}` : o ? `Pick-up: ${o.pickup}` : '',
      pay, date: o?.createdAt ? fmtDate(o.createdAt, { day: 'numeric', month: 'short' }) : '', special_request: orderNotes(o || {}).req };
    // An empty {code} leaves no gap: “your pre-order {code}.” reads “your pre-order.”
    const tt = showCode ? t : t.replace(/ ?\{code\}/g, '');
    return tt.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)).replace(/\n{3,}/g, '\n\n').trim();
  }
  const defaultTpl = (o) => (!o ? 'custom' : o.status === 'new' ? 'invoice' : o.status === 'confirmed' ? 'confirm' : o.status === 'ready' ? (o.fulfilment === 'post' ? 'posted' : 'ready') : o.status === 'collected' ? 'thanks' : 'custom');
  // What an invoice picture shows (share.js draws it): the order as on the printed invoice.
  // Bank details as people copy them: Name / Sort code / Account, plus the order code only when the kitchen asks for it.
  const payLines = (p, code) => p.accountNumber ? [['Name', p.accountName || ''], ['Sort code', p.sortCode || ''], ['Account', p.accountNumber], ...(p.showRef && code ? [['Reference', code]] : [])] : [];
  function invoiceData(o) {
    const p = cfg().payment || {}, paid = !!o.paidAt || ['confirmed', 'ready', 'collected'].includes(o.status), post = o.fulfilment === 'post';
    const totals = [['Subtotal', money(o.subtotal)]];
    if (o.discount) totals.push(['Batch deal', '−' + money(o.discount)]);
    if (post) totals.push([`Postage${o.postSize && !['custom', 'tbc'].includes(o.postSize) ? ` (${o.postSize})` : ''}`, o.postSize === 'tbc' ? 'to confirm' : o.postFee ? money(o.postFee) : 'Free']);
    if (o.adjust) totals.push([o.adjustReason || (o.adjust < 0 ? 'Discount' : 'Adjustment'), (o.adjust < 0 ? '−' : '+') + money(Math.abs(o.adjust))]);
    totals.push(['Total', money(o.total), true]);
    return { code: p.showRef ? o.code : '', name: o.name || '', phone: o.phone || '', date: fmtDate(o.createdAt, { day: 'numeric', month: 'short', year: 'numeric' }), batch: o.batchTitle || '', post,
      where1: post ? (o.address?.line1 || '') : String(o.pickup || '').split(' · ')[0], where2: post ? [o.address?.city, o.address?.postcode].filter(Boolean).join(' ') : String(o.pickup || '').split(' · ').slice(1).join(' · '),
      lines: (o.lines || []).map((l) => ({ name: l.name, qty: l.qty, frozen: !!l.frozen, price: money(l.price), amount: money(l.qty * l.price) })), totals, paid,
      pay: paid ? (o.paidAt ? `Paid ${money(o.paidAmount ?? o.total)} by ${PAY_METHODS[o.paidMethod] || 'payment'} on ${fmtDate(o.paidAt, { day: 'numeric', month: 'short' })}. Cheers!` : 'Paid. Cheers!')
        : p.accountNumber ? payLines(p, o.code).map(([k, x]) => `${k}: ${x}`) : 'Payment details are sent on WhatsApp.' };
  }
  // One composer for every message: template, editable preview, optional pictures (their Joy Card, the
  // invoice), then WhatsApp / Instagram / Threads / Copy. WhatsApp links can't carry pictures, so with
  // pictures the WhatsApp button uses the phone's share sheet (pick WhatsApp there), or on a computer saves
  // the pictures and opens WhatsApp with the message.
  function openMessage({ oid, cid, k }) {
    const o = oid ? findOrder(oid) : null;
    const c = o?.customer || (S.customers || []).find((x) => x.id === (cid || o?.cid)) || (S.kitchenCust && S.kitchenCust.id === cid ? S.kitchenCust : null);
    const phone = (o?.phone || c?.phone || '').replace(/[^\d]/g, ''), social = socialKey(c?.social || o?.social || '');
    const st = { k: k || defaultTpl(o), text: '', att: {}, making: '' }; st.text = fillTpl(tplText(st.k), o, c);
    const kinds = [...(o ? [['invoice', '🧾 Invoice']] : []), ...(c ? [['joy', '📎 Joy Card']] : [])];
    const files = () => Object.values(st.att).map((x) => x.file);
    const canShare = () => files().length && navigator.canShare && navigator.canShare({ files: files() });
    const el = document.createElement('div'); el.id = 'msgdlg'; el.className = 'just-open';
    const paint = () => {
      const n = files().length;
      el.innerHTML = `<div class="pin-card msg-card" role="dialog" aria-modal="true" aria-labelledby="mg-t">
        <h2 id="mg-t">Message ${esc((o?.name || c?.name || 'customer').split(' ')[0])}</h2>
        <p class="hint" style="margin:0">${esc([phone ? '+' + phone : 'No WhatsApp number', c?.social || o?.social].filter(Boolean).join(' · '))}</p>
        <div class="msg-tpls" role="group" aria-label="Template">${Object.entries(TPL).map(([key, [label]]) => `<button type="button" data-mg="tpl" data-v="${key}" aria-pressed="${st.k === key}">${label}</button>`).join('')}</div>
        <label class="f" style="width:100%;text-align:left">Message <span class="h">Edit before sending</span><textarea id="mg-text" rows="6">${esc(st.text)}</textarea></label>
        ${kinds.length ? `<div class="msg-att"><span class="hint">Attach a picture</span><div class="msg-tpls">${kinds.map(([kk, label]) => `<button type="button" data-mg="att" data-v="${kk}" aria-pressed="${!!st.att[kk]}" ${st.making ? 'disabled' : ''}>${st.making === kk ? 'Drawing…' : label}</button>`).join('')}</div>
          ${n ? `<div class="msg-pics">${Object.entries(st.att).map(([kk, x]) => `<figure><img src="${x.url}" alt="${kk === 'joy' ? 'Joy Card' : 'Invoice'}"><figcaption>${kk === 'joy' ? 'Joy Card' : 'Invoice'}</figcaption><button type="button" class="pic-x" data-mg="att" data-v="${kk}" aria-label="Remove the ${kk === 'joy' ? 'Joy Card' : 'invoice'}">✕ Remove</button></figure>`).join('')}</div>
          <small class="hint">${canShare() ? 'WhatsApp opens your share sheet: pick WhatsApp, then the chat. Picture and message go together.' : 'WhatsApp links can’t carry pictures: WhatsApp saves them and opens the chat; attach them there.'}</small>` : ''}</div>` : ''}
        <div class="msg-send">
          <button class="btn ok" data-mg="wa">${n ? `WhatsApp with ${n === 1 ? 'picture' : n + ' pictures'}` : phone ? 'WhatsApp' : 'WhatsApp (pick the chat)'}</button>
          ${social ? `<button class="btn ghost" data-mg="ig">Instagram DM</button><button class="btn ghost" data-mg="th">Threads</button>` : ''}
          <button class="btn ghost" data-mg="copy">Copy</button>
          ${n ? `<button class="btn ghost" data-mg="save">Save picture${n > 1 ? 's' : ''}</button>` : ''}
        </div>
        ${social ? '' : '<p class="hint" style="margin:0">Add their Instagram in Customers to DM them from here.</p>'}
        <button class="btn ghost" data-mg="close" style="width:100%">Close</button></div>`;
    };
    paint(); document.body.appendChild(el);
    setTimeout(() => el.querySelector('#mg-text')?.focus({ preventScroll: true }), 50);
    const copy = async (msg) => { const t = el.querySelector('#mg-text').value; try { await navigator.clipboard.writeText(t); toast(msg || 'Message copied.'); return true; } catch { el.querySelector('#mg-text').select(); toast('Selected. Copy it with a long-press.'); return false; } };
    const saveAll = () => Object.values(st.att).forEach((x, i) => setTimeout(() => { const a = document.createElement('a'); a.href = x.url; a.download = x.file.name; a.click(); }, i * 300));
    const draw = async (kk) => {
      const sd = kk === 'joy' ? (await shareData('joy', null, c)).data : invoiceData(o);
      const canvas = await SUJShare.card(kk, sd, await shareAssets()), blob = await new Promise((ok) => canvas.toBlob(ok, 'image/png'));
      const who = (firstName(o?.name || c?.name) || 'customer').toLowerCase();
      return { file: new File([blob], kk === 'joy' ? `joy-card-${who}.png` : `invoice-${o.code}.png`, { type: 'image/png' }), url: URL.createObjectURL(blob) };
    };
    const shut = () => { Object.values(st.att).forEach((x) => URL.revokeObjectURL(x.url)); el.remove(); };
    el.addEventListener('input', (e) => { if (e.target.id === 'mg-text') st.text = e.target.value; });
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-mg]');
      if (!b) { if (e.target === el) shut(); return; }
      const t = el.querySelector('#mg-text').value;
      if (b.dataset.mg === 'close') shut();
      else if (b.dataset.mg === 'att') {
        const kk = b.dataset.v;
        if (st.att[kk]) { URL.revokeObjectURL(st.att[kk].url); delete st.att[kk]; paint(); return; }
        st.making = kk; paint();
        try { st.att[kk] = await draw(kk); } catch (err) { console.error(err); toast('Couldn’t draw the picture. Try again.'); }
        st.making = ''; paint();
      }
      else if (b.dataset.mg === 'save') { saveAll(); toast('Saved.'); }
      else if (b.dataset.mg === 'tpl') { st.k = b.dataset.v; st.text = fillTpl(tplText(st.k), o, c); paint(); }
      else if (b.dataset.mg === 'wa') {
        if (!files().length) return void window.open(`https://wa.me/${phone}?text=${encodeURIComponent(t)}`, '_blank', 'noopener');
        if (canShare()) { try { await navigator.share({ files: files(), text: t }); } catch {} return; }
        saveAll(); window.open(`https://wa.me/${phone}?text=${encodeURIComponent(t)}`, '_blank', 'noopener'); toast('Pictures saved. Attach them in the WhatsApp chat.');
      }
      else if (b.dataset.mg === 'copy') copy();
      else if (b.dataset.mg === 'ig') { await copy('Copied. Paste it in the Instagram chat.'); window.open(`https://ig.me/m/${encodeURIComponent(social)}`, '_blank', 'noopener'); }
      else if (b.dataset.mg === 'th') { await copy('Copied. Paste it in Threads.'); window.open(`https://www.threads.net/@${encodeURIComponent(social)}`, '_blank', 'noopener'); }
    });
  }
  const readyText = (o) => `Hi ${o.name || ''}! Your Stirring Up Joy order ${o.code} is ready for pick-up: ${o.pickup}. See you soon!`;
  function confirmation(o) {
    const wa = (cfg().whatsapp || '').replace(/[^\d]/g, '');
    return `<section class="poster">
      <div class="kick">Pre-order received</div>
      <h2>Terima<br>kasih!</h2>
      <div class="batch">Your code is <span class="code">${esc(o.code)}</span></div>
      <div class="meta"><span class="chip">${esc(o.pickup)}</span><span class="chip">${money(o.total)}</span></div>
    </section>
    <section class="sec panel" style="display:grid;gap:12px">
      ${payPanel(o)}
      <p style="margin:0">We'll confirm on WhatsApp${cfg().whatsapp ? ` from <b>${esc(cfg().whatsapp)}</b>` : ''} once your payment arrives. Want to message us?</p>
      <div class="copybox" id="watext">${esc(waText(o))}</div>
      <div class="row">
        ${wa ? `<a class="btn small" href="https://wa.me/${wa}?text=${encodeURIComponent(waText(o))}" target="_blank" rel="noopener">Send on WhatsApp</a>` : ''}
        <button class="btn small ${wa ? 'ghost' : ''}" data-act="copy">Copy message</button>
        <button class="btn small ghost" data-act="again">Back to menu</button>
        <button class="btn small ghost" data-act="tab" data-v="mine">See my orders</button>
      </div>
      <button class="share-cta" data-act="share" data-k="order" data-id="${esc(o.id)}"><span aria-hidden="true">🍲</span><span><b>Tell a friend</b><small>Send a “Dinner’s sorted” card. Good food tastes better with company.</small></span></button>
      <p class="hint" style="margin:0">Every order you collect earns a stamp. Loyalty, rewarded in sambal.</p>
    </section>`;
  }

  function stampSvg() {
    return `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 20h28a14 9 0 0 1-28 0z" fill="currentColor"/><path d="M4 20h32M14 12c0-3 3-3 3-6M21 12c0-3 3-3 3-6" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M32 24l6-3" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`;
  }
  function joyCard() {
    const n = need();
    if (!S.authUser) return `
    <section class="joy" aria-label="Joy Card">
      <div class="t"><div><h3>Joy Card</h3><div class="who">Collect ${n} stamps, get a 🎁 surprise</div></div><div class="no">STIRRING UP JOY</div></div>
      <div class="stamps" style="--n:${Math.min(n, 8)}">${Array.from({ length: n }, (_, i) => i === n - 1 ? giftStamp('stamp', n) : `<div class="stamp">${i + 1}</div>`).join('')}</div>
    </section>
    <section class="sec">${signIn('Sign in to see your Joy Card')}</section>`;
    if (!S.meLoaded) return skeleton();
    const c = card(S.me);
    const no = 'JOY-' + S.uid.replace(/[^a-z0-9]/gi, '').slice(-6).toUpperCase();
    const orders = ordersOf(S.me);
    // The stamp moment plays once: on the first draw after new stamps arrive, never on later redraws or a reload.
    const pop = S.fresh && !S.freshShown ? S.fresh : 0;
    if (pop) { S.freshShown = true; store.set('suj.stamps.' + S.uid, String(c.stamps)); }
    return `
    <section class="joy" aria-label="Joy Card">
      <div class="t">
        <div><h3>Joy Card</h3><div class="who">${esc(S.me?.name || S.authUser.email || 'Your stamp card')}</div></div>
        <div class="no">STIRRING UP JOY<br>${esc(no)}</div>
      </div>
      <div class="stamps" style="--n:${Math.min(n, 8)}">
        ${Array.from({ length: n }, (_, i) => i < c.onCard ? `<div class="stamp on ${pop && i >= c.onCard - pop ? 'fresh' : ''}" title="Stamp ${i + 1}">${mascot('cheer')}</div>` : i === n - 1 ? giftStamp('stamp', n) : `<div class="stamp">${i + 1}</div>`).join('')}
      </div>
      <div class="foot"><span>${c.onCard} of ${n} stamps</span><span>${c.stamps} order${c.stamps === 1 ? '' : 's'} collected · ${c.redeemed} surprise${c.redeemed === 1 ? '' : 's'} used</span></div>
      ${c.ready ? `<div class="ready ${pop ? 'unlock' : ''}"><b>🎁 Surprise!</b> Your card is full. It’s yours on your next pre-order.</div>` : ''}
    </section>
    <section class="sec joy-next">${joyNext(c, n, orders)}</section>
    <section class="sec" id="orders">
      <div class="sec-h"><h3>My orders</h3>${orders.length ? `<small>${orders.length} in total</small>` : ''}</div>
      ${myOrders()}
    </section>
    <details class="sec panel how">
      <summary>How the Joy Card works</summary>
      <div>One collected pre-order, one stamp. It appears once we’ve handed your bag over.</div>
      <div>${n} stamps = a 🎁 surprise. We won’t say what; that’s rather the point.</div>
      <div>When your card is full, tick <b>Use my Joy Card reward</b> at checkout. We sort it out at pick-up, then your card starts again.</div>
      <div>Rate your food after pick-up. Be honest; we can take it (just about). You can change your rating later.</div>
    </details>
    ${accountPanel()}`;
  }

  // The obvious next step under the card: how many to go, what earns a stamp, and what to tap.
  function joyNext(c, n, orders) {
    const waiting = orders.filter((o) => OPEN_STATUSES.includes(o.status)), ready = waiting.filter((o) => o.status === 'ready').length;
    const asked = waiting.find((o) => o.useReward);
    const got = S.fresh ? `You earned <b>${S.fresh === 1 ? 'a new stamp' : S.fresh + ' new stamps'}</b>. ` : '';
    if (c.ready) {
      if (asked) return buddy('cheer', `${got}<b>🎁 Surprise</b> asked for on <b>${esc(asked.code)}</b>. We sort it out when you pick up.`);
      return buddy('cheer', `${got}<b>🎁 Surprise!</b> Your Joy Card is full. Tick <b>Use my Joy Card reward</b> when you check out your next pre-order.${isOpen() ? '' : ' Next batch, then. It keeps.'}`)
        + (isOpen() ? `<div class="joy-cta"><button class="btn" data-act="tab" data-v="order" data-reward="1">Use it on my next order</button></div>` : '');
    }
    const left = `<b>${stampsLeft(c, n)}</b> to your 🎁 surprise.`;
    const how = ready ? ` Your order${ready > 1 ? 's are' : ' is'} ready: collect ${ready > 1 ? 'them' : 'it'} and the stamp${ready > 1 ? 's' : ''} land${ready > 1 ? '' : 's'} here.`
      : waiting.length ? ` ${waiting.length} order${waiting.length > 1 ? 's' : ''} on the way: each one earns a stamp when you collect it.`
      : ' Every pre-order you collect earns one.';
    if (!c.stamps && !orders.length) return buddy('wow', `Your card’s empty. Very minimalist. Every pre-order you collect earns a stamp; ${n} get you a 🎁 surprise.`)
      + (isOpen() ? `<div class="joy-cta"><button class="btn" data-act="tab" data-v="order">Order this batch</button></div>` : '');
    return buddy(got ? 'cheer' : c.onCard ? 'happy' : 'wow', got + left + how)
      + (isOpen() && !waiting.length ? `<div class="joy-cta"><button class="btn ghost" data-act="tab" data-v="order">Order this batch</button></div>` : '');
  }
  function myOrders() {
    if (!S.authUser) return signIn('Sign in to see your orders');
    if (!S.meLoaded) return skeleton();
    const orders = ordersOf(S.me);
    if (!orders.length) return `<div class="empty"><b>No orders yet</b>Your pre-orders show up here. Bit quiet for now.<br><br><button class="btn small" data-act="tab" data-v="order">Order now</button></div>`;
    const ratings = S.me?.ratings || {};
    const active = orders.filter((o) => OPEN_STATUSES.includes(o.status));
    const past = orders.filter((o) => !OPEN_STATUSES.includes(o.status));
    const toRate = past.filter((o) => o.status === 'collected' && !ratings[o.id]).length;
    const seg = S.seg || (active.length ? 'active' : 'past');
    const shown = seg === 'active' ? active : past;
    return `<div class="seg" role="group" aria-label="Show orders"><button data-act="seg" data-v="active" aria-pressed="${seg === 'active'}">Active<small>${active.length}</small></button><button data-act="seg" data-v="past" aria-pressed="${seg === 'past'}">Past<small>${past.length}</small></button></div>
    ${seg === 'past' && toRate ? buddy('wow', `You have <b>${toRate} order${toRate > 1 ? 's' : ''}</b> to rate. Your stars tell us what to cook next!`) : ''}
    ${seg === 'active' && !active.length ? buddy('sleepy', `No active orders. <button class="linkish" data-act="tab" data-v="order">See this batch’s menu</button>`) : ''}
    <div class="list" style="margin-top:12px">${shown.map((o) => {
      const r = ratings[o.id], draft = S.rate[o.id];
      return `<article class="order">
        <div class="h"><span class="code">${esc(o.code)}</span><span class="pill ${esc(o.status)}">${STATUS[o.status] || esc(o.status)}</span></div>
        ${timeline(o)}
        <div class="lines">${(o.lines || []).map((l) => `<b>${l.qty}×</b> ${esc(l.name)}`).join(' · ')}</div>
        <dl class="ometa"><div><dt>Pick-up</dt><dd>${esc(o.pickup)}</dd></div><div><dt>Total</dt><dd>${money(o.total)}${o.useReward ? ' · 🎁 Surprise requested' : ''}</dd></div></dl>
        ${payPanel(o)}
        ${o.status === 'new' ? `<div><button class="btn small ghost" data-act="cancel" data-id="${esc(o.id)}" ${S.busy ? 'disabled' : ''}>Cancel order</button></div>` : ''}
        ${o.status !== 'cancelled' ? `<div><button class="btn small ghost" data-act="invoice-open" data-o="${esc(o.id)}">Invoice</button></div>` : ''}
        ${o.status === 'collected' || o.status === 'cancelled' ? `<div><button class="btn small" data-act="reorder" data-id="${esc(o.id)}">Order this again</button></div>` : ''}
        ${o.status === 'collected' && r && !draft?.edit ? `<div class="rated"><span class="rated-ok">✓ Rating saved</span><span class="hint">You rated this <span class="stars" aria-label="${r.stars || 0} stars">${'★'.repeat(r.stars || 0)}</span>${r.comment ? ` · “${esc(r.comment)}”` : ''}</span></div>
          <div class="row"><button class="btn small ghost" data-act="rate-edit" data-id="${esc(o.id)}">Change rating</button>${(r.stars || 0) >= 4 ? `<button class="btn small ghost" data-act="share" data-k="review" data-id="${esc(o.id)}">Share your review</button>` : ''}</div>` : ''}
        ${['new', 'confirmed', 'ready'].includes(o.status) ? `<div><button class="btn small ghost" data-act="share" data-k="order" data-id="${esc(o.id)}">Tell a friend</button></div>` : ''}
        ${o.status === 'collected' && (!r || draft?.edit) ? rateForm(o, draft, r) : ''}
      </article>`;
    }).join('')}</div>`;
  }
  function stars(name, val, id) {
    return `<span class="rate" role="radiogroup" aria-label="${esc(name)}">${[1, 2, 3, 4, 5].map((n) => `<button type="button" role="radio" aria-checked="${val === n}" aria-label="${n} star${n > 1 ? 's' : ''}" class="${val >= n ? 'on' : ''}" data-act="star" data-o="${esc(id.o)}" data-k="${esc(id.k)}" data-n="${n}">★</button>`).join('')}</span>`;
  }
  // Star taps repaint in place: the stars of that row, the Send button and the save bar.
  function paintRate(oid) {
    const d = S.rate[oid]; if (!d) return;
    document.querySelectorAll(`#main [data-act="star"][data-o="${CSS.escape(oid)}"]`).forEach((el) => {
      const v = el.dataset.k === '_' ? d.stars : d.dishes[el.dataset.k] || 0, n = +el.dataset.n;
      el.classList.toggle('on', v >= n); el.setAttribute('aria-checked', String(v === n));
    });
    const send = document.querySelector(`#main [data-act="rate"][data-id="${CSS.escape(oid)}"]`);
    if (send) send.disabled = S.busy || !d.stars || (d.edit && !rateChanged(oid, d));
    paintDirty();
  }
  function rateForm(o, d, saved) {
    d = d || { stars: 0, dishes: {}, comment: '' };
    const canSend = d.stars && (!saved || rateChanged(o.id, d));
    return `<div class="panel rate-form" style="display:grid;gap:10px;background:var(--paper)">
      <b>${saved ? 'Change your rating' : 'Go on, then: how was it?'}</b>
      <div class="row" style="justify-content:space-between"><span>Overall</span>${stars('Overall', d.stars, { o: o.id, k: '_' })}</div>
      ${(o.lines || []).map((l) => `<div class="row" style="justify-content:space-between"><span>${esc(l.name)}</span>${stars(l.name, d.dishes[l.id] || 0, { o: o.id, k: l.id })}</div>`).join('')}
      <label class="f">Anything we should cook next, or do better?<textarea id="rc-${esc(o.id)}" data-rc="${esc(o.id)}" maxlength="1000">${esc(d.comment)}</textarea></label>
      <div class="row"><button class="btn small" data-act="rate" data-id="${esc(o.id)}" ${!canSend || S.busy ? 'disabled' : ''}>${saved ? 'Save changes' : 'Send rating'}</button>${saved ? `<button class="btn small ghost" data-act="rate-cancel" data-id="${esc(o.id)}">Keep my old rating</button>` : ''}</div>
    </div>`;
  }

  function tasteOfHome() {
    const list = cfg().wishlist || [];
    const hero = `<section class="poster" style="text-align:left">
      <div class="kick">Kangen masakan rumah? Or just curious?</div>
      <h2 style="font-size:clamp(34px,9vw,52px)">What should we cook next?</h2>
      <p class="lede" style="margin-top:8px">Missing a taste of home, or still thinking about that thing you had in Bali? Pick up to 5 dishes. The most wanted go into the next pre-order.</p>
      <p class="hint" style="margin:6px 0 0">It’s a democracy, but the ballots are edible.</p>
    </section>`;
    if (!S.authUser) return hero + `<section class="sec"><div class="wishes">${list.map((d) => `<span class="wish">${esc(d)}</span>`).join('')}</div></section><section class="sec">${signIn('Sign in to vote')}</section>`;
    if (!S.meLoaded) return hero + skeleton();
    const w = S.wish || (S.wish = S.wishSaved || { wishes: Object.assign({}, S.me?.wishes || {}), other: S.me?.wishOther || '', hometown: S.me?.hometown || '', area: S.me?.area || '' });
    S.wishSaved = null;
    const picked = Object.values(w.wishes).filter(Boolean).length;
    return hero + `
    <section class="sec">
      <div class="sec-h"><h3>Dishes</h3><small id="w-count">${picked}/5 picked</small></div>
      ${list.length ? `<div class="wishes">${list.map((d) => `<button class="wish" data-act="wish" data-v="${esc(d)}" aria-pressed="${!!w.wishes[d]}">${esc(d)}</button>`).join('')}</div>` : '<div class="empty"><b>Nothing on the ballot yet</b>The kitchen’s still arguing about it. Tell us yours under Something else.</div>'}
    </section>
    <section class="sec panel" style="display:grid;gap:12px">
      <label class="f">Something else? <span class="h">e.g. Soto Banjar, Coto Makassar</span><input type="text" id="w-other" data-w="other" value="${esc(w.other)}" maxlength="200"></label>
      <div class="grid2">
        <label class="f">Your connection to Indonesian food<select id="w-home" data-w="hometown"><option value="">Choose…</option>${PROVINCES.map((p) => `<option ${w.hometown === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></label>
        <label class="f">Which bit of London are you in?<select id="w-area" data-w="area"><option value="">Choose…</option>${AREAS.map((p) => `<option ${w.area === p ? 'selected' : ''}>${p}</option>`).join('')}</select></label>
      </div>
      <div class="row" style="justify-content:space-between"><span class="hint">Only our kitchen sees your answers. We’re discreet like that.</span><span class="row"><span id="w-state" class="w-state" role="status">${wishState()}</span><button class="btn" data-act="save-wish" ${S.busy || !wishDiff() ? 'disabled' : ''}>Save my picks</button></span></div>
    </section>`;
  }

  // ===== admin =====
  function kitchen() {
    if (!S.custLoaded || !S.configLoaded) return skeleton();
    if (S.ktab === 'cook') return cookList();
    if (S.ktab === 'insights' || S.ktab === 'maheera') {
      const v = S.ktab;
      const seg = `<div class="seg mh-seg" role="tablist" aria-label="Maheera or insights"><button role="tab" data-act="ktab-sub" data-v="maheera" aria-selected="${v === 'maheera'}">${KICONS.maheera}Maheera</button><button role="tab" data-act="ktab-sub" data-v="insights" aria-selected="${v === 'insights'}">${KICONS.insights}Insights</button></div>`;
      return seg + (v === 'insights' ? insights() : maheera());
    }
    if (S.ktab === 'members') return members();
    if (S.ktab === 'menu') return menuEditor();
    if (S.ktab === 'orders') return kOrders();
    return recap();
  }
  function allOrders() {
    const out = [];
    for (const c of [...S.customers, ...(S.kitchenCust ? [S.kitchenCust] : [])]) for (const o of ordersOf(c)) out.push({ ...o, cid: c.id, name: o.name || c.name, phone: c.phone, social: c.social, customer: c });
    return out.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }
  function batchOrders() {
    const all = allOrders();
    if (S.batchFilter === 'all') return all;
    const b = S.batchFilter === 'current' ? cfg().batchId : S.batchFilter;
    return all.filter((o) => o.batch === b);
  }
  function batchSelect() {
    const seen = new Map();
    for (const o of allOrders()) if (o.batch && !seen.has(o.batch)) seen.set(o.batch, o.batchTitle || o.batch);
    return `<label class="f" style="max-width:320px">Batch<select id="k-batch" data-act-change="batch"><option value="current" ${S.batchFilter === 'current' ? 'selected' : ''}>Current: ${esc(cfg().title || cfg().batchId || '')}</option>${[...seen].filter(([id]) => id !== cfg().batchId).map(([id, t]) => `<option value="${esc(id)}" ${S.batchFilter === id ? 'selected' : ''}>${esc(t)}</option>`).join('')}<option value="all" ${S.batchFilter === 'all' ? 'selected' : ''}>All batches</option></select></label>`;
  }
  const londonDay = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
  function recapText(os) {
    const live = os.filter((o) => o.status !== 'cancelled');
    const sum = (a) => a.reduce((x, o) => x + (+o.total || 0), 0);
    const count = (st) => os.filter((o) => o.status === st).length;
    const dish = new Map(); for (const o of live) for (const l of o.lines || []) dish.set(l.name, (dish.get(l.name) || 0) + l.qty);
    const pick = new Map(); for (const o of live) { const k = String(o.pickup || '').split(' · ')[0]; pick.set(k, (pick.get(k) || 0) + 1); }
    return [`Stirring Up Joy recap · ${S.batchFilter === 'all' ? 'All batches' : (cfg().title || '')}`,
      `Orders: ${live.length} · Revenue: ${money(sum(live))}`,
      `Paid: ${money(sum(live.filter((o) => o.status !== 'new')))} · Waiting for payment: ${money(sum(live.filter((o) => o.status === 'new')))}`,
      `New ${count('new')} · Confirmed ${count('confirmed')} · Ready ${count('ready')} · Collected ${count('collected')}${count('cancelled') ? ` · Cancelled ${count('cancelled')}` : ''}`,
      `Top dishes: ${[...dish].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n, q]) => `${n} ${q}`).join(', ') || '-'}`,
      `Pick-up: ${[...pick].map(([n, q]) => `${n} ${q}`).join(' · ') || '-'}`].join('\n');
  }
  function reelCard() {
    return `<button class="reel-card" data-act="reel-open"><span class="rcd-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M10.5 9.5v5l4-2.5z" fill="currentColor"/></svg></span><span><b>Make an Instagram reel</b><small>A 36 s London-flavoured video of this batch, with music. Ready to post.</small></span></button>`;
  }
  // What the kitchen should do next for this batch, worked out from the orders: who to chase for payment, bags still
  // to pack, packed bags to mark ready, ready bags to hand over. Each one opens the page where it gets done.
  // On the Cook list (the kitchen's home page) the packing steps jump down to the bags instead of opening a page.
  function nextSteps(os, onCook) {
    const live = os.filter((o) => o.status !== 'cancelled'), open = live.filter((o) => o.status === 'new' || o.status === 'confirmed');
    const unpaid = live.filter((o) => o.status === 'new'), claimed = unpaid.filter((o) => o.paidClaimedAt).length;
    const toPack = open.filter((o) => !isPacked(o)), algPack = toPack.filter((o) => orderNotes(o).alg).length;
    const toReady = live.filter((o) => o.status === 'confirmed' && isPacked(o)).length, toHand = live.filter((o) => o.status === 'ready').length;
    const s = (n, one, many) => (n === 1 ? one : many);
    const steps = [
      claimed && ['pay', 'kstatus', 'new', claimed, s(claimed, 'says they’ve paid', 'say they’ve paid'), 'Check the bank, then record it'],
      unpaid.length - claimed && ['unpaid', 'kstatus', 'new', unpaid.length - claimed, 'not paid yet', 'A friendly WhatsApp nudge'],
      toPack.length && ['pack', onCook ? '#bag-' + [...toPack].sort((a, b) => !!orderNotes(b).alg - !!orderNotes(a).alg)[0].id : 'cook-go', '', toPack.length, s(toPack.length, 'bag to pack', 'bags to pack'), algPack ? `${algPack} with allergies` : onCook ? 'Tick each one below' : 'Tick them on the Cook list'],
      toReady && ['ready', onCook ? '#cook-bags' : 'cook-go', '', toReady, s(toReady, 'packed bag to mark ready', 'packed bags to mark ready'), onCook ? 'Mark them ready below' : 'On the Cook list'],
      toHand && ['hand', 'kstatus', 'ready', toHand, 'ready to hand over', 'Message them, then mark collected'],
    ].filter(Boolean);
    if (!live.length) return '';
    return `<section class="sec rc-next" aria-labelledby="rc-next-h"><div class="sec-h"><h3 id="rc-next-h">Next up</h3><small>${S.batchFilter === 'all' ? 'all batches' : 'this batch'}</small></div>
      ${steps.length ? `<div class="rc-steps">${steps.map(([k, act, v, n, label, hint]) => { const inner = `<b data-count="${n}">${n}</b><span>${label}</span><small>${esc(hint)}</small>`, cls = `rc-step rs-${k} ${k === 'pack' && algPack ? 'has-alg' : ''}`; return act[0] === '#' ? `<a class="${cls}" href="${esc(act)}">${inner}</a>` : `<button class="${cls}" data-act="${act}" ${v ? `data-v="${v}"` : ''}>${inner}</button>`; }).join('')}</div>`
        : `<div class="rc-clear">${mascot('happy', 44)}<span><b>All caught up.</b> Everything’s paid, packed and out of the door. Put the kettle on.</span></div>`}
    </section>`;
  }
  function recap() {
    const os = batchOrders(), live = os.filter((o) => o.status !== 'cancelled');
    const sum = (a) => a.reduce((x, o) => x + (+o.total || 0), 0);
    const items = live.reduce((x, o) => x + (o.lines || []).reduce((y, l) => y + l.qty, 0), 0);
    const today = londonDay(Date.now());
    const todays = live.filter((o) => londonDay(o.createdAt) === today);
    const paid = live.filter((o) => o.status !== 'new'), waiting = live.filter((o) => o.status === 'new');
    const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(Date.now() - (13 - i) * 864e5); const key = londonDay(d); const dayOrders = live.filter((o) => londonDay(o.createdAt) === key); return { key, d, n: dayOrders.length, rev: sum(dayOrders) }; });
    const max = Math.max(1, ...days.map((d) => d.n));
    const W = 320, H = 110, bw = W / days.length;
    const chart = `<svg viewBox="0 0 ${W} ${H + 18}" class="rc-chart" role="img" aria-label="Orders per day, last 14 days">
      <line x1="0" x2="${W}" y1="${H}" y2="${H}" stroke="var(--line)"/>
      ${days.map((d, i) => { const h = Math.round((d.n / max) * (H - 16)); return `<rect x="${i * bw + 3}" y="${H - h}" width="${bw - 6}" height="${Math.max(h, d.n ? 2 : 0)}" rx="3" fill="${d.key === today ? 'var(--sambal)' : 'var(--kunyit)'}"><title>${d.d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: ${d.n} orders, ${money(d.rev)}</title></rect>${d.n ? `<text x="${i * bw + bw / 2}" y="${H - h - 4}" text-anchor="middle" font-size="9" fill="var(--muted)">${d.n}</text>` : ''}`; }).join('')}
      <text x="0" y="${H + 14}" font-size="10" fill="var(--muted)">${days[0].d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</text>
      <text x="${W}" y="${H + 14}" font-size="10" fill="var(--muted)" text-anchor="end">Today</text>
    </svg>`;
    const st = (k) => os.filter((o) => o.status === k).length;
    const dish = new Map(); for (const o of live) for (const l of o.lines || []) dish.set(l.name, (dish.get(l.name) || 0) + l.qty);
    const pick = new Map(); for (const o of live) { const k = String(o.pickup || '').split(' · ')[0]; const e = pick.get(k) || [0, 0]; e[0]++; e[1] += +o.total || 0; pick.set(k, e); }
    return `<div class="row" style="justify-content:space-between;align-items:flex-end;margin-bottom:12px">${batchSelect()}<span class="hint">${esc(closesText())}</span></div>${nextSteps(os)}${reelCard()}<button class="btn small ghost" style="margin:-4px 0 14px" data-act="share" data-k="menu">Share this batch as a picture</button>
    <section class="rc-hero">
      <small>Revenue${S.batchFilter === 'all' ? ', all batches' : ', this batch'}</small>
      <b data-count="${sum(live)}" data-money="1">${money(sum(live))}</b>
      <div class="rc-split"><span><i class="dotc ok"></i>Paid ${money(sum(paid))}</span><span><i class="dotc wait"></i>Waiting ${money(sum(waiting))}</span></div>
      <div class="rc-bar" aria-hidden="true"><span style="width:${live.length ? (sum(paid) / Math.max(sum(live), 0.01)) * 100 : 0}%"></span></div>
    </section>
    <div class="rc-tiles">
      <div class="tile"><small>Orders</small><b data-count="${live.length}">${live.length}</b><span>${items} portions</span></div>
      <div class="tile"><small>Today</small><b>${todays.length}</b><span>${money(sum(todays))}</span></div>
      <div class="tile"><small>Avg order</small><b>${money(live.length ? sum(live) / live.length : 0)}</b><span>per order</span></div>
    </div>
    <section class="sec"><div class="sec-h"><h3>Order status</h3><small>tap to open</small></div>
      <div class="rc-status">${[['new', 'New', 'Confirm payment'], ['confirmed', 'Confirmed', 'To cook'], ['ready', 'Ready', 'To hand over'], ['collected', 'Collected', 'Done']].map(([k, l, h]) => `<button class="st-${k}" data-act="kstatus" data-v="${k}"><b data-count="${st(k)}">${st(k)}</b><span>${l}</span><small>${h}</small></button>`).join('')}</div>
    </section>
    <section class="sec panel"><div class="sec-h"><h3>Orders per day</h3><small>last 14 days</small></div>${chart}</section>
    <section class="sec cols">
      <div class="panel"><div class="sec-h"><h3>Top dishes</h3><small>portions</small></div>${bars([...dish].sort((a, b) => b[1] - a[1]).slice(0, 6))}</div>
      <div class="panel"><div class="sec-h"><h3>Pick-up points</h3><small>orders · £</small></div>${bars([...pick].sort((a, b) => b[1][0] - a[1][0]).map(([n, [c, r]]) => [n, c, r]), 'g', (v, r) => `${v} · ${money(r)}`)}</div>
    </section>
    <section class="sec panel" style="display:grid;gap:10px"><div class="sec-h" style="margin:0"><h3>Share recap</h3></div>
      <div class="copybox" id="recaptext">${esc(recapText(os))}</div>
      <div class="row"><button class="btn small" data-act="copy-recap">Copy recap</button><span class="hint">Paste it into WhatsApp.</span></div>
    </section>`;
  }
  function kOrders() {
    const all = batchOrders(), keep = S.kKeep || [], q = S.kQ || '';
    // A card that just changed status stays where it is until the filter changes, so the list never jumps under a thumb.
    const os = S.kStatus ? all.filter((o) => o.status === S.kStatus || keep.includes(o.id)) : all;
    const unpaid = all.filter((o) => o.status === 'new' && !o.paidAt), owed = unpaid.reduce((x, o) => x + (+o.total || 0), 0), says = unpaid.filter((o) => o.paidClaimedAt).length;
    const shown = os.filter((o) => orderHit(o, q)).length;
    const tbc = all.filter((o) => postTbc(o) && o.status !== 'cancelled');
    return `<div class="row" style="justify-content:space-between;align-items:flex-end;margin-bottom:12px">${batchSelect()}<span class="row" style="gap:10px"><span class="hint">${esc(closesText())}</span><button class="btn small ghost" data-act="orders-export" ${all.length ? '' : 'disabled'}>Export to Excel</button><button class="btn small ghost" data-act="orders-backup" ${S.busy ? 'disabled' : ''} title="Every order, all batches, in one file">Backup</button><label class="btn small ghost ${S.busy ? 'disabled' : ''}" title="Puts back orders from a backup that are missing here">Restore<input class="sr" type="file" accept=".json,application/json" id="orders-restore" ${S.busy ? 'disabled' : ''}></label></span></div>
    <label class="f k-search">Find an order<input type="text" id="k-q" data-kq="1" role="searchbox" value="${esc(q)}" placeholder="Name, code or phone" autocomplete="off" enterkeyhint="search"></label>
    <p class="hint k-qinfo" id="k-qinfo" aria-live="polite">${orderHitText(q, shown)}</p>
    ${tbc.length ? `<div class="k-tbc-bar" role="status"><b>${tbc.length} posted order${tbc.length > 1 ? 's need' : ' needs'} postage set</b><span>Pick a box or amount before sending payment details:</span><span class="k-tbc-codes">${tbc.map((o) => `<button type="button" class="linkish" data-act="k-jump" data-o="${esc(o.id)}">${esc(o.code)} · ${esc(firstName(o.name))}</button>`).join('')}</span></div>` : ''}
    ${unpaid.length ? `<button class="k-unpaid-bar" data-act="kfilter" data-v="new"><b>${unpaid.length} unpaid · ${money(owed)} to come in</b><span>${says ? `${says} say${says > 1 ? '' : 's'} they’ve paid. Check the bank, then record it.` : 'Record each payment when it lands.'}</span></button>` : ''}
    <div class="chips" role="group" aria-label="Filter by status">${[['', 'All'], ['new', 'New'], ['confirmed', 'Confirmed'], ['ready', 'Ready'], ['collected', 'Collected'], ['cancelled', 'Cancelled']].map(([k, l]) => `<button data-act="kfilter" data-v="${k}" aria-pressed="${S.kStatus === k}">${l}<small>${k ? all.filter((o) => o.status === k).length : all.length}</small></button>`).join('')}</div>
    <section class="sec"><div class="list">
      ${!os.length ? S.kStatus ? `<div class="empty"><b>No ${STATUS[S.kStatus].toLowerCase()} orders</b>Pick another status above.</div>` : `<div class="empty"><b>No orders in this batch yet</b>Share the link on Instagram and WhatsApp, then put the kettle on. New pre-orders land here.</div>` : os.map((o) => {
        const cc = card(o.customer);
        const wa = (o.phone || '').replace(/[^\d]/g, '');
        const isUnpaid = o.status === 'new' && !o.paidAt, alg = orderNotes(o).alg;
        const back = { confirmed: 'new', ready: 'confirmed', collected: 'ready', cancelled: 'new' }[o.status];
        return `<article class="order${isUnpaid ? ' k-unpaid' : ''}${alg ? ' k-alg' : ''}${orderHit(o, q) ? '' : ' k-hide'}" data-oid="${esc(o.id)}" data-find="${esc(orderKey(o))}">
          <div class="h"><span><span class="code">${esc(o.code)}</span> · <b>${esc(o.name)}</b> ${wa ? `<a class="hint" href="https://wa.me/${wa}" target="_blank" rel="noopener">${esc(o.phone)}</a>` : ''}</span><span class="k-tags">${alg ? `<span class="k-tag alg">${ALG_ICON}Allergies</span>` : ''}${postTbc(o) && o.status !== 'cancelled' ? '<span class="k-tag tbc">Postage to set</span>' : ''}${isUnpaid ? `<span class="k-tag unpaid">${o.paidClaimedAt ? 'Says paid' : 'Unpaid'}</span>` : ''}<span class="pill ${esc(o.status)}">${STATUS[o.status] || esc(o.status)}</span></span></div>
          <div class="lines">${(o.lines || []).map((l) => `<b>${l.qty}×</b> ${esc(l.name)}${l.prep && l.prep !== 'Fresh' ? ` <span class="frz">${l.frozen ? '❄ ' : ''}${esc(l.prep)}</span>` : ''}`).join(' · ')}</div>
          ${o.fulfilment === 'post' ? postBlock(o) : ''}
          ${kitchenNote(o)}
          <div class="row hint"><span>${esc(o.pickup)}</span><span>·</span><b style="color:var(--ink)">${money(o.total)}</b>${o.discount ? `<span>(${money(o.discount)} deal)</span>` : ''}${o.fulfilment === 'post' ? `<span>${postTbc(o) ? '+ postage, to confirm' : `(incl. ${o.postFee ? money(o.postFee) : 'free'} postage)`}</span>` : ''}${o.adjust ? `<span class="adj">${o.adjust < 0 ? '−' : '+'}${money(Math.abs(o.adjust))} ${esc(o.adjustReason || (o.adjust < 0 ? 'discount' : 'adjustment'))}</span>` : ''}<span>·</span><span>${fmtDate(o.createdAt)}</span></div>
          ${o.note ? `<div class="quote ${/^ALLERGIES:/.test(o.note) ? 'alg-quote' : ''}">${/^ALLERGIES:/.test(o.note) ? ALG_ICON : ''}${esc(o.note)}</div>` : ''}
          ${o.paidAt ? `<div class="paid-claim"><b>Paid ${money(o.paidAmount ?? o.total)}</b> · ${PAY_METHODS[o.paidMethod] || 'payment'} · ${esc(fmtDate(o.paidAt))}${o.paidAmount != null && Math.abs(o.paidAmount - o.total) >= 0.01 ? ` · <b class="k-diff">${o.paidAmount < o.total ? `${money(o.total - o.paidAmount)} short` : `${money(o.paidAmount - o.total)} over`}</b>` : ''}</div>` : ''}
          ${o.status === 'new' && o.paidClaimedAt ? `<div class="paid-claim"><b>Customer says paid</b> · ${esc(fmtDate(o.paidClaimedAt))} · check for reference <span class="code">${esc(o.code)}</span></div>` : ''}
          ${o.status === 'ready' ? `<button class="btn small ok wa-ready" data-act="msg-open" data-o="${esc(o.id)}">${o.fulfilment === 'post' ? 'Message: it’s on its way' : 'Message: your order is ready'}</button>` : ''}
          ${o.useReward ? `<div class="hint warn"><b>Joy Card reward requested</b> · ${cc.ready ? `${cc.ready} ready` : 'already used'}${cc.ready ? ` <button class="btn small ok" data-act="redeem" data-id="${esc(o.cid)}" ${S.busy ? 'disabled' : ''}>Mark reward used</button>` : ''}</div>` : ''}
          <div class="row">
            ${o.status === 'new' ? `<button class="btn small" data-act="pay-open" data-o="${esc(o.id)}" ${S.busy ? 'disabled' : ''}>Record payment</button>` : ''}
            <button class="btn small ghost" data-act="invoice-open" data-o="${esc(o.id)}">Invoice</button>
            ${o.status !== 'ready' ? `<button class="btn small ghost" data-act="msg-open" data-o="${esc(o.id)}">Message</button>` : ''}
            ${OPEN_STATUSES.includes(o.status) ? `<button class="btn small ghost" data-act="order-edit" data-o="${esc(o.id)}">Edit</button>` : ''}
            ${!o.kitchenNote && !(S.kn && S.kn.id === o.id) ? `<button class="btn small ghost" data-act="kn-open" data-o="${esc(o.id)}">Kitchen note</button>` : ''}
            ${o.status === 'confirmed' ? `<button class="btn small" data-act="status" data-o="${esc(o.id)}" data-s="ready" ${S.busy ? 'disabled' : ''}>${o.fulfilment === 'post' ? 'Packed, ready to post' : 'Ready for pick-up'}</button>` : ''}
            ${o.status === 'confirmed' || o.status === 'ready' ? `<button class="btn small ok" data-act="status" data-o="${esc(o.id)}" data-s="collected" ${S.busy ? 'disabled' : ''}>${o.fulfilment === 'post' ? 'Posted · give stamp' : 'Collected · give stamp'}</button>` : ''}
            ${OPEN_STATUSES.includes(o.status) ? `<button class="btn small ghost k-cancel" data-act="order-cancel" data-o="${esc(o.id)}" ${S.busy ? 'disabled' : ''}>Cancel order</button>` : ''}
            ${back ? `<button class="btn small ghost" data-act="status" data-o="${esc(o.id)}" data-s="${back}" ${S.busy ? 'disabled' : ''}>${o.status === 'cancelled' ? 'Restore order' : `Back to ${K_STEP[back]}`}</button>` : ''}
          </div>
        </article>`;
      }).join('')}
    </div></section>`;
  }
  // ---------- Orders: find one fast, change status safely ----------
  const K_STEP = { new: 'New', confirmed: 'Confirmed', ready: 'Ready', collected: 'Collected', cancelled: 'Cancelled' };
  const digitsOf = (s) => String(s || '').replace(/\D/g, '');
  // What the search box looks through: code, names, Instagram, and the phone numbers as digits (07… and 447… both match).
  function orderKey(o) {
    const c = o.customer || {}, ph = [o.phone, c.phone2, o.address?.phone].map(digitsOf).filter(Boolean);
    return [o.code, String(o.code || '').replace(/^SUJ-/i, ''), o.name, c.name, o.social, ...ph, ...ph.map((d) => d.replace(/^44/, '0'))].filter(Boolean).join(' ').toLowerCase();
  }
  function orderHit(o, q, key) {
    q = String(q || '').trim().toLowerCase(); if (!q) return true;
    key = key || orderKey(o);
    if (q.split(/\s+/).every((w) => key.includes(w))) return true;
    const d = digitsOf(q);
    return d.length >= 3 && (key.includes(d) || key.includes(d.replace(/^44/, '0')));
  }
  function orderHitText(q, n) {
    if (!String(q || '').trim()) return '';
    return n ? `${n} order${n > 1 ? 's' : ''} found` : 'Nothing matches. Try part of the name, the code, or the last digits of the phone.';
  }
  // Typing in the search box hides cards in place: no redraw, so focus and scroll stay put.
  function paintOrderSearch() {
    let n = 0;
    document.querySelectorAll('#main .order[data-find]').forEach((el) => { const hit = orderHit(null, S.kQ, el.dataset.find); el.classList.toggle('k-hide', !hit); if (hit) n++; });
    const info = $('#k-qinfo'); if (info) info.textContent = orderHitText(S.kQ, n);
  }
  function flashOrder(id) {
    if (REDUCED) return;
    requestAnimationFrame(() => document.querySelector(`#main .order[data-oid="${CSS.escape(id)}"]`)?.classList.add('k-flash'));
  }
  // Changes an order's status only if nobody else has moved it meanwhile (another phone, a double tap).
  // Undo puts back the old status (and the payment, if stepping back from Confirmed cleared it).
  async function setOrderStatus(id, to, opts = {}) {
    const o = findOrder(id); if (!o || S.busy) return;
    const from = o.status, prev = { status: from, paid_at: o.paidAt, paid_method: o.paidMethod || null, paid_amount: o.paidAmount };
    const patch = { status: to, ...(opts.patch || {}) };
    if (from === 'confirmed' && to === 'new' && o.paidAt) Object.assign(patch, { paid_at: null, paid_method: null, paid_amount: null });
    S.kKeep = [...new Set([...(S.kKeep || []), id])];
    let done = false;
    await run(async () => {
      const rows = must(await S.sb.from('orders').update(patch).eq('id', id).eq('status', from).select());
      if (Array.isArray(rows) && !rows.length) { await Promise.all([loadAdmin(), loadMe()]); throw new Error('stale'); }
      await Promise.all([loadAdmin(), loadMe()]); done = true;
    }).catch(() => {});
    if (!done) { if (findOrder(id)?.status !== from) toast(`${o.code} was already changed, maybe on another phone. Here’s how it stands now.`); return; }
    flashOrder(id);
    const first = firstName(o.name) || 'them';
    const msg = opts.msg || {
      collected: o.fulfilment === 'post' ? `${o.code} posted. Stamp added for ${first}.` : `${o.code} collected. Stamp added for ${first}.`,
      ready: `${o.code} is ready. Send ${first} a message.`, cancelled: `${o.code} cancelled.`, confirmed: `${o.code} back to Confirmed.`,
      new: from === 'cancelled' ? `${o.code} restored.` : patch.paid_at === null ? `${o.code} back to New. Payment cleared.` : `${o.code} back to New.`,
    }[to] || 'Updated';
    toast(msg, { label: 'Undo', fn: async () => {
      const back = { status: from };
      if ('paid_at' in patch) Object.assign(back, { paid_at: prev.paid_at, paid_method: prev.paid_method, paid_amount: prev.paid_amount });
      let ok = false;
      await run(async () => {
        const rows = must(await S.sb.from('orders').update(back).eq('id', id).eq('status', to).select());
        await Promise.all([loadAdmin(), loadMe()]);
        if (Array.isArray(rows) && !rows.length) throw new Error('stale');
        ok = true;
      }).catch(() => {});
      if (ok) { flashOrder(id); toast(`Undone. ${o.code} is ${K_STEP[from]} again.`); }
      else if (findOrder(id)?.status !== to) toast(`Couldn’t undo: ${o.code} has moved on since.`);
    } });
  }
  function confirmCancel(id) {
    const o = findOrder(id); if (!o || S.busy) return;
    const first = firstName(o.name) || 'the customer';
    const el = sheet(`<div class="pin-card" role="alertdialog" aria-modal="true" aria-labelledby="kc-t" aria-describedby="kc-d">
      ${mascot('wow', 64)}<h2 id="kc-t">Cancel ${esc(o.code)}?</h2>
      <p id="kc-d" class="pin-msg">${esc(o.name || '')} · ${money(o.total)} · ${esc((o.lines || []).map((l) => `${l.qty}× ${l.name}`).join(', '))}<br>${o.paidAt ? `Already paid ${money(o.paidAmount ?? o.total)}: sort out the refund with ${esc(first)}. ` : ''}${esc(first)} isn’t told automatically. Send a message after.</p>
      <div class="lv-btns"><button class="btn" data-kc="go">Cancel the order</button><button class="btn ghost" data-kc="no">Keep it</button></div></div>`);
    el.querySelector('[data-kc="no"]').focus();
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-kc]');
      if (!b) { if (e.target === el) el.remove(); return; }
      el.remove();
      if (b.dataset.kc === 'go') setOrderStatus(id, 'cancelled');
    });
  }
  function postBlock(o) {
    const a = o.address || {}, p = postage(), sizeOpts = [...(o.postSize === 'tbc' ? [['tbc', 'Choose postage…']] : []), ...SIZES.map(([k, l]) => [k, `${l} · ${money(p.sizes[k])}`]), ['custom', o.postSize === 'custom' ? `Custom · ${money(o.postFee)}` : 'Custom amount…']];
    return `<div class="post-to ${o.postSize === 'tbc' && o.status !== 'cancelled' ? 'tbc' : ''}"><div><b>Post to</b> ${esc(o.name)}, ${esc(addrText(a))}${a.phone ? ` · ☎ ${esc(a.phone)}` : ''}${a.safe ? ` · Safe place: ${esc(a.safe)}` : ''}</div>
      ${a.note ? `<div class="post-note"><b>Postage note</b> ${esc(a.note)}</div>` : ''}
      ${o.postSize === 'tbc' && o.status !== 'cancelled' ? '<div class="post-warn" role="alert">Set the postage before you send payment details. The customer is waiting for it.</div>' : ''}
      <div class="row"><button type="button" class="copy-btn" data-act="copyval" data-v="${esc([o.name, a.line1, a.line2, a.city, a.postcode, a.phone].filter(Boolean).join('\n'))}">Copy address</button>
      ${o.status !== 'cancelled' ? `<label class="post-size">Box <select data-act-change="postsize" data-o="${esc(o.id)}" ${S.busy ? 'disabled' : ''}>${sizeOpts.map(([k, l]) => `<option value="${k}" ${o.postSize === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>` : ''}</div></div>`;
  }
  function kitchenNote(o) {
    if (S.kn && S.kn.id === o.id) return `<div class="kn-edit"><label class="f" style="margin:0">Kitchen note <span class="h">Only the kitchen sees this</span><input type="text" id="kn-${esc(o.id)}" data-kn="1" value="${esc(S.kn.v)}" maxlength="500" placeholder="Evri, atas nama…, ambil Kamis"></label><div class="row"><button class="btn small ghost" data-act="kn-cancel">Cancel</button><button class="btn small" data-act="kn-save" ${S.busy ? 'disabled' : ''}>Save note</button></div></div>`;
    return o.kitchenNote ? `<div class="kn"><b>Kitchen</b> ${esc(o.kitchenNote)} <button type="button" class="linkish" data-act="kn-open" data-o="${esc(o.id)}">Edit</button></div>` : '';
  }
  async function setPostSize(id, size) {
    let custom = null;
    if (size === 'custom') {
      const v = prompt('Postage for this order (£)', String(findOrder(id)?.postFee ?? ''));
      if (v === null) { render(); return; }
      custom = Math.round(parseFloat(v) * 100) / 100;
      if (!(custom >= 0)) { toast('Enter an amount in pounds.'); render(); return; }
    }
    await run(async () => { must(await S.sb.rpc('set_postage', { target: id, size, custom })); await loadAdmin(); }, 'Postage updated. Total adjusted.');
  }

  // Notes on an order, split so the cook can't miss them: allergies first (red), then the customer's
  // special request, then the kitchen's own note.
  function orderNotes(o) {
    const lines = String(o.note || '').split('\n'), alg = /^ALLERGIES:/.test(lines[0] || '') ? lines.shift().replace(/^ALLERGIES:\s*/, '') : '';
    return { alg, req: lines.join('\n').trim(), kn: (o.kitchenNote || '').trim() };
  }
  const hasNotes = (o) => { const n = orderNotes(o); return !!(n.alg || n.req || n.kn); };
  function notesBlock(o) {
    const n = orderNotes(o);
    return `${n.alg ? `<div class="cn cn-alg">${ALG_ICON}<b>Allergies</b><span>${esc(n.alg)}</span></div>` : ''}${n.req ? `<div class="cn cn-req"><b>Request</b><span>${esc(n.req)}</span></div>` : ''}${n.kn ? `<div class="cn cn-kn"><b>Kitchen</b><span>${esc(n.kn)}</span></div>` : ''}`;
  }
  // ===== packing (Cook list) =====
  // Bags are ticked as packed in the database (orders.packed_at through set_packed()), so every kitchen phone sees
  // the same ticks live; the database clears the tick when what's in the bag, where it goes or its note changes, or
  // the order is cancelled. Until that column exists (migration not applied yet), ticks are kept on this device,
  // tied to the bag's contents so an edited order comes back unticked here too.
  const bagSig = (o) => { const s = JSON.stringify([(o.lines || []).map((l) => [l.id, l.qty, !!l.frozen]), o.fulfilment, o.pickupId, (o.address || {}).postcode || '', o.note || '']); let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return String(h); };
  function devicePacks() { try { return JSON.parse(store.get('suj.packed') || '{}') || {}; } catch { return {}; } }
  function isPacked(o) {
    if (o.status === 'ready' || o.status === 'collected') return true;
    if (S.packPending && o.id in S.packPending) return S.packPending[o.id];
    return S.packDb ? !!o.packedAt : devicePacks()[o.id] === bagSig(o);
  }
  // Redraw without the page jumping: the control that was tapped stays where it was on screen.
  function cookStay(sel, fn) {
    const el = sel && document.querySelector(sel), y = el ? el.getBoundingClientRect().top : null;
    fn();
    const again = y !== null && document.querySelector(sel);
    if (again) { const dy = again.getBoundingClientRect().top - y; if (Math.abs(dy) > 1) window.scrollBy(0, dy); }
  }
  async function togglePacked(id) {
    const o = findOrder(id), sel = `[data-act="pack"][data-o="${id}"]`;
    if (!o || (S.packPending && id in S.packPending) || o.status === 'cancelled' || o.status === 'ready' || o.status === 'collected') return;
    const to = !isPacked(o);
    // An allergy bag needs a second tap: the first asks whether the allergy label is on.
    if (to && orderNotes(o).alg && S.packAsk !== id) {
      S.packAsk = id; cookStay(sel, render);
      clearTimeout(S.packAskT); S.packAskT = setTimeout(() => { if (S.packAsk === id) { S.packAsk = null; if (S.view === 'kitchen' && S.ktab === 'cook') cookStay(sel, render); } }, 6000);
      return;
    }
    S.packAsk = null;
    try { navigator.vibrate && !REDUCED && navigator.vibrate(8); } catch {}
    if (!S.packDb) {
      const m = devicePacks(), live = new Set(allOrders().map((x) => x.id));
      if (to) m[id] = bagSig(o); else delete m[id];
      for (const k of Object.keys(m)) if (!live.has(k)) delete m[k];
      store.set('suj.packed', JSON.stringify(m)); cookStay(sel, render); return;
    }
    S.packPending = { ...(S.packPending || {}), [id]: to }; cookStay(sel, render);
    try {
      const at = must(await S.sb.rpc('set_packed', { target: id, packed: to }));
      for (const c of [...S.customers, ...(S.kitchenCust ? [S.kitchenCust] : [])]) if (c.orders?.[id]) c.orders[id].packedAt = to ? at || new Date().toISOString() : null;
    } catch (e) { console.error(e); toast(/could not find the function|set_packed/i.test(e?.message || '') ? 'Couldn’t save that tick: the packing update isn’t on the database yet.' : explain(e)); }
    finally { delete S.packPending[id]; if (S.view === 'kitchen' && S.ktab === 'cook') cookStay(sel, render); }
  }
  function packBtn(o) {
    if (o.status === 'collected') return `<span class="bag-pack on fixed"><span class="bp-box" aria-hidden="true">✓</span>Collected</span>`;
    if (o.status === 'ready') return `<span class="bag-pack on fixed"><span class="bp-box" aria-hidden="true">✓</span>Packed · ready</span>`;
    const on = isPacked(o), ask = S.packAsk === o.id, wait = S.packPending && o.id in S.packPending;
    return `<button type="button" class="bag-pack ${on ? 'on' : ''} ${ask ? 'ask' : ''}" data-act="pack" data-o="${esc(o.id)}" role="checkbox" aria-checked="${on}" ${wait || S.busy ? 'disabled' : ''}><span class="bp-box" aria-hidden="true">${on ? '✓' : ''}</span>${ask ? 'Allergy label on the bag? Tap again' : on ? 'Packed' : 'Tick when packed'}</button>`;
  }
  function cookList() {
    const all = batchOrders().filter((o) => o.status !== 'cancelled');
    const way = S.cookWay || 'all', isPost = (o) => o.fulfilment === 'post';
    const os = way === 'post' ? all.filter(isPost) : way === 'pickup' ? all.filter((o) => !isPost(o)) : all;
    const places = [...(way === 'post' ? [] : cfg().pickups || []), ...(way !== 'pickup' && all.some(isPost) ? [{ id: 'post', label: 'Post', when: 'by courier' }] : [])];
    // Bags at a pick-up point that's no longer in the settings (an older batch) still get a group.
    for (const o of os) if (!isPost(o) && !places.some((p) => p.id === o.pickupId)) places.push({ id: o.pickupId, label: String(o.pickup || o.pickupId).split(' · ')[0], when: '' });
    const at = (o) => (isPost(o) ? 'post' : o.pickupId);
    const qty = (o, f) => (o.lines || []).filter(f || (() => true)).reduce((a, l) => a + (+l.qty || 0), 0);
    // One card per dish (level 1), split into fresh / frozen (level 2), then where it goes (level 3), and the
    // portions that sit in orders with a special request kept apart with the requests themselves (level 4).
    // Drill-down: count only fresh, only frozen, only portions in orders with a special request, or with any note.
    const focus = S.cookFocus || 'all';
    const keep = (o, l) => { const n = orderNotes(o); return focus === 'frozen' ? !!l.frozen : focus === 'fresh' ? !l.frozen : focus === 'req' ? !!n.req : focus === 'notes' ? !!(n.req || n.kn || n.alg) : true; };
    const byItem = new Map();
    for (const o of os) for (const l of o.lines || []) {
      if (!keep(o, l)) continue;
      const row = byItem.get(l.id) || { id: l.id, name: l.name, total: 0, preps: new Map(), by: {}, req: [], alg: 0, orders: [] };
      const pk = l.frozen ? '❄ Frozen' : l.prep || 'Fresh', n = orderNotes(o);
      row.total += l.qty; row.preps.set(pk, (row.preps.get(pk) || 0) + l.qty); row.by[at(o)] = (row.by[at(o)] || 0) + l.qty;
      if (n.req) row.req.push({ code: o.code, name: o.name, qty: l.qty, frozen: !!l.frozen, text: n.req });
      if (n.alg) row.alg += l.qty;
      row.orders.push({ o, l, n });
      byItem.set(l.id, row);
    }
    const focusCount = (f) => os.reduce((a, o) => a + (o.lines || []).filter((l) => { const n = orderNotes(o); return f === 'frozen' ? l.frozen : f === 'fresh' ? !l.frozen : f === 'req' ? !!n.req : f === 'notes' ? !!(n.req || n.kn || n.alg) : true; }).reduce((b2, l) => b2 + l.qty, 0), 0);
    const rows = [...byItem.values()].sort((a, b) => b.total - a.total || String(a.name).localeCompare(String(b.name)));
    // The tiles always count every bag shown (the chips below only narrow the dish cards), so they add up:
    // portions = fresh + frozen = the sum of every bag's lines.
    const portions = os.reduce((a, o) => a + qty(o), 0), frozenN = os.reduce((a, o) => a + qty(o, (l) => l.frozen), 0);
    const reqN = os.filter((o) => orderNotes(o).req).length, algN = os.filter((o) => orderNotes(o).alg).length;
    const packedN = os.filter(isPacked).length;
    const noted = os.filter(hasNotes).sort((a, b) => !!orderNotes(b).alg - !!orderNotes(a).alg);
    const count = (w) => (w === 'post' ? all.filter(isPost) : w === 'pickup' ? all.filter((o) => !isPost(o)) : all).length;
    const placeName = (id) => places.find((p) => p.id === id)?.label || id;
    // Bags in a steady order (by name, then code) so ticking one never moves the others; collected ones go last.
    const bagOrder = (a, b) => (a.status === 'collected') - (b.status === 'collected') || String(a.name || '').localeCompare(String(b.name || ''), 'en-GB', { sensitivity: 'base' }) || String(a.code).localeCompare(String(b.code));
    const wayLabel = { all: 'Everything', pickup: 'Pick up only', post: 'Post only' }[way];
    return `<div class="row cook-top" style="justify-content:space-between;align-items:flex-end;margin-bottom:12px">${batchSelect()}<span class="row" style="gap:10px"><span class="hint">Cancelled orders left out</span>${os.length ? '<button class="btn small ghost" data-act="cook-print">Print bag labels</button>' : ''}</span></div>
    ${nextSteps(batchOrders(), true)}
    <div class="cook-print-h">Stirring Up Joy · Cook list · ${esc(S.batchFilter === 'all' ? 'All batches' : cfg().title || '')} · ${wayLabel} · printed ${esc(new Date().toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</div>
    <div class="seg cook-seg" role="group" aria-label="Show">${[['all', 'All'], ['pickup', 'Pick up'], ['post', 'Post']].map(([k, l]) => `<button data-act="cookway" data-v="${k}" aria-pressed="${way === k}">${l} <small>${count(k)}</small></button>`).join('')}</div>
    ${!os.length ? `<div class="empty"><b>${way === 'all' ? 'Nothing to cook yet' : way === 'post' ? 'Nothing to post' : 'Nothing to hand over'}</b>${way === 'all' ? 'Portions per dish add up here as orders come in. Enjoy the calm while it lasts.' : 'Try another filter above.'}</div>` : `
    <div class="cook-tiles">
      <a class="ct ct-bags" href="#cook-bags"><b data-count="${os.length}">${os.length}</b><span>bag${os.length === 1 ? '' : 's'} · <span class="ct-packed">${packedN} packed</span></span></a>
      <div class="ct"><b data-count="${portions}">${portions}</b><span>portions</span></div>
      <div class="ct ct-fresh"><b data-count="${portions - frozenN}">${portions - frozenN}</b><span>fresh</span></div>
      <div class="ct ct-frz"><b data-count="${frozenN}">${frozenN}</b><span>❄ frozen</span></div>
      <a class="ct ct-req" href="#cook-notes"><b data-count="${reqN}">${reqN}</b><span>⚑ special requests</span></a>
      <a class="ct ct-alg ${algN ? 'on' : ''}" href="#cook-notes"><b data-count="${algN}">${algN}</b><span>allergies</span></a>
    </div>
    ${noted.length ? `<section class="sec cook-notes" id="cook-notes" aria-labelledby="cn-h">
      <div class="sec-h"><h3 id="cn-h">Read first</h3><small>${noted.length} order${noted.length === 1 ? '' : 's'} with notes</small></div>
      <div class="list">${noted.map((o) => `<article class="cn-card ${orderNotes(o).alg ? 'has-alg' : ''}"><div class="cn-who"><span class="code">${esc(o.code)}</span><b>${esc(o.name)}</b><span class="pill way-pill ${isPost(o) ? 'w-post' : 'w-pick'}">${isPost(o) ? '📦 Post' : '📍 ' + esc(placeName(o.pickupId))}</span></div>${notesBlock(o)}</article>`).join('')}</div>
    </section>` : ''}
    <section class="sec"><div class="sec-h"><h3>What to cook</h3><small>${rows.length} dish${rows.length === 1 ? '' : 'es'} · tap one for its orders</small></div>
      <div class="chips cook-focus" role="group" aria-label="Count only">${[['all', 'All'], ['fresh', 'Fresh'], ['frozen', '❄ Frozen'], ['req', '⚑ Special requests'], ['notes', 'Any note']].map(([k2, l2]) => `<button data-act="cookfocus" data-v="${k2}" aria-pressed="${focus === k2}">${l2}<small>${focusCount(k2)}</small></button>`).join('')}</div>
      ${!rows.length ? `<div class="empty"><b>Nothing ${focus === 'frozen' ? 'frozen' : focus === 'fresh' ? 'fresh' : focus === 'req' ? 'with a special request' : 'with a note'} here</b>Pick another filter above.</div>` : ''}
      <div class="cook-items">${rows.map((r) => { const open = (S.cookOpen || []).includes(r.id); return `<div class="cook-item ${r.alg ? 'has-alg' : ''} ${open ? 'open' : ''}" data-dish="${esc(r.id)}">
        <button type="button" class="ci-tap" data-act="cookopen" data-v="${esc(r.id)}" aria-expanded="${open}" aria-label="${esc(r.name)}: ${open ? 'hide' : 'show'} its orders"></button>
        <div class="ci-n"><b>${esc(r.name)}</b>${r.alg ? '<span class="ci-alg">allergy order</span>' : ''}<span class="ci-more" aria-hidden="true">${open ? '▴' : '▾'}</span></div>
        <b class="ci-t" data-count="${r.total}">${r.total}</b>
        <div class="ci-prep">${[...r.preps].sort((a, b) => (a[0].startsWith('❄') ? 1 : 0) - (b[0].startsWith('❄') ? 1 : 0)).map(([k, v]) => `<span class="${k.startsWith('❄') ? 'p-frz' : 'p-fresh'}">${esc(k)} <b>${v}</b></span>`).join('')}</div>
        ${places.length > 1 ? `<div class="ci-by">${places.filter((p) => r.by[p.id]).map((p) => `<span class="${p.id === 'post' ? 'w-post' : 'w-pick'}">${p.id === 'post' ? '📦 Post' : '📍 ' + esc(p.label)} <b>${r.by[p.id]}</b></span>`).join('')}</div>` : ''}
        ${open ? `<ul class="ci-orders">${r.orders.map(({ o, l, n }) => `<li class="${isPost(o) ? 'w-post' : 'w-pick'}"><div class="cio-h"><span><span class="code">${esc(o.code)}</span> <b>${esc(o.name)}</b></span><b>${l.qty}×${l.frozen ? ' ❄' : ''}</b></div>
          <div class="cio-m">${isPost(o) ? '📦 Post' : '📍 ' + esc(placeName(o.pickupId))} · ${esc(l.frozen ? 'Frozen' : l.prep || 'Fresh')} · ${STATUS[o.status] || esc(o.status)}</div>${notesBlock(o)}</li>`).join('')}</ul>` : ''}
      </div>`; }).join('')}</div>
    </section>
    <div id="cook-bags"></div>
    ${[['pickup', '📍 Pick up', 'to hand over'], ['post', '📦 Post', 'to pack and send']].map(([wk, wl, wh]) => { const group = places.filter((p) => (p.id === 'post') === (wk === 'post')), bags = os.filter((o) => (isPost(o) ? 'post' : 'pickup') === wk), nBags = bags.length, nDone = bags.filter((o) => o.status === 'collected').length; if (!nBags) return ''; return `<section class="sec way-sec way-${wk}"><div class="way-h"><h3>${wl}</h3><span>${nBags - nDone} bag${nBags - nDone === 1 ? '' : 's'} ${wh}${nDone ? ` · ${nDone} ${wk === 'post' ? 'sent' : 'collected'}` : ''}</span></div>
      ${group.map((p) => {
        const list = os.filter((o) => at(o) === p.id).sort(bagOrder);
        if (!list.length) return '';
        const packed = list.filter(isPacked).length;
        const toReady = list.filter((o) => o.status === 'confirmed' && isPacked(o)).map((o) => o.id);
        const unpacked = list.filter((o) => (o.status === 'confirmed' || o.status === 'new') && !isPacked(o)).length;
        return `<div class="bag-group"><div class="bag-gh"><span><b>${p.id === 'post' ? 'By courier' : esc(p.label)}</b> <span class="hint">${p.id === 'post' ? '' : esc(p.when || '')}${p.when && p.id !== 'post' ? ' · ' : ''}${list.length} bag${list.length === 1 ? '' : 's'}</span></span>${toReady.length ? `<button class="btn small" data-act="ready-all" data-ids="${esc(toReady.join(','))}" ${S.busy ? 'disabled' : ''}>Mark ${toReady.length} packed bag${toReady.length === 1 ? '' : 's'} ${p.id === 'post' ? 'ready to post' : 'ready'}</button>` : ''}</div>
          <div class="bag-prog" role="progressbar" aria-label="${esc(p.id === 'post' ? 'By courier' : p.label)}: bags packed" aria-valuemin="0" aria-valuemax="${list.length}" aria-valuenow="${packed}"><span class="bp-bar"><i style="transform:scaleX(${list.length ? packed / list.length : 0})"></i></span><small>${packed === list.length ? 'All packed' : `${packed} of ${list.length} packed${unpacked ? ' · tick each bag as it’s packed' : ''}`}</small></div>
          <div class="list">${list.map((o) => { const a = o.address || {}, n = orderNotes(o), q = qty(o), fz = qty(o, (l) => l.frozen); return `<article id="bag-${esc(o.id)}" class="bag-card ${isPost(o) ? 'w-post' : 'w-pick'} ${hasNotes(o) ? 'noted' : ''} ${n.alg ? 'has-alg' : ''} ${isPacked(o) ? 'is-packed' : ''} ${o.status === 'collected' ? 'done' : ''}" data-bag="${esc(o.id)}">
            <div class="bag-way">${isPost(o) ? '📦 POST' : '📍 PICK UP · ' + esc(String(o.pickup || '').split(' · ')[0])}</div>
            <div class="bag-h"><span><span class="code">${esc(o.code)}</span> <b>${esc(o.name)}</b></span><span class="pill ${esc(o.status)}">${STATUS[o.status] || esc(o.status)}</span></div>
            ${notesBlock(o)}
            <ul class="bag-lines">${(o.lines || []).map((l) => `<li><b>${l.qty}×</b> ${esc(l.name)}${l.prep && l.prep !== 'Fresh' ? ` <span class="frz">${l.frozen ? '❄ ' : ''}${esc(l.prep)}</span>` : ''}</li>`).join('')}</ul>
            <div class="bag-n">${q} portion${q === 1 ? '' : 's'} in this bag${fz ? ` · ${fz} frozen` : ''}</div>
            ${o.status === 'new' ? `<div class="bag-unpaid">Not paid yet. Check before it leaves the kitchen.</div>` : ''}
            ${isPost(o) ? `<div class="bag-addr"><span>${esc(addrText(a) || 'Address to confirm')}${a.safe ? ` · Safe place: ${esc(a.safe)}` : ''}${a.note ? ` · <b>Postage note:</b> ${esc(a.note)}` : ''}</span>${addrText(a) ? `<button type="button" class="copy-btn" data-act="copyval" data-v="${esc([o.name, a.line1, a.line2, a.city, a.postcode, a.phone].filter(Boolean).join('\n'))}">Copy</button>` : ''}</div>` : ''}
            ${packBtn(o)}
            ${o.status === 'ready' ? `<button class="btn small ok" data-act="msg-open" data-o="${esc(o.id)}">Tell ${esc((o.name || '').split(' ')[0] || 'them')} it’s ${isPost(o) ? 'on its way' : 'ready'}</button>` : ''}
          </article>`; }).join('')}</div></div>`;
      }).join('')}
    </section>`; }).join('')}`}`;
  }
  function bars(entries, cls, fmt) {
    if (!entries.length) return `<p class="hint">No data yet.</p>`;
    const max = Math.max(...entries.map((e) => e[1]), 1);
    return `<div class="bars">${entries.map(([n, v, extra]) => `<div class="bar"><span class="n" title="${esc(n)}">${esc(n)}</span><span class="tr"><span class="fl ${cls || ''}" style="width:${(v / max) * 100}%;display:block"></span></span><span class="v">${fmt ? fmt(v, extra) : v}</span></div>`).join('')}</div>`;
  }
  function insights() {
    const cs = S.customers;
    const orders = allOrders().filter((o) => o.status !== 'cancelled');
    const buyers = cs.filter((c) => ordersOf(c).some((o) => o.status !== 'cancelled'));
    const repeat = buyers.filter((c) => ordersOf(c).filter((o) => o.status !== 'cancelled').length >= 2).length;
    const revenue = orders.reduce((a, o) => a + (+o.total || 0), 0);
    const ratingsAll = cs.flatMap((c) => Object.values(c.ratings || {}));
    const avg = ratingsAll.length ? ratingsAll.reduce((a, r) => a + (+r.stars || 0), 0) / ratingsAll.length : 0;
    const qty = new Map();
    for (const o of orders) for (const l of o.lines || []) qty.set(l.name, (qty.get(l.name) || 0) + l.qty);
    const dishR = new Map();
    const names = Object.fromEntries(menu().map((m) => [m.id, m.name]));
    for (const c of cs) for (const [oid, r] of Object.entries(c.ratings || {})) for (const [id, v] of Object.entries(r.dishes || {})) {
      if (!v) continue; const nm = names[id] || (c.orders?.[oid]?.lines || []).find((l) => l.id === id)?.name || id;
      const e = dishR.get(nm) || [0, 0]; e[0] += +v; e[1]++; dishR.set(nm, e);
    }
    const wish = new Map(), others = [];
    for (const c of cs) { for (const [d, on] of Object.entries(c.wishes || {})) if (on) wish.set(d, (wish.get(d) || 0) + 1); if (c.wishOther) others.push(c.wishOther); }
    const count = (key) => { const m = new Map(); for (const c of cs) if (c[key]) m.set(c[key], (m.get(c[key]) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
    const pick = new Map(); for (const o of orders) { const k = String(o.pickup || '').split(' · ')[0]; pick.set(k, (pick.get(k) || 0) + 1); }
    const comments = cs.flatMap((c) => Object.values(c.ratings || {}).filter((r) => r.comment).map((r) => ({ ...r, name: c.name }))).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 8);
    const voters = cs.filter((c) => Object.values(c.wishes || {}).some(Boolean)).length;
    return `<div class="tiles">
      <div class="tile"><small>Customers</small><b>${buyers.length}</b><span>${cs.length} signed up in total</span></div>
      <div class="tile"><small>Repeat rate</small><b>${buyers.length ? Math.round((repeat / buyers.length) * 100) : 0}%</b><span>${repeat} ordered 2+ times</span></div>
      <div class="tile"><small>Revenue, all batches</small><b>${money(revenue)}</b><span>${orders.length} orders</span></div>
      <div class="tile"><small>New fans</small><b>${cs.filter((c) => c.hometown === FAN).length}</b><span>non-Indonesian customers who told us</span></div>
      <div class="tile"><small>Avg rating</small><b>${ratingsAll.length ? avg.toFixed(1) : '–'}</b><span>${ratingsAll.length} rating${ratingsAll.length === 1 ? '' : 's'}</span></div>
    </div>
    <section class="sec cols">
      <div class="panel"><div class="sec-h"><h3>Most wanted dishes</h3><small>${voters} voter${voters === 1 ? '' : 's'}</small></div>
        ${bars([...wish].sort((a, b) => b[1] - a[1]).slice(0, 10), 'g')}
        ${others.length ? `<p class="hint" style="margin:10px 0 0">Also asked for: ${others.map(esc).join(' · ')}</p>` : ''}</div>
      <div class="panel"><div class="sec-h"><h3>Best sellers</h3><small>portions</small></div>${bars([...qty].sort((a, b) => b[1] - a[1]).slice(0, 10))}</div>
      <div class="panel"><div class="sec-h"><h3>Rating per dish</h3><small>avg of 5</small></div>${bars([...dishR].map(([n, [s, k]]) => [n, s / k, k]).sort((a, b) => b[1] - a[1]), 'p', (v) => v.toFixed(1))}</div>
      <div class="panel"><div class="sec-h"><h3>Pick-up points</h3><small>orders</small></div>${bars([...pick].sort((a, b) => b[1] - a[1]))}</div>
      <div class="panel"><div class="sec-h"><h3>Who our customers are</h3><small>hometown or fan</small></div>${bars(count('hometown').slice(0, 10), 'g')}</div>
      <div class="panel"><div class="sec-h"><h3>London area</h3><small>customers</small></div>${bars(count('area'))}</div>
    </section>
    <section class="sec"><div class="sec-h"><h3>What customers said</h3></div>
      ${comments.length ? `<div class="list">${comments.map((r) => `<blockquote class="quote">${esc(r.comment)}<cite>${esc(r.name || 'Customer')} · ${'★'.repeat(r.stars || 0)}</cite></blockquote>`).join('')}</div>` : `<div class="empty"><b>No comments yet</b>Customers can rate each dish after you mark their order collected.</div>`}
    </section>`;
  }
  // ---------- Maheera: Kenduri's shared back office ----------
  // The tab shows Kenduri's shared <maheera-panel> (vendor/maheera-panel.js), fed by the shared `maheera-panel`
  // function in Stir's own Supabase: it checks is_admin() with the kitchen's own token and reads Stir's rows only.
  // Its look and words ("Joy Kitchen", sambal) come from Stir's settings in Maheera, not from this code.
  // Until that function is deployed (404), the tab falls back to the older view below, read through `maheera`.
  // The app never holds a Maheera login either way.
  function openMaheera() {
    if (S.mhLegacy) { if (!S.mh || S.mh.state === 'error' || Date.now() - S.mh.at > 5 * 60e3) loadMaheera(); }
    else if (mhPanel && Date.now() - (S.mhAt || 0) > 5 * 60e3) mhPanel.reload();
  }
  // render() rebuilds #main, so the one panel element is moved into each new slot instead of being rebuilt.
  function mountMhPanel() {
    const slot = document.getElementById('mh-slot');
    if (!slot || !kitchenOpen()) return;
    if (!mhPanel) { mhFonts(); mhPanel = document.createElement('maheera-panel'); mhPanel.load = loadMhBundle; }
    if (mhPanel.parentNode !== slot) slot.appendChild(mhPanel);
  }
  // Maheera's own type (Inter, self-hosted in vendor/maheera-fonts). @font-face does not work inside the panel's
  // shadow root, so the stylesheet goes in the page's <head>: once, and only for the kitchen, never for customers.
  // The path comes from index.html's meta tag, which the build versions (?v=<hash>) like the scripts.
  function mhFonts() {
    if (document.getElementById('mh-fonts')) return;
    const l = document.createElement('link');
    l.id = 'mh-fonts'; l.rel = 'stylesheet';
    l.href = document.querySelector('meta[name=suj-maheera-fonts]')?.content || 'vendor/maheera-fonts/fonts.css';
    document.head.appendChild(l);
  }
  function dropMhPanel() { if (mhPanel) { mhPanel.destroy(); mhPanel = null; } S.mhAt = 0; }
  async function loadMhBundle() {
    const { data, error } = await S.sb.functions.invoke('maheera-panel', { method: 'GET' });
    if (!error) { S.mhAt = Date.now(); return data; }
    const status = error.context?.status || 0;
    let code; try { code = (await error.context.json()).error; } catch {}
    if (status === 404 && !code) { S.mhLegacy = true; dropMhPanel(); if (S.ktab === 'maheera' && S.view === 'kitchen') loadMaheera(); }
    throw Object.assign(new Error('maheera'), { status, code });
  }
  async function loadMaheera() {
    const seq = ++mhSeq;
    S.mh = { ...(S.mh || {}), state: 'loading' }; render();
    let next;
    try {
      const { data, error } = await S.sb.functions.invoke('maheera', { body: { action: 'overview' } });
      if (error) { const st = error.context?.status || 0; next = { state: 'error', why: st === 401 || st === 403 ? 'access' : st === 503 ? 'setup' : 'down' }; }
      else next = { state: 'ok', data: data || {}, at: Date.now() };
    } catch (e) { console.error(e); next = { state: 'error', why: 'down' }; }
    if (seq !== mhSeq || !kitchenOpen()) return; // locked or reloaded meanwhile: drop it
    S.mh = { ...S.mh, ...next, at: next.at || S.mh.at || 0 }; render();
  }
  // Maheera keeps quantities in base units (g, ml, each); big ones read better as kg and litres.
  function mhQty(n, unit) {
    let v = +n || 0, u = unit || '';
    if ((u === 'g' || u === 'ml') && Math.abs(v) >= 1000) { v /= 1000; u = u === 'g' ? 'kg' : 'L'; }
    return `${Math.round(v * 100) / 100}${u && u !== 'each' ? ` ${esc(u)}` : ''}`;
  }
  const mhPct = (m) => `${(+m).toFixed(1)}%`; // Maheera sends margin_pct as 0–100 already
  function maheera() {
    if (!S.mhLegacy && window.MaheeraPanel) return '<div id="mh-slot" class="mh-slot"></div>';
    const m = S.mh || { state: 'loading' }, d = m.data, loading = m.state === 'loading';
    const head = `<div class="row mh-head"><span class="hint">Read-only, from Maheera, Kenduri’s shared back office.${d && m.at ? ` Updated ${fmtDate(m.at, { hour: 'numeric', minute: '2-digit' })}.` : ''}</span><button class="btn small ghost" data-act="mh-refresh" ${loading ? 'disabled' : ''}>${loading ? 'Loading…' : 'Refresh'}</button></div>`;
    if (m.state === 'error' && !d) {
      const [t, why] = { access: ['Maheera wants the kitchen', 'Only an unlocked kitchen can read Maheera. Log out and back in with the PIN.'], setup: ['Maheera isn’t connected yet', 'The maheera function is missing its secrets. The README says which.'] }[m.why] || ['Maheera isn’t answering', 'Orders, menu and the rest of the kitchen are fine. Try again in a minute.'];
      return head + `<div class="empty mh-err" role="alert">${mascot('sleepy', 64)}<b>${t}</b>${why}<div style="margin-top:12px"><button class="btn small" data-act="mh-refresh">Try again</button></div></div>`;
    }
    if (!d) return head + `<p class="hint" role="status">Asking Maheera…</p>` + skeleton();
    const sh = d.shopping || [], st = d.stock || [], ds = d.dishes || [], pay = d.payments || [];
    const low = st.filter((s) => s.low).length, toBuy = sh.filter((r) => r.toBuy > 0).length;
    const owed = pay.reduce((a, p) => a + (+p.amount || 0), 0);
    const brief = typeof d.brief === 'string' ? d.brief : d.brief?.summary || d.brief?.text || '';
    return head + `${m.state === 'error' ? `<p class="hint warn" role="alert">Couldn’t refresh. Showing what Maheera said last time.</p>` : ''}
    ${brief ? `<div class="quote mh-brief">${esc(brief)}</div>` : ''}
    ${sh.length || st.length || pay.length ? `<div class="tiles mh-tiles">
      <div class="tile"><small>To buy</small><b>${toBuy}</b><span>${sh.length} ingredient${sh.length === 1 ? '' : 's'} this batch</span></div>
      <div class="tile"><small>Low stock</small><b>${low}</b><span>${st.length} item${st.length === 1 ? '' : 's'} tracked</span></div>
      <div class="tile"><small>Payments to match</small><b>${pay.length}</b><span>${money(owed)}</span></div>
    </div>` : ''}
    <section class="sec panel mh-sec" id="mh-batch"><div class="sec-h"><h3>This batch</h3><small>${d.batch ? esc(d.batch.title) + (d.batch.closesAt ? ` · closes ${esc(fmtDate(d.batch.closesAt, { weekday: 'short', day: 'numeric', month: 'short' }))}` : '') : 'shopping list'}</small></div>
      ${!d.batch ? `<div class="empty"><b>No open batch in Maheera</b>The shopping list lands here once Stir’s batches reach Maheera. Nothing to buy, which makes a change.</div>`
        : !sh.length ? `<div class="empty"><b>Nothing to buy for this batch</b>Either the recipes aren’t in Maheera yet or the cupboard is impressively full.</div>`
        : `<div class="tablewrap"><table class="mh-t"><thead><tr><th>Ingredient</th><th class="num">Needed</th><th class="num">On hand</th><th class="num">To buy</th></tr></thead>
          <tbody>${sh.map((r) => `<tr class="${r.toBuy > 0 ? 'buy' : ''}"><td><b>${esc(r.ingredient)}</b></td><td class="num">${mhQty(r.needed, r.unit)}</td><td class="num">${mhQty(r.onHand, r.unit)}</td><td class="num">${r.toBuy > 0 ? `<b>${mhQty(r.toBuy, r.unit)}</b>` : '–'}</td></tr>`).join('')}</tbody></table></div>`}
    </section>
    <section class="sec cols">
      <div class="panel mh-sec" id="mh-stock"><div class="sec-h"><h3>Stock</h3><small>low first</small></div>
        ${!st.length ? `<div class="empty"><b>No stock in Maheera yet</b>Levels show up once Stir’s ingredients are in. Anything running low goes to the top.</div>`
          : `<div class="list mh-list">${st.map((s) => `<div class="mh-row ${s.low ? 'low' : ''}"><span><b>${esc(s.item)}</b>${s.category || (s.par !== null && s.par !== undefined) ? `<small>${[s.category && esc(s.category), s.par !== null && s.par !== undefined && `par ${mhQty(s.par, s.unit)}`].filter(Boolean).join(' · ')}</small>` : ''}</span><span class="num">${mhQty(s.onHand, s.unit)}${s.low ? ' <span class="pill low">Low</span>' : ''}</span></div>`).join('')}</div>`}
      </div>
      <div class="panel mh-sec" id="mh-pay"><div class="sec-h"><h3>Payments to match</h3><small>${pay.length ? money(owed) : 'unmatched'}</small></div>
        ${!pay.length ? `<div class="empty"><b>Nothing to match</b>Payments Maheera can’t pair with an order show up here. All square for now.</div>`
          : `<div class="list mh-list">${pay.map((p) => `<div class="mh-row"><span><b>${p.ref ? esc(p.ref) : 'No reference'}</b><small>${[p.method && esc(p.method.replace(/_/g, ' ')), p.at && esc(fmtDate(p.at))].filter(Boolean).join(' · ')}</small></span><span class="num"><b>${money(p.amount)}</b></span></div>`).join('')}</div>`}
      </div>
    </section>
    <section class="sec panel mh-sec" id="mh-dish"><div class="sec-h"><h3>Dish costs</h3><small>not costed, then lowest margin</small></div>
      ${!ds.length ? `<div class="empty"><b>No dish costs yet</b>Cost to make and margin per dish appear once recipes and prices are in Maheera.</div>`
        : `<div class="tablewrap"><table class="mh-t"><thead><tr><th>Dish</th><th class="num">Cost to make</th><th class="num">Price</th><th class="num">Margin</th></tr></thead>
          <tbody>${ds.map((r) => `<tr><td><b>${esc(r.dish)}</b></td><td class="num">${r.cost === null || r.cost === undefined ? '–' : money(r.cost)}</td><td class="num">${r.price ? money(r.price) : '–'}</td><td class="num">${r.marginPct === null || r.marginPct === undefined ? '<small class="hint">not costed</small>' : `<span class="mh-m ${r.marginPct < 50 ? 'thin' : ''}">${mhPct(r.marginPct)}</span>`}</td></tr>`).join('')}</tbody></table></div>`}
    </section>`;
  }
  function memberStats(c) {
    const os = ordersOf(c), live = os.filter((o) => o.status !== 'cancelled');
    const spent = live.reduce((a, o) => a + (+o.total || 0), 0);
    return { os, live, spent, k: card(c), last: os[0]?.createdAt || null };
  }
  // Add or edit a customer by hand (the kitchen-order function saves it; it finds an existing one by email or number).
  const CE_KEYS = ['name', 'phone', 'phone2', 'social', 'email', 'a1', 'a2', 'aCity', 'aPc', 'aPhone', 'aSafe'];
  function openCustEdit(id) {
    const c = id ? S.customers.find((x) => x.id === id) : null, a = c?.address || {};
    const f = { name: c?.name || '', phone: c?.phone || '', phone2: c?.phone2 || '', social: c?.social || '', email: c?.email || '', a1: a.line1 || '', a2: a.line2 || '', aCity: a.city || '', aPc: a.postcode || '', aPhone: a.phone || '', aSafe: a.safe || '' };
    S.custEdit = { id: c?.id || '', base: { ...f }, f };
  }
  const custEditCount = () => (S.custEdit ? CE_KEYS.filter((k) => String(S.custEdit.f[k] || '').trim() !== String(S.custEdit.base[k] || '').trim()).length : 0);
  // Customers already on the list who look like the one being added or edited.
  const ceDupes = () => (S.custEdit ? lookalikes(S.custEdit.f, S.custEdit.id) : []);
  function dupeNote() {
    const d = ceDupes(); if (!d.length) return '';
    const isNew = !S.custEdit.id;
    return `<div class="ce-dupe ${d.some((x) => x.strong) ? 'strong' : ''}" role="alert"><b>${isNew ? 'Already a customer?' : 'Looks like someone else on the list'}</b>${d.map(({ c, why }) => `<div class="ce-dupe-r"><span><b>${esc(c.name || contactOf(c) || 'Customer')}</b><small>${esc(why.join(', '))}${custLine(c) ? ` · ${esc(custLine(c))}` : ''}</small></span>${isNew ? `<button type="button" class="btn small ghost" data-act="ce-use" data-id="${esc(c.id)}">Edit ${esc((c.name || 'them').split(' ')[0])} instead</button>` : ''}</div>`).join('')}</div>`;
  }
  // Switch to editing an existing customer, carrying over anything typed that they don't have yet.
  function useExisting(id) {
    const typed = S.custEdit?.f || {};
    openCustEdit(id);
    const f = S.custEdit.f;
    for (const k of CE_KEYS) if (k !== 'name' && k !== 'email' && !String(f[k] || '').trim() && String(typed[k] || '').trim()) f[k] = typed[k];
    if (!f.phone2 && typed.phone && phoneKey(typed.phone) !== phoneKey(f.phone) && phoneKey(typed.phone).length >= 8) f.phone2 = typed.phone;
  }
  function custEditor() {
    const e = S.custEdit, f = e.f, isNew = !e.id;
    const inp = (k, label, extra = '', hint = '') => `<label class="f">${label}${hint ? ` <span class="h">${hint}</span>` : ''}<input type="text" id="ce-${k}" data-ce="${k}" value="${esc(f[k])}" autocomplete="off" ${extra}></label>`;
    return `<button class="linkish mem-back" data-act="ce-cancel">‹ ${isNew ? 'All customers' : 'Back'}</button>
    <section class="panel" style="display:grid;gap:12px">
      <div class="sec-h" style="margin:0"><h3>${isNew ? 'Add a customer' : 'Edit customer'}</h3><small>${isNew ? 'Starts their Joy Card' : ''}</small></div>
      <div class="grid2">${inp('name', 'Name', 'maxlength="80"')}${inp('phone', 'WhatsApp number', 'type="tel" inputmode="tel" maxlength="30" placeholder="+44 7…"')}</div>
      ${inp('phone2', 'Other phone', 'type="tel" maxlength="30"', 'Optional')}
      ${inp('social', 'Instagram or Threads username', 'maxlength="60" placeholder="@handle"', 'Optional if they gave a WhatsApp number')}
      ${isNew ? inp('email', 'Email', 'type="email" maxlength="120"', 'Optional. Lets them sign in later with “Forgot PIN”.') : ''}
      <div id="ce-dupe">${dupeNote()}</div>
      <div class="grid2">${inp('a1', 'Address', 'maxlength="120"', 'For posting. Optional')}${inp('a2', 'Flat or building', 'maxlength="120"', 'Optional')}${inp('aCity', 'Town or city', 'maxlength="60"')}${inp('aPc', 'Postcode', 'maxlength="12" style="text-transform:uppercase"' + (f.aPc && !okPc(f.aPc) ? ' aria-invalid="true"' : ''))}${inp('aPhone', 'Phone for the courier', 'type="tel" maxlength="30"', 'Optional')}${inp('aSafe', 'Safe place', 'maxlength="120"', 'Optional')}</div>
      <div class="row" style="justify-content:flex-end"><button class="btn ghost" data-act="ce-cancel">Cancel</button><button class="btn" data-act="ce-save" ${S.busy ? 'disabled' : ''}>${S.busy ? 'Saving…' : isNew ? 'Add customer' : 'Save'}</button></div>
    </section>`;
  }
  async function saveCustomer(sure) {
    const e = S.custEdit; if (!e) return false;
    const f = e.f; f.phone = fmtPhone(f.phone); f.phone2 = fmtPhone(f.phone2); f.aPhone = fmtPhone(f.aPhone);
    const name = f.name.trim(), phone = f.phone.trim(), email = (f.email || '').trim();
    const focus = (k) => document.getElementById('ce-' + k)?.focus();
    if (!name) { toast('Add their name.'); focus('name'); return false; }
    if (phoneKey(phone).length < 8 && !f.social.trim()) { toast('Add their WhatsApp number or Instagram.'); focus('phone'); return false; }
    if (email && !/^\S+@\S+\.\S+$/.test(email)) { toast('That email doesn’t look right. Leave it empty if they’d rather not.'); focus('email'); return false; }
    const addr = addrOf(f), some = addr.line1 || addr.line2 || addr.city || addr.postcode;
    if (some && !(addr.line1 && addr.city && addr.postcode)) { toast('Finish the address (address, town, postcode) or leave it all empty.'); focus(!addr.line1 ? 'a1' : !addr.city ? 'aCity' : 'aPc'); return false; }
    if (addr.postcode && !okPc(addr.postcode)) { toast(PC_BAD); focus('aPc'); return false; }
    if (addr.postcode) addr.postcode = f.aPc = fmtPc(addr.postcode);
    // Someone who looks like a customer already on the list: say who before saving. A new customer with the
    // same number, Instagram or email would update that customer (the server matches them), so it never saves blind.
    const d = ceDupes();
    if (d.length && !sure) {
      if (document.getElementById('leavedlg')) return false;
      const { c, why, strong } = d[0], first = (c.name || 'them').split(' ')[0];
      const msg = !e.id
        ? strong ? `${c.name || 'A customer'} already has the ${why[0].replace('same ', '')}. Saving would update ${first}’s details, not start a new card.` : `${c.name} is already a customer${custLine(c) ? ` (${custLine(c)})` : ''}. Is this someone else?`
        : `${c.name || 'Another customer'} has the ${why[0].replace('same ', '')} too${custLine(c) ? ` (${custLine(c)})` : ''}.`;
      const btns = !e.id
        ? `<button class="btn" data-k="use">Edit ${esc(first)} instead</button>${strong ? '' : '<button class="btn ghost" data-k="go">Someone else: add them</button>'}`
        : `<button class="btn" data-k="go">Save anyway</button>`;
      const el = sheet(`<div class="pin-card" role="alertdialog" aria-modal="true" aria-labelledby="cd-t" aria-describedby="cd-d">
        ${mascot('wow', 64)}<h2 id="cd-t">${!e.id ? `Is this ${esc(first)}?` : 'Same as another customer?'}</h2>
        <p id="cd-d" class="pin-msg">${esc(msg)}</p>
        <div class="lv-btns">${btns}<button class="btn ghost" data-k="stay">Keep editing</button></div></div>`);
      return new Promise((done) => {
        el.addEventListener('click', async (ev) => {
          const b = ev.target.closest('[data-k]'); if (!b && ev.target !== el) return;
          el.remove();
          const k = b ? b.dataset.k : 'stay';
          if (k === 'use') { useExisting(c.id); keepForms(); render(); window.scrollTo({ top: 0 }); toast(`Editing ${c.name}. Anything they didn’t have is filled in from what you typed.`); done(false); }
          else if (k === 'go') done(await saveCustomer(true));
          else done(false);
        });
        el.querySelector('.btn').focus();
      });
    }
    let ok = false;
    await run(async () => {
      const res = must(await S.sb.functions.invoke('kitchen-order', { body: { action: 'save-customer', member_id: e.id || undefined, name, phone, phone2: (f.phone2 || '').trim(), social: f.social.trim(), email: e.id ? '' : email, address: addr } }));
      if (res?.result !== 'ok') { toast(res?.message ? res.message.replace(/\.?$/, '.') : 'Couldn’t save. Nothing changed; try again.'); return; }
      S.custEdit = null; keepForms(true); await loadAdmin(); S.member = res.member.id; ok = true;
      toast(e.id ? 'Saved.' : res.member.created ? `${name} added. Joy Card started.` : `${name} was already a customer. Details updated.`);
    });
    return ok;
  }
  function members() {
    if (S.custEdit) return custEditor();
    if (S.member) return memberDetail(S.member);
    const n = need(), q = S.memQ.trim().toLowerCase();
    let rows = S.customers.map((c) => ({ c, ...memberStats(c) }));
    if (q) rows = rows.filter(({ c }) => [c.name, c.phone, c.social, c.email, c.hometown, c.area, addrText(c.address)].some((v) => String(v || '').toLowerCase().includes(q)));
    const sorts = { reward: (a, b) => b.k.ready - a.k.ready || b.k.stamps - a.k.stamps, orders: (a, b) => b.live.length - a.live.length, spent: (a, b) => b.spent - a.spent, newest: (a, b) => String(b.c.joinedAt || '').localeCompare(String(a.c.joinedAt || '')) };
    rows.sort(sorts[S.memSort] || sorts.reward);
    const withOrders = S.customers.filter((c) => ordersOf(c).length).length;
    return `<div class="mem-top">
      <div class="tiles"><div class="tile"><small>Customers</small><b>${S.customers.length}</b><span>${withOrders} have ordered</span></div>
        <div class="tile"><small>Rewards ready</small><b>${S.customers.filter((c) => card(c).ready).length}</b><span>${n} stamps = ${esc(cfg().reward?.label || 'a surprise')}</span></div></div>
      <div class="mem-tools">
        <button class="btn small" data-act="ce-new">Add customer</button>
        <label class="sr" for="mem-q">Search customers</label><input type="search" id="mem-q" data-mem="memQ" value="${esc(S.memQ)}" placeholder="Search name, phone, Instagram, postcode…" autocomplete="off">
        <label class="sr" for="mem-sort">Sort</label><select id="mem-sort" data-act-change="memsort">${[['reward', 'Reward ready first'], ['orders', 'Most orders'], ['spent', 'Most spent'], ['newest', 'Newest']].map(([k, l]) => `<option value="${k}" ${S.memSort === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      </div>
      <div class="menu-io mem-io"><button class="btn small ghost" data-act="cust-export" ${(S.customers || []).length ? '' : 'disabled'}>Export to Excel</button><label class="btn small ghost ${S.busy ? 'disabled' : ''}">Import from Excel<input class="sr" type="file" accept=".csv,text/csv" id="cust-import" ${S.busy ? 'disabled' : ''}></label><span class="hint">Export, edit or add rows in Excel, save as CSV, import. Customers are matched by id, WhatsApp or Instagram, so nobody is doubled.</span></div>
    </div>
    ${!rows.length ? `<div class="empty"><b>${q ? 'No customers match' : 'No customers yet'}</b>${q ? 'Try a different search, or add them.' : 'People appear here once they sign up or you add them.'}</div>` : `<div class="mem-list">${rows.map(({ c, k, live, spent }) => {
      const wa = (c.phone || '').replace(/[^\d]/g, '');
      return `<article class="mem ${k.ready ? 'has-reward' : ''}">
        <button class="mem-open" data-act="member-open" data-id="${esc(c.id)}" aria-label="Open ${esc(c.name || contactOf(c) || 'customer')}">
          <span class="dr-avatar" aria-hidden="true">${esc((c.name || '?').trim().charAt(0).toUpperCase())}</span>
          <span class="mem-n"><b>${esc(c.name || contactOf(c) || 'Customer')}</b><small class="mem-ph">${esc(contactOf(c) || 'No WhatsApp or Instagram yet')}</small></span>
          <i aria-hidden="true">›</i>
        </button>
        <div class="mem-stats"><span><b>${live.length}</b> orders</span><span><b>${money(spent)}</b> spent</span><span><b>${k.redeemed}</b> rewards used</span></div>
        <div class="mem-stamps" style="--n:${n}">${Array.from({ length: n }, (_, i) => `<i class="${i < k.onCard ? 'on' : ''}"></i>`).join('')}<em>${k.onCard}/${n}</em></div>
        ${k.ready ? `<button class="btn ok" data-act="redeem" data-id="${esc(c.id)}" ${S.busy ? 'disabled' : ''}>Reward ready · mark used${k.ready > 1 ? ` (${k.ready})` : ''}</button>` : ''}
        <button class="btn small ghost mem-wa" data-act="msg-open" data-c="${esc(c.id)}">Message</button>
      </article>`;
    }).join('')}</div>`}`;
  }
  function memberDetail(id) {
    const c = S.customers.find((x) => x.id === id);
    if (!c) return `<div class="empty"><b>Customer not found</b><button class="btn small" data-act="member-back">Back to customers</button></div>`;
    const { os, live, spent, k } = memberStats(c), n = need();
    const wa = (c.phone || '').replace(/[^\d]/g, '');
    const names = Object.fromEntries(menu().map((m) => [m.id, m.name]));
    const ratings = Object.entries(c.ratings || {}).map(([oid, r]) => ({ oid, ...r, code: c.orders?.[oid]?.code })).sort((a, b) => String(b.at).localeCompare(String(a.at)));
    const wishes = Object.keys(c.wishes || {}).filter((w) => c.wishes[w]);
    const fav = new Map(); for (const o of live) for (const l of o.lines || []) fav.set(l.name, (fav.get(l.name) || 0) + l.qty);
    const favs = [...fav].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const paidSum = live.filter((o) => o.paidAt || ['confirmed', 'ready', 'collected'].includes(o.status)).reduce((a, o) => a + (+o.total || 0), 0);
    return `<button class="linkish mem-back" data-act="member-back">‹ All customers</button>
    <section class="mem-hero">
      <span class="dr-avatar big" aria-hidden="true">${esc((c.name || '?').trim().charAt(0).toUpperCase())}</span>
      <div class="mem-id"><h2>${esc(c.name || 'No name yet')}</h2>
        <span class="mem-ph">${c.phone ? esc(fmtPhone(c.phone)) : 'No WhatsApp number yet'}</span>
        ${c.phone2 ? `<span class="mem-ph">Other phone: ${esc(fmtPhone(c.phone2))}</span>` : ''}
        ${c.social ? `<span>${esc(handleOf(c.social))}</span>` : ''}
        ${addrText(c.address) ? `<span>${esc(addrText(c.address))}</span>` : ''}
        <span>${esc([c.hometown === FAN ? 'New fan (not Indonesian)' : c.hometown, c.area].filter(Boolean).join(' · ') || 'Hometown and area not shared')}</span>
        <small>Joined ${c.joinedAt ? esc(fmtDate(c.joinedAt, { day: 'numeric', month: 'short', year: 'numeric' })) : '–'}${c.lastSeen ? ` · last seen ${esc(fmtDate(c.lastSeen))}` : ''}</small>
      </div>
      <div class="mem-acts"><button class="btn ok" data-act="msg-open" data-c="${esc(c.id)}">Message</button><button class="btn ghost" data-act="ce-edit" data-id="${esc(c.id)}">Edit details</button></div>
    </section>
    <div class="tiles sec">
      <div class="tile"><small>Orders</small><b>${live.length}</b><span>${os.length - live.length} cancelled</span></div>
      <div class="tile"><small>Spent</small><b>${money(spent)}</b><span>${money(paidSum)} paid</span></div>
      <div class="tile"><small>Avg order</small><b>${money(live.length ? spent / live.length : 0)}</b><span>per order</span></div>
      <div class="tile"><small>Rewards used</small><b>${k.redeemed}</b><span>${k.stamps} stamp${k.stamps === 1 ? '' : 's'} all time</span></div>
    </div>
    <section class="sec dr-joy mem-joy">
      <div class="dr-joy-t"><i>Joy Card</i><span>${k.onCard} of ${n}</span></div>
      <div class="dr-stamps" style="--n:${n}">${Array.from({ length: n }, (_, i) => i < k.onCard ? `<span class="ds on">${mascot('cheer', 26)}</span>` : i === n - 1 ? '<span class="ds gift" title="Surprise">🎁</span>' : '<span class="ds"></span>').join('')}</div>
      ${k.ready ? `<button class="btn" data-act="redeem" data-id="${esc(c.id)}" ${S.busy ? 'disabled' : ''}>Reward ready · mark used</button>` : `<small>${n - k.onCard} more stamp${n - k.onCard > 1 ? 's' : ''} to ${esc(cfg().reward?.label || 'a surprise')}</small>`}
    </section>
    <section class="sec panel mem-pin">
      <div><b>Forgot their PIN?</b><small>Give ${esc((c.name || 'this member').split(' ')[0])} a one-time PIN. They choose their own right after signing in.</small></div>
      <button class="btn ghost" data-act="pin-emergency" data-id="${esc(c.id)}" ${S.busy ? 'disabled' : ''}>Emergency PIN</button>
    </section>
    <section class="sec cols">
      <div class="panel"><div class="sec-h"><h3>Wants us to cook</h3><small>their votes</small></div>
        ${wishes.length || c.wishOther ? `<div class="wishes">${wishes.map((w) => `<span class="wish" aria-pressed="true">${esc(w)}</span>`).join('')}${c.wishOther ? `<span class="wish">${esc(c.wishOther)}</span>` : ''}</div>` : '<p class="hint" style="margin:0">No votes yet.</p>'}</div>
      <div class="panel"><div class="sec-h"><h3>Favourite dishes</h3><small>portions ordered</small></div>${bars(favs, '', (v) => v)}</div>
    </section>
    <section class="sec"><div class="sec-h"><h3>Ratings & comments</h3><small>${ratings.length}</small></div>
      ${ratings.length ? `<div class="list">${ratings.map((r) => `<div class="panel mem-rate"><div class="row" style="justify-content:space-between"><span class="code">${esc(r.code || '')}</span><span class="stars">${'★'.repeat(r.stars || 0)}<span style="opacity:.3">${'★'.repeat(5 - (r.stars || 0))}</span></span></div>
        ${Object.entries(r.dishes || {}).filter(([, v]) => v).map(([d, v]) => `<span class="hint">${esc(names[d] || d)} ${'★'.repeat(+v)}</span>`).join(' · ')}
        ${r.comment ? `<blockquote class="quote">${esc(r.comment)}</blockquote>` : ''}</div>`).join('')}</div>` : '<p class="hint">No ratings yet.</p>'}
    </section>
    <section class="sec"><div class="sec-h"><h3>Transactions</h3><small>${os.length} order${os.length === 1 ? '' : 's'}</small></div>
      ${os.length ? `<div class="list">${os.map((o) => `<article class="order">
        <div class="h"><span><span class="code">${esc(o.code)}</span> · <span class="hint">${esc(fmtDate(o.createdAt))}</span></span><span class="pill ${esc(o.status)}">${STATUS[o.status] || esc(o.status)}</span></div>
        <div class="lines">${(o.lines || []).map((l) => `<b>${l.qty}×</b> ${esc(l.name)}`).join(' · ')}</div>
        <dl class="ometa"><div><dt>Pick-up</dt><dd>${esc(o.pickup)}</dd></div><div><dt>Total</dt><dd>${money(o.total)}</dd></div></dl>
        ${o.paidAt ? `<div class="paid-claim"><b>Paid ${money(o.paidAmount ?? o.total)}</b> · ${PAY_METHODS[o.paidMethod] || 'payment'} · ${esc(fmtDate(o.paidAt))}</div>` : o.paidClaimedAt && o.status === 'new' ? `<div class="paid-claim"><b>Customer says paid</b> · ${esc(fmtDate(o.paidClaimedAt))}</div>` : ''}
        <div class="row">${o.status === 'new' ? `<button class="btn small" data-act="pay-open" data-o="${esc(o.id)}">Record payment</button>` : ''}<button class="btn small ghost" data-act="invoice-open" data-o="${esc(o.id)}">Invoice</button></div>
      </article>`).join('')}</div>` : '<div class="empty"><b>No orders yet</b>Signed up, hasn’t ordered yet. Window shopping, presumably.</div>'}
    </section>`;
  }

  // ---------- unsaved menu changes ----------
  // The draft is compared with what is published, field by field, so the kitchen sees what changed,
  // gets a save bar that is always in reach, and is asked before leaving with unsaved changes.
  // The draft is also kept on the phone, so a logout or a closed tab doesn't lose it.
  const DKEYS = ['open', 'title', 'closesAt', 'whatsapp', 'minItems', 'off', 'pickups', 'stamps', 'rewardLabel', 'wishlist', 'allergens', 'payName', 'paySort', 'payAcc', 'payLink', 'payLinkLabel', 'payNote', 'payRef', 'postOn', 'postNormal', 'postMedium', 'postLarge', 'postNote', 'tplInvoice', 'tplConfirm', 'tplReady', 'tplPosted', 'tplThanks'];
  const norm = (k, v) => (k === 'open' || k === 'postOn' || k === 'payRef' ? !!v : ['minItems', 'off', 'stamps', 'postNormal', 'postMedium', 'postLarge'].includes(k) ? +v || 0 : String(v ?? '').trim());
  const itemKey = (m) => JSON.stringify([String(m.name || '').trim(), String(m.desc || '').trim(), +m.price || 0, String(m.unit || '').trim(), String(m.category || '').trim(), !!m.available, m.photo || '', m.freeze !== false, hasFrozenPrice(m) ? +m.frozenPrice : '', String(m.prep || '').trim() || 'Fresh', String(m.note || '').trim()]);
  function snapDraft(d) { return { fields: Object.fromEntries(DKEYS.map((k) => [k, norm(k, d[k])])), items: d.menu.map((m) => ({ id: m.id || '', key: itemKey(m) })) }; }
  function draftDiff() {
    const d = S.draft, b = S.draftBase;
    if (!d || !b) return { keys: new Set(), items: new Set(), removed: 0, count: 0 };
    const keys = new Set(DKEYS.filter((k) => norm(k, d[k]) !== b.fields[k]));
    const baseById = new Map(b.items.filter((x) => x.id).map((x) => [x.id, x.key]));
    const items = new Set();
    d.menu.forEach((m, i) => { if (!m.id || baseById.get(m.id) !== itemKey(m)) items.add(i); });
    const ids = new Set(d.menu.map((m) => m.id).filter(Boolean));
    const removed = b.items.filter((x) => x.id && !ids.has(x.id)).length;
    return { keys, items, removed, count: keys.size + items.size + removed };
  }
  const isDirty = () => draftDiff().count > 0;
  function ensureDraft() {
    if (S.draft) return S.draft;
    S.draft = newDraft(); S.draftBase = snapDraft(S.draft);
    try {
      const saved = JSON.parse(store.get('suj.draft') || 'null');
      if (saved && JSON.stringify(saved.base) === JSON.stringify(S.draftBase) && saved.draft) { S.draft = saved.draft; if (isDirty()) setTimeout(() => toast('Your unsaved menu changes are back, safe and sound.'), 300); }
    } catch {}
    return S.draft;
  }
  function dropDraft() { S.draft = null; S.draftBase = null; store.set('suj.draft', ''); }
  let keepT;
  function keepDraft() { clearTimeout(keepT); keepT = setTimeout(() => { if (S.draft && S.draftBase) store.set('suj.draft', isDirty() ? JSON.stringify({ base: S.draftBase, draft: S.draft }) : ''); }, 300); }
  // ---------- every editable page: one save bar, one reminder ----------
  // Each form says where it lives, how many unsaved changes it has, and how to save or discard them.
  const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
  const picksOf = (o) => Object.keys(o || {}).filter((k) => o[k]).sort();
  function wishDiff() {
    const w = S.wish, me = S.me;
    if (!w || !S.authUser || !S.meLoaded) return 0;
    const a = picksOf(w.wishes), b = picksOf(me?.wishes);
    return a.filter((x) => !b.includes(x)).length + b.filter((x) => !a.includes(x)).length
      + (String(w.other || '').trim() !== String(me?.wishOther || '').trim()) + ((w.hometown || '') !== (me?.hometown || '')) + ((w.area || '') !== (me?.area || ''));
  }
  // A rating being changed counts only when it differs from the saved one; a new one as soon as anything is filled in.
  function rateChanged(id, d) {
    const r = (S.me?.ratings || {})[id]; if (!r) return true;
    const dishes = (x) => JSON.stringify(Object.entries(x || {}).filter(([, v]) => +v).map(([k, v]) => [k, +v]).sort());
    return +d.stars !== +r.stars || String(d.comment || '').trim() !== String(r.comment || '').trim() || dishes(d.dishes) !== dishes(r.dishes);
  }
  const rateDrafts = () => Object.entries(S.rate || {}).filter(([id, d]) => d && (d.edit ? rateChanged(id, d) : (d.stars || String(d.comment || '').trim() || Object.values(d.dishes || {}).some(Boolean))));
  function wishState() {
    if (wishDiff()) return 'Not saved yet';
    return S.me && (picksOf(S.me.wishes).length || S.me.wishOther) ? '✓ Saved. The kitchen can see your picks.' : '';
  }
  const FORMS = [
    { id: 'menu', tab: 'menu', here: () => S.view === 'kitchen' && S.ktab === 'menu', count: () => (S.draft ? draftDiff().count : 0),
      note: 'Not live yet', saveLabel: 'Save & publish', save: () => publishDraft(false), discard: () => { dropDraft(); toast('Changes discarded.'); },
      ask: (n) => `You changed ${n} thing${n > 1 ? 's' : ''} in the menu. Customers won’t see ${n > 1 ? 'them' : 'it'} until you save.` },
    { id: 'vote', tab: 'vote', here: () => S.view === 'customer' && S.tab === 'vote', count: wishDiff,
      note: 'Not saved yet', saveLabel: 'Save my picks', save: () => saveWish(), discard: () => { S.wish = null; keepForms(); toast('Picks put back as they were.'); },
      ask: () => 'You changed your picks for what we cook next. Save them so the kitchen sees them.' },
    { id: 'rate', tab: 'card', here: () => S.view === 'customer' && S.tab === 'card', count: () => rateDrafts().length,
      note: 'Not sent yet', saveLabel: 'Send rating', save: () => sendRatings(), discard: () => { S.rate = {}; keepForms(); toast('Rating cleared.'); },
      ask: (n) => `You started rating ${n > 1 ? n + ' orders' : 'an order'} but didn’t send it.` },
  ];
  FORMS.push({ id: 'cust', tab: 'members', here: () => S.view === 'kitchen' && S.ktab === 'members' && !!S.custEdit, count: custEditCount,
    note: 'Not saved yet', saveLabel: 'Save customer', save: () => saveCustomer(), discard: () => { S.custEdit = null; keepForms(true); toast('Changes discarded.'); },
    ask: () => 'You changed this customer’s details but didn’t save them.' });
  // The kitchen's half-typed order for a customer: kept on this device, and asked about before leaving.
  const KF_KEYS = ['pSize', 'cFind', 'cNew', 'cName', 'cPhone', 'cEmail', 'cSocial', 'cNote', 'cAlg', 'cAlgAsked', 'cId', 'ship', 'pickup', 'a1', 'a2', 'aCity', 'aPc', 'aPhone', 'aSafe', 'aNote'];
  const kFormCount = () => ['cName', 'cPhone', 'cEmail', 'cSocial', 'cNote', 'cAlg'].filter((k) => String(S.form[k] || '').trim()).length;
  function clearKForm() { Object.assign(S.form, { cFind: '', cNew: false, aNote: '', cName: '', cPhone: '', cEmail: '', cSocial: '', cNote: '', cAlg: '', cAlgAsked: false, cReward: false, cId: '', a1: '', a2: '', aCity: '', aPc: '', aPhone: '', aSafe: '' }); keepForms(true); }
  FORMS.push({ id: 'korder', tab: 'order', bar: false, here: () => S.view === 'customer' && S.tab === 'order' && forCustomer(), count: () => (forCustomer() ? kFormCount() : 0),
    note: 'Order not placed yet', saveLabel: 'Place their order', save: () => placeKitchenOrder(cartLines()), discard: () => { clearKForm(); toast('Customer details cleared. The bag’s still there.'); },
    ask: () => `You started an order for ${S.form.cName.trim() || 'a customer'} but haven’t placed it. It stays on this device if you leave.` });
  const activeForm = () => FORMS.find((f) => f.here() && f.count() > 0);
  // Keep unsaved picks and ratings on the phone, per account, so a reload doesn't lose them.
  let formT;
  // Typing is debounced; now = true (a discard, a successful save) writes at once. The account is taken when
  // this is called, so a sign-out straight after (which clears S.uid) can't skip the write.
  let formW = null;
  function keepForms(now) {
    clearTimeout(formT);
    const uid = S.uid;
    formW = () => {
      formW = null;
      if (!uid) return;
      store.set('suj.wishdraft.' + uid, S.wish && wishDiff() ? JSON.stringify(S.wish) : '');
      store.set('suj.ratedraft.' + uid, rateDrafts().length ? JSON.stringify(Object.fromEntries(rateDrafts())) : '');
      store.set('suj.kform.' + uid, kFormCount() ? JSON.stringify(Object.fromEntries(KF_KEYS.map((k) => [k, S.form[k]]))) : '');
      store.set('suj.cedraft.' + uid, S.custEdit && custEditCount() ? JSON.stringify(S.custEdit) : '');
    };
    if (now) formW(); else formT = setTimeout(formW, 300);
  }
  // Write any draft still waiting on the timer, before signing out or locking the kitchen.
  function flushForms() { clearTimeout(formT); if (formW) formW(); }
  function restoreForms() {
    if (!S.uid) return;
    try { const r = JSON.parse(store.get('suj.ratedraft.' + S.uid) || 'null'); if (r) S.rate = r; } catch {}
    try { const w = JSON.parse(store.get('suj.wishdraft.' + S.uid) || 'null'); if (w && w.wishes) S.wishSaved = w; } catch {}
    try { const k = JSON.parse(store.get('suj.kform.' + S.uid) || 'null'); if (k && !kFormCount()) { for (const x of KF_KEYS) if (x in k) S.form[x] = k[x]; setTimeout(() => toast(`Your unplaced order for ${S.form.cName || 'a customer'} is back.`), 300); } } catch {}
    try { const c = JSON.parse(store.get('suj.cedraft.' + S.uid) || 'null'); if (c && c.f && !S.custEdit) S.custEdit = c; } catch {}
  }
  // Repaint only the change marks and the save bar, so typing never loses focus.
  function paintDirty() {
    const diff = draftDiff(), onMenu = S.view === 'kitchen' && S.ktab === 'menu';
    if (onMenu) {
      document.querySelectorAll('#main [data-d]').forEach((el) => { const box = el.closest('.f, .check'); if (box) box.classList.toggle('changed', diff.keys.has(el.dataset.d)); });
      document.querySelectorAll('#main .edit-item').forEach((el, i) => el.classList.toggle('changed', diff.items.has(el.dataset.i != null ? +el.dataset.i : i)));
    }
    if (S.view === 'customer' && S.tab === 'vote' && S.wish) {
      const me = S.me || {};
      document.querySelectorAll('#main [data-w]').forEach((el) => { const k = el.dataset.w, now = String(S.wish[k] || '').trim(), was = String((k === 'other' ? me.wishOther : me[k]) || '').trim(); el.closest('.f')?.classList.toggle('changed', now !== was); });
      const st = $('#w-state'), txt = wishState(); if (st && st.textContent !== txt) { st.textContent = txt; st.classList.toggle('dirty', !!wishDiff()); }
      const sv = document.querySelector('#main [data-act="save-wish"]'); if (sv) sv.disabled = S.busy || !wishDiff();
    }
    FORMS.forEach((f) => { const tab = document.querySelector(`#tabs [data-v="${f.tab}"]`); if (tab) tab.classList.toggle('unsaved', f.count() > 0); });
    // A form with bar: false (the kitchen's order for a customer) keeps the leave prompt but not the bar:
    // its own Place button and the cart pill's Checkout are the way to save, and the bar would cover them.
    const form = FORMS.find((f) => f.bar !== false && f.here() && f.count() > 0), bar = $('#savebar'), was = !bar.hidden;
    bar.hidden = !form;
    if (!form) return;
    if (!was && !REDUCED) { bar.classList.remove('slide-in'); void bar.offsetWidth; bar.classList.add('slide-in'); }
    const tabs = $('#tabs').getBoundingClientRect(), cart = $('#cartbar');
    let bottom = tabs.top > innerHeight / 2 ? innerHeight - tabs.top + 10 : 16;
    if (S.view === 'customer' && tabs.top > innerHeight / 2) bottom = Math.max(bottom, 104); // clear the raised Order button
    if (cart && !cart.hidden) bottom += cart.offsetHeight + 8;
    bar.style.bottom = bottom + 'px';
    const n = form.count();
    const html = `<span class="sb-dot" aria-hidden="true"></span><span class="sb-t"><b>${n} unsaved</b><small>${form.note}</small></span>
      <button class="btn small ghost" data-act="form-discard" ${S.busy ? 'disabled' : ''}>Discard</button>
      <button class="btn small" data-act="form-save" ${S.busy ? 'disabled' : ''}>${S.busy ? 'Saving…' : form.saveLabel}</button>`;
    // Only rebuild when it changed: a repaint between press and release (a field tidied on blur) would swallow the tap.
    if (bar.dataset.html !== html) { bar.dataset.html = html; bar.innerHTML = html; }
  }
  // Ask before leaving a page with unsaved changes. go() is what the tap would have done.
  function guardLeave(form, go) {
    const n = form.count();
    const el = document.createElement('div'); el.id = 'leavedlg'; el.className = 'just-open';
    el.innerHTML = `<div class="pin-card" role="alertdialog" aria-modal="true" aria-labelledby="lv-t" aria-describedby="lv-d">
      ${mascot('wow', 64)}<h2 id="lv-t">Save your changes?</h2>
      <p id="lv-d" class="pin-msg">${esc(form.ask(n))}</p>
      <div class="lv-btns"><button class="btn" data-lv="save">${esc(form.saveLabel)}</button><button class="btn ghost" data-lv="discard">Discard changes</button><button class="btn ghost" data-lv="stay">Keep editing</button></div></div>`;
    document.body.appendChild(el);
    const close = () => el.remove();
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-lv]'); if (!b) { if (e.target === el) close(); return; }
      if (b.dataset.lv === 'stay') close();
      else if (b.dataset.lv === 'discard') { close(); form.discard(); go(); }
      else { close(); if (await form.save()) go(); }
    });
    el.querySelector('[data-lv="save"]').focus();
  }
  // Emergency PIN: the database makes a one-time PIN, signs the member out everywhere and makes them
  // choose a new PIN after signing in. The kitchen sees the PIN once, to pass on by WhatsApp or in person.
  function sheet(html) {
    const el = document.createElement('div'); el.id = 'leavedlg'; el.className = 'just-open'; el.innerHTML = html;
    document.body.appendChild(el); return el;
  }
  function emergencyPin(id) {
    const c = S.customers.find((x) => x.id === id); if (!c) return;
    const first = (c.name || 'this member').split(' ')[0];
    const el = sheet(`<div class="pin-card" role="alertdialog" aria-modal="true" aria-labelledby="ep-t" aria-describedby="ep-d">
      ${mascot('wow', 64)}<h2 id="ep-t">Emergency PIN for ${esc(first)}?</h2>
      <p id="ep-d" class="pin-msg">${esc(c.email || '')}<br>Their old PIN stops working and they are signed out on every phone. Only do this if you know it’s really them asking.</p>
      <div class="lv-btns"><button class="btn" data-ep="go">Make a one-time PIN</button><button class="btn ghost" data-ep="no">Cancel</button></div></div>`);
    el.querySelector('[data-ep="no"]').focus();
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-ep]');
      if (!b) { if (e.target === el) el.remove(); return; }
      if (b.dataset.ep === 'no' || b.dataset.ep === 'done') { el.remove(); return; }
      if (b.dataset.ep === 'copy') { const t = el.querySelector('.ep-pin').dataset.pin; try { await navigator.clipboard.writeText(t); toast('PIN copied'); } catch { toast(t); } return; }
      b.disabled = true; b.textContent = 'Making the PIN…';
      const { data: pin, error } = await S.sb.rpc('admin_reset_member_pin', { target: id });
      if (error || !/^\d{6}$/.test(String(pin || ''))) {
        console.error(error);
        const m = String(error?.message || '');
        el.querySelector('.pin-msg').textContent = /could not find|does not exist|schema cache/i.test(m) ? 'Emergency PINs aren’t switched on in the database yet. Ask whoever set up Supabase to run the latest schema.sql.' : /kitchen accounts/i.test(m) ? 'Kitchen accounts can’t get an emergency PIN.' : 'Couldn’t make a PIN. Check your connection and try again.';
        b.disabled = false; b.textContent = 'Try again';
        return;
      }
      const wa = (c.phone || '').replace(/[^\d]/g, '');
      const msg = `Hi ${first}! Your one-time Stirring Up Joy PIN is ${pin}. Sign in at ${location.host}${location.pathname} with ${c.email} and this PIN, then choose your own new PIN. 🍲`;
      el.querySelector('.pin-card').innerHTML = `${mascot('cheer', 64)}<h2 id="ep-t">One-time PIN for ${esc(first)}</h2>
        <div class="ep-pin" data-pin="${pin}" aria-label="PIN ${pin.split('').join(' ')}">${pin.split('').map((d) => `<span>${d}</span>`).join('')}</div>
        <p class="pin-msg">Pass it on now: it won’t be shown again. ${esc(first)} signs in with ${esc(c.email || 'their email')} and this PIN, then chooses a new one.</p>
        <div class="lv-btns">${wa ? `<a class="btn ok" href="https://wa.me/${wa}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">Send on WhatsApp</a>` : ''}<button class="btn ghost" data-ep="copy">Copy PIN</button><button class="btn ghost" data-ep="done">Done</button></div>`;
      toast(`${first} has a one-time PIN.`);
    });
  }
  async function saveWish() {
    const w = S.wish; let ok = false;
    await run(async () => {
      const fields = { wishes: Object.keys(w.wishes).filter((k) => w.wishes[k]), wish_other: w.other.trim(), hometown: w.hometown, area: w.area };
      await saveProfile(S.profile ? fields : { ...fields, name: S.form.name || '', phone: S.form.phone || '' });
      await loadMe(); S.wish = null; ok = true; keepForms();
    }, 'Saved. Terima kasih!');
    return ok;
  }
  async function sendRatings(only) {
    const drafts = rateDrafts().filter(([id]) => !only || id === only), ready = drafts.filter(([, d]) => d.stars);
    if (!drafts.length) return true;
    if (ready.length < drafts.length) {
      const [id] = drafts.find(([, d]) => !d.stars);
      document.querySelector(`[data-act="star"][data-o="${CSS.escape(id)}"]`)?.closest('.order')?.scrollIntoView({ block: 'center', behavior: REDUCED ? 'auto' : 'smooth' });
      toast('Pick the stars first, then send.');
      return false;
    }
    let ok = false;
    await run(async () => {
      let msg = '';
      try {
        for (const [id, d] of ready) {
          const row = { stars: d.stars, dishes: d.dishes || {}, comment: String(d.comment || '').trim() };
          if ((S.me?.ratings || {})[id]) {
            // Changing a rating: the database must allow it (see "change own rating" in schema.sql).
            const res = await S.sb.from('ratings').update(row).eq('order_id', id).select();
            if (res.error?.code === '42501' || (!res.error && Array.isArray(res.data) && !res.data.length)) { msg = 'Ratings can’t be changed just yet. Your first one still stands.'; delete S.rate[id]; continue; }
            must(res); msg ||= 'Rating changed. Saved.';
          } else {
            const res = await S.sb.from('ratings').insert({ order_id: id, ...row });
            // Already rated (another tab, a second tap that got through): keep what's saved and say so.
            if (res.error?.code === '23505') { msg = 'You’d already rated that one. Here’s what we have.'; delete S.rate[id]; continue; }
            must(res); msg ||= d.stars >= 4 ? 'Thanks for rating. Feeling generous? Share your review.' : 'Thanks for rating. Noted, and taken to heart.';
          }
          delete S.rate[id];
        }
      } finally { keepForms(); await Promise.all([loadMe(), loadSummary()]).catch(() => {}); }
      ok = true; if (msg) toast(msg);
    });
    return ok;
  }
  async function publishDraft(nb) {
    const errs = draftProblems(S.draft).filter((x) => x[0] === 'err');
    if (errs.length && !confirm(`Before you publish:\n\n${errs.map((x) => '• ' + x[1]).join('\n')}\n\nPublish anyway?`)) return false;
    const next = draftToConfig(S.draft, nb);
    if (!next.menu.length) { toast('Add at least one dish.'); return false; }
    if (!next.pickups.length) { toast('Add at least one pick-up point.'); return false; }
    let ok = false;
    await run(async () => { must(await S.sb.from('menu_config').upsert({ id: 1, data: next })); dropDraft(); if (nb) S.batchFilter = 'current'; await loadConfig(); ok = true; }, nb ? 'New batch is open' : 'Saved. The menu is live.');
    return ok;
  }
  window.addEventListener('beforeunload', (e) => { if (FORMS.some((f) => f.count() > 0)) { e.preventDefault(); e.returnValue = ''; } });

  function newDraft() {
    const c = JSON.parse(JSON.stringify(S.config || {}));
    return {
      title: c.title || '', batchId: c.batchId || '', open: !!c.open,
      closesAt: c.closesAt ? toLocalInput(c.closesAt) : '', whatsapp: c.whatsapp || '',
      pickups: (c.pickups || []).map((p) => `${p.label}${p.when ? ' | ' + p.when : ''}`).join('\n'),
      minItems: c.deal?.minItems ?? 0, off: c.deal?.off ?? 0, stamps: c.reward?.stamps ?? 6, rewardLabel: c.reward?.label || '',
      allergens: (Array.isArray(c.allergens) && c.allergens.length ? c.allergens : KITCHEN_ALLERGENS).join(', '),
      wishlist: (c.wishlist || []).join(', '), menu: c.menu || [],
      payName: c.payment?.accountName || '', paySort: c.payment?.sortCode || '', payAcc: c.payment?.accountNumber || '',
      payLink: c.payment?.link || '', payLinkLabel: c.payment?.linkLabel || '', payNote: c.payment?.note || '', payRef: !!c.payment?.showRef,
      tplInvoice: c.templates?.invoice || '', tplConfirm: c.templates?.confirm || '', tplReady: c.templates?.ready || '', tplPosted: c.templates?.posted || '', tplThanks: c.templates?.thanks || '',
      postOn: c.postage?.enabled !== false, postNormal: c.postage?.sizes?.normal ?? 3, postMedium: c.postage?.sizes?.medium ?? 5, postLarge: c.postage?.sizes?.large ?? 8, postNote: c.postage?.note || '',
    };
  }
  function toLocalInput(iso) { const d = new Date(iso); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; }
  // ---------- Menu & batch: folding sections, a compact dish list, and checks before publishing ----------
  const ME_DEFAULT_OPEN = ['menu'];
  const meOpen = () => { if (!S.meOpen) { try { S.meOpen = JSON.parse(store.get('suj.meOpen') || 'null'); } catch {} if (!Array.isArray(S.meOpen)) S.meOpen = [...ME_DEFAULT_OPEN]; } return S.meOpen; };
  const pickRowsAll = (d) => String(d.pickups || '').split('\n').map((l) => { const [label = '', when = ''] = l.split('|'); return { label: label.trim(), when: when.trim() }; });
  const setPickRows = (rows) => { S.draft.pickups = rows.map((r) => `${r.label}${r.when ? ' | ' + r.when : ''}`).join('\n'); };
  // Things to fix (err) or worth a look (warn) before the kitchen publishes.
  function draftProblems(d) {
    const P = [], named = d.menu.filter((m) => String(m.name || '').trim()), now = Date.now();
    d.menu.forEach((m, i) => {
      const nm = String(m.name || '').trim();
      if (!nm) P.push(['err', `Dish ${i + 1} has no name, so it won’t be saved.`, { dish: i }]);
      else if (!(+m.price > 0)) P.push(['err', `${nm} has no price.`, { dish: i }]);
      else if (m.freeze !== false && hasFrozenPrice(m) && +m.frozenPrice > +m.price * 2) P.push(['warn', `${nm}: the frozen price (${money(m.frozenPrice)}) is over twice the usual. Typo?`, { dish: i }]);
    });
    const seen = new Map(); named.forEach((m) => { const k = m.name.trim().toLowerCase(); seen.set(k, (seen.get(k) || 0) + 1); });
    [...seen].filter(([, n]) => n > 1).forEach(([k]) => P.push(['warn', `Two dishes are called “${named.find((m) => m.name.trim().toLowerCase() === k).name.trim()}”. Customers won’t tell them apart.`, { sec: 'menu' }]));
    if (d.open && !named.some((m) => m.available)) P.push(['err', 'Taking orders, but no dish is on sale.', { sec: 'menu' }]);
    if (d.open && d.closesAt && Date.parse(new Date(d.closesAt)) < now) P.push(['err', 'The closing time has passed, so nobody can order. Move it or untick Taking orders.', { sec: 'batch' }]);
    if (d.open && !d.closesAt) P.push(['warn', 'No closing time: orders stay open until you untick Taking orders.', { sec: 'batch' }]);
    const picks = pickRowsAll(d).filter((r) => r.label);
    if (!picks.length && !d.postOn) P.push(['err', 'No pick-up point and postage is off, so customers can’t check out.', { sec: 'pickups' }]);
    if (pickRowsAll(d).some((r) => !r.label && r.when)) P.push(['warn', 'A pick-up point has a time but no place.', { sec: 'pickups' }]);
    if (picks.some((r) => !r.when)) P.push(['warn', `${picks.filter((r) => !r.when).map((r) => r.label).join(', ')}: no day or time yet.`, { sec: 'pickups' }]);
    if (!String(d.payAcc || '').trim() && !/^https:\/\//.test(String(d.payLink || '').trim())) P.push(['warn', 'No bank details or payment link: customers will be told you’ll send them on WhatsApp.', { sec: 'payment' }]);
    if (!String(d.whatsapp || '').replace(/\D/g, '')) P.push(['warn', 'No WhatsApp number for customers to reach you.', { sec: 'batch' }]);
    if (d.postOn && !(+d.postNormal >= 0)) P.push(['warn', 'Postage is on but the normal box has no price.', { sec: 'postage' }]);
    const noPhoto = named.filter((m) => m.available && !m.photo).length;
    if (noPhoto) P.push(['tip', `${noPhoto} dish${noPhoto === 1 ? '' : 'es'} on sale ${noPhoto === 1 ? 'has' : 'have'} no photo. Dishes with photos sell better.`, { sec: 'menu' }]);
    return P;
  }
  function checksHtml(d) {
    const P = draftProblems(d), errs = P.filter((x) => x[0] === 'err').length;
    if (!P.length) return '<div class="me-ok">✓ Everything checks out.</div>';
    return `<div class="me-check ${errs ? 'has-err' : ''}"><div class="mc-h"><b>${errs ? `${errs} thing${errs === 1 ? '' : 's'} to fix before you publish` : 'Worth a look before you publish'}</b><small>${P.length} note${P.length === 1 ? '' : 's'}</small></div>
      <ul>${P.map(([lv, t, at]) => `<li class="mc-${lv}"><span>${lv === 'err' ? '⚠︎' : lv === 'warn' ? '•' : '💡'} ${esc(t)}</span><button type="button" class="linkish" data-act="me-fix" ${at.dish != null ? `data-i="${at.dish}"` : `data-v="${at.sec}"`}>Fix</button></li>`).join('')}</ul></div>`;
  }
  const paintChecks = () => { const el = document.getElementById('me-checks'); if (el && S.draft) el.innerHTML = checksHtml(S.draft); };
  function meSec(key, icon, title, summary, body) {
    const open = meOpen().includes(key);
    return `<section class="me-sec ${open ? 'open' : ''}" id="me-${key}"><button type="button" class="me-head" data-act="me-sec" data-v="${key}" aria-expanded="${open}">
        <span class="me-ic" aria-hidden="true">${icon}</span><span class="me-t"><b>${title}</b><small>${summary}</small></span><span class="me-chev" aria-hidden="true">▾</span></button>
      ${open ? `<div class="me-body">${body}</div>` : ''}</section>`;
  }
  function dishEditor(m, i, cats) {
    return `<div class="dish-ed">
      <div class="de-photo">${thumb(m)}<div><label class="btn small ghost">${m.photo ? 'Change photo' : 'Add photo'}<input class="sr" type="file" accept="image/*" id="ph-${i}" data-photo="${i}"></label>${m.photo ? `<button type="button" class="linkish" data-act="me-nophoto" data-i="${i}">Remove photo</button>` : ''}<small class="hint">Square-ish photos look best. Under 5 MB.</small></div></div>
      <div class="grid2">
        <label class="f">Dish name <span class="h">Required</span><input type="text" id="m-name-${i}" data-m="${i}" data-k="name" value="${esc(m.name)}" maxlength="80" placeholder="e.g. Pempek kapal selam"></label>
        <label class="f">Price (£) <span class="h">Required</span><input type="number" step="0.5" min="0" inputmode="decimal" id="m-price-${i}" data-m="${i}" data-k="price" value="${esc(m.price)}"></label>
        <label class="f">Category <span class="h">Groups dishes on the menu</span><input type="text" id="m-cat-${i}" data-m="${i}" data-k="category" value="${esc(m.category || '')}" list="me-cats" placeholder="e.g. Street food"></label>
        <label class="f">Unit <span class="h">Optional</span><input type="text" id="m-unit-${i}" data-m="${i}" data-k="unit" value="${esc(m.unit || '')}" placeholder="e.g. /pack of 5"></label>
      </div>
      <label class="f">What’s in it <span class="h">Customers read this; mention anything spicy</span><textarea id="m-desc-${i}" data-m="${i}" data-k="desc" rows="2" maxlength="300">${esc(m.desc || '')}</textarea></label>
      <div class="de-group"><b>Fresh or frozen</b>
        <div class="grid2">
          <label class="f">Usual preparation <span class="h">What “not frozen” means</span><input type="text" id="m-prep-${i}" data-m="${i}" data-k="prep" value="${esc(m.prep || '')}" placeholder="Fresh" maxlength="40"></label>
          <label class="f">Frozen price (£) <span class="h">Empty = same price</span><input type="number" step="0.5" min="0" inputmode="decimal" id="m-fprice-${i}" data-m="${i}" data-k="frozenPrice" value="${esc(m.frozenPrice ?? '')}" ${m.freeze === false ? 'disabled' : ''}></label>
        </div>
        <label class="check"><input type="checkbox" id="m-fr-${i}" data-m="${i}" data-k="freeze" ${m.freeze !== false ? 'checked' : ''}><span>Customers can choose ❄ Frozen</span></label>
      </div>
      <label class="f">Special note <span class="h">Shown on the dish, e.g. “Keep frozen. Steam 10 min.”</span><input type="text" id="m-note-${i}" data-m="${i}" data-k="note" value="${esc(m.note || '')}" maxlength="140"></label>
      <div class="de-actions">
        <button type="button" class="btn small ghost" data-act="me-move" data-i="${i}" data-v="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move up">↑ Up</button>
        <button type="button" class="btn small ghost" data-act="me-move" data-i="${i}" data-v="1" ${i === S.draft.menu.length - 1 ? 'disabled' : ''} aria-label="Move down">↓ Down</button>
        <button type="button" class="btn small ghost" data-act="me-dup" data-i="${i}">Duplicate</button>
        <button type="button" class="btn small ghost danger" data-act="del-item" data-i="${i}">Remove</button>
        <button type="button" class="btn small" data-act="me-dish" data-i="${i}">Done</button>
      </div>
      ${cats.length ? `<datalist id="me-cats">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>` : ''}
    </div>`;
  }
  function menuEditor() {
    const d = ensureDraft(), q = String(S.meQ || '').trim().toLowerCase(), cat = S.meCat || '';
    const cats = [...new Set(d.menu.map((m) => String(m.category || '').trim()).filter(Boolean))];
    const onSale = d.menu.filter((m) => m.available && String(m.name || '').trim()).length;
    const picks = pickRowsAll(d), pickNames = picks.filter((r) => r.label).map((r) => r.label);
    const closes = d.closesAt ? fmtDate(new Date(d.closesAt).toISOString(), { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'no closing time';
    const tplN = ['tplInvoice', 'tplConfirm', 'tplReady', 'tplPosted', 'tplThanks'].filter((k) => String(d[k] || '').trim()).length;
    const show = (m) => (!q || [m.name, m.desc, m.category].some((v) => String(v || '').toLowerCase().includes(q))) && (!cat || String(m.category || '').trim() === cat);
    const sw = (id, key, on, label, kind = 'd') => `<label class="me-switch"><input type="checkbox" id="${id}" data-${kind}="${key}" ${on ? 'checked' : ''}><span class="sw" aria-hidden="true"></span><span>${label}</span></label>`;
    return `${reelCard()}
    <div id="me-checks">${checksHtml(d)}</div>
    ${meSec('batch', '🗓️', 'This batch', esc(`${d.open ? 'Taking orders' : 'Closed'} · ${closes}${d.title ? ' · ' + d.title : ''}`), `
      ${sw('d-open', 'open', d.open, '<b>Taking orders</b><small>Untick to close the shop without losing anything</small>')}
      <div class="grid2">
        <label class="f">Batch name <span class="h">Shown under “Open Pre-Order”</span><input type="text" id="d-title" data-d="title" value="${esc(d.title)}" placeholder="e.g. Street food, sambal & martabak"></label>
        <label class="f">Orders close <span class="h">Your local time</span><input type="datetime-local" id="d-close" data-d="closesAt" value="${esc(d.closesAt)}"></label>
        <label class="f">WhatsApp for customers <span class="h">With country code, e.g. +44 7…</span><input type="tel" id="d-wa" data-d="whatsapp" value="${esc(d.whatsapp)}"></label>
      </div>`)}
    ${meSec('menu', '🍲', 'Menu', `${d.menu.length} dish${d.menu.length === 1 ? '' : 'es'} · ${onSale} on sale`, `
      <div class="me-tools">
        <button class="btn small" data-act="add-item">+ Add dish</button>
        <input type="search" id="me-q" data-meq="1" value="${esc(S.meQ || '')}" placeholder="Search dishes" aria-label="Search dishes" autocomplete="off">
      </div>
      ${cats.length > 1 ? `<div class="chips me-cats" role="group" aria-label="Category">${[['', 'All'], ...cats.map((c) => [c, c])].map(([v, l]) => `<button data-act="me-cat" data-v="${esc(v)}" aria-pressed="${cat === v}">${esc(l)}<small>${v ? d.menu.filter((m) => String(m.category || '').trim() === v).length : d.menu.length}</small></button>`).join('')}</div>` : ''}
      <div class="me-list">${d.menu.map((m, i) => { const open = S.meDish === i, nm = String(m.name || '').trim(), bad = !nm || !(+m.price > 0);
        return `<div class="edit-item dish-row ${open ? 'open' : ''} ${bad ? 'bad' : ''} ${m.available ? '' : 'off'}" data-i="${i}" ${show(m) || open ? '' : 'hidden'}>
          <div class="dr-row">
            <button type="button" class="dr-main" data-act="me-dish" data-i="${i}" aria-expanded="${open}">${thumb(m)}<span class="dr-txt"><b class="dr-name">${esc(nm || 'Unnamed dish')}</b><small><span class="dr-price">${+m.price > 0 ? money(m.price) : 'No price'}</span>${m.freeze !== false && hasFrozenPrice(m) && +m.frozenPrice !== +m.price ? ` · ❄ ${money(m.frozenPrice)}` : ''}${m.category ? ' · ' + esc(m.category) : ''}</small>
              <span class="dr-badges">${m.freeze !== false ? '<i>❄ can freeze</i>' : ''}${m.note ? '<i>note</i>' : ''}${!m.photo ? '<i class="warn">no photo</i>' : ''}${bad ? '<i class="err">needs ' + (!nm ? 'a name' : 'a price') + '</i>' : ''}</span></span></button>
            <label class="me-switch sm" title="On sale this batch"><input type="checkbox" id="m-av-${i}" data-m="${i}" data-k="available" ${m.available ? 'checked' : ''}><span class="sw" aria-hidden="true"></span><span class="sr">On sale</span></label>
          </div>
          ${open ? dishEditor(m, i, cats) : ''}
        </div>`; }).join('')}</div>
      ${q || cat ? `<p class="hint">${d.menu.filter(show).length} of ${d.menu.length} shown. <button type="button" class="linkish" data-act="me-cat" data-v="" data-clear="1">Show all</button></p>` : ''}
      <div class="menu-io"><button class="btn small ghost" data-act="menu-export">Export to Excel</button><label class="btn small ghost">Import from Excel<input class="sr" type="file" accept=".csv,text/csv" id="menu-import"></label><span class="hint">Export, edit in Excel, save as CSV, import. Nothing goes live until you save.</span></div>`)}
    ${meSec('pickups', '📍', 'Pick-up points', pickNames.length ? esc(pickNames.join(' · ')) : 'None yet', `
      <div class="pk-rows">${picks.map((r, i) => `<div class="pk-row"><label class="f">Place<input type="text" data-pk="${i}" data-pf="label" value="${esc(r.label)}" placeholder="e.g. UCL"></label><label class="f">Day and time<input type="text" data-pk="${i}" data-pf="when" value="${esc(r.when)}" placeholder="e.g. Thu 5 Nov, 3–4 pm"></label><button type="button" class="pk-x" data-act="pk-del" data-i="${i}" aria-label="Remove ${esc(r.label || 'this pick-up point')}">✕</button></div>`).join('')}</div>
      <button type="button" class="btn small ghost" data-act="pk-add">+ Add pick-up point</button>
      <p class="hint" style="margin:0">Customers pick one at checkout. Renaming a place doesn’t change orders already placed.</p>`)}
    ${meSec('batchdeal', '🏷', 'Batch deal', +d.minItems >= 2 && +d.off > 0 ? esc(`${money(d.off)} off every ${d.minItems} portions`) : 'Off', `
      <div class="grid2">
        <label class="f">For every <span class="h">Portions in one order, e.g. 3</span><input type="number" min="0" max="50" step="1" inputmode="numeric" id="d-min" data-d="minItems" value="${esc(d.minItems || '')}" placeholder="3"></label>
        <label class="f">Take off (£) <span class="h">e.g. 1</span><input type="number" min="0" max="50" step="0.5" inputmode="decimal" id="d-off" data-d="off" value="${esc(d.off || '')}" placeholder="1"></label>
      </div>
      <p class="hint" style="margin:0">Applies to orders placed or edited from now on, and repeats: £1 off every 3 means £2 off for 6. It shows on the invoice and the payment message as “Batch deal”. Leave empty for no deal.</p>`)}
    ${meSec('deal', '🎁', 'Joy Card', esc(`${d.stamps} stamps = ${d.rewardLabel || 'a reward'}`), `
      <div class="grid2">
        <label class="f">Stamps for a reward <span class="h">One stamp per collected order</span><input type="number" min="2" max="12" id="d-stamps" data-d="stamps" value="${esc(d.stamps)}"></label>
        <label class="f">The reward<input type="text" id="d-reward" data-d="rewardLabel" value="${esc(d.rewardLabel)}" placeholder="e.g. a free portion (up to £8)"></label>
      </div>`)}
    ${meSec('postage', '📦', 'Postage', d.postOn ? esc(`On · ${money(d.postNormal)} / ${money(d.postMedium)} / ${money(d.postLarge)}`) : 'Off', `
      ${sw('d-post', 'postOn', d.postOn, '<b>Offer postage</b><small>Customers can choose Post at checkout</small>')}
      <p class="hint" style="margin:0">Customers pay the normal box. On a posted order you can switch it to medium, large or a custom amount; the total follows.</p>
      <div class="grid3">
        <label class="f">Normal box (£)<input type="number" min="0" step="0.1" id="d-pnormal" data-d="postNormal" value="${esc(d.postNormal)}"></label>
        <label class="f">Medium box (£)<input type="number" min="0" step="0.1" id="d-pmedium" data-d="postMedium" value="${esc(d.postMedium)}"></label>
        <label class="f">Large box (£)<input type="number" min="0" step="0.1" id="d-plarge" data-d="postLarge" value="${esc(d.postLarge)}"></label>
      </div>
      <label class="f">Note at checkout <span class="h">Optional: courier, when it’s sent</span><input type="text" id="d-pnote2" data-d="postNote" value="${esc(d.postNote)}" placeholder="Evri, insulated box, sent on pick-up day." maxlength="200"></label>`)}
    ${meSec('payment', '💷', 'Payment', d.payAcc ? esc(`Bank ••${String(d.payAcc).slice(-4)}${d.payLink ? ' · ' + (d.payLinkLabel || 'link') : ''}`) : d.payLink ? esc(d.payLinkLabel || 'Payment link') : 'Not set up', `
      <div class="grid2">
        <label class="f">Account name <span class="h">Shown as “Name:” in messages and invoices</span><input type="text" id="d-pname" data-d="payName" value="${esc(d.payName)}" placeholder="e.g. Shinta Ajeng Mawarsri"></label>
        <label class="f">Sort code<input type="text" id="d-psort" data-d="paySort" value="${esc(d.paySort)}" placeholder="00-00-00" inputmode="numeric"></label>
        <label class="f">Account number<input type="text" id="d-pacc" data-d="payAcc" value="${esc(d.payAcc)}" inputmode="numeric"></label>
        <label class="f">Payment link <span class="h">Optional: Revolut, Monzo or PayPal (https://…)</span><input type="text" id="d-plink" data-d="payLink" value="${esc(d.payLink)}" placeholder="https://revolut.me/…"></label>
        <label class="f">Link button name<input type="text" id="d-plabel" data-d="payLinkLabel" value="${esc(d.payLinkLabel)}" placeholder="Revolut"></label>
        <label class="f">Note under the details <span class="h">Optional</span><input type="text" id="d-pnote" data-d="payNote" value="${esc(d.payNote)}" placeholder="Please pay within 24 hours to keep your order."></label>
      </div>
      ${sw('d-pref', 'payRef', d.payRef, '<b>Show the order code</b><small>On invoices and as the payment reference. Off: they show only Name, Sort code and Account</small>')}`)}
    ${meSec('allergens', '⚠️', 'Allergens', esc(String(d.allergens || '').split(',').filter((x) => x.trim()).length + ' listed · apply to every dish'), `
      <label class="f">Allergens used in our kitchen <span class="h">Applies to every dish for now. Use the UK’s 14 names: ${ALLERGENS.join(', ')}</span><textarea id="d-alg" data-d="allergens" rows="2">${esc(d.allergens)}</textarea></label>`)}
    ${meSec('vote', '🗳️', 'Cook next? choices', esc(String(d.wishlist || '').split(',').filter((x) => x.trim()).length + ' dishes to vote for'), `
      <label class="f">Dishes customers can vote for <span class="h">Comma-separated</span><textarea id="d-wish" data-d="wishlist" rows="2">${esc(d.wishlist)}</textarea></label>`)}
    ${meSec('templates', '💬', 'Message templates', tplN ? `${tplN} customised` : 'Using our defaults', `
      <p class="hint" style="margin:0">Fill-ins: {name} {code} {items} {total} {discount} {postage} {adjust} {pickup} {address} {where} {pay} {date} {special_request}. Empty = our default. You can still edit each message before sending.</p>
      ${[['tplInvoice', 'invoice'], ['tplConfirm', 'confirm'], ['tplReady', 'ready'], ['tplPosted', 'posted'], ['tplThanks', 'thanks']].map(([f, k]) => `<label class="f">${TPL[k][0]}<textarea id="d-${f}" data-d="${f}" rows="4" placeholder="${esc(TPL[k][1])}">${esc(d[f] || '')}</textarea></label>`).join('')}`)}
    <div class="row sec" style="justify-content:space-between">
      <button class="btn ghost" data-act="new-batch" ${S.busy ? 'disabled' : ''}>Start a new batch</button>
      <span class="hint">${isDirty() ? 'Save your changes with the bar at the bottom.' : 'Everything is saved.'}</span>
    </div>
    <p class="hint">“Start a new batch” keeps old orders under their batch and gives the cook list a clean start.</p>`;
  }
  // ---------- menu as a spreadsheet (CSV: opens and saves in Excel, Numbers and Google Sheets) ----------
  const MENU_COLS = ['id', 'name', 'price', 'frozen_price', 'can_freeze', 'usual_prep', 'unit', 'category', 'description', 'special_note', 'on_sale', 'photo'];
  const csvCell = (v) => { const t = String(v ?? ''); return /[",\n\r;]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  function exportMenu() {
    const d = ensureDraft(), yes = (b) => (b ? 'yes' : 'no');
    const rows = d.menu.map((m) => [m.id || '', m.name, +m.price || 0, hasFrozenPrice(m) ? +m.frozenPrice : '', yes(m.freeze !== false), m.prep || 'Fresh', m.unit || '', m.category || '', m.desc || '', m.note || '', yes(!!m.available), m.photo || '']);
    const csv = '\ufeff' + [MENU_COLS, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `stirring-up-joy-menu-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Menu exported. Edit it in Excel, save as CSV, then Import.');
  }
  // Reads CSV saved by Excel in any locale: comma, semicolon or tab, quoted cells, a BOM.
  function parseCsv(text) {
    text = text.replace(/^\ufeff/, '');
    const first = text.split(/\r?\n/)[0] || '', sep = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === sep) { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((c) => String(c).trim()));
  }
  async function importMenu(file) {
    let rows;
    try { rows = parseCsv(await file.text()); } catch { return toast('Couldn’t read that file. Save it from Excel as CSV and try again.'); }
    const head = (rows.shift() || []).map((h) => String(h).trim().toLowerCase().replace(/\s+/g, '_'));
    if (!head.includes('name') || !head.includes('price')) return toast('That file needs “name” and “price” columns. Export the menu first and edit that.');
    const col = (r, k) => { const i = head.indexOf(k); return i < 0 ? undefined : String(r[i] ?? '').trim(); };
    const bool = (v, dflt) => (v === undefined || v === '' ? dflt : /^(y|yes|true|1|ya|✓)$/i.test(v));
    const num = (v) => { const t = String(v ?? '').replace(/[£\s]/g, '').replace(',', '.'); return t === '' ? NaN : +t; };
    const d = ensureDraft(), used = new Set(), next = [], skipped = [];
    rows.forEach((r, i) => {
      const name = col(r, 'name'), price = num(col(r, 'price'));
      if (!name) return skipped.push(`row ${i + 2}: no name`);
      if (!(price >= 0)) return skipped.push(`row ${i + 2} (${name}): price isn’t a number`);
      const id = col(r, 'id'), ex = d.menu.find((m) => !used.has(m) && ((id && m.id === id) || m.name.trim().toLowerCase() === name.toLowerCase()));
      if (ex) used.add(ex);
      const fp = num(col(r, 'frozen_price'));
      next.push({ ...(ex || {}), ...(ex?.id ? { id: ex.id } : id ? { id } : {}), name, price,
        frozenPrice: fp >= 0 ? fp : '', freeze: bool(col(r, 'can_freeze'), ex ? ex.freeze !== false : true), prep: col(r, 'usual_prep') ?? ex?.prep ?? '',
        unit: col(r, 'unit') ?? ex?.unit ?? '', category: col(r, 'category') ?? ex?.category ?? '', desc: col(r, 'description') ?? ex?.desc ?? '',
        note: col(r, 'special_note') ?? ex?.note ?? '', available: bool(col(r, 'on_sale'), ex ? !!ex.available : true), ...(col(r, 'photo') ? { photo: col(r, 'photo') } : {}) });
    });
    if (!next.length) return toast('No dishes found in that file.');
    const added = next.length - used.size, removed = d.menu.length - used.size;
    const msg = `Import ${next.length} dish${next.length === 1 ? '' : 'es'}?\n\n• ${used.size} updated\n• ${added} new${removed ? `\n• ${removed} not in the file will be removed` : ''}${skipped.length ? `\n• ${skipped.length} row${skipped.length === 1 ? '' : 's'} skipped: ${skipped.slice(0, 3).join('; ')}` : ''}\n\nNothing goes live until you save.`;
    if (!confirm(msg)) return;
    d.menu = next; keepDraft(); render();
    toast(`Menu imported: ${next.length} dishes. Check it, then save to publish.`);
  }
  // The batch's orders as a CSV, in the same columns as the kitchen's old order app (plus code and money).
  function exportOrders() {
    const os = batchOrders(), yes = (v) => v || '';
    const head = ['Date', 'Code', 'Customer', 'WhatsApp', 'Phone', 'Social', 'Order type', 'Pickup location', 'Address', 'Items', 'Subtotal', 'Discount', 'Postage', 'Adjustment', 'Total', 'Status', 'Paid', 'Special request', 'Note'];
    const rows = os.map((o) => { const n = orderNotes(o), c = o.customer || {}; return [String(o.createdAt || '').slice(0, 10), o.code, o.name, yes(c.phone), yes(c.phone2), yes(c.social), o.fulfilment === 'post' ? 'postage' : 'pickup', o.fulfilment === 'post' ? '' : String(o.pickup || '').split(' · ')[0], addrText(o.address), (o.lines || []).map((l) => `${l.name} x${l.qty}${l.frozen ? ' (Frozen)' : ''}`).join('; '), money(o.subtotal), money(o.discount), money(o.postFee), o.adjust ? (o.adjust < 0 ? '-' : '') + money(Math.abs(o.adjust)) : '', money(o.total), STATUS[o.status] || o.status, o.paidAt ? money(o.paidAmount ?? o.total) : '', [n.alg && 'ALLERGIES: ' + n.alg, n.req].filter(Boolean).join(' | '), n.kn]; });
    const csv = '\ufeff' + [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `stirring-up-joy-orders-${(S.batchFilter === 'current' ? cfg().batchId : S.batchFilter) || 'all'}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast(`${os.length} order${os.length === 1 ? '' : 's'} exported.`);
  }
  const saveFile = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  const today = () => new Date().toISOString().slice(0, 10);
  // ---------- customers as a spreadsheet: export, edit in Excel, import (adds new ones, updates the rest) ----------
  const CUST_COLS = ['id', 'name', 'whatsapp', 'other_phone', 'instagram_or_threads', 'email', 'address_line1', 'address_line2', 'city', 'postcode', 'courier_phone', 'safe_place', 'hometown', 'area', 'joined', 'orders', 'spent', 'stamps_on_card', 'rewards_used'];
  function exportCustomers() {
    const rows = (S.customers || []).map((c) => { const a = c.address || {}, os = ordersOf(c).filter((o) => o.status !== 'cancelled'), k = card(c);
      return [c.id, c.name || '', c.phone || '', c.phone2 || '', c.social || '', c.email || '', a.line1 || '', a.line2 || '', a.city || '', a.postcode || '', a.phone || '', a.safe || '', c.hometown || '', c.area || '',
        String(c.joinedAt || '').slice(0, 10), os.length, os.reduce((t, o) => t + (+o.total || 0), 0).toFixed(2), k.onCard, k.redeemed]; });
    saveFile(`stirring-up-joy-customers-${today()}.csv`, '﻿' + [CUST_COLS, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
    toast(`${rows.length} customer${rows.length === 1 ? '' : 's'} exported.`);
  }
  async function importCustomers(file) {
    let rows;
    try { rows = parseCsv(await file.text()); } catch { return toast('Couldn’t read that file. Save it from Excel as CSV and try again.'); }
    const head = (rows.shift() || []).map((h) => String(h).trim().toLowerCase().replace(/[\s/]+/g, '_'));
    if (!head.includes('name')) return toast('That file needs a “name” column. Export customers first and edit that.');
    const col = (r, ...ks) => { for (const k of ks) { const i = head.indexOf(k); if (i >= 0) return String(r[i] ?? '').trim(); } return ''; };
    const byId = new Map((S.customers || []).map((c) => [c.id, c])), list = [], skipped = [];
    rows.forEach((r, i) => {
      const name = col(r, 'name'), phone = col(r, 'whatsapp', 'phone'), social = col(r, 'instagram_or_threads', 'instagram', 'social');
      if (!name) return skipped.push(`row ${i + 2}: no name`);
      if (phoneKey(phone).length < 8 && !socialKey(social)) return skipped.push(`row ${i + 2} (${name}): no WhatsApp or Instagram`);
      const id = col(r, 'id'), known = byId.get(id) || matchCustomer({ phone, social });
      list.push({ known, body: { action: 'save-customer', member_id: known?.id || undefined, name, phone, phone2: col(r, 'other_phone', 'phone2'), social, email: known ? '' : col(r, 'email'),
        address: { line1: col(r, 'address_line1', 'address'), line2: col(r, 'address_line2'), city: col(r, 'city'), postcode: col(r, 'postcode'), phone: col(r, 'courier_phone'), safe: col(r, 'safe_place') } } });
    });
    if (!list.length) return toast(skipped.length ? `Nothing to import: ${skipped[0]}.` : 'No customers found in that file.');
    const upd = list.filter((x) => x.known).length;
    if (!confirm(`Import ${list.length} customer${list.length === 1 ? '' : 's'}?\n\n• ${upd} updated (name, numbers, Instagram, address)\n• ${list.length - upd} new, each with a Joy Card${skipped.length ? `\n• ${skipped.length} skipped: ${skipped.slice(0, 3).join('; ')}${skipped.length > 3 ? '…' : ''}` : ''}\n\nNobody is removed.`)) return;
    let ok = 0; const failed = [];
    await run(async () => {
      for (const [n, x] of list.entries()) {
        const res = (await S.sb.functions.invoke('kitchen-order', { body: x.body })).data;
        if (res?.result === 'ok') ok++; else failed.push(`${x.body.name}: ${res?.message || 'not saved'}`);
        if (n % 5 === 4) toast(`Importing… ${n + 1} of ${list.length}`);
      }
      await loadAdmin();
    });
    toast(failed.length ? `${ok} imported. ${failed.length} not: ${failed.slice(0, 2).join('; ')}${failed.length > 2 ? '…' : ''}.` : `${ok} customer${ok === 1 ? '' : 's'} imported.`);
  }
  // A customer already on the list with this WhatsApp number (any UK format) or Instagram/Threads handle.
  const matchCustomer = ({ phone, social }) => { const k = phoneKey(phone), sk = socialKey(social); return (S.customers || []).find((c) => (k.length >= 8 && [c.phone, c.phone2].some((x) => phoneKey(x) === k)) || (sk && socialKey(c.social) === sk)) || null; };
  // ---------- orders backup and restore ----------
  // Backup: every order, every batch, exactly as stored (one JSON file). Restore: puts back the orders in a backup
  // that are missing here, unchanged (prices, status, payments, dates). It never changes or doubles an existing one.
  async function backupOrders() {
    await run(async () => {
      const all = must(await S.sb.from('orders').select('*').order('created_at', { ascending: true }).limit(50000)) || [];
      saveFile(`stirring-up-joy-orders-backup-${today()}.json`, JSON.stringify({ app: 'stirring-up-joy', kind: 'orders', made: new Date().toISOString(), count: all.length, orders: all }, null, 1), 'application/json');
      toast(`Backup saved: ${all.length} order${all.length === 1 ? '' : 's'}. Keep the file somewhere safe.`);
    });
  }
  async function restoreOrders(file) {
    let data;
    try { data = JSON.parse(await file.text()); } catch { return toast('That isn’t a Stirring Up Joy backup file.'); }
    const rows = Array.isArray(data) ? data : data?.orders;
    if (!Array.isArray(rows) || !rows.every((o) => o && o.id && o.code && Array.isArray(o.lines))) return toast('That isn’t a Stirring Up Joy orders backup.');
    let ids; try { ids = must(await S.sb.from('orders').select('id').limit(50000)) || []; } catch (e) { return toast(explain(e)); }
    const have = new Set(ids.map((o) => o.id)), missing = rows.filter((o) => !have.has(o.id));
    if (!missing.length) return toast(`All ${rows.length} orders in that backup are already here. Nothing to restore.`);
    if (!confirm(`Restore ${missing.length} missing order${missing.length === 1 ? '' : 's'} from this backup${data.made ? ` (${fmtDate(data.made)})` : ''}?\n\n${rows.length - missing.length} already here stay exactly as they are. Restored orders keep their prices, status and payments.`)) return;
    await run(async () => {
      let done = 0, skipped = 0;
      for (let i = 0; i < missing.length; i += 200) { const r = must(await S.sb.rpc('admin_restore_orders', { rows: missing.slice(i, i + 200) })); done += +r?.restored || 0; skipped += +r?.skipped || 0; }
      await loadAdmin();
      toast(`${done} order${done === 1 ? '' : 's'} restored.${skipped ? ` ${skipped} skipped (their customer isn’t here any more).` : ''}`);
    });
  }
  // The kitchen edits a placed order: dishes and quantities, fresh/frozen, pick-up or post, the customer's
  // special request and allergies, its own note, and a price adjustment. The database re-prices it.
  function openOrderEdit(id) {
    const o = findOrder(id); if (!o) return;
    const n = orderNotes(o), a = o.address || {};
    const st = { lines: (o.lines || []).map((l) => ({ id: l.id, name: l.name, qty: l.qty, frozen: !!l.frozen, price: +l.price })), way: o.fulfilment === 'post' ? 'post' : 'pickup', pickup: o.pickupId,
      a1: a.line1 || '', a2: a.line2 || '', aCity: a.city || '', aPc: a.postcode || '', aPhone: a.phone || '', aSafe: a.safe || '', aNote: a.note || '', alg: n.alg, req: n.req, kn: n.kn, adj: o.adjust ? String(o.adjust) : '', why: o.adjustReason, busy: false };
    const start = JSON.stringify(st);
    const el = document.createElement('div'); el.id = 'editdlg'; el.className = 'just-open';
    const priceOf = (l) => { const m = menu().find((x) => x.id === l.id); return m ? (l.frozen && m.freeze !== false ? frozenPrice(m) : +m.price) : l.price; };
    const est = () => { const qty = st.lines.reduce((s2, l) => s2 + (+l.qty || 0), 0), sub = st.lines.reduce((s2, l) => s2 + (+l.qty || 0) * priceOf(l), 0), d = batchDeal(), disc = +d.minItems > 0 ? Math.min(Math.floor(qty / +d.minItems) * (+d.off || 0), sub) : 0;
      // Like admin_edit_order: an order switched to Post, or still 'tbc', has postage to confirm (£0) until the kitchen picks a box.
      const tbc = st.way === 'post' && !(o.fulfilment === 'post' && o.postSize !== 'tbc');
      const fee = st.way === 'post' && !tbc ? o.postFee : 0; return { sub, disc, fee, tbc, adj: +st.adj || 0, total: Math.max(0, sub - disc + fee + (+st.adj || 0)) }; };
    const pickups = [...(cfg().pickups || []), ...(o.fulfilment === 'pickup' && !(cfg().pickups || []).some((p) => p.id === o.pickupId) ? [{ id: o.pickupId, label: String(o.pickup).split(' · ')[0], when: 'older batch' }] : [])];
    const inp = (k, label, extra = '') => `<label class="f">${label}<input type="text" data-ed="${k}" value="${esc(st[k])}" ${extra}></label>`;
    const sumHtml = () => { const t = est(); return `<div class="sum ed-sum"><div><span>Dishes</span><span>${money(t.sub)}</span></div>${t.disc ? `<div class="deal"><span>${esc(batchDealLabel())}</span><span>−${money(t.disc)}</span></div>` : ''}${st.way === 'post' ? `<div class="ed-post${t.tbc ? ' tbc' : ''}"><span>Postage</span><span>${t.tbc ? 'to confirm' : money(t.fee)}</span></div>` : ''}${t.adj ? `<div><span>${esc(st.why || (t.adj < 0 ? 'Discount' : 'Adjustment'))}</span><span>${t.adj < 0 ? '−' : '+'}${money(Math.abs(t.adj))}</span></div>` : ''}<div class="tot"><span>${t.tbc ? 'New total, before postage' : 'New total'}</span><span>${money(t.total)}</span></div></div>`; };
    const paint = () => {
      el.innerHTML = `<div class="pin-card msg-card edit-card" role="dialog" aria-modal="true" aria-labelledby="ed-t">
        <h2 id="ed-t">Edit ${esc(o.code)}</h2><p class="hint" style="margin:0">${esc(o.name)} · prices come from the current menu</p>
        <div class="ed-lines">${st.lines.map((l, i) => { const m = menu().find((x) => x.id === l.id); return `<div class="ed-line${l.qty ? '' : ' ed-gone'}"><span class="ed-n"><b>${esc(l.name)}</b>${m && m.freeze !== false ? `<button type="button" class="frz-t" data-ed-act="frz" data-i="${i}" aria-pressed="${l.frozen}">${l.frozen ? '❄ Frozen' : esc(m.prep || 'Fresh')}</button>` : l.frozen ? ' <span class="frz">❄ Frozen</span>' : ''}<small>${l.qty ? `${money(priceOf(l))} each` : 'Removed · tap + to undo'}</small></span>
          <div class="step"><button type="button" data-ed-act="dec" data-i="${i}" aria-label="One less" ${l.qty ? '' : 'disabled'}>−</button><output>${l.qty}</output><button type="button" data-ed-act="inc" data-i="${i}" aria-label="One more">+</button></div></div>`; }).join('')}</div>
        <label class="f">Add a dish<select data-ed-act="add"><option value="">Choose…</option>${menu().map((m) => `<option value="${esc(m.id)}">${esc(m.name)} · ${money(m.price)}${m.available ? '' : ' (sold out)'}</option>`).join('')}</select></label>
        <div class="seg mini" role="group" aria-label="Pick up or post"><button type="button" data-ed-act="way" data-v="pickup" aria-pressed="${st.way === 'pickup'}">Pick up</button><button type="button" data-ed-act="way" data-v="post" aria-pressed="${st.way === 'post'}">Post</button></div>
        ${st.way === 'post' ? `<div class="grid2">${inp('a1', 'Address', 'maxlength="120"')}${inp('a2', 'Flat or building', 'maxlength="120"')}${inp('aCity', 'Town or city', 'maxlength="60"')}${inp('aPc', 'Postcode', 'maxlength="12"')}${inp('aPhone', 'Phone for the courier', 'maxlength="30"')}${inp('aSafe', 'Safe place', 'maxlength="120"')}${inp('aNote', 'Postage note', 'maxlength="200"')}</div>`
          : `<label class="f">Pick-up point<select data-ed="pickup">${pickups.map((p) => `<option value="${esc(p.id)}" ${st.pickup === p.id ? 'selected' : ''}>${esc(p.label)}${p.when ? ' · ' + esc(p.when) : ''}</option>`).join('')}</select></label>`}
        ${inp('alg', 'Allergies', 'maxlength="120" placeholder="Leave empty if none"')}
        <label class="f">Special request <span class="h">From the customer</span><textarea data-ed="req" rows="2" maxlength="380">${esc(st.req)}</textarea></label>
        ${inp('kn', 'Kitchen note <span class="h">Only the kitchen sees this</span>', 'maxlength="500"')}
        <div class="grid2"><label class="f">Price adjustment (£) <span class="h">Negative = discount</span><input type="number" step="0.5" data-ed="adj" value="${esc(st.adj)}" placeholder="0"></label>${inp('why', 'Reason', 'maxlength="120" placeholder="e.g. Diskon, extra sambal"')}</div>
        ${sumHtml()}
        ${o.paidAt ? `<p class="hint" style="margin:0">Already paid ${money(o.paidAmount ?? o.total)}. Settle any difference with the customer.</p>` : ''}
        <div class="msg-send"><button type="button" class="btn" data-ed-act="save" ${st.busy ? 'disabled' : ''}>${st.busy ? 'Saving…' : 'Save changes'}</button><button type="button" class="btn ghost" data-ed-act="close">Cancel</button></div></div>`;
    };
    paint(); document.body.appendChild(el);
    const close = () => { if (JSON.stringify({ ...st, busy: false }) !== start && !confirm('Discard your changes to this order?')) return; el.remove(); };
    el.addEventListener('input', (e) => { const k = e.target.dataset.ed; if (!k) return; st[k] = e.target.value; if (e.target.hasAttribute('aria-invalid')) { e.target.removeAttribute('aria-invalid'); e.target.closest('.f')?.classList.remove('ed-bad'); } if (k === 'adj' || k === 'why') { const box = el.querySelector('.ed-sum'); if (box) box.outerHTML = sumHtml(); } });
    el.addEventListener('change', (e) => { const t = e.target; if (t.dataset.edAct === 'add' && t.value) { const m = menu().find((x) => x.id === t.value), ex = st.lines.find((l) => l.id === t.value && !l.frozen); if (ex) ex.qty++; else st.lines.push({ id: m.id, name: m.name, qty: 1, frozen: false, price: +m.price }); paint(); } else if (t.dataset.ed === 'pickup') st.pickup = t.value; });
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-ed-act]'); if (!b) { if (e.target === el) close(); return; }
      const i = +b.dataset.i, act = b.dataset.edAct;
      if (act === 'close') return close();
      if (act === 'inc') { st.lines[i].qty++; paint(); }
      else if (act === 'dec') { if (st.lines[i].qty > 0) st.lines[i].qty--; paint(); }
      else if (act === 'frz') { st.lines[i].frozen = !st.lines[i].frozen; paint(); }
      else if (act === 'way') { st.way = b.dataset.v; if (st.way === 'post' && !st.a1) { const ad = (o.customer || {}).address || {}; Object.assign(st, { a1: ad.line1 || '', a2: ad.line2 || '', aCity: ad.city || '', aPc: ad.postcode || '' }); } paint(); }
      else if (act === 'save') {
        if (st.way === 'post' && !(st.a1.trim() && st.aCity.trim() && st.aPc.trim())) return toast('Add the address, town and postcode.');
        const adj = String(st.adj).trim() === '' ? 0 : Math.round(parseFloat(st.adj) * 100) / 100;
        const bad = (k, msg) => { const f = el.querySelector(`[data-ed="${k}"]`); if (f) { f.setAttribute('aria-invalid', 'true'); f.focus(); f.closest('.f')?.classList.add('ed-bad'); } toast(msg); };
        if (Number.isNaN(adj)) return bad('adj', 'The adjustment should be an amount in pounds.');
        if (Math.abs(adj) > 1000) return bad('adj', 'Adjustments stop at £1,000 either way.');
        if (adj && !String(st.why || '').trim()) return bad('why', 'Add a reason for the adjustment. It shows on the invoice.');
        // Lines brought down to 0 are dropped when saving.
        const keep = st.lines.filter((l) => +l.qty > 0);
        if (!keep.length) return toast('An order needs at least one dish. Cancel the order instead.');
        const changed = editChanges(o, { ...st, lines: keep }, adj);
        if (!changed.length) { el.remove(); toast('Nothing changed.'); return; }
        const before = o.total;
        st.busy = true; paint();
        try {
          must(await S.sb.rpc('admin_edit_order', { target: o.id, lines: keep.map((l) => ({ id: l.id, qty: l.qty, frozen: l.frozen })),
            note: [st.alg.trim() ? 'ALLERGIES: ' + st.alg.trim() : '', st.req.trim()].filter(Boolean).join('\n'), kitchen_note: st.kn.trim(),
            fulfilment: st.way, pickup_id: st.way === 'post' ? null : st.pickup, address: st.way === 'post' ? { line1: st.a1, line2: st.a2, city: st.aCity, postcode: st.aPc, phone: st.aPhone, safe: st.aSafe, note: st.aNote } : null,
            adjust: adj, adjust_reason: st.why.trim() }));
          el.remove(); S.kKeep = [...new Set([...(S.kKeep || []), o.id])]; await loadAdmin(); render(); flashOrder(o.id);
          const after = findOrder(o.id)?.total;
          toast(`${o.code} saved: ${changed.join(', ')}.${after != null && Math.abs(after - before) >= 0.01 ? ` Total ${money(before)} → ${money(after)}.` : ''}${o.paidAt && after != null && Math.abs(after - (o.paidAmount ?? before)) >= 0.01 ? ' Settle the difference.' : ''}`);
        } catch (err) { console.error(err); st.busy = false; paint(); toast(explain(err)); }
      }
    });
  }
  // What the Edit sheet changed, in words for the toast after saving.
  function editChanges(o, st, adj) {
    const n = orderNotes(o), a = o.address || {}, out = [];
    const ln = (ls) => JSON.stringify(ls.map((l) => [l.id, +l.qty, !!l.frozen]).sort());
    if (ln(o.lines || []) !== ln(st.lines)) out.push('dishes');
    const way = o.fulfilment === 'post' ? 'post' : 'pickup';
    if (way !== st.way) out.push(st.way === 'post' ? 'now posted' : 'now picked up');
    else if (st.way === 'pickup' && st.pickup !== o.pickupId) out.push('pick-up point');
    else if (st.way === 'post' && [['a1', 'line1'], ['a2', 'line2'], ['aCity', 'city'], ['aPc', 'postcode'], ['aPhone', 'phone'], ['aSafe', 'safe'], ['aNote', 'note']].some(([k, f]) => String(st[k] || '').trim() !== String(a[f] || '').trim())) out.push('address');
    if (st.alg.trim() !== n.alg.trim()) out.push('allergies');
    if (st.req.trim() !== n.req.trim()) out.push('request');
    if (st.kn.trim() !== n.kn.trim()) out.push('kitchen note');
    if (adj !== (+o.adjust || 0) || (adj && String(st.why || '').trim() !== String(o.adjustReason || '').trim())) out.push('adjustment');
    return out;
  }
  function draftToConfig(d, newBatch) {
    const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'p';
    const pickups = d.pickups.split('\n').map((s) => s.trim()).filter(Boolean).map((s) => { const [label = '', when = ''] = s.split('|').map((x) => x.trim()); return { id: slug(label), label, when }; }).filter((p) => p.label);
    return {
      title: d.title.trim(), batchId: newBatch || !d.batchId ? 'b' + Date.now().toString(36) : d.batchId,
      open: newBatch ? true : !!d.open, closesAt: d.closesAt ? new Date(d.closesAt).toISOString() : null, whatsapp: d.whatsapp.trim(),
      pickups, deal: +d.minItems >= 2 && +d.off > 0 ? { minItems: Math.floor(+d.minItems), off: Math.round(+d.off * 100) / 100 } : { minItems: 0, off: 0 }, reward: { stamps: Math.max(2, +d.stamps || 6), label: d.rewardLabel.trim() },
      wishlist: d.wishlist.split(',').map((s) => s.trim()).filter(Boolean),
      allergens: String(d.allergens || '').split(',').map((s) => s.trim()).filter(Boolean).map((s) => ALLERGENS.find((a) => a.toLowerCase() === s.toLowerCase()) || s),
      templates: Object.fromEntries([['invoice', d.tplInvoice], ['confirm', d.tplConfirm], ['ready', d.tplReady], ['posted', d.tplPosted], ['thanks', d.tplThanks]].map(([k, v]) => [k, String(v || '').trim()]).filter(([, v]) => v)),
      postage: { enabled: !!d.postOn, sizes: { normal: Math.max(0, +d.postNormal || 0), medium: Math.max(0, +d.postMedium || 0), large: Math.max(0, +d.postLarge || 0) }, note: String(d.postNote || '').trim() },
      payment: { accountName: d.payName.trim(), sortCode: d.paySort.trim(), accountNumber: d.payAcc.trim(), link: /^https:\/\//.test(d.payLink.trim()) ? d.payLink.trim() : '', linkLabel: d.payLinkLabel.trim(), note: d.payNote.trim(), showRef: !!d.payRef },
      menu: d.menu.filter((m) => m.name.trim()).map((m) => ({ id: m.id || slug(m.name) + '-' + Math.random().toString(36).slice(2, 5), name: m.name.trim(), desc: (m.desc || '').trim(), price: +m.price || 0, unit: (m.unit || '').trim(), category: (m.category || '').trim() || 'Menu', available: !!m.available, freeze: m.freeze !== false, ...(m.freeze !== false && hasFrozenPrice(m) ? { frozenPrice: Math.round(+m.frozenPrice * 100) / 100 } : {}), prep: String(m.prep || '').trim().slice(0, 40) || 'Fresh', note: String(m.note || '').trim().slice(0, 140), ...(m.photo ? { photo: m.photo } : {}) })),
    };
  }

  // ---------- actions ----------
  function explain(e) {
    const m = (e && e.message) || '', k = netKind(e);
    if (k === 'session') return sessionMsg();
    if (k) return NET_MSG[k];
    if (/closed|not available|quantity|no dishes|pick-up|reward|admins|adjustment|open orders|postage address/i.test(m)) return m.replace(/: [a-z0-9-]+$/i, '') + '.';
    if (e && (e.code === '42501' || /row-level security|permission/i.test(m))) return 'You don’t have permission to do that.';
    if (/rate limit|too many/i.test(m)) return 'Too many tries. Give it a minute.';
    if (/invalid login credentials/i.test(m)) return 'Wrong email or PIN.';
    if (/email not confirmed/i.test(m)) return 'Confirm your email first. Check your inbox for the link.';
    if (/already registered|already been registered/i.test(m)) return 'That email already has an account. Sign in instead.';
    if (/should be different/i.test(m)) return 'Choose a PIN you haven’t used here before.';
    if (/password/i.test(m) && /(weak|short|at least|characters)/i.test(m)) return 'That PIN is a bit obvious. Try another.';
    return 'Couldn’t save. The connection’s having a moment; try again.';
  }
  async function run(fn, okMsg) {
    if (S.busy) return;
    S.busy = true; render();
    try { await fn(); if (okMsg) toast(okMsg); }
    catch (e) {
      console.error(e);
      const k = netKind(e);
      // Offline or a server hiccup: nothing went through, so offer Retry. No reply in time: it may have,
      // so refresh what's on screen instead and let them check.
      toast(explain(e), k === 'offline' || k === 'server' ? { label: 'Retry', fn: () => run(fn, okMsg) } : null);
      if (k === 'slow') refreshSoon();
    }
    finally { S.busy = false; render(); }
  }
  async function saveProfile(fields) {
    if (S.profile) must(await S.sb.from('profiles').update(fields).eq('id', S.uid));
    else must(await S.sb.from('profiles').insert({ id: S.uid, ...fields }));
  }

  // The bag as the database stores it, so an order that went through can be recognised after a lost reply or a reload.
  const cartSig = (lines) => lines.map((l) => `${l.id}:${+l.qty}:${l.frozen ? 1 : 0}`).sort().join('|');
  // A placed order that the app never heard back about (the reply got lost, or the page reloaded mid-send).
  // Returns that order when it is in my orders now, and settles the bag so nobody orders twice.
  function settlePending() {
    let pend = null; try { pend = JSON.parse(store.get('suj.placing') || 'null'); } catch {}
    if (!pend || !S.me) return null;
    if (Date.now() - pend.at > 15 * 60e3) { store.set('suj.placing', ''); return null; }
    const o = ordersOf(S.me).find((x) => !pend.known.includes(x.id) && x.batch === pend.batch && cartSig((x.lines || []).map((l) => ({ ...l, frozen: !!l.frozen }))) === pend.sig);
    if (!o) return null;
    store.set('suj.placing', ''); store.set('suj.cart', '');
    S.cart = {}; S.frozen = {}; S.form.note = ''; S.form.useReward = false; S.form.algOk = false; S.orderErr = null; S.tried = false;
    return o;
  }
  // The database's refusals, in words that say what to do next. Some also fix what they can (a sold-out dish leaves the bag).
  async function orderTrouble(e) {
    const m = (e && e.message) || '';
    if (/Pre-order is closed/i.test(m)) { await loadConfig(); return ['This batch has just closed', 'Sorry, it closed while you were choosing. Your bag is kept here in case we open another one soon.']; }
    const gone = m.match(/Dish is not available:?\s*([\w-]+)?/i);
    if (gone) {
      await loadConfig();
      const id = gone[1], d = menu().find((x) => x.id === id);
      if (id && S.cart[id]) { S.cart[id] = 0; delete S.frozen[id]; }
      return [`${d ? d.name : 'A dish'} has just sold out`, `Sorry, ${d ? 'it' : 'one of your dishes'} went while you were choosing. We’ve taken it out of your bag. Check the total, then place your order again.`];
    }
    if (/Unknown pick-up point/i.test(m)) { await loadConfig(); S.form.pickup = ''; S.tried = true; return ['That pick-up point has changed', 'The kitchen has just updated where to collect. Choose a pick-up point again, then place your order.']; }
    if (/postage address/i.test(m)) { S.tried = true; return ['The address is missing', 'Add the full address we should post it to: first line, town and postcode.']; }
    if (/Postage is not available/i.test(m)) { await loadConfig(); S.form.ship = 'pickup'; return ['We’re not posting this batch', 'Posting has just been switched off. Choose a pick-up point instead, then place your order.']; }
    if (/Quantity must be/i.test(m)) return ['Too many of one dish', 'Up to 20 of each dish per order, please. For a party, message us on WhatsApp.'];
    if (/no dishes/i.test(m)) return ['Your bag is empty', 'Add a dish first.'];
    if (e && (e.code === '42501' || /row-level security|permission|JWT/i.test(m))) return ['Please sign in again', 'Your sign-in has expired. Sign in again; your bag stays here.'];
    return null;
  }
  // Redraw without the page jumping: the button that was tapped stays under the finger, even when
  // something above it (Joy's tip, the deal meter) changes height.
  function keepPlace(b, fn) {
    const main = $('#main'), keys = ['act', 'id', 'd', 'v'].filter((k) => b.dataset[k] != null);
    const sel = keys.map((k) => `[data-${k}="${CSS.escape(b.dataset[k])}"]`).join('');
    const i = main.contains(b) ? [...main.querySelectorAll(sel)].indexOf(b) : -1, y0 = b.getBoundingClientRect().top;
    fn();
    const nb = i >= 0 && main.querySelectorAll(sel)[i];
    if (!nb) return;
    const dy = nb.getBoundingClientRect().top - y0;
    if (Math.abs(dy) > 1) window.scrollBy(0, dy);
  }
  async function placeOrder() {
    if (S.busy) return;
    const lines = cartLines(), t = totals(lines), f = S.form;
    if (!t.qty) return toast('Add at least one dish.');
    if (forCustomer()) return placeKitchenOrder(lines);
    const probs = checkoutProblems();
    if (probs.length) return showProblems(probs);
    const post = shipping() === 'post', addr = addrOf(f);
    if (post) addr.postcode = fmtPostcode(addr.postcode);
    const pend = { batch: cfg().batchId, sig: cartSig(lines), known: ordersOf(S.me).map((o) => o.id), at: Date.now() };
    S.orderErr = null;
    await run(async () => {
      let row = null;
      try {
        await saveProfile({ name: f.name.trim(), phone: f.phone.trim(), ...(post ? { address: addr } : {}) });
        store.set('suj.placing', JSON.stringify(pend));
        row = must(await S.sb.from('orders').insert({
          lines: lines.map((l) => ({ id: l.id, qty: l.qty, frozen: l.frozen })), pickup_id: post ? 'post' : f.pickup, fulfilment: post ? 'post' : 'pickup', address: post ? addr : null, ...(post ? { post_size: boxSize() } : {}), name: f.name.trim(), note: [allergyLine(), f.note.trim()].filter(Boolean).join('\n').slice(0, 600), use_reward: !!(f.useReward && card(S.me).ready),
        }).select().single());
      } catch (e) {
        console.error(e);
        const known = await orderTrouble(e);
        if (known) { store.set('suj.placing', ''); S.orderErr = known; toast(known[0] + '.'); return; }
        // No answer: the order may still have gone in. Look before saying anything, so a retry can't double it.
        try { await loadMe(); } catch {}
        const made = settlePending();
        if (made) { S.lastOrder = made; window.scrollTo({ top: 0 }); toast('Pre-order in. Lovely.'); return; }
        // One voice for network trouble (explain()); Retry only when the request can't have reached us.
        const k = netKind(e), safe = k === 'offline' || k === 'server';
        S.orderErr = ['Couldn’t reach the kitchen', `${explain(e)} Your bag is safe here.${safe ? '' : ' Check My orders before trying again.'}`];
        toast(explain(e), safe ? { label: 'Retry', fn: placeOrder } : null);
        return;
      }
      store.set('suj.placing', '');
      const askedBox = post ? boxSize() : '';
      S.lastOrder = toOrder(row); S.cart = {}; S.frozen = {}; S.form.note = ''; S.form.useReward = false; S.form.algOk = false; S.tried = false; S.touched = {};
      window.scrollTo({ top: 0 });
      // If the box they picked wasn't priced (it can't be, before the database allows it), say so plainly.
      toast(askedBox && askedBox !== 'tbc' && row.post_size === 'tbc' ? 'Pre-order in. We’ll confirm the postage before you pay.' : 'Pre-order in. Lovely.');
      await Promise.all([loadMe(), loadAdmin()]);
    });
  }



  async function placeKitchenOrder(lines, sure) {
    const f = S.form, name = f.cName.trim(), email = f.cEmail.trim();
    const focus = (id) => document.getElementById(id)?.focus();
    if (!lines.length) { toast('Add at least one dish.'); return false; }
    if (!name) { if (!S.form.cNew && !S.form.cId) { toast('Who’s it for? Search for the customer, or add a new one.'); focus('f-cfind'); } else { toast('Add their name so we know whose bag it is.'); focus('f-cname'); } return false; }
    f.cPhone = fmtPhone(f.cPhone);
    const phone = f.cPhone;
    if (phoneKey(phone).length < 8 && !f.cSocial.trim()) { toast('Add their WhatsApp number or Instagram, so we can reach them.'); focus('f-cphone'); return false; }
    if (email && !/^\S+@\S+\.\S+$/.test(email)) { toast('That email doesn’t look right. Leave it empty if they’d rather not.'); focus('f-cemail'); return false; }
    const post = shipping() === 'post', addr = addrOf(f);
    if (post && !(addr.line1 && addr.city && addr.postcode)) { toast('Add the address to post it to.'); focus(!addr.line1 ? 'f-a1' : !addr.city ? 'f-acity' : 'f-apc'); return false; }
    if (post && !okPc(addr.postcode)) { toast(PC_BAD); focus('f-apc'); return false; }
    if (post) { addr.postcode = fmtPc(addr.postcode); addr.phone = fmtPhone(addr.phone); }
    if (!post && !(cfg().pickups || []).some((x) => x.id === f.pickup)) { toast('Choose a pick-up point.'); return false; }
    if (!f.cAlgAsked) { toast('Ask them about allergies, then tick the box.'); focus('f-calgasked'); return false; }
    const m = matchMember();
    // A new Joy Card for someone whose name is already on the list: ask first, it's usually the same person.
    const like = m ? [] : lookalikes({ name }).filter((x) => !x.strong);
    if (like.length && !sure && S.kSure !== nameKey(name)) {
      if (document.getElementById('leavedlg')) return false; // a double tap: the question is already up
      const c = like[0].c;
      const el = sheet(`<div class="pin-card" role="alertdialog" aria-modal="true" aria-labelledby="kd-t" aria-describedby="kd-d">
        ${mascot('wow', 64)}<h2 id="kd-t">Is this ${esc(c.name)}?</h2>
        <p id="kd-d" class="pin-msg">${esc(c.name)} is already a customer${custLine(c) ? ` (${esc(custLine(c))})` : ''}. Placing this starts a second Joy Card for ${esc(name)}.</p>
        <div class="lv-btns"><button class="btn" data-k="pick">It’s ${esc(c.name.split(' ')[0])}: use their card</button><button class="btn ghost" data-k="new">Someone else: new card</button><button class="btn ghost" data-k="stay">Keep editing</button></div></div>`);
      return new Promise((done) => {
        el.addEventListener('click', async (e) => {
          const b = e.target.closest('[data-k]'); if (!b && e.target !== el) return;
          el.remove();
          const k = b ? b.dataset.k : 'stay';
          if (k === 'pick') { pickCustomer(c.id); render(); document.getElementById('cust-to')?.scrollIntoView({ block: 'center' }); toast(`Order now goes to ${c.name}. Check and place it.`); done(false); }
          else if (k === 'new') { S.kSure = nameKey(name); done(await placeKitchenOrder(lines, true)); }
          else done(false);
        });
        el.querySelector('[data-k="pick"]').focus();
      });
    }
    let ok = false;
    await run(async () => {
      const res = must(await S.sb.functions.invoke('kitchen-order', { body: {
        post_size: post ? boxSize() : undefined,
        action: 'order', member_id: f.cId || undefined, name, phone, email, pickup_id: post ? 'post' : f.pickup, fulfilment: post ? 'post' : 'pickup', address: post ? addr : undefined, lines: lines.map((l) => ({ id: l.id, qty: l.qty, frozen: l.frozen })), social: f.cSocial.trim(), kitchen_note: f.cNote.trim(),
        note: [f.cAlg.trim() ? 'ALLERGIES: ' + f.cAlg.trim() : '', f.note.trim()].filter(Boolean).join('\n').slice(0, 600),
        use_reward: !!(f.cReward && m && card(m).ready),
      } }));
      // The function says what's wrong in plain words; show that, and keep everything they typed.
      if (res?.result !== 'ok') { toast(res?.message ? res.message.replace(/\.?$/, '.') : 'Couldn’t place it. Nothing was saved; try again.'); return; }
      const o = res.order || {}, who = m?.name || name;
      S.kLast = { id: o.id, code: o.code, cid: res.member.id, name: who, total: o.total, where: o.fulfilment === 'post' ? `Post to ${addr.postcode}` : o.pickup || '', postTbc: o.fulfilment === 'post' && !(+o.post_fee), created: !!res.member.created };
      S.cart = {}; S.frozen = {}; Object.assign(S.form, { cFind: '', cNew: false, aNote: '', note: '', cName: '', cPhone: '', cEmail: '', cSocial: '', cNote: '', cAlg: '', cAlgAsked: false, cReward: false, cId: '', a1: '', a2: '', aCity: '', aPc: '', aPhone: '', aSafe: '' });
      keepForms(true); ok = true;
      await loadAdmin();
      toast(res.warning || `${o.code} in for ${who}.`);
    });
    if (ok) document.getElementById('checkout')?.scrollIntoView({ block: 'start', behavior: REDUCED ? 'auto' : 'smooth' });
    return ok;
  }

  async function passwordSubmit() {
    const email = S.form.email.trim(), pw = S.form.pw || '';
    if (!/^\S+@\S+\.\S+$/.test(email)) { toast('Enter your email address.'); return document.getElementById('si-email')?.focus(); }
    const signup = S.authMode === 'signup', name = (S.form.name || '').trim();
    if (signup && !name) { toast('Add your name.'); return document.getElementById('si-name')?.focus(); }
    const bad = signup ? pinProblem(pw) : /^\d{6}$/.test(pw) ? '' : 'Enter your 6-digit PIN.';
    if (bad) { toast(bad); return document.getElementById('si-pw')?.focus(); }
    if (signup && pw !== (S.form.pw2 || '')) { toast('The two PINs don’t match.'); return document.getElementById('si-pw2')?.focus(); }
    await run(async () => {
      if (S.authMode === 'signup') {
        const data = must(await S.sb.auth.signUp({ email, password: pinToPassword(pw), options: { emailRedirectTo: REDIRECT, data: { has_pin: true, name } } }));
        if (!data.session) { S.linkSent = email; S.linkKind = 'confirm'; store.set('suj.tab', S.tab); }
      } else {
        must(await S.sb.auth.signInWithPassword({ email, password: pinToPassword(pw) }));
      }
      S.form.pw = ''; S.form.pw2 = '';
    });
  }
  async function savePassword() {
    const a = S.form.pwNew || '', b = S.form.pwAgain || '';
    const bad = pinProblem(a);
    if (bad) { toast(bad); return document.getElementById('pw-new')?.focus(); }
    if (a !== b) { toast('The two PINs don’t match.'); return document.getElementById('pw-again')?.focus(); }
    await run(async () => {
      const data = must(await S.sb.auth.updateUser({ password: pinToPassword(a), data: { has_pin: true } }));
      if (data?.user) S.authUser = data.user;
      S.setPw = false; S.forcePin = false; S.form.pwNew = ''; S.form.pwAgain = '';
    }, 'PIN saved');
  }
  document.addEventListener('submit', (e) => {
    const f = e.target.dataset.form;
    if (f === 'signin-pw') { e.preventDefault(); passwordSubmit(); }
    else if (f === 'setpw') { e.preventDefault(); savePassword(); }
    else if (f === 'record-pay') {
      e.preventDefault();
      const ps = S.paySheet, amount = Math.round(parseFloat(ps.amount) * 100) / 100;
      if (!(amount >= 0) || String(ps.amount).trim() === '') { toast('Enter the amount received.'); document.getElementById('ps-amount')?.focus(); return; }
      const o = findOrder(ps.id); if (!o || S.busy) return;
      const diff = Math.round((amount - o.total) * 100) / 100;
      setOrderStatus(ps.id, 'confirmed', { patch: { paid_method: ps.method, paid_amount: amount, paid_at: new Date().toISOString() },
        msg: `${o.code} paid ${money(amount)}${diff ? ` (${money(Math.abs(diff))} ${diff < 0 ? 'short' : 'over'})` : ''}. Confirmed.` }).then(() => { if (findOrder(ps.id)?.status !== 'new') { S.paySheet = null; render(); } });
    }
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (S.suppressClick) { S.suppressClick = false; if (b && b.closest('.tab-order')) return; }
    if (!b || b.disabled || b.tagName === 'SELECT') return;
    const a = b.dataset.act;
    // "Use it on my next order" on the Joy Card: tick the reward for checkout, then go to the menu.
    if (b.dataset.reward && card(S.me).ready) { S.form.useReward = true; toast('Ticked: Use my Joy Card reward. Pick your dishes.'); }
    // Leaving the menu editor (another kitchen tab, the customer view, or log out) with unsaved changes asks first.
    const form = activeForm();
    if (a === 'ce-cancel') { if (custEditCount()) { guardLeave(activeForm(), () => { S.custEdit = null; keepForms(true); render(); }); } else { S.custEdit = null; keepForms(true); render(); } return; }
    if (form && ['tab', 'view', 'klock', 'signout'].includes(a)) {
      const v = b.dataset.v, inKitchenTabs = S.view === 'kitchen' && b.closest('#tabs');
      const stays = (a === 'tab' && (inKitchenTabs ? v === S.ktab : S.view === 'customer' && (v === S.tab || (v === 'mine' && S.tab === 'card')))) || (a === 'view' && v === S.view);
      if (!stays) {
        const sel = a === 'klock' || a === 'signout' ? `[data-act="${a}"]` : `${inKitchenTabs ? '#tabs ' : ''}[data-act="${a}"][data-v="${v}"]`;
        guardLeave(form, () => { const again = document.querySelector(sel); if (again) again.click(); });
        return;
      }
    }
    if (a === 'net-retry') { retryLoads(); return; }
    if (a === 'pin-emergency') { emergencyPin(b.dataset.id); return; }
    if (a === 'share') { openShare(b.dataset.k, b.dataset.id); return; }
    if (a === 'allergy-open') { openAllergies(); return; }
    if (a === 'form-save') { const f = activeForm(); if (f && !S.busy) f.save(); return; }
    if (a === 'form-discard') { const f = activeForm(); if (f) { f.discard(); render(); } return; }
    if (a === 'klock') { lockKitchen(false); return; }
    if (a === 'reel-open') { openReel(); return; }
    if (a === 'view' && b.dataset.v === 'kitchen' && !kitchenOpen()) { openKitchenPad(); return; }
    if (a === 'view') { const to = b.dataset.v; viewSplash(to, b, () => { S.view = to; S.enter = true; render(); window.scrollTo({ top: 0 }); }); }
    else if (a === 'tab') {
      S.drawer = false;
      if (S.tab === 'card' && S.fresh && S.uid) { store.set('suj.stamps.' + S.uid, String(card(S.me).stamps)); S.fresh = 0; }
      // Orders live on the Joy Card page; "mine" opens it at the orders list.
      const toOrders = b.dataset.v === 'mine';
      if (S.view === 'kitchen' && b.closest('#tabs')) { S.ktab = b.dataset.v; S.member = null; if (!custEditCount()) S.custEdit = null; if (S.ktab === 'maheera') openMaheera(); } else { S.view = 'customer'; S.tab = toOrders ? 'card' : b.dataset.v; S.lastOrder = null; }
      S.enter = true;
      const go = () => {
        render();
        const el = toOrders && S.authUser && document.getElementById('orders');
        if (el) window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 12 }); else window.scrollTo({ top: 0 });
      };
      withTransition(go);
    }
    else if (a === 'qty') {
      const id = b.dataset.id, d = +b.dataset.d;
      S.cart[id] = Math.max(0, Math.min(20, (S.cart[id] || 0) + d));
      if (S.frozen[id] != null) S.frozen[id] = frozenOf(id);   // − takes a fresh one first; frozen never exceeds the total
      S.bumpId = id; if (d > 0) S.kLast = null;
      if (d > 0) flyToCart(b, id);
      keepPlace(b, render);
      if (d > 0) askAllergiesOnce();
    }
    else if (a === 'ktab-sub' && S.view !== 'kitchen') {
      // The Maheera mark in Cashier: leave for Chef (asking first if a form has unsaved changes), then open Insights.
      const go = () => viewSplash('kitchen', b, () => { S.view = 'kitchen'; S.ktab = b.dataset.v; S.enter = true; render(); window.scrollTo({ top: 0 }); });
      if (form) guardLeave(form, go); else go();
    }
    else if (a === 'ktab-sub') { S.ktab = b.dataset.v; render(); if (S.ktab === 'maheera') openMaheera(); }
    else if (a === 'kstatus') { S.kStatus = b.dataset.v; S.kKeep = []; S.ktab = 'orders'; render(); window.scrollTo({ top: 0 }); }
    else if (a === 'kfilter') { S.kStatus = b.dataset.v; S.kKeep = []; render(); }
    else if (a === 'mh-refresh') loadMaheera();
    else if (a === 'copy-recap') { const el = document.getElementById('recaptext'), txt = el?.textContent || ''; const sel = () => { const r = document.createRange(); r.selectNodeContents(el); const g = getSelection(); g.removeAllRanges(); g.addRange(r); toast('Selected. Copy it with your keyboard or a long-press.'); }; try { navigator.clipboard.writeText(txt).then(() => toast('Recap copied'), sel); } catch { sel(); } }
    else if (a === 'pin-key') { pinKey(b.dataset.v); }
    else if (a === 'pin-close') { S.pin = null; render(); }
    else if (a === 'welcome-next') { S.welcome++; render(); }
    else if (a === 'welcome-done') { S.welcome = -1; store.set('suj.welcomed', '1'); render(); }
    else if (a === 'seg') { S.seg = b.dataset.v; render(); }
    else if (a === 'jump') { const el = document.getElementById(b.dataset.v); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - (matchMedia('(min-width: 900px)').matches ? 90 : 120), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
    else if (a === 'goto-checkout' && S.tab !== 'order') { S.tab = 'order'; render(); setTimeout(() => document.getElementById('checkout')?.scrollIntoView({ block: 'start' }), 0); }
    else if (a === 'goto-checkout') document.getElementById('checkout')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    else if (a === 'place') placeOrder();
    else if (a === 'cart-drop') { S.cart[b.dataset.id] = 0; delete S.frozen[b.dataset.id]; render(); toast('Taken out of your bag.'); }
    else if (a === 'forwho') { S.form.forWho = b.dataset.v; render(); }
    else if (a === 'kn-open') { const o = findOrder(b.dataset.o); S.kn = { id: b.dataset.o, v: o?.kitchenNote || '' }; render(); setTimeout(() => document.getElementById('kn-' + b.dataset.o)?.focus(), 30); }
    else if (a === 'kn-cancel') { S.kn = null; render(); }
    else if (a === 'kn-save') { const kn = S.kn; if (kn) run(async () => { must(await S.sb.from('orders').update({ kitchen_note: kn.v.trim().slice(0, 500) }).eq('id', kn.id)); S.kn = null; await loadAdmin(); }, 'Note saved.'); }
    else if (a === 'msg-open') openMessage({ oid: b.dataset.o, cid: b.dataset.c, k: b.dataset.k });
    else if (a === 'menu-export') exportMenu();
    else if (a === 'orders-export') exportOrders();
    else if (a === 'orders-backup') backupOrders();
    else if (a === 'cust-export') exportCustomers();
    else if (a === 'order-edit') openOrderEdit(b.dataset.o);
    else if (a === 'cookfocus') { const v = b.dataset.v; cookStay(`[data-act="cookfocus"][data-v="${v}"]`, () => { S.cookFocus = v; render(); }); }
    else if (a === 'cookopen') { const v = b.dataset.v, cur = S.cookOpen || []; cookStay(`[data-act="cookopen"][data-v="${CSS.escape(v)}"]`, () => { S.cookOpen = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]; render(); }); }
    else if (a === 'cookway') { const v = b.dataset.v; cookStay(`[data-act="cookway"][data-v="${v}"]`, () => { S.cookWay = v; render(); }); }
    else if (a === 'pack') togglePacked(b.dataset.o);
    else if (a === 'cook-print') { document.body.classList.add('printing-cook'); const done = () => document.body.classList.remove('printing-cook'); window.addEventListener('afterprint', done, { once: true }); try { window.print(); } finally { setTimeout(done, 1500); } }
    else if (a === 'cook-go') { S.ktab = 'cook'; S.enter = true; withTransition(render); window.scrollTo({ top: 0 }); }
    else if (a === 'frzq') {   // the dish card's Fresh / Frozen steppers: each changes its own count and the total
      const id = b.dataset.id, d = +b.dataset.d, frozen = b.dataset.k === 'frozen', t = S.cart[id] || 0, fz = frozenOf(id);
      if (d > 0 && t >= 20) return;
      if (d < 0 && (frozen ? !fz : t - fz <= 0)) return;
      S.cart[id] = t + d; S.frozen[id] = frozen ? fz + d : fz; S.bumpId = id;
      keepPlace(b, render);
    }
    else if (a === 'frz') {   // a bag line's Fresh/Frozen chip moves that whole line to the other kind
      const id = b.dataset.id, fz = frozenOf(id), n = +b.dataset.q || 0;
      S.frozen[id] = b.dataset.f === '1' ? fz - n : fz + n; render();
    }
    else if (a === 'ship') { S.form.ship = b.dataset.v; if (b.dataset.v === 'post' && !forCustomer()) fillAddr(S.me?.address); render(); }
    else if (a === 'cust-pick') { pickCustomer(b.dataset.id); S.form.cNew = false; S.form.cFind = ''; keepForms(); render(); document.querySelector('.who-picked')?.scrollIntoView({ block: 'center', behavior: REDUCED ? 'auto' : 'smooth' }); }
    else if (a === 'cust-clear') { Object.assign(S.form, { cId: '', cNew: false, cFind: '', cName: '', cPhone: '', cEmail: '', cSocial: '', cReward: false, a1: '', a2: '', aCity: '', aPc: '', aPhone: '', aSafe: '' }); keepForms(); render(); document.getElementById('f-cfind')?.focus({ preventScroll: true }); }
    else if (a === 'cust-new') {   // start a new customer with whatever was typed in the search: a number, a handle or a name
      const q = String(S.form.cFind || '').trim(), digits = q.replace(/\D/g, '');
      Object.assign(S.form, { cNew: true, cId: '', cName: '', cPhone: '', cSocial: '', cEmail: '' });
      if (digits.length >= 6 && digits.length >= q.replace(/\s/g, '').length - 1) S.form.cPhone = q; else if (q.startsWith('@')) S.form.cSocial = q; else S.form.cName = q;
      keepForms(); render(); const first = ['f-cname', 'f-cphone'].map((id) => document.getElementById(id)).find((el) => el && !el.value); (first || document.getElementById('f-cname'))?.focus({ preventScroll: true });
    }
    else if (a === 'cust-search') { Object.assign(S.form, { cNew: false }); keepForms(); render(); document.getElementById('f-cfind')?.focus({ preventScroll: true }); }
    else if (a === 'relink') { S.linkSent = ''; render(); }
    else if (a === 'authmode') { S.authMode = b.dataset.v; render(); setTimeout(() => document.getElementById(S.authMode === 'signup' ? 'si-name' : S.form.email ? 'si-pw' : 'si-email')?.focus(), 0); }
    else if (a === 'member-open') { S.member = b.dataset.id; S.enter = true; withTransition(() => { render(); window.scrollTo({ top: 0 }); }); }
    else if (a === 'ce-new') { openCustEdit(''); S.enter = true; render(); window.scrollTo({ top: 0 }); setTimeout(() => document.getElementById('ce-name')?.focus(), 50); }
    else if (a === 'ce-edit') { openCustEdit(b.dataset.id); S.enter = true; render(); window.scrollTo({ top: 0 }); }
    else if (a === 'ce-save') saveCustomer();
    else if (a === 'ce-use') { const c = S.customers.find((x) => x.id === b.dataset.id); useExisting(b.dataset.id); keepForms(); render(); window.scrollTo({ top: 0 }); if (c) toast(`Editing ${c.name}. Anything they didn’t have is filled in from what you typed.`); }
    else if (a === 'kdone') { S.kLast = null; render(); window.scrollTo({ top: 0 }); }
    else if (a === 'member-back') { S.member = null; S.enter = true; withTransition(() => { render(); window.scrollTo({ top: 0 }); }); }
    else if (a === 'pay-open') { const o = findOrder(b.dataset.o); if (o) { S.paySheet = { id: o.id, method: /revolut/i.test(cfg().payment?.linkLabel || cfg().payment?.link || '') && o.paidClaimedAt ? 'revolut' : 'bank', amount: String(o.total) }; render(); } }
    else if (a === 'pay-close') { S.paySheet = null; render(); }
    else if (a === 'pay-method') { S.paySheet.method = b.dataset.v; render(); }
    else if (a === 'invoice-open') { S.invoice = b.dataset.o; S.drawer = false; render(); }
    else if (a === 'invoice-close') { S.invoice = null; render(); }
    else if (a === 'invoice-print') { try { window.print(); } catch { toast('Use your browser’s Print to save the invoice.'); } }
    else if (a === 'invoice-copy') { const o = findOrder(S.invoice); if (o) { const txt = invoiceText(o); try { navigator.clipboard.writeText(txt).then(() => toast('Invoice copied'), () => toast('Couldn’t copy. Long-press to select instead.')); } catch { toast('Couldn’t copy.'); } } }
    else if (a === 'drawer-open') { S.drawer = true; render(); }
    else if (a === 'drawer-close') { S.drawer = false; render(); }
    else if (a === 'copyval') { const v = b.dataset.v; try { navigator.clipboard.writeText(v).then(() => toast('Copied: ' + v), () => toast(v)); } catch { toast(v); } }
    else if (a === 'paid') run(async () => {
      must(await S.sb.from('orders').update({ paid_claimed_at: new Date().toISOString() }).eq('id', b.dataset.id).eq('status', 'new'));
      if (S.lastOrder && S.lastOrder.id === b.dataset.id) S.lastOrder.paidClaimedAt = new Date().toISOString();
      await loadMe();
    }, 'Cheers! We’ll confirm once it lands.');
    else if (a === 'reorder') {
      const o = ordersOf(S.me).find((x) => x.id === b.dataset.id);
      if (!o) return;
      if (!isOpen()) { toast('This batch has closed, sadly. Catch the next one.'); return; }
      const skipped = []; let added = 0; S.cart = {};
      S.frozen = {};
      for (const l of o.lines || []) { const m = menu().find((x) => x.id === l.id && x.available); if (m) { S.cart[m.id] = Math.min(20, (S.cart[m.id] || 0) + l.qty); if (l.frozen && m.freeze !== false) S.frozen[m.id] = Math.min(S.cart[m.id], (+S.frozen[m.id] || 0) + l.qty); added++; } else skipped.push(l.name); }
      if (!added) { toast('None of these dishes are on this batch’s menu.'); return; }
      S.tab = 'order'; S.lastOrder = null; render();
      setTimeout(() => document.getElementById('checkout')?.scrollIntoView({ block: 'start' }), 0);
      toast(skipped.length ? `Added. Not on this batch: ${skipped.join(', ')}` : 'Added to your bag. Check out when you’re ready.');
    }
    else if (a === 'google') {
      store.set('suj.tab', S.tab);
      run(async () => {
        const data = must(await S.sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: REDIRECT, skipBrowserRedirect: true } }));
        // In the app this opens the phone's browser (Google blocks sign-in inside app web views); the result comes back via com.stirringupjoy.app://login.
        if (data?.url) location.href = data.url;
      });
    }
    else if (a === 'pw-reset') {
      const email = S.form.email.trim();
      if (!/^\S+@\S+\.\S+$/.test(email)) { toast('Enter your email first, then tap Forgot PIN.'); document.getElementById('si-email')?.focus(); return; }
      run(async () => { must(await S.sb.auth.resetPasswordForEmail(email, { redirectTo: REDIRECT })); S.linkSent = email; S.linkKind = 'reset'; });
    }
    else if (a === 'pw-open') { S.drawer = false; S.setPw = true; render(); setTimeout(() => document.getElementById('pw-new')?.focus(), 0); }
    else if (a === 'pw-close') { S.setPw = false; S.form.pwNew = ''; S.form.pwAgain = ''; render(); }
    else if (a === 'signout') { S.drawer = false; flushForms(); clearKitchen(); S.sb.auth.signOut(); }
    else if (a === 'again') { S.lastOrder = null; render(); window.scrollTo({ top: 0 }); }
    else if (a === 'copy') {
      const el = document.getElementById('watext'), txt = el?.textContent || '';
      const sel = () => { const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Selected. Copy it with your keyboard or a long-press.'); };
      try { navigator.clipboard.writeText(txt).then(() => toast('Message copied'), sel); } catch { sel(); }
    }
    else if (a === 'cancel') run(async () => { must(await S.sb.from('orders').update({ status: 'cancelled' }).eq('id', b.dataset.id)); await loadMe(); }, 'Order cancelled. No hard feelings.');
    else if (a === 'star') {
      const o = b.dataset.o, k = b.dataset.k, n = +b.dataset.n;
      const d = S.rate[o] || (S.rate[o] = { stars: 0, dishes: {}, comment: '' });
      if (k === '_') d.stars = n; else d.dishes[k] = n;
      keepForms(); paintRate(o);
    }
    else if (a === 'rate') { if (S.rate[b.dataset.id]?.stars) sendRatings(b.dataset.id); }
    else if (a === 'rate-edit') {
      const r = (S.me?.ratings || {})[b.dataset.id]; if (!r) return;
      S.rate[b.dataset.id] = { stars: +r.stars || 0, dishes: { ...(r.dishes || {}) }, comment: r.comment || '', edit: true }; render();
      setTimeout(() => document.querySelector(`[data-act="rate"][data-id="${CSS.escape(b.dataset.id)}"]`)?.closest('.rate-form')?.scrollIntoView({ block: 'nearest', behavior: REDUCED ? 'auto' : 'smooth' }), 30);
    }
    else if (a === 'rate-cancel') { delete S.rate[b.dataset.id]; keepForms(); render(); }
    else if (a === 'wish') {
      const w = S.wish, v = b.dataset.v;
      if (!w.wishes[v] && Object.values(w.wishes).filter(Boolean).length >= 5) return toast('Five’s the limit. Untick one first.');
      w.wishes[v] = !w.wishes[v]; keepForms();
      // Repaint in place: the chip, the count and the save bar, without rebuilding the page.
      b.setAttribute('aria-pressed', String(!!w.wishes[v]));
      const cnt = $('#w-count'); if (cnt) cnt.textContent = `${Object.values(w.wishes).filter(Boolean).length}/5 picked`;
      paintDirty();
    }
    else if (a === 'save-wish') saveWish();
    else if (a === 'status') setOrderStatus(b.dataset.o, b.dataset.s);
    else if (a === 'order-cancel') confirmCancel(b.dataset.o);
    else if (a === 'k-jump') { const el = document.querySelector(`#main .order[data-oid="${CSS.escape(b.dataset.o)}"]`); if (el) { if (el.classList.contains('k-hide')) { S.kQ = ''; const qi = $('#k-q'); if (qi) qi.value = ''; paintOrderSearch(); } el.scrollIntoView({ block: 'start', behavior: REDUCED ? 'auto' : 'smooth' }); flashOrder(b.dataset.o); } else { S.kStatus = ''; S.kKeep = []; S.kQ = ''; render(); setTimeout(() => { document.querySelector(`#main .order[data-oid="${CSS.escape(b.dataset.o)}"]`)?.scrollIntoView({ block: 'start' }); flashOrder(b.dataset.o); }, 30); } }
    else if (a === 'ready-all') { const ids = b.dataset.ids.split(',').filter(Boolean); run(async () => { must(await S.sb.from('orders').update({ status: 'ready' }).in('id', ids).eq('status', 'confirmed')); await Promise.all([loadAdmin(), loadMe()]); }, `${ids.length} order${ids.length > 1 ? 's' : ''} marked ready`); }
    else if (a === 'redeem') run(async () => { must(await S.sb.rpc('redeem_reward', { target: b.dataset.id })); await Promise.all([loadAdmin(), loadMe()]); }, 'Reward marked as used');
    else if (a === 'me-sec') { const v = b.dataset.v, o = meOpen(); S.meOpen = o.includes(v) ? o.filter((x) => x !== v) : [...o, v]; store.set('suj.meOpen', JSON.stringify(S.meOpen)); render(); }
    else if (a === 'me-dish') { const i = +b.dataset.i; S.meDish = S.meDish === i ? null : i; render(); if (S.meDish === i) setTimeout(() => document.querySelector(`#main .dish-row[data-i="${i}"]`)?.scrollIntoView({ block: 'start', behavior: REDUCED ? 'auto' : 'smooth' }), 30); }
    else if (a === 'me-cat') { S.meCat = b.dataset.v; if (b.dataset.clear) S.meQ = ''; render(); }
    else if (a === 'me-move') { const i = +b.dataset.i, j = i + +b.dataset.v, mm = S.draft.menu; if (j < 0 || j >= mm.length) return; [mm[i], mm[j]] = [mm[j], mm[i]]; S.meDish = j; keepDraft(); render(); }
    else if (a === 'me-dup') { const i = +b.dataset.i, src = S.draft.menu[i], cp = { ...src, name: (src.name || '').trim() + ' (copy)' }; delete cp.id; S.draft.menu.splice(i + 1, 0, cp); S.meDish = i + 1; keepDraft(); render(); setTimeout(() => { const f = document.getElementById(`m-name-${i + 1}`); f?.focus(); f?.select(); }, 50); toast('Duplicated. Rename it.'); }
    else if (a === 'me-nophoto') { delete S.draft.menu[+b.dataset.i].photo; keepDraft(); render(); }
    else if (a === 'me-fix') { if (b.dataset.i != null) { const i = +b.dataset.i; if (!meOpen().includes('menu')) S.meOpen.push('menu'); S.meDish = i; S.meQ = ''; S.meCat = ''; render(); setTimeout(() => { const el = document.querySelector(`#main .dish-row[data-i="${i}"]`); el?.scrollIntoView({ block: 'start', behavior: REDUCED ? 'auto' : 'smooth' }); document.getElementById(String(S.draft.menu[i].name || '').trim() ? `m-price-${i}` : `m-name-${i}`)?.focus({ preventScroll: true }); }, 60); }
      else { const v = b.dataset.v; if (!meOpen().includes(v)) S.meOpen.push(v); render(); setTimeout(() => document.getElementById('me-' + v)?.scrollIntoView({ block: 'start', behavior: REDUCED ? 'auto' : 'smooth' }), 30); } }
    else if (a === 'pk-add') { const rows = pickRowsAll(S.draft).filter((r) => r.label || r.when); rows.push({ label: '', when: '' }); setPickRows(rows); keepDraft(); render(); setTimeout(() => document.querySelector(`[data-pk="${rows.length - 1}"][data-pf="label"]`)?.focus(), 30); }
    else if (a === 'pk-del') { const rows = pickRowsAll(S.draft); rows.splice(+b.dataset.i, 1); setPickRows(rows); keepDraft(); render(); }
    else if (a === 'add-item') { S.draft.menu.push({ name: '', desc: '', price: 0, unit: '', category: S.meCat || S.draft.menu.at(-1)?.category || '', available: true }); S.meDish = S.draft.menu.length - 1; S.meQ = ''; keepDraft(); render(); setTimeout(() => { const f = document.getElementById(`m-name-${S.draft.menu.length - 1}`); if (f) { f.scrollIntoView({ block: 'center', behavior: REDUCED ? 'auto' : 'smooth' }); f.focus({ preventScroll: true }); } }, 50); }
    else if (a === 'del-item') { const i = +b.dataset.i, nm = String(S.draft.menu[i]?.name || '').trim(); if (nm && !confirm(`Remove ${nm} from the menu? Orders already placed keep it.`)) return; S.draft.menu.splice(i, 1); S.meDish = null; keepDraft(); render(); toast(nm ? `${nm} removed. Save to publish.` : 'Removed.'); }
    else if (a === 'reset-draft') { dropDraft(); render(); toast('Changes discarded.'); }
    else if (a === 'save-cfg' || a === 'new-batch') publishDraft(a === 'new-batch');
  });

  document.addEventListener('input', (e) => {
    const el = e.target, val = el.type === 'checkbox' ? el.checked : el.value;
    if (el.classList.contains('pin-input')) { const d = String(val).replace(/\D/g, '').slice(0, 6); if (d !== val) el.value = d; S.form[el.dataset.f] = d; return; }
    if (el.dataset.f) { S.form[el.dataset.f] = val; if (el.dataset.f === 'name' || el.dataset.f === 'phone') store.set('suj.' + el.dataset.f, val); if (el.type === 'radio' || el.type === 'checkbox') render(); else if (['cName', 'cPhone', 'cEmail', 'cSocial', 'cFind'].includes(el.dataset.f)) paintKOrder(); else if (el.closest('#checkout')) paintCheckout(); if (forCustomer() && KF_KEYS.includes(el.dataset.f)) { if (el.dataset.f === 'aPc') paintKOrder(); keepForms(); paintDirty(); } }
    else if (el.dataset.kn && S.kn) { S.kn.v = val; }
    else if (el.dataset.kq) { S.kQ = val; paintOrderSearch(); }
    else if (el.dataset.ce && S.custEdit) { S.custEdit.f[el.dataset.ce] = val; keepForms(); paintDirty(); if (['name', 'phone', 'phone2', 'social', 'email'].includes(el.dataset.ce)) { const d = document.getElementById('ce-dupe'); if (d) d.innerHTML = dupeNote(); } }
    else if (el.dataset.mem) { S.memQ = val; render(); }
    else if (el.dataset.ps && S.paySheet) { S.paySheet[el.dataset.ps] = val; const o = findOrder(S.paySheet.id), d = $('#ps-diff'), g = $('#ps-go'); if (o && d) { d.textContent = payDiffText(o, val); d.classList.toggle('warn', Math.abs((parseFloat(val) || 0) - o.total) >= 0.01); } if (g && !S.busy) g.textContent = payGoText(val); }
    else if (el.dataset.rc) { (S.rate[el.dataset.rc] ||= { stars: 0, dishes: {}, comment: '' }).comment = val; keepForms(); paintRate(el.dataset.rc); }
    else if (el.dataset.w && S.wish) { S.wish[el.dataset.w] = val; keepForms(); paintDirty(); }
    else if (el.dataset.d && S.draft) { S.draft[el.dataset.d] = val; keepDraft(); paintDirty(); if (el.type === 'checkbox') render(); else paintChecks(); }
    else if (el.dataset.m && S.draft) {
      const i = +el.dataset.m, m = S.draft.menu[i]; m[el.dataset.k] = val; keepDraft(); paintDirty();
      if (el.type === 'checkbox') render();
      else { const row = document.querySelector(`#main .dish-row[data-i="${i}"]`); if (row) { if (el.dataset.k === 'name') row.querySelector('.dr-name').textContent = String(val).trim() || 'Unnamed dish'; if (el.dataset.k === 'price') row.querySelector('.dr-price').textContent = +val > 0 ? money(val) : 'No price'; } paintChecks(); }
    }
    else if (el.dataset.pk != null && S.draft) { const rows = pickRowsAll(S.draft); rows[+el.dataset.pk][el.dataset.pf] = val; setPickRows(rows); keepDraft(); paintDirty(); paintChecks(); }
    else if (el.dataset.meq) { S.meQ = val; const q = String(val).trim().toLowerCase(); document.querySelectorAll('#main .dish-row').forEach((r) => { const m = S.draft.menu[+r.dataset.i]; r.hidden = !!q && ![m.name, m.desc, m.category].some((v) => String(v || '').toLowerCase().includes(q)) && S.meDish !== +r.dataset.i; }); }
  });
  // A checkout field says what's wrong once someone has filled it in and moved on (not while they're still typing their first go).
  // The message waits until the finger lifts: text appearing mid-tap would move the button being tapped.
  let tapping = false, paintAfterTap = false;
  document.addEventListener('pointerdown', () => { tapping = true; }, true);
  ['pointerup', 'pointercancel'].forEach((ev) => document.addEventListener(ev, () => { tapping = false; if (paintAfterTap) { paintAfterTap = false; setTimeout(paintCheckout, 0); } }, true));
  document.addEventListener('focusout', (e) => { const el = e.target; if (el.dataset?.f && el.closest?.('#checkout') && String(el.value || '').trim()) { (S.touched ||= {})[el.id] = true; if (tapping) paintAfterTap = true; else paintCheckout(); } });
  document.addEventListener('change', async (e) => {
    const el = e.target;
    if (el.dataset.actChange === 'batch') { S.batchFilter = el.value; S.kKeep = []; render(); }
    if (el.dataset.actChange === 'memsort') { S.memSort = el.value; render(); }
    // Leaving a number or postcode field in the kitchen's customer forms tidies it and flags a postcode that isn't one.
    const kf = forCustomer() && ['cPhone', 'aPhone', 'aPc'].includes(el.dataset.f) ? el.dataset.f : '', ce = S.custEdit && ['phone', 'phone2', 'aPhone', 'aPc'].includes(el.dataset.ce) ? el.dataset.ce : '';
    if (kf || ce) {
      const pc = kf === 'aPc' || ce === 'aPc', v = pc ? fmtPc(el.value) : fmtPhone(el.value);
      if (v !== el.value) { el.value = v; if (kf) S.form[kf] = v; else S.custEdit.f[ce] = v; }
      // Outline and a toast, not a new line under the field: the page mustn't shift under a tap on Save.
      if (pc) { const bad = !!v && !okPc(v); if (bad) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid'); if (bad) toast(PC_BAD); }
      if (kf) { paintKOrder(); keepForms(); } else { keepForms(); paintDirty(); const d = document.getElementById('ce-dupe'); if (d) d.innerHTML = dupeNote(); }
    }
    if (el.dataset.actChange === 'postsize') setPostSize(el.dataset.o, el.value);
    if (el.id === 'menu-import' && el.files?.[0]) { const f = el.files[0]; el.value = ''; importMenu(f); return; }
    if (el.id === 'cust-import' && el.files?.[0]) { const f = el.files[0]; el.value = ''; importCustomers(f); return; }
    if (el.id === 'orders-restore' && el.files?.[0]) { const f = el.files[0]; el.value = ''; restoreOrders(f); return; }
    if (el.dataset.photo != null && el.files?.[0]) {
      const i = +el.dataset.photo, file = el.files[0];
      if (file.size > 5 * 1024 * 1024) return toast('Photo is over 5 MB. Pick a smaller one.');
      toast('Uploading photo…');
      try {
        const path = `${Date.now()}-${file.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-')}`;
        must(await S.sb.storage.from('dish-photos').upload(path, file, { contentType: file.type, upsert: false }));
        S.draft.menu[i].photo = S.sb.storage.from('dish-photos').getPublicUrl(path).data.publicUrl;
        keepDraft(); render(); toast('Photo added. Save to publish it.');
      } catch (err) { console.error(err); toast('Couldn’t upload that photo. Try a JPG or PNG under 5 MB.'); }
    }
  });

  // ---------- boot ----------
  async function onAuth(user) {
    flushForms(); // a draft waiting on the timer belongs to the account that typed it
    S.authUser = user; S.uid = user?.id || null; S.admin = false; S.me = null; S.profile = null; S.meLoaded = false; S.customers = []; S.custLoaded = false; S.mh = null; mhSeq++; dropMhPanel(); S.wish = null; S.wishSaved = null; S.rate = {}; S.prefilled = false;
    restoreForms();
    if (user) {
      S.linkSent = '';
      const viaEmail = (user.app_metadata?.provider || 'email') === 'email';
      if (viaEmail && !user.user_metadata?.has_pin) { S.setPw = true; S.forcePin = true; }
      if (user.user_metadata?.name && !S.form.name) S.form.name = user.user_metadata.name;
      const { data } = await S.sb.rpc('is_admin');
      S.admin = data === true;
      const back = store.get('suj.tab'); if (back) { S.tab = back; store.set('suj.tab', ''); }
    }
    if (S.goKitchen && S.admin) touchKitchen();
    // The shared Kitchen account never outlives its 30 minutes, even across reloads.
    if (S.admin && !kitchenOpen() && user?.email === KITCHEN_EMAIL) { S.goKitchen = false; S.admin = false; S.sb.auth.signOut(); }
    if (!kitchenOpen()) { S.view = 'customer'; if (S.kUntil || S.kUid) clearKitchen(); }
    if (S.goKitchen) { S.goKitchen = false; if (S.admin) { S.view = 'kitchen'; S.ktab = 'cook'; S.enter = true; toast('Selamat datang di dapur! Welcome to the kitchen.'); } else toast('Couldn’t open the kitchen. Try again.'); }
    render();
    await Promise.all([loadMe(), loadAdmin()]);
    render();
  }

  // Links from share cards open on the right page: ?go=order | card | vote (&via= says which card).
  { const go = new URLSearchParams(location.search).get('go'); if (['order', 'card', 'vote', 'home'].includes(go)) { S.tab = go; store.set('suj.welcomed', '1'); } }
  S.form.name = store.get('suj.name') || '';
  S.form.phone = store.get('suj.phone') || '';
  const conf = window.SUJ_CONFIG || {};
  if (!conf.supabaseUrl || !conf.supabaseAnonKey || !window.supabase) { S.noConfig = true; render(); return; }
  S.sb = window.supabase.createClient(conf.supabaseUrl, conf.supabaseAnonKey, { global: { fetch: netFetch } });
  render();
  Promise.all([loadConfig(), loadSummary()]).then(() => {
    S.enter = true; if (S.config && !store.get('suj.welcomed') && !location.hash.includes('access_token')) S.welcome = 0; render(); });
  document.addEventListener('keydown', (e) => {
    if (S.drawer && e.key === 'Escape') { S.drawer = false; render(); return; }
    if (S.invoice && e.key === 'Escape') { S.invoice = null; render(); return; }
    if (S.paySheet && e.key === 'Escape') { S.paySheet = null; render(); return; }
    if (S.setPw && e.key === 'Escape') { if (!S.forcePin) { S.setPw = false; render(); } return; }
    if (!S.pin) return;
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); pinKey(e.key); }
    else if (e.key === 'Backspace') { e.preventDefault(); pinKey('del'); }
    else if (e.key === 'Escape') { S.pin = null; render(); }
  });
  function openKitchenPad() {
    if (S.pin) return;
    if (S.welcome >= 0) { S.welcome = -1; store.set('suj.welcomed', '1'); }
    try { navigator.vibrate && navigator.vibrate(30); } catch {}
    S.drawer = false;
    if (kitchenOpen()) { touchKitchen(); S.view = 'kitchen'; S.ktab = 'cook'; } else S.pin = { code: '', msg: '' };
    render();
  }
  // Easter egg: hold the logo (or tap it 5 times quickly) to open the kitchen PIN pad.
  (() => {
    const logo = document.querySelector('.logo');
    if (!logo) return;
    let holdT, taps = 0, tapT;
    const open = () => { clearTimeout(holdT); taps = 0; openKitchenPad(); };
    // Hold the big middle Order button for 0.8 s (phones). The tab bar re-renders, so listen on #tabs.
    const tabsEl = $('#tabs'); let fabT;
    const fabOf = (e) => e.target.closest && e.target.closest('.tab-order');
    tabsEl.addEventListener('pointerdown', (e) => {
      const b = fabOf(e); if (!b || S.view !== 'customer') return;
      b.querySelector('.fab')?.classList.add('holding');
      clearTimeout(fabT); fabT = setTimeout(() => { S.suppressClick = true; b.querySelector('.fab')?.classList.remove('holding'); openKitchenPad(); }, 3000);
    });
    const stopFab = () => { clearTimeout(fabT); tabsEl.querySelectorAll('.fab.holding').forEach((f) => f.classList.remove('holding')); };
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => tabsEl.addEventListener(ev, stopFab));
    tabsEl.addEventListener('contextmenu', (e) => { if (fabOf(e)) e.preventDefault(); });
    logo.addEventListener('pointerdown', () => { clearTimeout(holdT); holdT = setTimeout(open, 800); });
    ['pointerup', 'pointerleave'].forEach((ev) => logo.addEventListener(ev, () => clearTimeout(holdT)));
    // Phones fire contextmenu on a long press; use it instead of the image menu.
    logo.addEventListener('contextmenu', (e) => { e.preventDefault(); open(); });
    logo.addEventListener('click', () => { taps++; clearTimeout(tapT); tapT = setTimeout(() => (taps = 0), 1500); if (taps >= 5) open(); });
    logo.addEventListener('dragstart', (e) => e.preventDefault());
    // On the web: type "open sesame" anywhere (outside form fields).
    let typed = '';
    document.addEventListener('keydown', (e) => {
      if (S.pin || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      // e.key can be "Process" or "Unidentified" with some keyboards and input tools; fall back to the physical key.
      const ch = e.key && e.key.length === 1 ? e.key : /^Key[A-Z]$/.test(e.code || '') ? e.code.slice(3) : '';
      if (!ch) return;
      typed = (typed + ch.toLowerCase()).replace(/[^a-z]/g, '').slice(-10);
      if (typed === 'opensesame') { typed = ''; open(); }
    });
    logo.draggable = false;
  })();
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.welcome >= 0) { S.welcome = -1; store.set('suj.welcomed', '1'); render(); } });
  let lastUid;
  S.sb.auth.onAuthStateChange((ev, session) => {
    const u = session?.user || null;
    if (ev === 'PASSWORD_RECOVERY') { S.setPw = true; S.forcePin = true; S.authUser = u; setTimeout(render, 0); }
    if (ev === 'USER_UPDATED' && u) S.authUser = u;
    if ((u?.id || null) === lastUid) return;
    lastUid = u?.id || null;
    setTimeout(() => onAuth(u), 0);
  });
  if (NATIVE && CAP.Plugins && CAP.Plugins.App) {
    CAP.Plugins.App.addListener('appUrlOpen', async ({ url }) => {
      try {
        const u = new URL(url);
        const p = new URLSearchParams(u.hash.replace(/^#/, '') || u.search.replace(/^\?/, ''));
        if (p.get('access_token') && p.get('refresh_token')) {
          const { error } = await S.sb.auth.setSession({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token') });
          toast(error ? 'That sign-in link has expired. Ask for a new one.' : 'You’re in.');
          if (!error && p.get('type') === 'recovery') { S.setPw = true; S.forcePin = true; render(); }
        } else if (p.get('code')) {
          const { error } = await S.sb.auth.exchangeCodeForSession(p.get('code'));
          toast(error ? 'That sign-in link has expired. Ask for a new one.' : 'You’re in.');
        } else if (p.get('error_description')) toast('That sign-in link has expired or was already used. Ask for a new one.');
      } catch (e) { console.error(e); }
    });
  }
  S.sb.channel('suj-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, refreshSoon)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_config' }, refreshSoon)
    .subscribe();
})();
