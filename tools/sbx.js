// 재생 창 sandbox 실측: 같은 영상을 지금 방식 / sandbox 방식으로 열어서 비교
const { chromium, devices } = require('playwright');
const embeds = require('./embeds.json');
const SBX = 'allow-scripts allow-same-origin allow-presentation allow-forms';
(async () => {
  const b = await chromium.launch();
  const jobs = [];
  for (const [site, list] of Object.entries(embeds)) for (const u of list) for (const mode of ['now', 'sandbox']) jobs.push([site, u, mode]);
  const out = [];
  const worker = async () => {
    while (jobs.length) {
      const [site, u, mode] = jobs.shift();
      const ctx = await b.newContext({ ...devices['Pixel 7'] });
      let popups = 0;
      ctx.on('page', () => popups++);
      const p = await ctx.newPage();
      let topNav = 0;
      p.on('framenavigated', f => { if (f === p.mainFrame() && !f.url().startsWith('about:')) topNav++; });
      const cons = [];
      p.on('console', m => { if (/sandbox/i.test(m.text())) cons.push(m.text().slice(0, 80)); });
      const sb = mode === 'sandbox' ? ` sandbox="${SBX}"` : '';
      await p.setContent(`<html><body style="margin:0;background:#000"><iframe id="f" src="${u}"${sb} allow="autoplay; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="no-referrer" style="width:100vw;height:56vw;border:0"></iframe></body></html>`);
      await p.waitForTimeout(7000);
      let before = {};
      const fr = p.frames().find(f => f !== p.mainFrame());
      const probe = async () => {
        try {
          return await fr.evaluate(() => {
            const vs = [...document.querySelectorAll('video')];
            const txt = document.body ? document.body.innerText.slice(0, 300) : '';
            return { videos: vs.length, src: vs.some(v => v.currentSrc || v.src || v.querySelector('source')), blocked: /sandbox|not allowed|cannot be played|unavailable|disabled/i.test(txt), txt: txt.replace(/\s+/g, ' ').slice(0, 80) };
          });
        } catch (e) { return { err: e.message.slice(0, 60) }; }
      };
      before = fr ? await probe() : { err: 'no frame' };
      try { await p.mouse.click(200, 110); await p.waitForTimeout(2500); await p.mouse.click(200, 110); await p.waitForTimeout(3000); } catch {}
      const after = fr ? await probe() : {};
      const ok = !!(before.videos || after.videos) && !(before.blocked || after.blocked) && !before.err;
      out.push({ site, u, mode, ok, popups, topNav: Math.max(0, topNav - 0), before, after, cons });
      console.log(site.padEnd(15), mode.padEnd(8), ok ? '재생기 OK' : '실패   ', 'video:', before.videos ?? '-', '→', after.videos ?? '-', 'src:', !!(after.src || before.src), '| 팝업', popups, '| 페이지 이동', topNav, before.err || '', (after.blocked || before.blocked) ? '| 차단문구: ' + (after.txt || before.txt) : '', cons[0] || '');
      await ctx.close();
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  require('fs').writeFileSync('sbx_out.json', JSON.stringify(out, null, 1));
  await b.close();
})();
