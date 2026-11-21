// 브라우저 연기 검사: 서버를 잠깐 띄워 화면을 열고, 스크립트 오류 없이 주요 칸이 그려지는지 확인 (바깥 사이트 접속은 막음)
//   node tests/smoke.js          (Playwright·Chromium 필요 · 약 10초)
const { spawn } = require('child_process');
const path = require('path'), fs = require('fs'), os = require('os');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const PORT = 8790 + Math.floor(Math.random() * 100);

(async () => {
  // 품번 데이터 등은 임시 폴더에 (진짜 codes.json 은 안 건드림)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-smoke-'));
  fs.copyFileSync(path.join(ROOT, 'server.py'), path.join(tmp, 'server.py'));
  fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(tmp, 'index.html'));
  const srv = spawn('python3', ['-I', 'server.py'], { cwd: tmp, env: { ...process.env, JARVIS_PORT: String(PORT), HOME: tmp }, stdio: 'ignore' });
  const bad = [];
  let b;
  try {
    for (let i = 0; i < 50; i++) { try { await fetch(`http://127.0.0.1:${PORT}/info`); break; } catch { await new Promise(r => setTimeout(r, 200)); } }
    b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 400, height: 900 } });
    p.on('pageerror', e => bad.push('스크립트 오류: ' + e.message));
    await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, x => x.abort());
    await p.addInitScript(() => { ['ms.seed136', 'ms.seed146', 'ms.retry139'].forEach(k => localStorage.setItem(k, 'true')); localStorage.setItem('ms.healthAt', String(Date.now())); });
    await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1500);
    const ver = await p.evaluate(() => typeof APP_VERSION === 'string' ? APP_VERSION : '');
    if (!ver) bad.push('APP_VERSION 없음');
    await p.fill('#keyword', '유부녀 질싸'); await p.keyboard.press('Enter'); await p.waitForTimeout(1200);
    const n = await p.$$eval('a.site-btn', x => x.length);
    if (n < 5) bad.push('사이트 버튼이 너무 적음 (펼친 칸 기준): ' + n);
    const q = await p.evaluate(() => translate('유부녀 질싸').parts.map(x => [].concat(x.en || x.out || x.word || '').join(' ')).join(' ') + ' ' + JSON.stringify(translate('유부녀 질싸').parts));
    if (!/creampie/i.test(q) || !/wife/i.test(q)) bad.push('번역 이상: ' + q);
    const panel = await p.evaluate(() => { openSheet(); renderPanel(); return document.querySelectorAll('#wordPanel button').length; });
    if (!panel) bad.push('단어 패널이 비었음');
    await p.evaluate(() => { $('codesBox').open = true; }); await p.waitForTimeout(800);
    if (!(await p.$('#codesTools'))) bad.push('품번 모음이 안 그려짐');
    console.log(`화면 v${ver} · 사이트 버튼 ${n} · 번역 ${/creampie/i.test(q) && /wife/i.test(q) ? '정상' : '?'} · 단어 패널 버튼 ${panel}`);
  } catch (e) { bad.push('실행 실패: ' + e.message); }
  finally { if (b) await b.close(); srv.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log(bad.length ? '❌ ' + bad.join(' / ') : '연기 검사: 통과');
  process.exit(bad.length ? 1 : 0);
})();
