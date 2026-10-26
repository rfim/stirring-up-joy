// Copies the static site into www/, which GitHub Pages and the Capacitor
// apps both serve. No bundler: the site is plain HTML, CSS and JavaScript.
import { cpSync, mkdirSync, rmSync } from 'node:fs';

const files = ['index.html', 'app.js', 'config.js', 'manifest.webmanifest', 'favicon.png', 'icon-192.png', 'icon-512.png', '.nojekyll'];
const dirs = ['vendor', 'img'];

rmSync('www', { recursive: true, force: true });
mkdirSync('www');
for (const f of files) cpSync(f, `www/${f}`);
for (const d of dirs) cpSync(d, `www/${d}`, { recursive: true });
console.log(`www/ built: ${files.length} files, ${dirs.join(', ')}`);
