// Customers: export to a spreadsheet, import it back (adds new, updates known, never doubles).
// Orders: a full backup, and a restore that puts back only missing orders, unchanged.
const { chromium, devices } = require('playwright'); const fs = require('fs'); const path = require('path');
const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = []; let fails = 0;
  const check = (ok, what) => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', what); };
  const ctx = await b.newContext({ ...devices['iPhone 13'], acceptDownloads: true });
  await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1');localStorage.setItem('suj.kuntil',String(Date.now()+9e5));localStorage.setItem('suj.kuid','admin-1')}catch(e){}");
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => { console.log('  asks:', d.message().replace(/\n+/g, ' | ')); d.accept(); });
  await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'application/javascript', body: mock }));
  await p.route('**/config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await p.route('**/fonts.googleapis.com/**', (r) => r.abort());
  await p.goto('http://localhost:8765/?as=admin&orders=1'); await p.waitForTimeout(1200);
  await p.click('[data-act=view][data-v=kitchen]'); await p.waitForTimeout(950);

  // Customers: export, then edit Tom's number and add a new customer, then import.
  await p.click('#tabs [data-v=members]'); await p.waitForTimeout(500);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=cust-export]')]);
  const file = path.join(OUT, 'customers-export.csv'); await dl.saveAs(file);
  const csv = fs.readFileSync(file, 'utf8').replace(/^﻿/, ''), lines = csv.split('\r\n');
  check(lines[0].startsWith('id,name,whatsapp,other_phone,instagram_or_threads') && lines.length - 1 >= 2 && csv.includes('Tom') && csv.includes('Sari'), `exported ${lines.length - 1} customers with id, name, whatsapp, instagram…`);
  const head = lines[0].split(','), iP = head.indexOf('whatsapp');
  const rows = lines.slice(1).map((l) => l.split(','));
  const tom = rows.find((r) => r[1] === 'Tom'); tom[iP] = '07700 900999';
  const n0 = await p.evaluate(() => window.__db.profiles.length);
  const newRow = head.map((h) => ({ name: 'Wulan', whatsapp: '07700 900555', instagram_or_threads: '@wulan.eats', postcode: 'N1 9GU', address_line1: '5 Upper St', city: 'London' }[h] || ''));
  const noContact = head.map((h) => (h === 'name' ? 'Nobody' : ''));
  const edited = path.join(OUT, 'customers-edited.csv'); fs.writeFileSync(edited, '﻿' + [head, ...rows, newRow, noContact].map((r) => r.join(',')).join('\r\n'));
  await p.setInputFiles('#cust-import', edited); await p.waitForTimeout(1500);
  const db = await p.evaluate(() => window.__db.profiles);
  check(db.find((x) => x.name === 'Tom').phone === '07700 900999', 'import updated Tom’s number (matched by id)');
  check(db.filter((x) => x.name === 'Wulan').length === 1 && db.length === n0 + 1, `import added Wulan once (${n0} -> ${db.length}); Nobody (no contact) skipped`);

  // Orders: backup, lose two orders, restore them unchanged; a second restore changes nothing.
  await p.click('#tabs [data-v=orders]'); await p.waitForTimeout(500);
  const [bk] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=orders-backup]')]);
  const bfile = path.join(OUT, 'orders-backup.json'); await bk.saveAs(bfile);
  const backup = JSON.parse(fs.readFileSync(bfile, 'utf8'));
  const before = await p.evaluate(() => window.__db.orders.length);
  check(backup.kind === 'orders' && backup.orders.length === before, `backup holds all ${before} orders`);
  const lost = await p.evaluate(() => { const o = window.__db.orders.splice(0, 2); return o.map((x) => ({ id: x.id, total: x.total, status: x.status, code: x.code })); });
  await p.evaluate(() => document.querySelector('#tabs [data-v=recap]').click()); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('#tabs [data-v=orders]').click()); await p.waitForTimeout(300);
  await p.setInputFiles('#orders-restore', bfile); await p.waitForTimeout(1200);
  const back = await p.evaluate((ids) => ids.map((i) => window.__db.orders.find((x) => x.id === i.id)), lost);
  check(back.every((o, i) => o && o.total === lost[i].total && o.status === lost[i].status && o.code === lost[i].code), `restored the 2 lost orders unchanged (${lost.map((x) => x.code).join(', ')})`);
  check(await p.evaluate(() => window.__db.orders.length) === before, 'no order doubled');
  await p.setInputFiles('#orders-restore', bfile); await p.waitForTimeout(800);
  check(await p.evaluate(() => window.__db.orders.length) === before, 'restoring again changes nothing');
  await p.screenshot({ path: `${OUT}/orders-backup-buttons.png` });
  console.log('errors', errs); if (fails) process.exitCode = 1; await b.close(); })();
