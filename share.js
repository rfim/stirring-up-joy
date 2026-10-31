/* Stirring Up Joy share cards: 1080×1350 pictures (4:5, good in WhatsApp, Instagram feed and stories)
 * that people send with a link. WhatsApp can't build a preview for a page that draws itself with
 * JavaScript, so the card *is* the preview: it travels as an image alongside the message.
 * Drawn with the reel's kit (reel.js), so cards, reel and app look like one brand. */
(function () {
  const W = 1080, H = 1350;
  const K = () => window.SUJReel.kit;
  const date = (iso, o = { weekday: 'short', day: 'numeric', month: 'short' }) => { try { return new Date(iso).toLocaleDateString('en-GB', { ...o, timeZone: 'Europe/London' }); } catch { return ''; } };

  // Every card: London sky and skyline, the brand at the top, the link at the bottom.
  function frame(ctx, a, { top = '#fde3cf', bottom = '#faf6f1', link }) {
    const k = K();
    ctx.save(); ctx.translate(0, H - 1920); k.backdrop(ctx, 7, { top, bottom, cityAlpha: 0.12, cloud: 0.5 }); ctx.restore();
    k.logoStamp(ctx, a, 116, 118, 58);
    k.text(ctx, 'Stirring Up Joy', 200, 128, { size: 58, font: k.DISPLAY, color: k.C.ink });
    k.text(ctx, 'Indonesian home cooking · London', 202, 172, { size: 30, weight: 800, color: k.C.soft });
    k.chip(ctx, link, 64, H - 132, { bg: k.C.ink, size: 34 });
    k.text(ctx, '@StirringUp_Joy', W - 64, H - 82, { size: 32, weight: 800, color: k.C.soft, align: 'right' });
  }
  function plate(ctx, img, cx, cy, r) {
    const k = K();
    ctx.save(); ctx.shadowColor = 'rgba(43,29,22,.2)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, r + 12, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip(); k.cover(ctx, img, cx - r, cy - r, r * 2, r * 2); ctx.restore();
  }
  function star(ctx, cx, cy, r, on) {
    ctx.save(); ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fillStyle = on ? '#f3c45a' : 'rgba(43,29,22,.15)'; ctx.fill(); ctx.restore();
  }

  // The last stamp on a Joy Card: a little drawn gift box over the word "Surprise" (drawn, so no emoji font is needed).
  function gift(ctx, cx, cy, r) {
    const k = K(), w = r * 0.62, h = r * 0.42, x = cx - w / 2, y = cy - r * 0.42;
    ctx.save(); ctx.strokeStyle = '#f3c45a'; ctx.lineWidth = Math.max(3, r * 0.07); ctx.setLineDash([]); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#f3c45a'; ctx.fillRect(x, y + h * 0.3, w, h * 0.7); ctx.fillRect(x - w * 0.08, y, w * 1.16, h * 0.32);
    ctx.fillStyle = '#b8321c'; ctx.fillRect(cx - w * 0.08, y, w * 0.16, h);
    ctx.strokeStyle = '#f3c45a'; ctx.lineWidth = Math.max(2, r * 0.06); [-1, 1].forEach((sd) => { ctx.beginPath(); ctx.ellipse(cx + sd * w * 0.2, y - h * 0.12, w * 0.2, h * 0.16, sd * 0.4, 0, Math.PI * 2); ctx.stroke(); });
    ctx.restore();
    k.text(ctx, 'Surprise', cx, cy + r * 0.38, { size: r * 0.3, weight: 900, color: '#fff', align: 'center', base: 'middle' });
  }

  const CARDS = {
    // This batch's menu: for the kitchen and for anyone recommending it.
    menu(ctx, a, d) {
      const k = K(); frame(ctx, a, { top: '#fff4dc', bottom: k.C.butter, link: d.link });
      k.text(ctx, d.open ? 'Pre-order’s' : 'Next batch', 64, 360, { size: 120, font: k.DISPLAY, color: k.C.ink });
      k.text(ctx, d.open ? 'open.' : 'soon.', 64, 480, { size: 120, font: k.DISPLAY, color: k.C.sambal });
      k.wrap(ctx, d.title, W - 128, 42, k.BODY, 800).slice(0, 2).forEach((l, i) => k.text(ctx, l, 64, 560 + i * 52, { size: 42, weight: 800 }));
      const shots = a.shots.slice(0, 3);
      shots.forEach((s, i) => {
        const cx = W / 2 + (i - (shots.length - 1) / 2) * 330, cy = 790;
        plate(ctx, s.img, cx, cy, 135);
        k.text(ctx, s.name, cx, cy + 200, { size: 36, weight: 900, align: 'center', maxW: 300 });
        k.text(ctx, s.line, cx, cy + 242, { size: 28, weight: 800, color: k.C.soft, align: 'center', maxW: 300 });
      });
      let x = 64; const y = 1090;
      [d.closes && `Order by ${d.closes}`, d.deal].filter(Boolean).forEach((t, i) => { k.chip(ctx, t, x, y, { size: 34, bg: i ? k.C.ink : k.C.sambal }); ctx.font = `900 34px ${k.BODY}`; x += ctx.measureText(t).width + 34 * 1.1 + 16; });
      if (d.places) k.text(ctx, `Pick up at ${d.places}`, 64, 1200, { size: 32, weight: 800, color: k.C.ink, maxW: W - 128 });
    },
    // A member's Joy Card: a little status, a lot of invitation.
    joy(ctx, a, d) {
      const k = K(); frame(ctx, a, { top: '#fde0d4', bottom: k.C.blush, link: d.link });
      const x = 70, y = 250, w = W - 140, h = 560;
      ctx.save(); ctx.shadowColor = 'rgba(120,30,10,.35)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 24;
      const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#ef6a43'); g.addColorStop(1, '#b8321c');
      ctx.fillStyle = g; k.rr(ctx, x, y, w, h, 48); ctx.fill(); ctx.restore();
      k.text(ctx, 'Joy Card', x + 56, y + 116, { size: 96, font: k.DISPLAY, color: '#fff' });
      k.text(ctx, d.name || 'Member', x + 56, y + 180, { size: 44, weight: 900, color: '#fff', maxW: w - 112 });
      if (d.since) k.text(ctx, `Member since ${d.since}`, x + 56, y + 228, { size: 30, weight: 800, color: 'rgba(255,255,255,.8)' });
      const n = d.need, cols = Math.min(n, 6), gap = (w - 112) / cols, r = Math.min(52, gap / 2 - 10);
      for (let i = 0; i < n; i++) {
        const cx = x + 56 + gap * (i % cols) + gap / 2, cy = y + 340 + Math.floor(i / cols) * 130;
        if (i < d.stamps) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); if (a.logo) { ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r - 6, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(a.logo, cx - r + 6, cy - r + 6, (r - 6) * 2, (r - 6) * 2); ctx.restore(); } }
        else { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 5; ctx.setLineDash([12, 9]); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); if (i === n - 1) gift(ctx, cx, cy, r); }
      }
      k.text(ctx, `${d.stamps} of ${n} stamps.`, 64, 940, { size: 84, font: k.DISPLAY, color: k.C.ink });
      // The reward is a surprise (owner's decision): never "free", never the kitchen's label.
      k.text(ctx, d.left > 0 ? `${d.left} more to a surprise.` : 'Surprise, earned.', 64, 1010, { size: 38, weight: 800, maxW: W - 128 });
      k.chip(ctx, 'Loyalty, rewarded in sambal.', 64, 1060, { bg: 'rgba(255,255,255,.92)', color: k.C.ink, size: 34 });
    },
    // "Dinner's sorted": what someone just ordered, minus anything private (no code, price or phone).
    order(ctx, a, d) {
      const k = K(); frame(ctx, a, { top: '#e7f3ea', bottom: k.C.mint, link: d.link });
      k.text(ctx, 'Dinner’s', 64, 360, { size: 120, font: k.DISPLAY, color: k.C.ink });
      k.text(ctx, 'sorted.', 64, 480, { size: 120, font: k.DISPLAY, color: k.C.sambal });
      d.lines.slice(0, 4).forEach((l, i) => {
        const y = 600 + i * 118;
        plate(ctx, l.img, 120, y, 46);
        k.text(ctx, `${l.qty}× ${l.name}`, 196, y + 16, { size: 44, weight: 900, maxW: W - 260 });
      });
      if (d.lines.length > 4) k.text(ctx, `and ${d.lines.length - 4} more`, 196, 600 + 4 * 118, { size: 34, weight: 800, color: k.C.soft });
      if (d.pickup) k.chip(ctx, `Pick-up · ${d.pickup}`, 64, 1040, { size: 34, bg: k.C.ink });
      k.text(ctx, d.closes ? `Fancy some? Order before ${d.closes}.` : 'Fancy some? Catch the next batch.', 64, 1160, { size: 34, weight: 800, maxW: W - 128 });
    },
    // A customer's own review, in their words, with their first name.
    review(ctx, a, d) {
      const k = K(); frame(ctx, a, { top: '#fff8e6', bottom: k.C.butter, link: d.link });
      for (let i = 0; i < 5; i++) star(ctx, 120 + i * 120, 330, 52, i < d.stars);
      const quote = d.comment ? `“${d.comment}”` : d.stars >= 5 ? '“Five stars. Said it all.”' : '“Properly good.”';
      const lines = k.wrap(ctx, quote, W - 128, 72, k.DISPLAY).slice(0, 5);
      lines.forEach((l, i) => k.text(ctx, l, 64, 500 + i * 86, { size: 72, font: k.DISPLAY, color: k.C.ink }));
      const y = 520 + lines.length * 86;
      k.text(ctx, `— ${d.name || 'A happy customer'}, after pick-up${d.place ? ' at ' + d.place : ''}`, 64, y, { size: 36, weight: 800, color: k.C.soft, maxW: W - 128 });
      d.imgs.slice(0, 3).forEach((img, i) => plate(ctx, img, 150 + i * 220, Math.max(y + 170, 960), 90));
    },
  };

  // An invoice as a picture, for sending in WhatsApp with the payment message. A plain white sheet so it
  // reads like a receipt; the height grows with the number of dishes.
  const invoiceHeight = (d) => 760 + d.lines.length * 64 + d.totals.length * 54 + (d.pay ? 150 : 60);
  function invoice(ctx, a, d, h) {
    const k = K(), x0 = 48, x1 = W - 48, L = 110, R = W - 110;
    ctx.fillStyle = k.C.paper; ctx.fillRect(0, 0, W, h);
    ctx.save(); ctx.shadowColor = 'rgba(43,29,22,.16)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14; ctx.fillStyle = '#fff'; k.rr(ctx, x0, x0, x1 - x0, h - 2 * x0, 40); ctx.fill(); ctx.restore();
    k.logoStamp(ctx, a, L + 44, 156, 50);
    k.text(ctx, 'Stirring Up Joy', L + 112, 150, { size: 46, font: k.DISPLAY });
    k.text(ctx, 'Indonesian home cooking · London', L + 114, 190, { size: 24, weight: 800, color: k.C.soft });
    k.text(ctx, 'Invoice', R, 150, { size: 52, font: k.DISPLAY, color: k.C.sambal, align: 'right' });
    k.text(ctx, d.code, R, 192, { size: 28, weight: 900, align: 'right' });
    let y = 280;
    // Long values are cut with an ellipsis so the three columns never run into each other.
    const fit = (str, size, weight, maxW) => { ctx.font = `${weight} ${size}px ${k.BODY}`; let t = String(str || ''); if (ctx.measureText(t).width <= maxW) return t; while (t && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1); return t.trimEnd() + '…'; };
    const colW = (R - L) / 3 - 24;
    const meta = [['Bill to', d.name, d.phone], ['Date', d.date, d.batch], [d.post ? 'Post to' : 'Pick-up', d.where1, d.where2]];
    meta.forEach(([lab, v1, v2], i) => { const x = L + i * ((R - L) / 3); k.text(ctx, lab.toUpperCase(), x, y, { size: 20, weight: 900, color: k.C.soft }); k.text(ctx, fit(v1, 28, 900, colW), x, y + 40, { size: 28, weight: 900 }); k.text(ctx, fit(v2, 22, 700, colW), x, y + 76, { size: 22, weight: 700, color: k.C.soft }); });
    y += 140; ctx.fillStyle = k.C.ink; ctx.fillRect(L, y, R - L, 3);
    y += 50; [['Dish', L, 'left'], ['Qty', R - 300, 'right'], ['Price', R - 160, 'right'], ['Amount', R, 'right']].forEach(([t, x, al]) => k.text(ctx, t.toUpperCase(), x, y, { size: 20, weight: 900, color: k.C.soft, align: al }));
    y += 20;
    d.lines.forEach((l) => { y += 64; k.text(ctx, fit(l.name + (l.frozen ? ' (Frozen)' : ''), 30, 800, R - L - 360), L, y, { size: 30, weight: 800 }); k.text(ctx, String(l.qty), R - 300, y, { size: 30, weight: 800, align: 'right' }); k.text(ctx, l.price, R - 160, y, { size: 30, weight: 700, color: k.C.soft, align: 'right' }); k.text(ctx, l.amount, R, y, { size: 30, weight: 900, align: 'right' }); ctx.fillStyle = 'rgba(43,29,22,.08)'; ctx.fillRect(L, y + 22, R - L, 2); });
    y += 40;
    d.totals.forEach(([lab, val, strong]) => { y += 54; k.text(ctx, lab, R - 300, y, { size: strong ? 38 : 28, weight: strong ? 900 : 800, color: strong ? k.C.ink : k.C.soft, align: 'right', font: strong ? k.DISPLAY : k.BODY }); k.text(ctx, val, R, y, { size: strong ? 40 : 28, weight: 900, align: 'right', font: strong ? k.DISPLAY : k.BODY, color: lab.startsWith('Pre-order') ? '#2f8a57' : k.C.ink }); });
    y += 70;
    ctx.save(); ctx.translate(L + 110, y + 10); ctx.rotate(-0.06); ctx.strokeStyle = d.paid ? '#2f8a57' : k.C.sambal; ctx.lineWidth = 6; k.rr(ctx, -100, -42, 200, 70, 14); ctx.stroke();
    k.text(ctx, d.paid ? 'PAID' : 'UNPAID', 0, 8, { size: 40, font: k.DISPLAY, color: d.paid ? '#2f8a57' : k.C.sambal, align: 'center' }); ctx.restore();
    if (d.pay) k.wrap(ctx, d.pay, R - L - 280, 26, k.BODY, 800).slice(0, 4).forEach((ln, i) => k.text(ctx, ln, L + 260, y - 6 + i * 36, { size: 26, weight: 800 }));
    k.text(ctx, 'Terima kasih! Follow @StirringUp_Joy so you don’t miss the next batch.', W / 2, h - 96, { size: 24, weight: 800, color: k.C.soft, align: 'center', maxW: R - L });
  }
  async function card(kind, data, assets) {
    const c = document.createElement('canvas'); c.width = W; c.height = kind === 'invoice' ? invoiceHeight(data) : H;
    const ctx = c.getContext('2d');
    if (kind === 'invoice') invoice(ctx, assets, data, c.height); else { CARDS[kind](ctx, assets, data); K().grain(ctx); }
    return c;
  }
  // The site's link preview (og.png, 1200×630): what WhatsApp, iMessage and Slack show for any pasted link.
  function og(a) {
    const k = K(), c = document.createElement('canvas'); c.width = 1200; c.height = 630; const ctx = c.getContext('2d');
    ctx.save(); const sc = 1200 / 1080; ctx.scale(sc, sc); ctx.translate(0, 630 / sc - 1920); k.backdrop(ctx, 9, { ...k.DAWN, cityAlpha: 0.14 }); ctx.restore();
    k.logoStamp(ctx, a, 120, 118, 62);
    k.text(ctx, 'Stirring Up Joy', 202, 128, { size: 52, font: k.DISPLAY, color: k.C.ink });
    k.text(ctx, 'Indonesian home cooking · London', 204, 166, { size: 26, weight: 800, color: k.C.soft });
    k.text(ctx, 'Rasa rumah,', 64, 300, { size: 96, font: k.DISPLAY, color: k.C.ink });
    k.text(ctx, 'di London.', 64, 392, { size: 96, font: k.DISPLAY, color: k.C.sambal });
    k.text(ctx, 'Pre-order, pick up, collect stamps.', 66, 446, { size: 32, weight: 800, color: k.C.ink });
    k.chip(ctx, 'Loyalty, rewarded in sambal.', 64, 474, { bg: 'rgba(255,255,255,.92)', color: k.C.ink, size: 28 });
    const shots = a.shots.slice(0, 3);
    [[930, 210, 130], [1080, 410, 110], [820, 450, 95]].forEach(([x, y, r], i) => shots[i] && plate(ctx, shots[i].img, x, y, r));
    k.grain(ctx);
    return c;
  }
  window.SUJShare = { W, H, card, og, date, kinds: Object.keys(CARDS) };
})();
