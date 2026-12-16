/* ───────── v18.9: 🎁 선물 5개 ─────────
   ① 🧠 끝까지 본 영상으로 취향 배우기 · TV는 내 취향 점수가 높은 영상부터
   ② 🔔 즐겨찾기 검색어 새 영상 — 앱을 열면 뒤에서 조용히 찾아서 '새 영상 n개 · 📺 TV로 보기'
   ③ (v19.3에 뺌 — 꾹 누르면 뜨던 장면 6컷)
   ④ 😴 잠자기 타이머 — 재생 창·TV에서 15·30·60분 뒤 소리를 줄이며 멈춤
   ⑤ 📊 내 취향 리포트 — 많이 찾은 말·사이트·시간대·끝까지 본 영상 (이 폰에만 있는 기록으로) */

/* ① 🧠 — finishWatch(10-preview)가 부름: 70% 넘게 본 영상은 제목 말을 세 번 더 · TV에서 6초 안에 넘긴 영상은 그 말을 조금 덜 */
const titleWords = title => titleDictWords(title);   // 제목 속 사전 말 (12-extras · v19.1 빠른 표)
function learnByWatch(w, sec) {
  if (!tasteOn || !w || !w.title) return;
  const pct = watchPct[w.href] || 0;
  if (pct >= 70) { for (let i = 0; i < 3; i++) learnFromTitle(w.title); taste.done = (taste.done || 0) + 1; store.set('ms.taste', taste); }
  if (pct >= 70) { for (const k of titleWords(w.title)) bump(watchW, k);   // v25.7: 👁 미리보기 순서용
    const ks = Object.keys(watchW); if (ks.length > 300) ks.sort((a, b) => watchW[a].t - watchW[b].t).slice(0, ks.length - 300).forEach(k => delete watchW[k]);
    store.set('ms.watchW', watchW);
    if (w.site) { bump(watchSite, baseName(w.site)); store.set('ms.watchSite', watchSite); } }   // v26.8: 🏠 끝까지 본 영상이 나온 사이트 (SearXNG처럼 사이트마다 무게)
  else if (w.tv && sec < 6) {   // TV에서 바로 넘김 = 별로 → 그 말 점수를 조금 깎음 (0 아래로는 안 감)
    for (const ko of titleWords(w.title)) { const e = taste.words[ko]; if (e) e.c = Math.max(0, e.c - 0.5); }
    taste.skip = (taste.skip || 0) + 1; store.set('ms.taste', taste);
  }
}
const titleTaste = title => titleWords(title).reduce((a, k) => a + wordScore(k), 0);

/* ② 🔔 */
const NEW_SITES = ['XVideos', 'Eporner', 'XHamster'];   // 우리 플레이어로 바로 트는 큰 곳
let newFound = [];
function favEnglish(q) { try { const r = translate(q); return r.parts.map(p => p.opts[0]).join(' ').trim(); } catch { return ''; } }
// v19.8: 이름을 checkFavNew → checkFavTv 로 (12-extras의 📌 NEW 칩 기능과 이름이 같아서 18.9부터 그쪽을 덮어 쓰고 있었음)
async function checkFavTv() {
  if (!RES_OK || !favList.length) return;
  if (Date.now() - store.get('ms.favTvAt', 0) < 30 * 60 * 1000) return;   // 30분에 한 번까지 (데이터·배터리)
  store.set('ms.favTvAt', Date.now());
  const seen = store.get('ms.favSeen', {}), found = [];
  for (const q of favList.slice(0, 4)) {
    const en = favEnglish(q); if (!en) continue;
    const first = !seen[q], set = new Set(seen[q] || []);
    for (const name of NEW_SITES) {
      const s = ALL_SITES.find(x => x.name === name); if (!s || !s.search || isHidden(s)) continue;
      try {
        const r = await fetch('/check?u=' + encodeURIComponent(s.search.replace('{base}', baseOf(s)).replace('{q}', encodeURIComponent(en)))).then(x => x.json());
        for (const it of (r.items || []).slice(0, 20)) {
          if (!it.href || set.has(it.href)) continue;
          set.add(it.href);
          if (!first && !seenMap[it.href]) found.push({ ...it, site: name, sites: [name], fav: q });
        }
      } catch {}
    }
    seen[q] = [...set].slice(-400);
  }
  store.set('ms.favSeen', seen);
  const have = new Set(newFound.map(c => c.href));
  newFound = [...newFound, ...found.filter(c => !have.has(c.href))].slice(0, 60);
  renderNewBar();
}
function renderNewBar() {
  let bar = $('newBar');
  if (!newFound.length) { if (bar) bar.remove(); return; }
  if (!bar) { bar = Object.assign(document.createElement('div'), { id: 'newBar', className: 'new-bar' }); $('pvBox').before(bar); }
  const qs = [...new Set(newFound.map(c => c.fav))];
  const go = Object.assign(document.createElement('button'), { type: 'button', className: 'tv-open new', textContent: `🔔 즐겨찾기 새 영상 ${newFound.length}개 (${qs.slice(0, 2).join(' · ')}${qs.length > 2 ? ' …' : ''}) · 📺 TV로 보기` });
  go.addEventListener('click', () => { tvMode = 'new'; openTv(); });
  const x = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '✕', title: '이번엔 안 볼래요' });
  x.addEventListener('click', () => { newFound = []; renderNewBar(); });
  bar.replaceChildren(go, x);
}
if (RES_OK) setTimeout(checkFavTv, 20000);

