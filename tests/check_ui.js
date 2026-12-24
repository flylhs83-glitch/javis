// 화면 기능 검사 (브라우저): 재생 화면 · 속도 · 큰 화면 · 손가락 조작 · 자비스 TV · 4분할 · 내 플레이어만 · 기본 보기 · 필터 모두 끄기 · 위장 화면
//   node tests/check_ui.js     (Playwright·Chromium 필요 · 약 30초 · SMOKE=1 sh tests/run_all.sh 에 들어 있음)
//   바깥 사이트에는 접속 안 함: 영상 파일 주소(/src)는 가짜로 답하고, 1분짜리 시험 소리(wav)를 영상 대신 틈
const { spawn } = require('child_process');
const path = require('path'), fs = require('fs'), os = require('os');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const PORT = 8890 + Math.floor(Math.random() * 100);

function wav(sec = 60, rate = 8000) {   // 1분 · 앞 40초 소리 · 뒤 20초 조용
  const n = sec * rate, buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28);
  buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round((i < 40 * rate ? 8000 : 20) * Math.sin(2 * Math.PI * 440 * i / rate)), 44 + i * 2);
  return buf;
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-ui-'));
  fs.copyFileSync(path.join(ROOT, 'server.py'), path.join(tmp, 'server.py'));
  fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(tmp, 'index.html'));
  const srv = spawn('python3', ['-I', 'server.py'], { cwd: tmp, env: { ...process.env, JARVIS_PORT: String(PORT), HOME: tmp }, stdio: 'ignore' });
  const bad = [], ok = [];
  const check = (name, cond, got) => { (cond ? ok : bad).push(name + (cond ? '' : ` (${JSON.stringify(got)})`)); };
  let b;
  try {
    for (let i = 0; i < 50; i++) { try { await fetch(`http://127.0.0.1:${PORT}/info`); break; } catch { await new Promise(r => setTimeout(r, 200)); } }
    b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
    const p = await b.newPage({ viewport: { width: 412, height: 900 }, hasTouch: true });
    p.on('pageerror', e => bad.push('스크립트 오류: ' + e.message + (process.env.UI_STACK ? e.stack : '')));
    const W = wav();
    await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, x => x.abort());
    await p.route(/\/src\?u=/, x => x.fulfill({ contentType: 'application/json', body: JSON.stringify({ st: 'ok', kind: 'mp4', src: '/t.wav' }) }));
    await p.route(/\/t\.wav/, x => {   // 시간 이동이 되게 Range 지원
      const m = /bytes=(\d+)-(\d*)/.exec(x.request().headers().range || '');
      if (!m) return x.fulfill({ status: 200, contentType: 'audio/wav', headers: { 'Accept-Ranges': 'bytes' }, body: W });
      const a = +m[1], e = m[2] ? +m[2] : W.length - 1;
      x.fulfill({ status: 206, contentType: 'audio/wav', headers: { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${a}-${e}/${W.length}` }, body: W.subarray(a, e + 1) });
    });
    await p.route(/\/rimg$/, x => x.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, codes: ['MIDV-402', 'NGOD-135'], hits: [{ title: 'MIDV-402 test', href: 'https://example.invalid/a', host: 'example.invalid' }], av: [{ code: 'SONE-753', sim: 97, t: '12:05' }] }) }));
    await p.route(/\/meta\?c=/, x => x.fulfill({ contentType: 'application/json', body: JSON.stringify(/FC2-PPV-1234567/.test(x.request().url()) ? { ok: true, code: 'FC2-PPV-1234567', title: 't', date: '2026-01-06', mins: 17, maker: 'GS', label: '', series: '', director: '', acts: [], tags: ['巨乳'], cover: '', sample: 'https://video29.fc2.com/up/a.mp4' } : /MIDV-402/.test(x.request().url()) ? { ok: true, code: 'MIDV-402', title: 't', date: '2023-07-04', mins: 120, maker: 'ムーディーズ', label: 'MOODYZ DIVA', series: '', director: 'D', acts: [{ ja: '宮下玲奈', en: 'Lena Miyashita' }], tags: ['女教師'], cover: '' } : { ok: false }) }));
    await p.route(/\/fc2seller\?u=/, x => x.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, items: [{ code: 'FC2-PPV-7777777', title: 'same', thumb: '', dur: '10:00' }, { code: 'FC2-PPV-8888888', title: 'other', thumb: '', dur: '20:00' }] }) }));
    await p.route(/\/meta\?c=FC2-PPV-7777777/, x => x.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, code: 'FC2-PPV-7777777', title: 't', date: '2026-02-01', mins: 20, maker: 'Seller', label: '', series: '', director: '', acts: [], tags: [], cover: '', seller: 'https://adult.contents.fc2.com/users/seller1/' }) }));
    await p.route(/\/chan\?u=/, x => x.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, name: 'Uploader', page: 'https://www.xvideos.com/profiles/upl/videos/new/0', site: 'xvideos.com' }) }));
    await p.route(/\/related\?u=/, x => x.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, items: [{ href: 'https://www.xvideos.com/video.rel1/a', title: 'Related one', thumb: '' }, { href: 'https://www.xvideos.com/video.rel2/b', title: 'Related two', thumb: '' }] }) }));
    await p.addInitScript(() => { try { ['ms.seed136', 'ms.seed146', 'ms.retry139'].forEach(k => localStorage.setItem(k, 'true')); localStorage.setItem('ms.healthAt', String(Date.now())); } catch {} });   // 샌드박스 iframe(퍼가기 재생)엔 저장소가 없음
    await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1500);
    const fake = Array.from({ length: 8 }, (_, i) => ({ href: `https://www.xvideos.com/video${1000 + i}/test_${i}`, title: `Test wife creampie ${i}`, site: 'XVideos', label: 'XVideos', sites: ['XVideos'], alts: [], dur: '1:00', thumb: '' }));
    const waitPlay = async sel => { for (let i = 0; i < 30; i++) { if (await p.evaluate(s => { const v = document.querySelector(s); return !!v && v.readyState >= 3 && v.duration > 50; }, sel)) return true; await p.waitForTimeout(300); } return false; };

    // v22.2: 사용성 점검 — 🔍 버튼이 Enter와 같게 · 지역 버튼에 이름
    { const r = await p.evaluate(() => { let n = 0; const o = window.doSearch; window.doSearch = () => n++; $('keyword').value = 'test'; $('goBtn').click(); window.doSearch = o; $('keyword').value = '';
        return { n, names: [...document.querySelectorAll('#regionBar button small')].map(x => x.textContent).join(',') }; });
      check('🔍 버튼 = Enter 검색 · 지역 버튼 이름', r.n === 1 && r.names === '전체,한국,일본,중화권,동남아,라틴,동유럽', JSON.stringify(r)); }

    // v23.3: 📷 캡처로 찾기 — 사진 고르면 서버 결과로 품번 버튼 · 누르면 그 품번 검색
    { const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGP4z8AARAwQCgAf7gP9i18U1AAAAABJRU5ErkJggg==', 'base64');
      const shown = await p.evaluate(() => !$('rimgBtn').hidden);
      await p.setInputFiles('#rimgFile', { name: 'a.png', mimeType: 'image/png', buffer: png });
      await p.waitForSelector('#rimgBox .rimg-codes button', { timeout: 5000 }).catch(() => {});
      const r = await p.evaluate(() => { const bs = [...document.querySelectorAll('#rimgBox .rimg-codes button')]; const n = bs.map(b => b.textContent).join(','), hits = document.querySelectorAll('#rimgBox .rimg-hit').length;
        const o = window.doSearch; let q = ''; window.doSearch = () => { q = $('keyword').value; }; if (bs[0]) bs[0].click(); window.doSearch = o; $('keyword').value = ''; return { n, hits, q }; });
      check('📷 캡처로 찾기: AVScan 장면 일치 먼저 · 품번 버튼 → 그 품번 검색', shown && r.n === '🗂 SONE-753 · 12:05 · 97%,🗂 MIDV-402 검색,🗂 NGOD-135 검색' && r.hits === 1 && r.q === 'SONE-753', JSON.stringify({ shown, ...r })); }

    // v23.4: 배우 별명 — 뒤집은 이름·장음 표기·중국어 표기·바뀐 이름도 같은 배우
    { const r = await p.evaluate(() => ['Mikami Yua new', '三上悠亞 无码', 'Hibiki Ootsuki', '河北彩花 旧作', '河北彩伽 新作', 'Lana Rhodes', 'random title'].map(t => (titleActs(t)[0] || [''])[0]).join(','));
      check('배우 별명: 같은 배우로 알아봄', r === '미카미 유아,미카미 유아,오츠키 히비키,카와키타 사이카,카와키타 사이카,라나 로즈,', r); }

    // v23.5: 치는 중인 글자도 자동완성 (유분 → 유부녀 · 질ㅆ → 질싸)
    { const r = await p.evaluate(() => { const one = v => { $('keyword').value = v; renderSuggest(); return [...$('suggest').querySelectorAll('button')].map(b => b.firstChild.textContent); };
        const a = one('유분'), b = one('질ㅆ'), c = one('유부'); $('keyword').value = ''; renderSuggest(); return { a: a.includes('유부녀'), b: b.includes('질싸'), c: c.includes('유부녀') }; });
      check('자동완성: 치는 중인 글자도 (유분 → 유부녀)', r.a && r.b && r.c, JSON.stringify(r)); }

    // v24.5: 영어로 친 말도 일본어·중국어로 (Wife → 人妻 · big tits → 巨乳)
    { const r = await p.evaluate(() => { const jaOn = $('jaOn').checked; $('jaOn').checked = true;
        const one = v => { $('keyword').value = v; convert(true); return [jaQuery(), zhQuery()].join('/'); };
        const o = { a: one('Wife '), b: one('big tits creampie ') }; $('keyword').value = ''; convert(true); $('jaOn').checked = jaOn; return o; });
      check('영어로 친 말도 일본어·중국어로', r.a === '人妻/人妻' && r.b === '巨乳 中出し/巨乳 内射', JSON.stringify(r)); }

    // v22.4·22.5: MissAV(Cloudflare)는 표지 서버로 품번 확인 → 정식판·무수정 유출판 카드 (노모 켜면 무수정 먼저)
    { const r = await p.evaluate(() => { _msvHas.set('midv-402', true); _msvHas.set('midv-402-uncensored-leak', true); _msvHas.set('midv-402-english-subtitle', false);
        ['abcd-123', 'abcd-123-uncensored-leak', 'abcd-123-english-subtitle'].forEach(k => _msvHas.set(k, false));
        const n0 = $('nomo').checked; $('nomo').checked = true; const on = missavCards('MIDV-402').map(c => c.msv + '|' + c.href.split('/').pop() + '|' + !!c.pv);
        $('nomo').checked = false; $('leakOn').checked = false; const off = missavCards('MIDV-402').map(c => c.msv); $('nomo').checked = n0;
        return { on, off, none: missavCards('ABCD-123').length, fc2: missavCards('FC2-1234567').length, keys: ['SSIS-1', 'ssis001', 'IPX-0177', 'MD-0001'].map(msvKey).join() }; });
      check('MissAV 품번 카드: 정식판·무수정 유출판 (노모 켜면 무수정 먼저 · 없으면 안 만듦)', r.on.join() === '-uncensored-leak|midv-402-uncensored-leak|true,main|midv-402|true' && r.off.join() === 'main,-uncensored-leak' && r.none === 0 && r.fc2 === 0 && r.keys === 'ssis-001,ssis-001,ipx-177,', JSON.stringify(r)); }

    // v22.7: YouPorn·RedTube·Tube8·Pornhub(ew)·XGroovy 미리보기는 서버 중계 (Referer 없으면 410·404·403)
    { const r = await p.evaluate(() => { const o = srvVer; srvVer = '7.9';
        const a = ['https://ev-ph.ypncdn.com/v/1_fb.mp4?x=1', 'https://ew.phncdn.com/v/2_fb.mp4', 'https://kw.phncdn.com/v/3_fb.mp4', 'https://preview.xgroovy.com/v/4.mp4', 'https://thumb-cdn77.xvideos-cdn.com/5/preview.mp4'].map(pvSrc);
        srvVer = '7.7'; const b = pvSrc('https://ew.phncdn.com/v/2_fb.mp4'); srvVer = o; return { a, b }; });
      check('미리보기 중계: Referer 필요한 곳만 (옛 서버는 7.9 것 그대로)', r.a[0].startsWith('/vproxy?') && r.a[0].includes('youporn') && r.a[1].includes('pornhub') && r.a[2] === 'https://kw.phncdn.com/v/3_fb.mp4' && r.a[3].includes('xgroovy') && r.a[4].startsWith('https://thumb') && r.b === 'https://ew.phncdn.com/v/2_fb.mp4', JSON.stringify(r)); }

    // v22.9: 👆 꾹 누르기 — 1초 누르면 그 카드만 움직임 · 그 뒤 '누름'은 재생 창을 안 엶
    { const r = await p.evaluate(async () => {
        const box = $('pvBox'), a = Object.assign(document.createElement('a'), { className: 'pv-card', href: '#lp-test' }), th = Object.assign(document.createElement('div'), { className: 'pv-th' });
        th.dataset.pv = 'https://example.invalid/p.mp4'; a.append(th); box.append(a); const o = pvHold; pvHold = true;
        const pm = playMotion; let got = null; playMotion = x => { got = x; };   // 실제 영상 대신 누가 불렸는지만
        th.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5 }));
        const early = got;
        await new Promise(ok => setTimeout(ok, PV_HOLD_MS + 150));
        playMotion = pm; const moving = [].concat(got).includes(th) && early === null;
        th.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
        if (!a.isConnected) box.append(a);   // 그 사이 미리보기를 다시 그렸으면 (시험용 카드라)
        const ev = new MouseEvent('click', { bubbles: true, cancelable: true }); th.dispatchEvent(ev);
        stopMotion(); a.remove(); pvHold = o; return { moving, blocked: ev.defaultPrevented }; });
      check('👆 꾹 누르면 그 카드만 움직임 · 손 뗀 누름은 재생 창 안 엶', r.moving && r.blocked, JSON.stringify(r)); }

    // v23.0: 꾹 누른 것들이 같이 움직임 · 움직이는 걸 다시 꾹 누르면 그것만 멈춤
    { const r = await p.evaluate(async () => {
        const box = $('pvBox'), mk = i => { const a = Object.assign(document.createElement('a'), { className: 'pv-card', href: '#lp' + i }), th = Object.assign(document.createElement('div'), { className: 'pv-th' }); th.dataset.pv = 'https://example.invalid/' + i + '.mp4'; a.append(th); box.append(a); return th; };
        const rp = renderPreview; renderPreview = () => {};   // 시험 중엔 미리보기를 다시 그리지 않게
        const ths = [0, 1, 2].map(mk), o = pvHold; pvHold = true; stopMotion();
        const pm = playMotion; playMotion = list => { stopMotion(list); list.forEach(t => _mNow.add(t)); };   // 실제 영상 없이 목록만
        const hold = async th => { ths.forEach(t => { if (!t.isConnected) box.append(t.parentNode); });   // 그 사이 미리보기를 다시 그렸으면
           th.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5 })); await new Promise(ok => setTimeout(ok, PV_HOLD_MS + 100)); th.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); };
        await hold(ths[0]); await hold(ths[1]); await hold(ths[2]); const three = _mNow.size;
        await hold(ths[1]); const after = [..._mNow].map(t => ths.indexOf(t)).sort().join();
        playMotion = pm; renderPreview = rp; stopMotion(); ths.forEach(t => t.parentNode.remove()); pvHold = o; return { three, after }; });
      check('👆 여러 개 꾹 → 같이 움직임 · 다시 꾹 → 그것만 멈춤', r.three === 3 && r.after === '0,2', JSON.stringify(r)); }

    // ── 재생 화면 ──
    await p.evaluate(f => { pvList = f; openPvModal(0); }, fake);
    check('재생 화면: 우리 플레이어로 열림', await waitPlay('#pvModal video'));
    const order = await p.evaluate(() => [...$('pvModal').children].map(e => e.className.split(' ')[0] || e.tagName).join(' '));
    check('재생 화면: 조작 줄·장면·비슷한 영상·더보기 순서', /player pvm-ctl .*pvm-scenes pvm-row pvm-sim pvm-more/.test(order), order);
    { const r = await p.evaluate(() => { const bs = [...document.querySelectorAll('#pvModal .pvm-ctl .jump')]; const v = document.querySelector('#pvModal video'); v.currentTime = 5; bs.find(b => b.textContent === '30 ⏩').click(); const t = v.currentTime; return { names: bs.map(b => b.textContent).join(','), t: Math.round(t) }; });
      check('재생 창: ⏪30 ⏪10 10⏩ 30⏩ (30 ⏩ → 35초)', r.names.startsWith('⏪ 30,⏪ 10,10 ⏩,30 ⏩') && r.t === 35, JSON.stringify(r)); }
    // v23.3: 🎞 품번 정보 — 제목에 품번 있으면 배우·출시일 · 배우 누르면 그 이름 검색
    { const r = await p.evaluate(async f => { const keep = pvList; pvList = [{ ...f[0], title: 'MIDV-402 teacher test' }, f[1]]; openPvModal(0);
        for (let i = 0; i < 30 && document.querySelector('#pvModal .pvm-info')?.hidden !== false; i++) await new Promise(ok => setTimeout(ok, 100));
        const b = [...document.querySelectorAll('#pvModal .pvm-info-row button')].find(x => /宮下/.test(x.textContent)), h = (document.querySelector('#pvModal .pvm-info-h') || {}).textContent;
        const o = window.doSearch, oc = window.closePvModal; let q = ''; window.doSearch = () => { q = $('keyword').value; }; window.closePvModal = () => {}; if (b) b.click(); window.doSearch = o; window.closePvModal = oc; $('keyword').value = '';
        const none = (pvList = [{ ...f[0], title: 'no code here' }], openPvModal(0), !document.querySelector('#pvModal .pvm-info'));
        pvList = keep; openPvModal(0); return { h, q, none }; }, fake);
      check('🎞 품번 정보: 배우·출시일 · 배우 누르면 검색 · 품번 없으면 안 보임', /MIDV-402.*2023-07-04.*120분/.test(r.h || '') && r.q === '宮下玲奈' && r.none, JSON.stringify(r)); }
    // v24.6: 🎞 FC2 — 재생 창·품번 바로가기에 정보 + ▶ 공식 샘플 영상 (누르면 그 자리에서 재생)
    { const r = await p.evaluate(async f => { const keep = pvList; pvList = [{ ...f[0], title: 'FC2-PPV-1234567 test' }, f[1]]; openPvModal(0);
        for (let i = 0; i < 30 && document.querySelector('#pvModal .pvm-info')?.hidden !== false; i++) await new Promise(ok => setTimeout(ok, 100));
        const b = [...document.querySelectorAll('#pvModal .pvm-info-row button')].find(x => /공식 샘플/.test(x.textContent)); if (b) b.click();
        const v = document.querySelector('#pvModal video.pvm-info-sample'), h = (document.querySelector('#pvModal .pvm-info-h') || {}).textContent;
        pvList = keep; openPvModal(0); return { h, v: v && v.getAttribute('src') }; }, fake);
      check('🎞 FC2 품번 정보 · 공식 샘플 영상', /FC2-PPV-1234567.*2026-01-06/.test(r.h || '') && r.v === 'https://video29.fc2.com/up/a.mp4', JSON.stringify(r)); }
    // v24.7: 🎞 FC2 번호 검색 → 미리보기에 공식 샘플 카드 (표지·샘플 영상)
    { const r = await p.evaluate(async () => { _metaGot.delete('FC2-PPV-1234567'); fc2Cards('fc2-ppv-1234567');
        for (let i = 0; i < 30 && !_metaGot.has('FC2-PPV-1234567'); i++) await new Promise(ok => setTimeout(ok, 100));
        const c = fc2Cards('fc2-ppv-1234567')[0] || {}; return { href: c.href, pv: c.pv, site: c.site, none: fc2Cards('ssis-001').length }; });
      check('🎞 FC2 미리보기 카드', r.href === 'https://adult.contents.fc2.com/article/1234567/' && r.pv === 'https://video29.fc2.com/up/a.mp4' && r.site === 'FC2' && r.none === 0, JSON.stringify(r)); }
    // v24.8: 주소에 깨진 %가 있어도 품번 검색 미리보기가 비지 않음
    { const r = await p.evaluate(() => { const keep = { ...resInfo }, kw = $('keyword').value, en = $('english').value; const setRes = o => { for (const k of Object.keys(resInfo)) delete resInfo[k]; Object.assign(resInfo, o); };
        const s0 = ALL_SITES.find(s => s.search && !isHidden(s) && !PAID.has(s.name) && !SILENT.has(s.name) && !zhDupSkip(s) && !isBroken(s) && !STORY_SITES.has(s.name));
        _metaGot.set('FC2-PPV-1234569', { ok: false, why: 'none' });
        const one = (q, items) => { $('keyword').value = q; $('english').value = q; setRes({ [siteHref(s0, q, jaQuery(), $('nomo').checked)]: { st: 'yes', items } }); try { return previewData().cards.map(c => c.href); } catch (e) { return 'ERR ' + e; } };
        const a = one('FC2-PPV-1234569', [{ href: 'https://a.example/v/fc2-ppv-1234569-%E0%A4%A', title: 'FC2 PPV 1234569 test' }]);
        setRes(keep); $('keyword').value = kw; $('english').value = en; return { a }; });
      check('품번 미리보기: 깨진 주소에도 안 멈춤', Array.isArray(r.a) && r.a.length === 1, JSON.stringify(r)); }
    // v25.1: 사전 빈 말(강사·야간) · 영어 bj는 방송 BJ · 미리보기 되는 카드 먼저 · 🎞 FC2만 · 같은 FC2 번호 묶기 · 🔎 품번 찾기 버튼
    { const r = await p.evaluate(() => { const keep = { ...resInfo }, kw = $('keyword').value, en = $('english').value, f2 = pvFc2Only; const setRes = o => { for (const k of Object.keys(resInfo)) delete resInfo[k]; Object.assign(resInfo, o); };
        const s0 = ALL_SITES.find(s => s.search && !isHidden(s) && !PAID.has(s.name) && !SILENT.has(s.name) && !zhDupSkip(s) && !isBroken(s) && !STORY_SITES.has(s.name));
        const tr = q => { $('keyword').value = q; convert(true); return [$('english').value, jaQuery()]; };
        const dict = [tr('요가 강사'), tr('간호사 야간'), tr('한국 bj')];
        const one = (q, items) => { $('keyword').value = q; convert(true); setRes({ [siteHref(s0, $('english').value, jaQuery(), $('nomo').checked)]: { st: 'yes', items } }); try { return previewData().cards.map(c => c.href + (c.sites.length > 1 ? '+' : '')); } catch (e) { return 'ERR ' + e; } };
        const pvFirst = one('유부녀', [{ href: 'https://a.example/1', title: 'wife one' }, { href: 'https://a.example/2', title: 'wife two', pv: 'https://a.example/2.mp4' }]);
        const fc = [{ href: 'https://a.example/f1', title: 'FC2-PPV-2222222 wife' }, { href: 'https://a.example/f2', title: 'fc2 ppv 2222222 wife again' }, { href: 'https://a.example/o', title: 'wife other' }];
        pvFc2Only = false; const all = one('유부녀 fc2', fc); pvFc2Only = true; const only = one('유부녀 fc2', fc); const notFc2Kw = one('유부녀', fc); pvFc2Only = f2;
        const btn = (pvCard({ href: 'https://a.example/x', title: 'FC2-PPV-3333333 test', site: 'X', sites: ['X'], alts: [] }, 'X').querySelector('.pv-code') || {}).textContent;
        setRes(keep); $('keyword').value = kw; $('english').value = en; return { dict, pvFirst, all, only, notFc2Kw, btn }; });
      check('사전 빈 말 · bj · 미리보기 먼저 · FC2만 · FC2 묶기 · 품번 찾기 버튼',
        /instructor/.test(r.dict[0][0]) && /講師/.test(r.dict[0][1] || '') && /night/.test(r.dict[1][0]) && r.dict[2][1] === '韓国 BJ'
        && r.pvFirst[0] === 'https://a.example/2' && r.all.length === 2 && r.all.includes('https://a.example/f1') && r.only.length === 1 && r.notFc2Kw.length === 2
        && /FC2-PPV-3333333/.test(r.btn || ''), JSON.stringify(r)); }
    // v25.2: 재생 창 🔎 이 품번으로 찾기 (정보 없어도) · 👤 FC2 판매자 다른 작품 · 📝 자주 빠진 말 · 사이트 품질 순서 · 🔓 노모 켜짐 알림
    { const r = await p.evaluate(async f => { const keep = pvList, o = window.doSearch, oc = window.closePvModal, kw = $('keyword').value; let q = []; window.doSearch = () => q.push($('keyword').value); window.closePvModal = () => {};
        const wait = async sel => { for (let i = 0; i < 30 && !document.querySelector(sel); i++) await new Promise(ok => setTimeout(ok, 100)); return document.querySelector(sel); };
        pvList = [{ ...f[0], title: 'ABCD-123 none' }]; openPvModal(0);
        const nb = await wait('#pvModal .pvm-info:not([hidden]) button'); const noInfo = nb && nb.textContent; if (nb) nb.click();
        pvList = [{ ...f[0], title: 'FC2-PPV-7777777 test' }]; openPvModal(0); await wait('#pvModal .pvm-info:not([hidden])');
        const sb = [...document.querySelectorAll('#pvModal .pvm-info-row button')].find(x => /다른 작품/.test(x.textContent)); const sbT = sb && sb.textContent; if (sb) sb.click();
        await wait('#pvModal .pvm-seller-it'); const its = [...document.querySelectorAll('#pvModal .pvm-seller-it')]; const itT = its.map(x => x.textContent); if (its[0]) its[0].click();
        const ku = unkLog; unkLog = {}; logUnknown(['쀍쀍말']); const d = $('unkLog').closest('details'); d.open = true; renderUnkLog(); const unk = [unkLog['쀍쀍말'], $('unkLog').textContent.includes('+ 쀍쀍말')]; d.open = false; unkLog = ku;
        const ks = siteRec; siteRec = { A: { h: 1, p: 1, n: 5 }, B: { h: 0, p: 0, n: 5 }, C: { h: 0, p: 0, n: 1 } }; const sq = [siteQuality('A'), siteQuality('B'), siteQuality('C'), siteQuality('없음')]; siteRec = ks;
        const pd0 = previewData; previewData = () => ({ cards: f.slice(0, 3), nSites: 1, hidden: 0, hidBy: {}, notJp: 0, codeMiss: 0 });
        const nm = $('nomo').checked; setNomo(true, false); $('keyword').value = '유부녀'; convert(true); pvSig = ''; renderPreview();
        const nob = [...document.querySelectorAll('.pv-chips button')].find(x => /노모 켜짐/.test(x.textContent)); const nobT = nob && nob.textContent; if (nob) nob.click(); const nomoOff = !$('nomo').checked;
        $('keyword').value = '유부녀 노모'; convert(true); pvSig = ''; setNomo(true, false); renderPreview(); const noBtnWithWord = ![...document.querySelectorAll('.pv-chips button')].some(x => /노모 켜짐/.test(x.textContent));
        previewData = pd0; setNomo(nm, false); $('keyword').value = kw; convert(true); window.doSearch = o; window.closePvModal = oc; pvList = keep; pvSig = ''; renderPreview(); openPvModal(0);
        return { noInfo, sbT, itT, q, unk, sq, nobT, nomoOff, noBtnWithWord }; }, fake);
      check('재생 창 품번 찾기 · FC2 판매자 다른 작품 · 자주 빠진 말 · 사이트 품질 · 노모 켜짐 알림',
        /이 품번으로 찾기/.test(r.noInfo || '') && /Seller 다른 작품/.test(r.sbT || '') && r.itT.length === 1 && /20:00 · other/.test(r.itT[0])
        && r.q[0] === 'ABCD-123' && r.q[1] === 'FC2-PPV-8888888' && r.unk[0] === 1 && r.unk[1]
        && r.sq[0] > r.sq[1] && r.sq[2] === 0.5 && r.sq[3] === 0.5 && /노모 켜짐/.test(r.nobT || '') && r.nomoOff && r.noBtnWithWord, JSON.stringify(r)); }
    // v25.5: 🏅 여러 사이트에 있는 영상 먼저 · ➖ 빼고 찾기(-말: 영어·일본어 제목까지 · 그 검색에서만) · 🏷 켜진 설정 칩(✕로 끔)
    { const r = await p.evaluate(() => { const keep = { ...resInfo }, kw = $('keyword').value, en = $('english').value; const setRes = o => { for (const k of Object.keys(resInfo)) delete resInfo[k]; Object.assign(resInfo, o); };
        const ss = ALL_SITES.filter(s => s.search && !isHidden(s) && !PAID.has(s.name) && !SILENT.has(s.name) && !zhDupSkip(s) && !isBroken(s) && !STORY_SITES.has(s.name)).slice(0, 2);
        const run = (q, a, b) => { $('keyword').value = q; convert(true); setRes({ [siteHref(ss[0], $('english').value, jaQuery(), $('nomo').checked)]: { st: 'yes', items: a }, [siteHref(ss[1], $('english').value, jaQuery(), $('nomo').checked)]: { st: 'yes', items: b } }); return previewData(); };
        const A = [{ href: 'https://a.example/1', title: 'solo one', pv: 'x' }, { href: 'https://a.example/2', title: 'shared clip same', pv: 'x' }];
        const B = [{ href: 'https://b.example/9', title: 'other b', pv: 'x' }, { href: 'https://b.example/2', title: 'shared clip same', pv: 'x' }];
        const multi = run('test', A, B).cards.map(c => c.sites.length);
        const items = [{ href: 'https://a.example/m1', title: 'mature wife', pv: 'x' }, { href: 'https://a.example/m2', title: '熟女 人妻', pv: 'x' }, { href: 'https://a.example/m3', title: 'young wife', pv: 'x' }];
        const d = run('유부녀 -숙녀', items, []); const minus = [d.cards.map(c => c.href), d.hidBy.minus, $('english').value];
        const chips = pvChips().map(c => c[0]);
        const d2 = run('유부녀', items, []); const back = d2.cards.length;
        setRes(keep); $('keyword').value = kw; $('english').value = en; return { multi, minus, chips, back }; });
      check('여러 사이트 먼저 · 빼고 찾기 · 켜진 설정 칩',
        r.multi[0] === 2 && r.minus[0].length === 1 && r.minus[0][0] === 'https://a.example/m3' && r.minus[1] === 2 && !/숙녀|mature/.test(r.minus[2]) && r.chips.includes('➖ 숙녀') && r.back === 3, JSON.stringify(r)); }
    // v25.7: 🎯 검색어를 많이 맞힌 영상 먼저 · 🔎 빼는 말 = 결과에 가장 적게 나온 말 (모든 지역) · 👁 오래 본 영상의 말이 든 카드 앞으로
    { const r = await p.evaluate(() => { const keep = { ...resInfo }, kw = $('keyword').value, en = $('english').value, ww = watchW, to = tasteOn; const setRes = o => { for (const k of Object.keys(resInfo)) delete resInfo[k]; Object.assign(resInfo, o); };
        const ss = ALL_SITES.filter(s => s.search && !isHidden(s) && !PAID.has(s.name) && !SILENT.has(s.name) && !zhDupSkip(s) && !isBroken(s) && !STORY_SITES.has(s.name)).slice(0, 2);
        const run = (q, a, b) => { $('keyword').value = q; convert(true); setRes({ [siteHref(ss[0], $('english').value, jaQuery(), $('nomo').checked)]: { st: 'yes', items: a }, [siteHref(ss[1], $('english').value, jaQuery(), $('nomo').checked)]: { st: 'yes', items: b } }); return previewData(); };
        $('keyword').value = '유부녀 사무실 질내사정'; convert(true); const T = partTerms().map(x => [x[0], x[1][0]]);
        const d = run('유부녀 사무실 질내사정', [{ href: 'https://a.example/1', title: T[0][1] + ' solo', pv: 'x' }, { href: 'https://a.example/2', title: T[0][1] + ' ' + T[1][1], pv: 'x' }],
          [{ href: 'https://b.example/3', title: T.map(x => x[1]).join(' '), pv: 'x' }]);
        const order = d.cards.map(c => c.href), dq = dropQuery(1);
        tasteOn = true; watchW = {}; const bt = 'nurse uniform clip', k = titleWords(bt)[0]; if (k) watchW[k] = { c: 3, t: Date.now() };
        const w = run('test', [{ href: 'https://a.example/p', title: 'plain clip', pv: 'x' }, { href: 'https://a.example/n', title: bt, pv: 'x' }], []).cards.map(c => c.href);
        watchW = ww; tasteOn = to; setRes(keep); $('keyword').value = kw; $('english').value = en; return { T, order, dq, k, w }; });
      check('많이 맞힌 영상 먼저 · 가장 적게 나온 말 빼기 · 오래 본 말 앞으로',
        r.T.length === 3 && r.order.join() === 'https://b.example/3,https://a.example/2,https://a.example/1' && r.dq && r.dq.dropped[0] === r.T[2][0] && !r.dq.en.includes(r.T[2][1]) && r.k && r.w[0] === 'https://a.example/n', JSON.stringify(r)); }
    // v25.8: 🇰🇷 제목 옆 한국어 뜻 · ↩ 이전 검색 · 👍👎 · 🖼 길이·썸네일 같은 카드 묶기
    { const r = await p.evaluate(async () => { const keep = { ...resInfo }, kw = $('keyword').value, en = $('english').value, rt = pvRate; const setRes = o => { for (const k of Object.keys(resInfo)) delete resInfo[k]; Object.assign(resInfo, o); };
        const gl = [koGloss('TUSHY Bosses Wife First Time Anal'), koGloss('유부녀 영상'), koGloss('ぽっちゃり巨乳 フェラ')];
        const ss = ALL_SITES.filter(s => s.search && !isHidden(s) && !PAID.has(s.name) && !SILENT.has(s.name) && !zhDupSkip(s) && !isBroken(s) && !STORY_SITES.has(s.name)).slice(0, 2);
        const run = (q, a, b) => { $('keyword').value = q; convert(true); setRes({ [siteHref(ss[0], $('english').value, jaQuery(), $('nomo').checked)]: { st: 'yes', items: a }, [siteHref(ss[1], $('english').value, jaQuery(), $('nomo').checked)]: { st: 'yes', items: b } }); return previewData(); };
        const A = [{ href: 'https://a.example/x1', title: 'alpha clip', thumb: 'https://t.example/1.jpg', dur: '12:00', pv: 'x' }, { href: 'https://a.example/x2', title: 'gamma', thumb: 'https://t.example/3.jpg', dur: '12:01', pv: 'x' }];
        const B = [{ href: 'https://b.example/y1', title: 'beta different name', thumb: 'https://t.example/2.jpg', dur: '12:02', pv: 'x' }];
        const h = '0110'.repeat(16); _tHash.set('https://t.example/1.jpg', h); _tHash.set('https://t.example/2.jpg', h.slice(0, 62) + '00'); _tHash.set('https://t.example/3.jpg', '1001'.repeat(16));
        const n0 = run('test', A, B).cards.length; await thumbDedup(run('test', A, B).cards);
        const d = run('test', A, B), m = d.cards.find(c => c.href === 'https://a.example/x1');
        pvRate = { 'https://a.example/x1': -1 }; const last = run('test', A, B).cards.slice(-1)[0].href; pvRate = rt;
        const rb = rateButtons({ href: 'https://z.example/1', title: 'x' }).map(b => b.textContent).join('');
        searchSteps = []; $('keyword').value = '유부녀'; pushSearchStep(); $('keyword').value = '유부녀 사무실'; pushSearchStep(); const ub = [$('undoBtn').hidden, $('undoBtn').title];
        const odo = doSearch; doSearch = () => {}; undoSearch(); doSearch = odo; const uk = $('keyword').value;
        thumbSame.clear(); setRes(keep); $('keyword').value = kw; $('english').value = en; return { gl, n0, n1: d.cards.length, msites: m && m.sites.length, last, rb, ub, uk }; });
      check('한국어 뜻 · 이전 검색 · 👍👎 · 썸네일로 묶기',
        r.gl[0].includes('애널') && !r.gl[0].includes('후장') && r.gl[1] === '' && r.gl[2] && r.n0 === 3 && r.n1 === 2 && r.msites === 2 && r.last === 'https://a.example/x1' && r.rb === '👍👎' && r.ub[0] === false && /유부녀/.test(r.ub[1]) && r.uk === '유부녀', JSON.stringify(r)); }
    // v26.0: 👍·👎 눌렀다 취소하면 학습 기록이 정확히 원래대로
    { const r = await p.evaluate(() => { const ww = watchW, to = tasteOn, rt = pvRate; tasteOn = true; watchW = {}; pvRate = {};
        const c = { href: 'https://z.example/r', title: 'nurse uniform office' }, [up, down] = rateButtons(c), snap = () => JSON.stringify(Object.entries(watchW).map(([k, e]) => [k, e.c]));
        const s0 = snap(); up.click(); const s1 = snap(); down.click(); const s2 = snap(); down.click(); const s3 = snap();
        watchW = ww; tasteOn = to; pvRate = rt; store.set('ms.watchW', ww); store.set('ms.vrate', rt); return { s0, s1, s2, s3 }; });
      check('👍·👎 취소하면 원래대로', r.s0 === '[]' && r.s1 !== '[]' && /-1/.test(r.s2) && r.s3 === '[]', JSON.stringify(r)); }
    // v26.0: 👍 저장이 재생 속도(ms.rate)를 덮지 않음
    { const r = await p.evaluate(() => { const sp = store.get('ms.rate', 1), rt = pvRate; store.set('ms.rate', 1.5); const [up] = rateButtons({ href: 'https://z.example/s', title: 'x' }); up.click(); up.click();
        const out = [store.get('ms.rate', 1), spdOf()]; store.set('ms.rate', { a: 1 }); out.push(spdOf()); store.set('ms.rate', sp); pvRate = rt; store.set('ms.vrate', rt); return out; });
      check('👍가 재생 속도를 안 덮음 · 이상한 속도 값은 1배', r[0] === 1.5 && r[1] === 1.5 && r[2] === 1, JSON.stringify(r)); }
    // v25.6: 검색창 안 아이콘 · ⚙ 검색 옵션 접기(요약 줄에 켜진 것) · 결과 위 한 줄(배우·많이 나온 말 줄 따로 없음)
    { const r = await p.evaluate(() => { const hd = $('fHd').checked; const inWrap = ['dictToggle', 'micBtn', 'rimgBtn'].every(id => $(id).closest('.kw-wrap'));
        const s0 = $('optSum').textContent; $('fHd').checked = true; render(); const s1 = $('optSum').textContent; $('fHd').checked = hd; render();
        return { inWrap, s0, s1, inBox: !!$('modeBar').closest('#optBox') && !!$('regionBar').closest('#optBox'), noRows: !document.querySelector('#pvBox .pv-words') }; });
      check('검색창 안 아이콘 · 검색 옵션 접기 · 결과 위 한 줄', r.inWrap && /기본|켜짐/.test(r.s0) && /HD/.test(r.s1) && r.inBox && r.noRows, JSON.stringify(r)); }
    // v23.3: 📺 업로더 구독 — 재생 창 버튼 → 구독 목록 · 📺 구독 모아 보기에 그 업로더 목록 주소
    { const r = await p.evaluate(async () => { const keep = chanSubs; chanSubs = [];
        let b = null; for (let i = 0; i < 30 && !(b = [...document.querySelectorAll('#pvModal .pvm-extra button')].find(x => /Uploader 구독/.test(x.textContent))); i++) await new Promise(ok => setTimeout(ok, 100));
        const t0 = b && b.textContent; if (b) b.click(); const t1 = b && b.textContent, n = chanSubs.length;
        trendSubs = true; const src = buildTrend(); trendSubs = false; const u = src.map(x => x[2] + '|' + x[3]).join();
        chanSubs = keep; store.set('ms.subs', keep); return { t0, t1, n, u }; });
      check('📺 업로더 구독: 버튼 → 구독 중 · 구독 모아 보기에 그 목록', r.t0 === '📺 Uploader 구독' && r.t1 === '📺 Uploader 구독 중' && r.n === 1 && r.u === 'https://www.xvideos.com/profiles/upl/videos/new/0|📺 Uploader', JSON.stringify(r)); }
    // v23.4: 🌐 사이트 추천 탭 — 그 영상 페이지의 관련 영상
    { const r = await p.evaluate(async () => { const tb = [...document.querySelectorAll('#pvModal .sim-tab')]; const t = tb.find(b => b.textContent.startsWith('🌐 사이트 추천'));
        const names = tb.map(b => b.textContent.split(' ')[0]).join(','); if (!t) return { names };
        t.click(); for (let i = 0; i < 30 && !document.querySelector('#pvModal .pvm-sim-card[href*="rel1"]'); i++) await new Promise(ok => setTimeout(ok, 100));
        const cards = [...document.querySelectorAll('#pvModal .pvm-sim-card')].map(a => a.title).join('|');
        store.set('ms.simTab', ''); document.querySelector('#pvModal .sim-tab').click(); return { names, cards }; });
      check('🌐 사이트 추천 탭: 관련 영상 카드', r.cards === 'Related one|Related two', JSON.stringify(r)); }
    check('비슷한 영상: 카드 7개 (지금 영상 빼고)', await p.evaluate(() => document.querySelectorAll('#pvModal .pvm-sim-card').length) === 7);
    await p.evaluate(() => document.querySelectorAll('#pvModal .pvm-sim-card')[0].click());
    { const st = () => p.evaluate(() => ({ now: pvNow, t: (document.querySelector('.pvm-title') || {}).textContent, want: (pvList[pvNow] || {}).title }));
      let r; for (let i = 0; i < 20; i++) { r = await st(); if (r.now !== 0 && r.t === r.want) break; await p.waitForTimeout(150); }
      check('비슷한 영상: 누르면 그 영상 재생 화면', r.now !== 0 && r.t === r.want, r); }
    { const t = await p.evaluate(f => { pvList = [{ ...f[1], title: 'Mana Sakura STARS-185 test' }, ...f.slice(2)]; openPvModal(0); return [...document.querySelectorAll('#pvModal .sim-tab')].map(b => b.textContent).join('|'); }, fake);
      check('비슷한 영상: 품번·배우 영상이면 탭 (배우·시리즈·내 모음·이 결과)', /👩 사쿠라 마나.*🎬 STARS.*🗂 내 모음.*🔁 이 결과/.test(t), t); }
    { const r = await p.evaluate(async f => { const many = Array.from({ length: 20 }, (_, i) => ({ ...f[0], href: `https://www.xvideos.com/video${2000 + i}/many_${i}`, title: `Test wife creampie many ${i}` }));
        pvList = many; openPvModal(0);
        for (let i = 0; i < 20 && !document.querySelector('#pvModal .sim-pg.next'); i++) await new Promise(ok => setTimeout(ok, 50));
        const cards = () => [...document.querySelectorAll('#pvModal .pvm-sim-card')].map(a => a.href);
        const a = cards(), n = (document.querySelector('#pvModal .sim-pg-n') || {}).textContent;
        document.querySelector('#pvModal .sim-pg.next').click();
        const b = cards(), n2 = (document.querySelector('#pvModal .sim-pg-n') || {}).textContent;
        return { a: a.length, b: b.length, same: a.some(h => b.includes(h)), n, n2 }; }, fake);
      check('비슷한 영상: 밑의 [다음 ▶] → 다음 묶음 8개', r.a === 8 && r.b === 8 && !r.same && /^1 \/ 3/.test(r.n) && /^2 \/ 3/.test(r.n2), JSON.stringify(r)); }
    await p.evaluate(f => { pvList = f; openPvModal(0); }, fake);
    // v20.1: 📌 위에 붙기 · 📱 가로로 돌리면 크게 (브라우저가 전체 화면을 거절하는 폰 → 꽉 채우기) · 세로로 돌리면 작게 · ▶ 이어보기 줄
    await waitPlay('#pvModal video');
    check('📌 내려도 영상 위 (stick)', await p.evaluate(() => $('pvModal').classList.contains('stick') && getComputedStyle(document.querySelector('#pvModal > .player')).position === 'sticky'));
    await p.evaluate(() => { window.__rf = Element.prototype.requestFullscreen; Element.prototype.requestFullscreen = function () { return Promise.reject(new Error('x')); }; });
    await p.setViewportSize({ width: 900, height: 412 }); await p.waitForTimeout(800);
    check('📱 가로로 돌리면 크게', await p.evaluate(() => { const h = document.querySelector('#pvModal > .player'); return isBig(h) && Math.round(h.getBoundingClientRect().top) === 0 && !document.querySelector('#pvModal video').controls; }));
    await p.setViewportSize({ width: 412, height: 900 }); await p.waitForTimeout(800);
    check('📱 세로로 돌리면 작게', await p.evaluate(() => !isBig(document.querySelector('#pvModal > .player')) && document.querySelector('#pvModal video').controls));
    await p.evaluate(() => { Element.prototype.requestFullscreen = window.__rf; });
    check('▶ 앱 열 때 이어보기 줄', await p.evaluate(f => { recentWatch = [{ ...f[2], t: Date.now() }]; watchPos[f[2].href] = 42; watchPct[f[2].href] = 30; renderResume(); const b = $('resumeBar'); return !!b && b.textContent.includes('0:42부터'); }, fake));
    await p.evaluate(f => { const b = $('resumeBar'); if (b) b.remove(); delete watchPos[f[2].href]; delete watchPct[f[2].href]; recentWatch = []; }, fake);
    await p.evaluate(() => [...document.querySelectorAll('#pvModal .pvm-ctl .spd-row button')].find(x => x.textContent === '4배').click());
    check('속도: 4배', await p.evaluate(() => document.querySelector('#pvModal video').playbackRate) === 4);
    check('속도: ⚡ 표시', await p.evaluate(() => { const s = document.querySelector('#pvModal .spd-badge'); return !!s && !s.hidden && s.textContent; }) === '⚡4배');
    await p.evaluate(() => [...document.querySelectorAll('#pvModal .pvm-ctl .spd-row button')].find(x => x.textContent === '1배').click());
    const vb = await (await p.$('#pvModal video')).boundingBox();
    await p.evaluate(() => { const v = document.querySelector('#pvModal video'); v.currentTime = 10; });
    await p.waitForTimeout(300);
    await p.mouse.click(vb.x + vb.width * 0.85, vb.y + vb.height * 0.3); await p.waitForTimeout(80); await p.mouse.click(vb.x + vb.width * 0.85, vb.y + vb.height * 0.3); await p.waitForTimeout(500);
    const t1 = await p.evaluate(() => document.querySelector('#pvModal video').currentTime);
    check('손가락: 오른쪽 두 번 탭 +10초', t1 >= 19 && t1 < 25, t1);
    await p.mouse.move(vb.x + vb.width * 0.2, vb.y + vb.height * 0.3); await p.mouse.down(); await p.mouse.move(vb.x + vb.width * 0.7, vb.y + vb.height * 0.3, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(400);
    const t2 = await p.evaluate(() => document.querySelector('#pvModal video').currentTime);
    check('손가락: 좌우로 끌어 시간 이동', t2 > t1 + 3, [t1, t2]);
    await p.evaluate(() => [...document.querySelectorAll('#pvModal .pvm-ctl button')].find(x => x.textContent.includes('크게')).click()); await p.waitForTimeout(600);
    check('⛶ 크게: 버튼 칸까지 전체 화면', await p.evaluate(() => !!document.fullscreenElement && document.fullscreenElement.classList.contains('player') && document.querySelectorAll('.fs-ui .spd-row button').length === 4));
    await p.evaluate(() => document.fullscreenElement && document.exitFullscreen()); await p.waitForTimeout(300);
    check('⭐ 명장면 저장', await p.evaluate(() => { const n = moments.length; [...document.querySelectorAll('#pvModal button')].find(x => x.textContent.startsWith('⭐')).click(); return moments.length === n + 1; }));
    await p.evaluate(() => closePvModal());

    // ── 자비스 TV · 4분할 ──
    await p.evaluate(f => { window.__pd = previewData; previewData = () => ({ cards: f, nSites: 1, hidden: 0, notJp: 0, codeMiss: 0 }); tvMode = ''; openTv(); }, fake);
    check('TV: 열림 · 볼만한 곳부터', await waitPlay('#tvPlayer video') && await p.evaluate(() => document.querySelector('#tvPlayer video').currentTime > 5));
    check('TV: 채널 표시', await p.evaluate(() => tvChans.length >= 2 && /📺 1\//.test($('tvChan').textContent)));
    await p.evaluate(() => tvShow(tvIdx + 1)); await waitPlay('#tvPlayer video');
    check('TV: 다음 영상', await p.evaluate(() => tvIdx === 1));
    await p.evaluate(() => [...document.querySelectorAll('.tv-nav button')].find(x => x.textContent === '🔲').click());
    await p.waitForTimeout(2500);
    check('4분할: 영상 4개', await p.evaluate(() => document.querySelectorAll('#quadMode video').length === 4));
    await p.evaluate(() => [...document.querySelectorAll('#quadMode .spd-row button')].find(x => x.textContent === '2배').click());
    check('4분할: 속도 같이', await p.evaluate(() => [...document.querySelectorAll('#quadMode video')].every(v => v.playbackRate === 2)));
    await p.evaluate(() => { [...document.querySelectorAll('#quadMode .spd-row button')].find(x => x.textContent === '1배').click(); closeQuad(); });
    await p.evaluate(() => tvOpenInPlayer()); await p.waitForTimeout(800);
    check('TV: 누르면 재생 화면으로', await p.evaluate(() => !$('tvMode') && !!$('pvModal')));
    await p.evaluate(() => { closePvModal(); previewData = window.__pd; });

    // ── 미리보기: 내 플레이어만 ──
    await p.fill('#keyword', 'test wife'); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
    const mixed = [...fake.slice(0, 3), { ...fake[3], href: 'https://www.pornhub.com/view_video.php?viewkey=x1', site: 'Pornhub', label: 'Pornhub' }, { ...fake[4], href: 'https://www.hqporner.com/hdporn/1-x.html', site: 'HQPorner', label: 'HQPorner', alts: [{ lab: 'XVideos', href: 'https://www.xvideos.com/video9999/alt' }] }];
    await p.evaluate(m => { window.__pd = previewData; previewData = () => ({ cards: m, nSites: 3, hidden: 0, notJp: 0, codeMiss: 0 }); pvOwnOnly = false; pvSig = ''; renderPreview0(); }, mixed);
    const own0 = await p.evaluate(() => (document.querySelector('.own-only') || {}).textContent || '');
    await p.evaluate(() => document.querySelector('.own-only').click()); await p.waitForTimeout(300);
    const own1 = await p.evaluate(() => [...document.querySelectorAll('#pvBox .pv-card')].map(a => a.href));
    check('내 플레이어만: 버튼 개수', /\(4\)/.test(own0), own0);
    check('내 플레이어만: 되는 영상만 · 다른 사이트 주소로 살림', own1.length === 4 && own1.every(h => /xvideos/.test(h)) && own1.includes('https://www.xvideos.com/video9999/alt'), own1);
    // v25.9: ▦ 카드 크기 1 → 2 → 3장
    { const r = await p.evaluate(() => { const k = pvCols, g = document.querySelector('#pvBox .pv-grid'), b = document.querySelector('#pvBox .pv-cols'); if (!g || !b) return null;
        const cols = () => getComputedStyle(g).gridTemplateColumns.split(' ').length, out = [];
        for (let i = 0; i < 3; i++) { b.click(); out.push([pvCols, cols(), b.textContent]); }
        pvCols = k; store.set('ms.pvCols', k); applyPvCols(); return out; });
      check('카드 크기 1·2·3장', r && r.map(x => x[1]).sort().join() === '1,2,3' && r.every(x => x[0] === x[1] && x[2] === `▦ ${x[0]}장`), JSON.stringify(r)); }
    await p.evaluate(() => { pvOwnOnly = false; store.set('ms.pvOwnOnly', false); previewData = window.__pd; pvSig = ''; });

    // ── v22.0 재생 창: 검색 결과 끝에서 ▶ → 다음 쪽 불러와 이어서 ──
    const more = await p.evaluate(async f => {
      const lp = loadMorePages, ps = pageSources, rp = renderPreview;
      pageSources = () => [['XVideos', 'x']]; renderPreview = () => {};
      loadMorePages = async () => { await new Promise(r => setTimeout(r, 200)); pvList.push({ ...f[0], href: 'https://www.xvideos.com/video9998/next_page', title: 'Next page clip' }); };
      pvList = pvListMain = f.slice(0, 3); openPvModal(2);
      const tipShown = await new Promise(r => setTimeout(() => { document.querySelector('#pvModal .pv-nav.next').click(); setTimeout(() => r(!!document.querySelector('#pvModal .pv-more-tip')), 50); }, 300));
      await new Promise(r => setTimeout(r, 600));
      const t = document.querySelector('.pvm-title').textContent;
      loadMorePages = lp; pageSources = ps; renderPreview = rp;
      return [tipShown, t];
    }, fake);
    check('재생 창 끝에서 ▶ → 다음 쪽 이어서', more[0] && more[1] === 'Next page clip', more);
    await p.evaluate(f => { pvList = f; openPvModal(0); }, fake);

    // ── v21.7 일본 품번 미리보기 채우기 ──
    const jf = await p.evaluate(() => [
      javFill({ site: 'AV01', href: 'https://www.av01.media/jp/video/1/ssis-001', title: '熟女', thumb: 'x.jpg' }).pv,
      javFill({ site: 'JavHDPorn', href: 'https://x/v/1', title: '259LUXU-1567 Luxury TV 1554', thumb: '' }).thumb,
      javFill({ site: 'JavTrailers', href: 'https://x/v/1', title: 'JJBK-00095', thumb: 't' }).pv,
      javFill({ site: 'XVideos', href: 'https://x/v/1', title: 'SSIS-001', thumb: 't' }).pv || '',
      javFill({ site: '麻豆社', href: 'https://x/v/1', title: 'MD-0100', thumb: 't' }).pv || '',
      javFill({ site: 'HQPorner', href: 'https://x/v/1', title: 'IPX-100 office', thumb: 't' }).pv || '',
      javFill({ site: 'HQPorner', href: 'https://x/v/1', title: 'ipx 100 office', thumb: 't' }).pv || '']);
    check('일본 품번 미리보기 채우기', jf[0] === 'https://d.surrit.com/ssis-001/preview.mp4' && jf[1] === 'https://fourhoi.com/luxu-1567/cover-t.jpg' && jf[2] === 'https://d.surrit.com/jjbk-095/preview.mp4' && jf[3] === 'https://d.surrit.com/ssis-001/preview.mp4' && jf[4] === '' && jf[5] === 'https://d.surrit.com/ipx-100/preview.mp4' && jf[6] === '', jf);

    // ── 단어 패널 기본 보기 · 필터 모두 끄기 · 위장 화면 ──
    const pan = await p.evaluate(() => { openSheet(); panelBasic = true; catIdx = TABS.findIndex(t => t.name === '💦 사정'); renderPanel(); const r = [document.querySelectorAll('#catWords .more-btn').length, document.querySelectorAll('#catWords .word:not(.more-btn):not(.basic-toggle):not(.syn-toggle)').length]; closeSheet(); return r; });
    check('단어 패널: 기본 보기 + 더보기', pan[0] > 0 && pan[1] > 10, pan);
    await p.evaluate(() => { $('fHd').checked = true; $('fHd').dispatchEvent(new Event('change')); }); await p.waitForTimeout(300);
    check('필터 모두 끄기: 버튼', await p.evaluate(() => !!document.querySelector('.f-reset')));
    await p.evaluate(() => document.querySelector('.f-reset').click()); await p.waitForTimeout(300);
    check('필터 모두 끄기: 꺼짐', await p.evaluate(() => !$('fHd').checked && !document.querySelector('.f-reset')));
    check('번체 바꾸기 (PPP.Porn)', await p.evaluate(() => toZhT('内射 后入 学生 巨乳')) === '內射 後入 學生 巨乳');
    check('번체 사이트 표시', await p.evaluate(() => ALL_SITES.some(s => s.name === 'PPP.Porn' && s.zhT && s.lang === 'zh')));
    check('Serviporno 스페인어 검색', await p.evaluate(() => ALL_SITES.some(s => /^Serviporno/.test(s.name) && s.loc === 'es') && LOC_DICTS.es.blowjob === 'mamada'));
    check('새 미리보기 서버 확인 (11.0)', await p.evaluate(() => NEED110.test('https://www.javbangers.com/search/a/') && NEED110.test('https://pornditt.com/search/a/') && !NEED110.test('https://www.xvideos.com/')));
    await p.route(/\/src\?u=https%3A%2F%2Fwww\.xvideos\.com%2Fvideo\.example/, x => x.fulfill({ contentType: 'application/json', body: JSON.stringify({ st: 'no' }) }));
    check('사이트 플레이어로 바뀌면 조작 버튼 흐리게', await p.evaluate(async () => { pvList = [{ href: 'https://www.xvideos.com/video.example/x', title: 't', site: 'XVideos', sites: ['XVideos'] }]; openPvModal(0); for (let i = 0; i < 40 && !document.querySelector('.pvm-ctl.dead'); i++) await new Promise(r => setTimeout(r, 100)); const ok = !!document.querySelector('.pvm-ctl.dead') && [...document.querySelectorAll('.pvm-ctl.dead button')].every(b => b.disabled); closePvModal(); return ok; }));
    check('품번: 넣은 것만 보다가 전체 누르면 다 보임', await p.evaluate(() => { codesOnly = new Set(['X-1']); codesShowAll(); return codesOnly === null && /korean-big-tits/.test(siteHref(SITES.krLinks.find(x => x.name === 'DrTuber 🇰🇷'), 'big tits', '', false)); }));
    check('한국 칸 5곳 추가 (30.5)', await p.evaluate(() => ['Analdin 🇰🇷', 'SunPorno 🇰🇷', 'HClips 🇰🇷', 'Xozilla 🇰🇷', 'DrTuber 🇰🇷'].every(n => { const s = SITES.krLinks.find(x => x.name === n); return s && s.pre === 'korean' && /korean/.test(siteHref(s, 'wife', '', false)); })));
    check('Noodle 🇰🇷만 한국 영화 거름', await p.evaluate(() => ALL_SITES.find(x => x.name === 'Noodle 🇰🇷').noFilm && !ALL_SITES.find(x => x.name === 'Noodlemagazine').noFilm && ['Korean erotic film', 'Busty girlfriend (2019) korean full movie', 'Best korean sex scene 04', 'My brother\'s wife 3, 2017 x'].every(t => FILM_RE.test(t)) && !['Korean couple sex on camera', 'Korean bj ero solo', 'Asian porn movie slutty family'].some(t => FILM_RE.test(t))));
    check('사전에 없는 한글 → 큰 사이트도 한글 그대로', await p.evaluate(() => { const s = ALL_SITES.find(x => x.name === 'XVideos'), keep = lastCmdText; lastCmdText = '없는말테스트'; const u = siteHref(s, '', '', false); lastCmdText = keep; return koOnlySite(s) && u.includes(encodeURIComponent('없는말테스트')) && !koOnlySite(ALL_SITES.find(x => x.name === 'SpankBang')); }));
    check('더 보기 뒤 화면 자리 지킴', await p.evaluate(async () => { document.body.style.minHeight = '20000px'; scrollTo(0, 500); holdScroll(1500); await new Promise(r => setTimeout(r, 50)); scrollTo(0, 9000); await new Promise(r => setTimeout(r, 150)); const kept = Math.abs(scrollY - 500) < 5; window.dispatchEvent(new Event('touchstart')); scrollTo(0, 3000); await new Promise(r => setTimeout(r, 150)); const free = Math.abs(scrollY - 3000) < 5; document.body.style.minHeight = ''; scrollTo(0, 0); return kept && free; }));
    check('장면 사진: 가까운 사진 없으면 영상에서', await p.evaluate(() => { let got = null; const keep = captureScenes; captureScenes = (v, s) => { got = s.map(x => x[0]); }; try { paintScenes({ _srcInfo: { thumbs: [[27, 'data:,a'], [300, 'data:,b']] }, duration: 600 }, [[27, document.createElement('canvas')], [150, document.createElement('canvas')]]); } finally { captureScenes = keep; } return JSON.stringify(got) === '[150]'; }));
    check('우리 플레이어 넓힘 (11.4)', await p.evaluate(() => { SRV114 = true; const r = ['https://www.perfectgirls.xxx/video/812649/', 'https://www.pornhat.com/video/skyler-storm-s-boss-crush/', 'https://pornobrasil.com/deram-uma-gozada-grossa-dentro/'].every(ownPlayable) && !ownPlayable('https://pornobrasil.com/category/amadores/') && !ownPlayable('https://www.pornhat.com/search/a/'); SRV114 = false; return r && !ownPlayable('https://www.perfectgirls.xxx/video/812649/'); }));
    check('우리 플레이어 넓힘 (11.0·11.2)', await p.evaluate(() => { SRV110 = SRV112 = true; const r = ['https://www.tokyomotion.net/video/1/x', 'https://www.javbangers.com/video/1/x', 'https://www.analdin.com/videos/1/x', 'https://crocotube.com/videos/a-b/', 'https://www.pornid.xxx/video-a.html', 'https://amateurporn.me/videos/1/x', 'https://cnnamador.com/selena-gostosa-fodeu/'].every(ownPlayable) && !ownPlayable('https://www.fpo.xxx/video/1/x') && !ownPlayable('https://cnnamador.com/search/a/'); SRV112 = false; const o = !ownPlayable('https://www.analdin.com/videos/1/x'); return r && o; }));
    check('한국 지역 사이트 (TXXX·Porn300·Noodle)', await p.evaluate(() => ['TXXX 🇰🇷', 'Porn300 🇰🇷', 'Noodle 🇰🇷'].every(n => SITES.krLinks.some(s => s.name === n && s.pre === 'korean'))));
    check('상태 확인: 번체 사이트는 번체로', await p.evaluate(() => { const s = ALL_SITES.find(x => x.name === 'PPP.Porn'); return decodeURIComponent(healthUrl(s)).includes('做愛') && decodeURIComponent(healthUrl(ALL_SITES.find(x => x.lang === 'zh' && !x.zhT))).includes('做爱'); }));
    check('품번 찾기 기억 (복사본)', await p.evaluate(() => { const a = findCodes('SSIS-123 test'); a.push('x'); const b = findCodes('SSIS-123 test'); return b.length === 1 && /ssis-123/i.test(b[0]); }));
    await p.route(/\/src\?u=https%3A%2F%2Fexample\.com/, x => x.fulfill({ contentType: 'application/json', body: JSON.stringify({ st: 'no' }) }));
    { const why = await p.evaluate(async () => { let why = null; try { makeOwnVideo({ href: 'https://example.com/x' }, w => why = w, true); } catch (e) { return 'ERR ' + e.message; } for (let i = 0; i < 60 && why === null; i++) await new Promise(r => setTimeout(r, 200)); return why; });
      check('재생 실패 이유 표시', /서버가 영상 파일을 못 찾음|우리 서버 연결 실패/.test(why || ''), why); }
    check('HClips 중문 🇰🇷: 韩国 붙여 찾기 · 한국 표시로 인정', await p.evaluate(() => { const s = SITES.krLinks.find(x => x.name === 'HClips 中文 🇰🇷'), k = $('keyword').value; $('keyword').value = '질싸'; convert(); const a = decodeURIComponent(siteHref(s, $('english').value.trim(), '', false)); $('keyword').value = k; convert(); return !!s && a.includes('韩国 内射') && MREG.kr.countries.kr[2].test('【韩国】主播'); }));
    check('사전에 없는 한글 → 다른 사이트는 로마자로', await p.evaluate(() => { const ok1 = ['서울', '부산', '한국', '윤아', '강남 언니'].map(romanizeKo).join() === 'seoul,busan,hanguk,yuna,gangnam eonni'; const k = $('keyword').value; $('keyword').value = '강남언니'; convert(); const s = n => ALL_SITES.find(x => x.name === n); const a = siteHref(s('SpankBang'), '', '', false), b = decodeURIComponent(siteHref(s('XVideos'), '', '', false)); $('keyword').value = k; convert(); return ok1 && a.includes('gangnameonni') && b.includes('강남언니'); }));
    check('사전에 없는 영어 닉네임: korean 안 붙임 · 숫자 순서 · 제목에 있으면 남김', await p.evaluate(() => { const k = $('keyword').value; $('keyword').value = 'Sweetbunnyy 4'; convert(); const s = n => ALL_SITES.find(x => x.name === n); const a = decodeURIComponent(siteHref(s('Eporner 🇰🇷'), $('english').value.trim(), '', false)), e = $('english').value, h = nameHit('sweetbunnyy 4 hot'); $('keyword').value = '질싸 유부녀'; convert(); const b = decodeURIComponent(siteHref(s('Eporner 🇰🇷'), $('english').value.trim(), '', false)), h2 = nameHit('x'); $('keyword').value = k; convert(); return e === 'Sweetbunnyy 4' && a.endsWith('/search/Sweetbunnyy 4/') && h && b.includes('korean wife creampie') && !h2; }));
    check('사전에 없는 말: 한글 사이트에 이름 그대로 · 영어 사전 말은 한국어로 · 영어 오타 버튼', await p.evaluate(() => { const k = $('keyword').value; const s = n => ALL_SITES.find(x => x.name === n); const h = n => decodeURIComponent(siteHref(s(n), $('english').value.trim(), '', false));
      $('keyword').value = '질싸 하은이'; convert(); const a = h('Eporner 한글 🇰🇷'), a2 = h('XVideos');
      $('keyword').value = 'creampie Sweetbunnyy'; convert(); const b = h('Eporner 한글 🇰🇷');
      $('keyword').value = 'creampi milf'; convert(); const btn = [...document.querySelectorAll('.en-typo button')].find(x => x.textContent === 'creampi → creampie'); if (btn) btn.click(); const c = $('keyword').value;
      $('keyword').value = k; convert(); return a.includes('/search/질싸 하은이/') && a2.endsWith('?k=creampie') && b.includes('/search/질싸 Sweetbunnyy/') && c === 'creampie milf'; }));
    check('재생 실패 때 📄 진단 저장 버튼', await p.evaluate(() => { const w = playDiagBtn({ href: 'https://www.tubeorigin.com/x', site: 'TubeOrigin' }); return w.querySelector('button').textContent === '📄 진단 저장'; }));
    check('🆕 새로 올라온 영상 표시 (32.4)', await p.evaluate(() => { freshNew.add('https://x.example/new1'); const a = pvCard({ href: 'https://x.example/new1', title: 't', thumb: '', site: 's', sites: ['s'], alts: [] }, 's'); freshNew.delete('https://x.example/new1'); return !!a.querySelector('.pv-new') && a.querySelector('.pv-new').textContent === '🆕' && typeof freshMerge === 'function'; }));
    check('👆 손짓·⚡ 다음 미리 준비 (32.2)', await p.evaluate(() => { const v = document.createElement('video'), box = document.createElement('div'); box.appendChild(v); document.body.appendChild(box); let went = 0; vidGestures(v, box, d => { went = d; }); const ok = !!box.querySelector('.gest-badge') && typeof warmNext === 'function'; box.remove(); return ok; }));
    check('/checks 여러 곳 한 번에 (서버 12.1): 받는 대로 넘겨 주고 못 받은 곳은 null', await p.evaluate(async () => { const got = []; await checkBatch([{ u: 'https://www.xvideos.com/?k=test' }, { u: 'https://not-allowed.example/x' }], (u, r) => got.push([u, r && r.st, r && r.why]), () => true); return SRV121 && got.length === 2 && got.some(g => g[0].includes('not-allowed') && g[2] === 'host-not-allowed'); }));
    check("'사이트만' (누비드만 질싸): 그 사이트만 확인·미리보기 · 새 탭 안 열림", await p.evaluate(() => { const k = $('keyword').value; $('keyword').value = '누비드만 질싸'; convert(); const r = cmdOnly && cmdOnly.name === 'Nuvid' && !cmdTarget && resTargets().length === 1 && resTargets()[0].includes('nuvid') && $('english').value === 'creampie'; $('keyword').value = 'xvideos만 질싸'; convert(); const r2 = cmdOnly && cmdOnly.name === 'XVideos'; $('keyword').value = '누비드에서만 질싸나'; convert(); const r3 = cmdOnly && cmdOnly.name === 'Nuvid' && !cmdTarget && $('english').value === 'creampie'; $('keyword').value = k; convert(); return r && r2 && r3 && !cmdOnly; }));
    check('🩺 진단 저장 줄 (안 되는 사이트 먼저)', await p.evaluate(() => { const r = diagRow(['SpankBang']); const o = r.querySelector('select option'); return o.value === 'SpankBang' && o.textContent.startsWith('⚠') && !!r.querySelector('button'); }));
    check('제목 번역 언어 고르기', await p.evaluate(() => [koTLang({ title: '人妻 中出し', site: 'x' }), koTLang({ title: '内射重庆妹', site: 'x' }), koTLang({ title: 'Кончил внутрь', site: 'x' }), koTLang({ title: 'Vợ dâm', site: 'x' }), koTLang({ title: 'Una mamada', site: 'Serviporno 🇪🇸' }), koTLang({ title: 'Hot milf', site: 'XVideos' })].join()) === 'ja,zh,ru,vi,es,auto');
    check('한국어 제목은 번역 안 함', await p.evaluate(() => !koTWant({ title: '한국 제목', site: 'x' })));
    await p.evaluate(() => showDisguise());
    const press = async ks => { for (const k of ks) await p.evaluate(k => [...document.querySelectorAll('#disguise button')].find(b => b.textContent === k).click(), k); };
    await press(['7', '×', '6', '=']);
    check('위장 화면: 계산됨', await p.evaluate(() => document.querySelector('.calc-disp').textContent) === '42');
    await press(['C', '0', '0', '0', '0', '=']);
    check('위장 화면: 0000= 로 돌아옴', !(await p.$('#disguise')));
  } catch (e) { bad.push('실행 실패: ' + e.message); }
  finally { if (b) await b.close(); srv.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log(`화면 기능 검사: 맞음 ${ok.length}개` + (bad.length ? '\n  ❌ ' + bad.join('\n  ❌ ') : ''));
  process.exit(bad.length ? 1 : 0);
})();
