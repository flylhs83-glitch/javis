// 사이트 첫 화면 검색창에 실제로 'creampie'를 쳐서 넘어간 주소를 잡음
const { chromium } = require('playwright');
const SEL = ['input[type=search]', 'input[name=s]', 'input[name=q]', 'input[name=k]', 'input[name=search]', 'input[name=keyword]',
  'input[name=keywords]', 'input[name=query]', 'input[name=wd]', 'input[placeholder*="earch" i]', 'input[placeholder*="搜"]',
  'input[placeholder*="ค้นหา"]', 'input[placeholder*="Cari" i]', 'input[placeholder*="検索"]', 'input[placeholder*="Hledat" i]',
  'input[placeholder*="Поиск" i]', 'input[placeholder*="Buscar" i]', 'input[placeholder*="Pesquis" i]', 'input[placeholder*="Cerca" i]'];
async function findInput(p) {
  for (const s of SEL) {
    for (const e of await p.$$(s)) if (await e.isVisible().catch(() => false)) return e;
  }
  return null;
}
(async () => {
  const b = await chromium.launch();
  const out = {};
  const doms = process.argv.slice(2);
  const worker = async () => {
    while (doms.length) {
      const d = doms.shift();
      const ctx = await b.newContext({ userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/124.0 Mobile Safari/537.36', viewport: { width: 1280, height: 900 } });
      const p = await ctx.newPage();
      await p.route('**/*', r => ['image', 'media', 'font'].includes(r.request().resourceType()) ? r.abort() : r.continue());
      let res = '';
      try {
        await p.goto('https://' + d + '/', { timeout: 25000, waitUntil: 'domcontentloaded' });
        await p.waitForTimeout(1500);
        let inp = await findInput(p);
        if (!inp) {
          const btn = await p.$('[class*="search" i] button, button[class*="search" i], a[class*="search" i], [aria-label*="earch" i]');
          if (btn) { await btn.click().catch(() => {}); await p.waitForTimeout(800); inp = await findInput(p); }
        }
        if (!inp) res = 'NO_INPUT';
        else {
          const before = p.url();
          await inp.fill('creampie');
          await Promise.all([p.waitForNavigation({ timeout: 12000 }).catch(() => {}), inp.press('Enter')]);
          await p.waitForTimeout(1500);
          res = p.url() === before ? 'NO_NAV ' + p.url() : p.url();
        }
      } catch (e) { res = 'ERR ' + e.message.slice(0, 60); }
      out[d] = res;
      console.log(d, '→', res);
      await ctx.close();
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  require('fs').writeFileSync('found.json', JSON.stringify(out));
  await b.close();
})();