/* ③ (v19.3 뺌 — 사용자 요청: 꾹 누를 때 장면 6장이 자꾸 떠서 방해 · 재생 화면에 장면이 이미 있음) */
let pvSeekOnOpen = null;   // 재생 화면을 그 시간부터 (TV → 재생 화면에서 씀 · 11-player 가 읽고 지움)

/* ④ 😴 잠자기 타이머 */
let sleepAt = 0, sleepTick = 0;
const SLEEP_STEPS = [0, 15, 30, 60];
function sleepButton() {
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary sleep-btn' });
  const show = () => { const m = sleepAt ? Math.max(0, Math.ceil((sleepAt - Date.now()) / 60000)) : 0; b.textContent = m ? `😴 ${m}분` : '😴'; };
  b.addEventListener('click', () => {
    const now = sleepAt ? Math.round((sleepAt - Date.now()) / 60000) : 0;
    const next = SLEEP_STEPS.find(x => x > now + 1) || 0;   // 끔 → 15 → 30 → 60 → 끔
    sleepAt = next ? Date.now() + next * 60000 : 0; show();
    if (typeof tvTip === 'function' && $('tvMode')) tvTip(next ? `😴 ${next}분 뒤 멈춰요` : '😴 타이머 끔');
  });
  show(); b._show = show;
  return b;
}
setInterval(() => {
  document.querySelectorAll('.sleep-btn').forEach(b => b._show && b._show());
  if (!sleepAt || Date.now() < sleepAt) return;
  sleepAt = 0;
  const vids = [...document.querySelectorAll('video')].filter(v => !v.paused);
  let k = 0;
  clearInterval(sleepTick);
  sleepTick = setInterval(() => {   // 10초 동안 소리를 줄이다가 멈춤
    k++;
    vids.forEach(v => { try { v.volume = Math.max(0, 1 - k / 10); } catch {} });
    if (k >= 10) { clearInterval(sleepTick); vids.forEach(v => { v.pause(); try { v.volume = 1; } catch {} }); if ($('tvMode')) clearTimeout(tvTimer); }
  }, 1000);
}, 5000);

