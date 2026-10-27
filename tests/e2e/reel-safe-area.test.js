// Frame self-review: every word in the reel must stay clear of Instagram's own top bar, caption,
// buttons and the frame edges, for the test batch and for awkward batches (long names, many stamps).
const { chromium } = require('playwright'); const fs = require('fs');
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = [];
  const p = await b.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock }));
  await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await p.goto('http://localhost:8765/?as=anon'); await p.waitForTimeout(800);
  const runs = await p.evaluate(async () => {
    const seed = window.__seed, c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const x = c.getContext('2d');
    const long = JSON.parse(JSON.stringify(seed));
    long.title = 'Street food, sambal, martabak manis and a very long batch name indeed';
    long.menu.forEach((m) => (m.name = m.name + ' Istimewa Spesial'));
    long.pickups = [{ id: 'a', label: 'Imperial College South Kensington Campus', when: 'Thursday 5 November, 12–1 pm' }, { id: 'b', label: 'UCL Main Quad', when: 'Thursday 5 November, 3–4 pm' }, { id: 'c', label: 'N12 (North Finchley)', when: 'By appointment' }];
    long.reward = { stamps: 8, label: 'a free street-food portion of your choice, up to £8, any batch' };
    const out = {};
    for (const [name, cfg] of [['test batch', seed], ['long names', long]]) { const a = await SUJReel.prepare(cfg); out[name] = SUJReel.review(x, a); }
    return out;
  });
  for (const [name, problems] of Object.entries(runs)) {
    console.log(`${name}: ${problems.length} word(s) under Instagram's bars or buttons`);
    for (const q of problems.slice(0, 8)) { console.log(`  ${q.t}s "${q.text}" ${q.why}`); }
    if (problems.length) errs.push(`${name}: ${problems.length} words outside the safe area`);
  }
  console.log('errors', errs); await b.close(); })();
