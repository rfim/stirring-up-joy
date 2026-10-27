// Renders every share card (with the test batch and sample people) and the site's link preview.
//   node scripts/render-share.mjs [--out share-out] [--og]     --og also writes ./og.jpg (the site's link preview)
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { extname, join, normalize, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = resolve(arg('--out', 'share-out')), OG = process.argv.includes('--og'), PORT = 8767;
await mkdir(OUT, { recursive: true });
const page = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lilita+One&family=Nunito:wght@700;800;900&display=swap">
<script src="/tests/e2e/seed.js"></script><script src="/reel.js"></script><script src="/share.js"></script>`;
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^[/\\]+/, '');
  if (path === '__share.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(page); return; }
  if (path.startsWith('..')) { res.writeHead(403); res.end(); return; }
  try { res.writeHead(200, { 'content-type': { '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg' }[extname(path)] || 'application/octet-stream' }); res.end(await readFile(join(root, path))); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((ok) => server.listen(PORT, ok));
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch(), p = await b.newPage(), errs = [];
p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`http://localhost:${PORT}/__share.html`);
const images = await p.evaluate(async () => {
  await document.fonts.load('80px "Lilita One"'); await document.fonts.load('900 40px Nunito');
  const seed = window.__seed, a = await SUJReel.prepare(seed), k = SUJReel.kit, link = 'rfim.github.io/stirring-up-joy';
  const img = (id) => k.loadImage(seed.menu.find((m) => m.id === id).photo);
  const data = {
    menu: { link, open: true, title: seed.title, closes: 'Tue 3 Nov', deal: '£1 off 3+ dishes', places: 'Imperial College, UCL or N12' },
    joy: { link, name: 'Sari', since: 'Oct 2026', stamps: 4, need: 6, left: 2, reward: seed.reward.label },
    order: { link, closes: 'Tue 3 Nov', pickup: 'UCL · Thu 5 Nov', lines: [{ qty: 2, name: 'Siomay', img: await img('siomay') }, { qty: 1, name: 'Martabak Manis Meses Keju', img: await img('mm-meses-keju') }, { qty: 1, name: 'Pempek', img: await img('pempek') }] },
    review: { link, stars: 5, comment: 'The pempek tasted exactly like Palembang. My mum would approve, and she approves of nothing.', name: 'Sari', place: 'UCL', imgs: [await img('pempek'), await img('siomay')] },
  };
  const out = {};
  for (const kind of SUJShare.kinds) out[kind] = (await SUJShare.card(kind, data[kind], a)).toDataURL('image/png');
  out.og = SUJShare.og(a).toDataURL('image/jpeg', 0.86);
  return out;
});
for (const [name, url] of Object.entries(images)) await writeFile(join(OUT, `${name}.${name === 'og' ? 'jpg' : 'png'}`), Buffer.from(url.split(',')[1], 'base64'));
// Link previews must be small: WhatsApp skips images much over 300 KB, so og is a JPEG.
if (OG) await writeFile(join(root, 'og.jpg'), Buffer.from(images.og.split(',')[1], 'base64'));
await b.close(); server.close();
console.log(`cards in ${OUT}: ${Object.keys(images).join(', ')}${OG ? ' (and ./og.jpg)' : ''}`, errs.length ? `errors: ${errs.join('; ')}` : '');
process.exit(errs.length ? 1 : 0);