/* ⑤ 📊 내 취향 리포트 */
function openReport() {
  closeReport();
  const box = Object.assign(document.createElement('div'), { id: 'reportPop', className: 'strip-pop report' });
  const head = Object.assign(document.createElement('div'), { className: 'strip-head', textContent: '📊 내 취향 리포트 (이 폰에만 있는 기록)' });
  const x = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '✕' });
  x.addEventListener('click', closeReport); head.appendChild(x);
  const sec = (t, rows) => { const d = document.createElement('div'); d.className = 'rep-sec'; d.append(Object.assign(document.createElement('b'), { textContent: t }), ...rows); return d; };
  const bars = list => { const mx = Math.max(1, ...list.map(x => x[1])); return list.map(([k, v, lab]) => { const r = document.createElement('div'); r.className = 'rep-row';
    r.append(Object.assign(document.createElement('span'), { className: 'k', textContent: k }), Object.assign(document.createElement('i'), { style: `width:${Math.round(v / mx * 100)}%` }), Object.assign(document.createElement('span'), { className: 'v', textContent: lab || String(Math.round(v)) })); return r; }); };
  const tw = [], seenG = new Set();   // 같은 뜻 묶음(질싸·질내사정·중출…)은 하나로
  for (const k of topWords(40)) { const g = synOf(k), key = g ? g[0] : k; if (seenG.has(key)) continue; seenG.add(key); tw.push([k + (g ? ` +${g.length - 1}` : ''), wordScore(k)]); if (tw.length >= 10) break; }
  const ts = topSites(6).map(k => [k, siteScore(k)]);
  const hrs = taste.hours || {}, hl = Array.from({ length: 24 }, (_, h) => [h + '시', (hrs[h] || {}).n || 0]).filter(x => x[1]);
  const pcts = Object.values(watchPct), done = pcts.filter(p => p >= 90).length;
  const rw = recentWatch.reduce((m, r) => (m[r.label || r.site] = (m[r.label || r.site] || 0) + 1, m), {});
  const summary = Object.assign(document.createElement('div'), { className: 'rep-sum', textContent:
    `검색 ${taste.n || 0}번 · 앱에서 본 영상 ${pcts.length}개 (끝까지 ${done}개) · ⭐ 명장면 ${moments.length}개 · TV에서 넘긴 영상 ${taste.skip || 0}개` });
  box.append(head, summary,
    sec('🔥 많이 찾은 말', tw.length ? bars(tw) : [Object.assign(document.createElement('div'), { className: 'hint', textContent: '아직 없어요' })]),
    sec('🌐 자주 간 사이트', ts.length ? bars(ts) : [Object.assign(document.createElement('div'), { className: 'hint', textContent: '아직 없어요' })]),
    sec('🕘 자주 보는 시간 (90초 넘게 본 영상)', hl.length ? bars(hl) : [Object.assign(document.createElement('div'), { className: 'hint', textContent: '아직 없어요' })]),
    sec('▶ 최근 본 곳', Object.keys(rw).length ? bars(Object.entries(rw).sort((a, b) => b[1] - a[1]).slice(0, 6)) : [Object.assign(document.createElement('div'), { className: 'hint', textContent: '아직 없어요' })]));
  document.body.appendChild(box);
}
function closeReport() { const b = $('reportPop'); if (b) b.remove(); }
{ const ti = $('tasteInfo'); if (ti) { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '📊 내 취향 리포트' }); b.addEventListener('click', openReport); ti.after(b); } }

/* ───────── v19.7: 🔌 서버 꺼짐 알림 · 다시 켜지면 알아서 이어짐 ─────────
   Termux가 꺼지면 예전엔 화면이 그냥 안 되거나 'null에 접근할 수 없습니다' 같은 알 수 없는 오류만 떴음
   → 20초마다(앱을 볼 때만) + 앱으로 돌아올 때 /info 를 물어봄 · 두 번 연속 안 되면 위에 큰 안내 · 다시 되면 안내를 걷고 못 한 확인을 다시 */
let srvDown = 0, srvBeat = 0, srvSlow = 0, srvLastOk = Date.now(), srvBusy = false;
/* v20.0: 잘못 뜨던 '꺼졌어요' 고침 — 검색·영상 중계로 서버가 바쁘면 /info 답이 늦을 뿐인데(폰에선 4초 넘김) 꺼진 걸로 봤음
   · 다른 요청(검색·사진·영상 조각)이 최근 25초 안에 서버에서 답을 받았으면 켜진 것
   · 꺼진 서버는 바로 거절됨(빠른 실패) → 확인 2번 · 늦기만 한 건(10초 넘김) 4번 연속(1분 넘게)일 때만 안내
   · 실패하면 3초 뒤 한 번 더 물어보고 셈 (폰이 막 깨어나 잠깐 안 되는 경우) */
