// Runs every tests/e2e/*.test.js against a local copy of the site, with Supabase replaced by
// tests/e2e/mock.js (data in seed.js). No network, no real accounts.
//   node tests/e2e/run.mjs            all tests
//   node tests/e2e/run.mjs kitchen    only tests whose file name contains "kitchen"
// A test passes when it exits cleanly and its last line is "errors []" (no page errors).
// Each test also prints what it checked; read those lines, they are the actual assertions.
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..', '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
  if (!path || path === '.' || path.endsWith('/')) path += 'index.html';
  if (path.startsWith('..')) { res.writeHead(403); res.end(); return; }
  try { const body = await readFile(join(root, path)); res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' }); res.end(body); }
  catch { res.writeHead(404); res.end(); }
});
// If something already serves the site on 8765 (a local dev server), use it instead of failing.
const own = await new Promise((ok) => { server.once('error', () => ok(false)); server.listen(8765, () => ok(true)); });
if (!own) console.log('Port 8765 is busy: using the server already running there.');

const only = process.argv[2] || '';
const files = (await readdir(here)).filter((f) => f.endsWith('.test.js') && f.includes(only)).sort();
let failed = 0;
for (const f of files) {
  const out = await new Promise((ok) => {
    const p = spawn(process.execPath, [join(here, f)], { stdio: ['ignore', 'pipe', 'pipe'] });
    let text = ''; p.stdout.on('data', (d) => (text += d)); p.stderr.on('data', (d) => (text += d));
    const timer = setTimeout(() => p.kill('SIGKILL'), 240e3);
    p.on('close', (code) => { clearTimeout(timer); ok({ code, text }); });
  });
  const last = out.text.trim().split('\n').pop();
  const pass = out.code === 0 && last === 'errors []';
  if (!pass) failed++;
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${f}`);
  console.log(out.text.trim().split('\n').map((l) => '      ' + l).join('\n'));
}
if (own) server.close();
console.log(`\n${files.length - failed}/${files.length} passed`);
process.exit(failed ? 1 : 0);
