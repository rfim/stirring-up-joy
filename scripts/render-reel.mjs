// Renders the Instagram reel offline, frame by frame, exactly as the kitchen's reel maker draws it.
//   node scripts/render-reel.mjs [--config batch.json] [--out reel-out] [--sheet]
// --config: a menu_config.data JSON (export it from Supabase). Without it, the test batch in
//           tests/e2e/seed.js is used. --sheet: 72 frames, one per beat, for a contact sheet.
// --review: only check the frames: lists any words Instagram's own bars and buttons would cover.
// --guides: shade those covered areas on the frames (handy with --sheet).
// Needs Playwright's Chromium; makes reel.mp4 and sheet.jpg too when ffmpeg is installed.
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { extname, join, normalize, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = resolve(arg('--out', 'reel-out')), SHEET = process.argv.includes('--sheet'), REVIEW = process.argv.includes('--review'), GUIDES = process.argv.includes('--guides'), FPS = 30, PORT = 8766;
const config = arg('--config') ? await readFile(resolve(arg('--config')), 'utf8') : null;
await mkdir(OUT, { recursive: true });

const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg' };
const page = `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lilita+One&family=Nunito:wght@700;800;900&display=swap">
<style>html,body{margin:0;background:#000}</style></head><body><canvas id="c" width="1080" height="1920"></canvas>
<script src="/tests/e2e/seed.js"></script><script src="/reel.js"></script></body></html>`;
const server = createServer(async (req, res) => {
  let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^[/\\]+/, '');
  if (path === '__reel.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(page); return; }
  if (path.startsWith('..')) { res.writeHead(403); res.end(); return; }
  try { res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' }); res.end(await readFile(join(root, path))); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((ok) => server.listen(PORT, ok));

const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`http://localhost:${PORT}/__reel.html`);
const info = await p.evaluate(async (cfg) => {
  window.A = await SUJReel.prepare(cfg ? JSON.parse(cfg) : window.__seed); window.X = document.getElementById('c').getContext('2d');
  return { shots: A.shots.map((s) => `${s.name} · ${s.line}`), leftOut: A.softPhotos };
}, config);
console.log('shots:', info.shots.join(' | '));
if (info.leftOut.length) console.log('blurry photos left out:', info.leftOut.join(', '));
const problems = await p.evaluate(() => SUJReel.review(X, A));
if (problems.length) { console.log(`${problems.length} word(s) where Instagram covers them:`); for (const q of problems) console.log(`  ${q.t}s  "${q.text}"  ${q.why}  [${q.box}]`); }
else console.log('safe area: every word clear of Instagram’s bars and buttons');
if (REVIEW) { await b.close(); server.close(); process.exit(problems.length ? 1 : 0); }
if (!SHEET) {
  const wav = await p.evaluate(async () => { const blob = SUJReel.wav(await SUJReel.music(44100, A.stamps, A.shotLen)); const a = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); });
  await writeFile(join(OUT, 'music.wav'), Buffer.from(wav, 'base64'));
}
const times = SHEET ? Array.from({ length: 72 }, (_, i) => i * 0.5 + 0.25) : Array.from({ length: 36 * FPS }, (_, i) => i / FPS);
for (let i = 0; i < times.length; i++) {
  const data = await p.evaluate(([t, g]) => { SUJReel.draw(X, t, A); if (g) SUJReel.guides(X); return document.getElementById('c').toDataURL('image/jpeg', 0.93); }, [times[i], GUIDES]);
  await writeFile(join(OUT, `f${String(i).padStart(4, '0')}.jpg`), Buffer.from(data.split(',')[1], 'base64'));
}
await b.close(); server.close();
console.log(`${times.length} frames in ${OUT}`, errs.length ? `errors: ${errs.join('; ')}` : '');
try {
  const f = join(OUT, 'f%04d.jpg');
  if (SHEET) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', f, '-vf', 'scale=180:-1,tile=12x6', '-frames:v', '1', join(OUT, 'sheet.jpg')]);
  else execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', f, '-i', join(OUT, 'music.wav'), '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', join(OUT, 'reel.mp4')]);
  console.log('wrote', SHEET ? 'sheet.jpg' : 'reel.mp4');
} catch { console.log('ffmpeg not found: frames and music.wav are ready to encode'); }
process.exit(errs.length ? 1 : 0);