try {
  new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.name.startsWith(location.origin) && e.responseEnd > 0 && (e.responseStatus > 0 || e.transferSize > 0)) srvLastOk = Date.now(); })
    .observe({ type: 'resource', buffered: false });
} catch {}
async function srvAsk() {
  const a = Date.now();
  try { const c = new AbortController(), t = setTimeout(() => c.abort(), 10000); const r = await fetch('/info', { cache: 'no-store', signal: c.signal }); clearTimeout(t); return r.ok ? 'ok' : 'fail'; }
  catch { return Date.now() - a >= 9500 ? 'slow' : 'fail'; }
}
async function srvPing() {
  if (!RES_OK || document.hidden || srvBusy) return;
  srvBusy = true;
  try { await srvPing0(); } finally { srvBusy = false; }
}
async function srvPing0() {
  let st = await srvAsk();
  if (st !== 'ok' && Date.now() - srvLastOk < 25000) st = 'ok';
  if (st !== 'ok') { await new Promise(r => setTimeout(r, 3000)); if (document.hidden) return; st = await srvAsk(); if (st !== 'ok' && Date.now() - srvLastOk < 25000) st = 'ok'; }
  const ok = st === 'ok';
  if (ok) {
    srvLastOk = Date.now();
    if ($('srvDownBar')) {   // 다시 켜짐
      const bar = $('srvDownBar'); if (bar) bar.remove();
      const t = Object.assign(document.createElement('div'), { className: 'pip-toast', textContent: '✅ 자비스 서버가 다시 켜졌어요 — 못 한 확인을 이어서 해요' });
      document.body.appendChild(t); setTimeout(() => t.remove(), 4000);
      if ($('english').value.trim()) scheduleCheck();
    }
    srvDown = 0; srvSlow = 0; return;
  }
  if (st === 'slow') srvSlow++; else srvDown++;
  if ((srvDown < 2 && srvSlow < 4 && srvDown + srvSlow < 4) || $('srvDownBar')) return;
  const bar = Object.assign(document.createElement('div'), { id: 'srvDownBar', className: 'srv-down' });
  const again = Object.assign(document.createElement('button'), { type: 'button', textContent: '다시 확인' });
  again.addEventListener('click', () => { again.textContent = '확인 중…'; srvPing().then(() => { again.textContent = '다시 확인'; }); });
  bar.append(Object.assign(document.createElement('b'), { textContent: '⚠️ 자비스 서버가 꺼졌어요' }),
    Object.assign(document.createElement('span'), { textContent: ' Termux 앱을 열어 서버를 다시 켜 주세요 (폰이 배터리 절약으로 끈 경우가 많아요). 켜지면 이 화면이 알아서 다시 이어져요.' }), again);
  document.body.prepend(bar);
}
if (RES_OK) {
  srvBeat = setInterval(srvPing, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(srvPing, 300); });
}

/* ───────── v20.1: ▶ 앱 열자마자 이어보기 ─────────
   마지막에 보던 영상(15초 넘게 · 다 보지 않음 · 7일 안 · 앱 안에서 재생되는 것)을 검색창 아래에 한 줄로 → 누르면 보던 곳부터 · ✕ 하면 그 영상은 다시 안 띄움 */
