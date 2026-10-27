const { chromium, devices } = require('playwright'); const fs = require('fs'); const OUT = require('path').join(__dirname, 'out'); require('fs').mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = [];
async function open(q, init = '') { const ctx = await b.newContext({ ...devices['iPhone 13'] }); await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1');localStorage.setItem('suj.kuntil',String(Date.now()+9e5));localStorage.setItem('suj.kuid','admin-1');" + init + "}catch(e){}");
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('**/vendor/supabase.js', r => r.fulfill({ contentType: 'application/javascript', body: mock }));
  await p.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await p.route('**/fonts.googleapis.com/**', r => r.abort());
  await p.goto('http://localhost:8765/?' + q); await p.waitForTimeout(1200); return p; }
// --- vote page
let p = await open('as=cust&orders=1');
await p.click('#tabs [data-v=vote]'); await p.waitForTimeout(400);
await p.click('.wish >> nth=0'); await p.waitForTimeout(150);
console.log('vote: bar', await p.textContent('#savebar .sb-t'), 'tab dot', await p.$eval('#tabs [data-v=vote]', e => e.classList.contains('unsaved')));
await p.fill('#w-other', 'Soto Banjar'); console.log('vote other marked', await p.$eval('#w-other', e => e.closest('.f').classList.contains('changed')), 'bar', await p.textContent('#savebar .sb-t b'));
await p.click('#tabs [data-v=home]'); await p.waitForTimeout(200);
console.log('leave vote -> dialog', await p.isVisible('#leavedlg'), '|', await p.textContent('#lv-d'));
await p.screenshot({ path: OUT + '/forms-vote-leave.png' });
await p.click('[data-lv=stay]');
await p.reload(); await p.waitForTimeout(1200); await p.click('#tabs [data-v=vote]'); await p.waitForTimeout(400);
console.log('vote after reload kept:', await p.inputValue('#w-other'), await p.textContent('#savebar .sb-t b'));
await p.click('#savebar [data-act=form-save]'); await p.waitForTimeout(800);
console.log('vote saved: bar hidden', await p.isHidden('#savebar'), 'db wish_other', await p.evaluate(() => window.__db.profiles.find(x => x.id === 'cust-1')?.wish_other));
// --- cart survives reload
await p.click('#tabs [data-v=order]'); await p.waitForTimeout(400);
await p.click('[data-act=qty][data-d="1"] >> nth=0'); await p.waitForTimeout(200);
await p.reload(); await p.waitForTimeout(1300);
console.log('cart after reload:', await p.evaluate(() => JSON.parse(localStorage.getItem('suj.cart') || 'null')?.cart), 'cartbar shown', await p.isVisible('#cartbar'));
// --- rating draft
await p.evaluate(() => document.querySelector('#tabs [data-v=card]').click()); await p.waitForTimeout(400);
const seg = await p.$('[data-act=seg][data-v=past]'); if (seg) { await seg.click(); await p.waitForTimeout(300); }
const star = await p.$('[data-act=star][data-k="_"][data-n="4"]');
if (star) { await star.click(); await p.waitForTimeout(150); console.log('rate: bar', await p.textContent('#savebar .sb-t'));
  await p.click('#savebar [data-act=form-save]'); await p.waitForTimeout(800); console.log('rate sent: bar hidden', await p.isHidden('#savebar'), 'ratings in db', await p.evaluate(() => window.__db.ratings.length)); }
else console.log('rate: no collected order to rate in seed');
// --- emergency PIN
p = await open('as=admin&orders=1');
await p.click('[data-act=view][data-v=kitchen]'); await p.click('#tabs [data-v=members]'); await p.waitForTimeout(400);
await p.click('[data-act=member-open] >> nth=0'); await p.waitForTimeout(400);
console.log('emergency button', await p.isVisible('[data-act=pin-emergency]'));
await p.click('[data-act=pin-emergency]'); await p.waitForTimeout(200);
console.log('confirm:', await p.textContent('#ep-t'));
await p.click('[data-ep=go]'); await p.waitForTimeout(400);
console.log('pin shown:', await p.$eval('.ep-pin', e => e.dataset.pin), 'wa link', (await p.getAttribute('#leavedlg a.btn', 'href') || '').slice(0, 60), 'reset target', await p.evaluate(() => window.__resets));
await p.screenshot({ path: OUT + '/forms-pin.png' });
await p.click('[data-ep=done]'); console.log('closed', !(await p.$('#leavedlg')));
// function missing
p = await open('as=admin&orders=1', 'window.__noResetFn=1');
await p.evaluate(() => (window.__noResetFn = 1));
await p.click('[data-act=view][data-v=kitchen]'); await p.click('#tabs [data-v=members]'); await p.waitForTimeout(400); await p.click('[data-act=member-open] >> nth=0'); await p.waitForTimeout(300);
await p.click('[data-act=pin-emergency]'); await p.click('[data-ep=go]'); await p.waitForTimeout(300);
console.log('missing fn msg:', await p.textContent('#leavedlg .pin-msg'));
// forced new PIN wording
p = await open('as=cust&nopin=1');
console.log('errors', errs); await b.close(); })();
