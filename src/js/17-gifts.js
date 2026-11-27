/* ───────── v18.9: 🎁 선물 5개 ─────────
   ① 🧠 끝까지 본 영상으로 취향 배우기 · TV는 내 취향 점수가 높은 영상부터
   ② 🔔 즐겨찾기 검색어 새 영상 — 앱을 열면 뒤에서 조용히 찾아서 '새 영상 n개 · 📺 TV로 보기'
   ③ 🎞 장면 6컷 — 미리보기 썸네일을 꾹 누르면 그 영상의 6장면 · 장면을 누르면 거기부터 재생
   ④ 😴 잠자기 타이머 — 재생 창·TV에서 15·30·60분 뒤 소리를 줄이며 멈춤
   ⑤ 📊 내 취향 리포트 — 많이 찾은 말·사이트·시간대·끝까지 본 영상 (이 폰에만 있는 기록으로) */

/* ① 🧠 — finishWatch(10-preview)가 부름: 70% 넘게 본 영상은 제목 말을 세 번 더 · TV에서 6초 안에 넘긴 영상은 그 말을 조금 덜 */
function titleWords(title) {   // 제목 속 사전 말 (learnFromTitle과 같은 방식)
  const tt = ' ' + String(title || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ') + ' ', out = [];
  for (const [ko, ens] of Object.entries(fullDict())) {
    const en = (ens[0] || '').toLowerCase();
    if (en.length < 4 || /^[A-Z]/.test(ens[0]) || !tt.includes(' ' + en + ' ')) continue;
    out.push(ko); if (out.length >= 5) break;
  }
  return out;
}
function learnByWatch(w, sec) {
  if (!tasteOn || !w || !w.title) return;
  const pct = watchPct[w.href] || 0;
  if (pct >= 70) { for (let i = 0; i < 3; i++) learnFromTitle(w.title); taste.done = (taste.done || 0) + 1; store.set('ms.taste', taste); }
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
async function checkFavNew() {
  if (!RES_OK || !favList.length) return;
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
if (RES_OK) setTimeout(checkFavNew, 20000);

/* ③ 🎞 장면 6컷 — 꾹(0.5초) 누르면 · 손가락이 움직이면 취소 */
let stripHold = 0, stripFired = false, stripXY = null;
document.addEventListener('pointerdown', e => {
  const a = e.target.closest('#pvBox .pv-card'); stripFired = false;
  if (!a || !ownPlayable(a.href)) return;
  stripXY = [e.clientX, e.clientY];
  clearTimeout(stripHold);
  stripHold = setTimeout(() => { stripFired = true; openStrip(a.href); }, 500);
});
document.addEventListener('pointermove', e => { if (stripXY && Math.hypot(e.clientX - stripXY[0], e.clientY - stripXY[1]) > 12) { clearTimeout(stripHold); stripXY = null; } });
document.addEventListener('pointerup', () => { clearTimeout(stripHold); stripXY = null; });
document.addEventListener('click', e => { if (stripFired && e.target.closest('#pvBox .pv-card')) { e.preventDefault(); e.stopImmediatePropagation(); stripFired = false; } }, true);
document.addEventListener('contextmenu', e => { if (e.target.closest('#pvBox .pv-card') && stripXY) e.preventDefault(); });
let pvSeekOnOpen = null;   // 장면을 누르면 재생 창에서 그 시간부터 (11-player 의 우리 플레이어가 씀)
async function openStrip(href) {
  const idx = pvList.findIndex(c => c.href === href), c = pvList[idx]; if (!c) return;
  closeStrip();
  const box = Object.assign(document.createElement('div'), { id: 'stripPop', className: 'strip-pop' });
  const head = Object.assign(document.createElement('div'), { className: 'strip-head', textContent: '🎞 ' + c.title });
  const x = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '✕' });
  x.addEventListener('click', closeStrip); head.appendChild(x);
  const grid = Object.assign(document.createElement('div'), { className: 'strip-grid' });
  const note = Object.assign(document.createElement('div'), { className: 'hint', textContent: '장면 불러오는 중… (몇 초 걸려요)' });
  box.append(head, grid, note); document.body.appendChild(box);
  try {
    const r = await fetch('/src?u=' + encodeURIComponent(href)).then(x => x.json());
    if (r.st !== 'ok' || !$('stripPop')) { note.textContent = '이 영상은 장면을 못 불러왔어요'; return; }
    const meta = Object.assign(document.createElement('video'), { muted: true, preload: 'metadata', playsInline: true });
    let d = durSec(c.dur);
    if (!(d > 0) && r.kind !== 'hls') { meta.src = r.src; await new Promise(ok => { meta.onloadedmetadata = ok; setTimeout(ok, 8000); }); d = meta.duration; meta.removeAttribute('src'); }
    if (!(d > 0)) { note.textContent = '영상 길이를 몰라서 장면을 못 나눠요'; return; }
    const shots = [];
    for (let i = 0; i < 6; i++) {
      const t = Math.floor(d * (i + 0.5) / 6);
      const cell = Object.assign(document.createElement('button'), { type: 'button', className: 'strip-cell' });
      const cv = Object.assign(document.createElement('canvas'), { width: 160, height: 90 });
      cell.append(cv, Object.assign(document.createElement('span'), { textContent: fmtSec(t) }));
      cell.addEventListener('click', () => { closeStrip(); pvSeekOnOpen = t; openPvModal(idx); });
      grid.appendChild(cell); shots.push([t, cv]);
    }
    note.textContent = '장면을 누르면 거기부터 재생해요';
    sceneToken++;
    await captureScenes({ _srcInfo: r }, shots);
  } catch { note.textContent = '장면을 못 불러왔어요'; }
}
function closeStrip() { const b = $('stripPop'); if (b) b.remove(); }

/* ④ 😴 잠자기 타이머 */
let sleepAt = 0, sleepTick = 0;
const SLEEP_STEPS = [0, 15, 30, 60];
function sleepButton() {
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary sleep-btn' });
  const show = () => { const m = sleepAt ? Math.max(0, Math.ceil((sleepAt - Date.now()) / 60000)) : 0; b.textContent = m ? `😴 ${m}분` : '😴 타이머'; };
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