function renderResume() {
  const old = $('resumeBar'); if (old) old.remove();
  if (!RES_OK) return;
  const skip = store.get('ms.resumeSkip', '');
  const i = recentWatch.findIndex(r => r.href !== skip && Date.now() - r.t < 7 * 864e5 && watchPos[r.href] > 15 && (watchPct[r.href] || 0) < 95 && canPlayIn(r.href));
  if (i < 0) return;
  const r = recentWatch[i];
  const bar = Object.assign(document.createElement('div'), { id: 'resumeBar', className: 'resume-bar' });
  const go = Object.assign(document.createElement('button'), { type: 'button', className: 'resume-go' });
  go.append(Object.assign(document.createElement('b'), { textContent: `▶ 이어보기 · ${fmtSec(watchPos[r.href])}부터` }), Object.assign(document.createElement('span'), { textContent: r.title }));
  go.addEventListener('click', () => { bar.remove(); pvList = recentWatch.map(x => ({ ...x, sites: [x.label || x.site] })); openPvModal(i); });
  const x = Object.assign(document.createElement('button'), { type: 'button', className: 'resume-x', textContent: '✕', title: '이 영상은 그만 띄우기' });
  x.addEventListener('click', () => { store.set('ms.resumeSkip', r.href); bar.remove(); });
  bar.append(go, x);
  const at = $('micMsg'); if (at) at.after(bar);
}
setTimeout(renderResume, 2500);   // 서버 버전을 알고 나서 (어느 사이트가 앱 안에서 재생되는지)

/* ───────── v20.1: ✍ 품번 직접 추가 — 들어갔는지 바로 보이게 ─────────
   예전엔 위 요약 줄 끝에만 'n개 넣음'이 붙고(화면 밖) · 제목 없는 품번은 목록 맨 아래로 가서 넣었는지 알 수 없었음
   → 추가 버튼 아래에 결과 (새로 넣음 · 이미 있던 것 · 제목 찾은 수) · 넣은 품번만 목록에 보여 줌 · [전체 보기]로 돌아감 */
var codesOnly = null;
function codeNorm(c) {
  c = String(c).toUpperCase().replace(/_/g, '-').replace(/\s+/g, '-');
  if (/^FC2/.test(c)) return 'FC2-PPV-' + c.replace(/\D/g, '');
  return c.replace(/^([A-Z0-9]*[A-Z])-?(\d+)$/, '$1-$2');
}
// v30.6: 넣은 것만 보는 중에 위 '전체'·분류 버튼을 누르면 전체로 돌아감 (전에는 버튼만 켜지고 5개만 보였음)
function codesShowAll() { if (!codesOnly) return; codesOnly = null; const b = $('codesAddRes') && $('codesAddRes').querySelector('button.secondary'); if (b) b.remove(); }
function codesAddResult(list, before) {
  let box = $('codesAddRes');
  if (!box) { box = Object.assign(document.createElement('div'), { id: 'codesAddRes', className: 'codes-res' }); $('codesAddBtn').closest('.row').after(box); }
  const items = (codesData && codesData.items) || [];
  const byCode = new Map(); for (const it of items) for (const c of it.codes || []) byCode.set(c, it);
  const want = list.map(codeNorm);
  const fresh = want.filter(c => byCode.has(c) && !before.has(c)), had = want.filter(c => before.has(c)), miss = want.filter(c => !byCode.has(c));
  const titled = fresh.filter(c => byCode.get(c).title).length;
  const line = (cls, t) => Object.assign(document.createElement('div'), { className: cls, textContent: t });
  const kids = [];
  if (fresh.length) kids.push(line('ok', `✅ 새로 ${fresh.length}개 넣었어요: ${fresh.join(' · ')}`));
  if (had.length) kids.push(line('had', `ℹ️ 이미 있던 ${had.length}개: ${had.join(' · ')}`));
  if (miss.length) kids.push(line('bad', `⚠️ 안 들어간 ${miss.length}개: ${miss.join(' · ')} (서버를 확인해 주세요)`));
  if (fresh.length) kids.push(line('hint', titled >= fresh.length ? `🔎 제목 다 찾았어요 (${titled}/${fresh.length})` : `🔎 제목 찾는 중… ${titled}/${fresh.length} (못 찾은 건 30분 뒤 다시)`));
  const all = [...fresh, ...had];
  if (all.length) {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: codesOnly ? '📋 전체 보기' : `📋 넣은 ${all.length}개만 보기` });
    b.addEventListener('click', () => { codesOnly = codesOnly ? null : new Set(all); renderCodes(); codesAddResult(list, before); });
    kids.push(b);
  }
  box.replaceChildren(...kids);
  return { fresh, had, miss };
}
