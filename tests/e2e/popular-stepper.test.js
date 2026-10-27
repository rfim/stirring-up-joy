const { chromium } = require('playwright'); const fs = require('fs'); const OUT = require('path').join(__dirname, 'out'); require('fs').mkdirSync(OUT, { recursive: true });
const mock = fs.readFileSync(__dirname + '/seed.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/mock.js', 'utf8');
(async () => { const b = await chromium.launch(); const errs = [];
for (const vp of [{ width: 1552, height: 955 }, { width: 390, height: 844 }]) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 2 }); await ctx.addInitScript("try{localStorage.setItem('suj.welcomed','1');localStorage.removeItem('suj.cart')}catch(e){}");
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.route('**/vendor/supabase.js', r => r.fulfill({ contentType: 'application/javascript', body: mock }));
  await p.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await p.goto('http://localhost:8765/?as=cust&orders=1'); await p.waitForTimeout(1300);
  await p.click('.pop >> nth=0 >> .pop-add'); await p.click('.pop >> nth=0 >> .pop-add'); await p.click('.pop >> nth=1 >> .pop-add'); await p.waitForTimeout(300);
  const cnt = () => p.evaluate(() => [...document.querySelectorAll('.pop')].slice(0, 3).map(x => x.querySelector('output')?.textContent || '+').join(','));
  console.log(vp.width, 'after adds', await cnt());
  await p.locator('.pop').first().scrollIntoViewIfNeeded(); await p.locator('.pop-row').screenshot({ path: OUT + `/minus-${vp.width}.png` });
  await p.click('.pop >> nth=0 >> .ps-minus'); await p.waitForTimeout(200); console.log(vp.width, 'minus once', await cnt());
  await p.click('.pop >> nth=0 >> .ps-minus'); await p.waitForTimeout(200); console.log(vp.width, 'minus to zero', await cnt(), 'cart', await p.evaluate(() => JSON.parse(localStorage.getItem('suj.cart') || '{}').cart));
  await ctx.close();
}
console.log('errors', errs); await b.close(); })();
