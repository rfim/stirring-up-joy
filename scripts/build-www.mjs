// Copies the static site into www/, which GitHub Pages and the Capacitor
// apps both serve. No bundler: the site is plain HTML, CSS and JavaScript.
// Script and icon links get a ?v=<content hash> so browsers pick up a new
// version right after a deploy instead of serving a cached copy.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const files = ['index.html', 'app.js', 'reel.js', 'share.js', 'og.jpg', 'config.js', 'manifest.webmanifest', 'favicon.png', 'icon-192.png', 'icon-512.png', '.nojekyll'];
const dirs = ['vendor', 'img'];
const versioned = ['app.js', 'reel.js', 'share.js', 'config.js', 'vendor/supabase.js', 'vendor/maheera-panel.js', 'vendor/maheera-fonts/fonts.css', 'manifest.webmanifest', 'favicon.png', 'icon-192.png'];

rmSync('www', { recursive: true, force: true });
mkdirSync('www');
for (const f of files) cpSync(f, `www/${f}`);
for (const d of dirs) cpSync(d, `www/${d}`, { recursive: true });

let html = readFileSync('index.html', 'utf8');
for (const f of versioned) {
  const v = createHash('sha256').update(readFileSync(f)).digest('hex').slice(0, 10);
  html = html.split(`"${f}"`).join(`"${f}?v=${v}"`);
}
writeFileSync('www/index.html', html);
console.log(`www/ built: ${files.length} files, ${dirs.join(', ')}, ${versioned.length} links versioned`);
