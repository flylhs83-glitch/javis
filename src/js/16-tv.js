/* ───────── v18.6: 📺 자비스 TV · 👆 손가락 조작 ─────────
   📺 TV: 지금 미리보기 결과(없으면 내 취향 조합으로 검색)에서 우리 플레이어로 트는 영상만 골라
      → 볼만한 곳부터(소리 큰 곳을 알면 그 5초 앞 · 모르면 35% 지점) → 90초 뒤 자동 다음
      → 위로 밀기 = 다음 · 아래로 = 이전 · 한 번 탭 = 이 영상 계속 보기(자동 다음 멈춤) · ✕/뒤로가기 = 닫기
      · 안 본 영상 먼저 · 본 영상·이어보기 위치·취향 학습(90초+)은 평소처럼 남음 (빨리 넘겨도 '안 되는 사이트'로 치지 않음)
   👆 손가락: 영상 왼쪽/오른쪽 두 번 탭 = ∓10초 · 꾹 누르는 동안 2배속 (재생 창·TV 둘 다) */
const TV_SEG = 90;
let tvFails = 0, tvChans = [], tvCh = 0;   // v19.2: 📺 채널 (좌우로 밀기)   // v19.1: 못 트는 영상이 이어지면 멈춤 (끝없이 넘기지 않게)
let tvList = [], tvIdx = 0, tvKeep = false, tvTimer = 0, tvVid = null, tvTok = 0, tvMode = '';   // tvMode 'moments' = ⭐ 명장면만

function tvCards() {
  const all = previewData().cards.filter(c => ownPlayable(c.href));
  const fresh = all.filter(c => !seenMap[c.href]).map((c, i) => [c, titleTaste(c.title), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(x => x[0]);   // v18.9: 🧠 내 취향 점수 높은 것부터
  return [...fresh, ...all.filter(c => seenMap[c.href])];
}
function tvStartAt(c, d) {   // 볼만한 곳: 소리 지도의 첫 '큰 곳' 5초 앞 · 없으면 35% (처음 1분 인트로는 피함)
  const rec = sndMap[c.href], loud = rec ? sndStats(rec).loud : [];
  if (loud.length) return Math.max(0, loud[0] * SND_BIN - 5);
  return d > 240 ? Math.max(60, d * 0.35) : d * 0.25;
}
function tvTip(text, ms = 1800) {
  const t = $('tvTip'); if (!t) return;
  t.textContent = text; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), ms);
}
function tvShow(i) {
  if (!tvList.length) return;
  tvIdx = (i + tvList.length) % tvList.length;
  const c = tvList[tvIdx], my = ++tvTok;
  clearTimeout(tvTimer); tvKeep = false;
  finishWatch();
  if (tvVid) { tvVid.pause(); if (tvVid._hls) tvVid._hls.destroy(); tvVid.removeAttribute('src'); try { tvVid.load(); } catch {} tvVid = null; }
  watchNow = { href: c.href, title: c.title, site: '', t: Date.now(), tv: true }; rememberWatch(c); markSeen(c.href);
  const box = $('tvPlayer');
  const v = makeOwnVideo(c, () => { if (my !== tvTok) return;
    if (++tvFails >= 5) { tvTip('⚠️ 못 트는 영상이 계속 나와요 — 서버(인터넷·VPN)를 확인해 주세요', 6000); return; }
    tvTip('⚠️ 이 영상은 못 틀어요 — 다음으로'); setTimeout(() => my === tvTok && tvShow(tvIdx + 1), 900); });
  v.addEventListener('playing', () => { tvFails = 0; }, { once: true });
  v.controls = false; tvVid = v; applyRate(v);   // v19.3: 고른 속도
  v.addEventListener('loadedmetadata', () => {   // 이어보기(15초+ 본 곳)가 있으면 그대로, 없으면 볼만한 곳으로
    if (my !== tvTok) return;
    if (c._t0 != null) { v.currentTime = c._t0; return; }   // ⭐ 명장면: 그 구간만 (끝은 아래 timeupdate)
    if (!(watchPos[c.href] > 15)) v.currentTime = tvStartAt(c, v.duration || 0);
    tvTimer = setTimeout(() => { if (my === tvTok && !tvKeep) tvShow(tvIdx + 1); }, TV_SEG * 1000);
  }, { once: true });
  v.addEventListener('timeupdate', () => { const p = $('tvProg'); if (p && v.duration) p.style.width = (v.currentTime / v.duration * 100) + '%';
    if (c._t1 != null && !tvKeep && v.currentTime >= c._t1 && my === tvTok) tvShow(tvIdx + 1); });
  v.addEventListener('ended', () => { if (my === tvTok) tvShow(tvIdx + 1); });
  attachGestures(v, {
    onTap: () => tvOpenInPlayer(),   // v19.3: 한 번 탭 = 이 영상 재생 화면으로 (보던 곳부터 · 장면·속도·⭐ 다 있음)
    onSwipe: dir => dir === 'up' ? tvShow(tvIdx + 1) : dir === 'down' ? tvShow(tvIdx - 1) : tvSetChannel(tvCh + (dir === 'left' ? 1 : -1)),
  });
  box.replaceChildren(v);
  tvInfo();
  // 다음 영상 파일 주소를 미리 받아 둠 (넘길 때 빨리 뜨게 · 서버가 15분 기억)
  const nx = tvList[(tvIdx + 1) % tvList.length]; if (nx && nx !== c) fetch('/src?u=' + encodeURIComponent(nx.href)).catch(() => {});
}
function tvInfo() {
  const c = tvList[tvIdx], el = $('tvInfo'); if (!c || !el) return;
  el.replaceChildren(Object.assign(document.createElement('b'), { textContent: c.title }),
    Object.assign(document.createElement('span'), { textContent: ` · ${c.label || c.site || ''} · ${tvIdx + 1}/${tvList.length}${tvKeep ? ' · ▶ 계속 보는 중' : ''}` }));
}
async function openTv() {
  if (!RES_OK) { alert('자비스 TV는 자비스 서버(홈 화면 자비스)로 열었을 때만 돼요.'); return; }
  const startMode = tvMode;
  tvChans = tvBuildChannels();   // v19.2: 📺 채널 — 지금 검색 · 🔥 내 취향 3 · 🔔 새 영상 · ⭐ 명장면
  tvCh = Math.max(0, tvChans.findIndex(ch => (startMode === 'moments' && ch.moments) || (startMode === 'new' && ch.isNew) || (!startMode && ch.cards && ch.cards.length)));
  tvList = (tvChans[tvCh] && tvChans[tvCh].cards) || [];
  if (startMode === 'new') { newFound = []; renderNewBar(); }
  if (!tvList.length && !tvMode && tvChans.length && tvChans[tvCh].q) { tvList = await tvChannelCards(tvChans[tvCh]); }
  if (!tvList.length && !tvMode) {   // 결과가 없으면 내 취향 조합(없으면 기본 말)으로 검색해서 채움
    const q = (tasteOn && tasteCombos(1)[0]) || '유부녀 질내사정';
    $('keyword').value = q; afterPick(true);
    for (let i = 0; i < 40 && !tvList.length; i++) { await new Promise(r => setTimeout(r, 1000)); tvList = tvCards(); }
    if (!tvList.length) { alert('지금 틀 수 있는 영상이 없어요. 검색을 한 번 하고 다시 눌러 주세요.'); return; }
  }
  if (!$('tvMode')) {
    const m = Object.assign(document.createElement('div'), { id: 'tvMode', className: 'tv-mode' });
    const x = Object.assign(document.createElement('button'), { type: 'button', className: 'tv-x', textContent: '✕', title: 'TV 닫기' });
    x.addEventListener('click', () => closeTv());
    const nav = Object.assign(document.createElement('div'), { className: 'tv-nav' });
    const nb = (t, d) => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: t }); b.addEventListener('click', () => tvShow(tvIdx + d)); return b; };
    nav.append(nb('▲', -1), nb('▼', 1));
    const star = Object.assign(document.createElement('button'), { type: 'button', id: 'tvStar', textContent: '⭐' });   // v18.8: 명장면 저장 · 명장면 모드에선 🗑 지우기
    star.addEventListener('click', () => {
      const c = tvList[tvIdx]; if (!c) return;
      if (tvMode === 'moments') { moments = moments.filter(m => !(m.href === c.href && m.t0 === c._t0)); store.set('ms.moments', moments); tvList.splice(tvIdx, 1); tvTip('🗑 이 명장면을 지웠어요'); if (tvList.length) tvShow(tvIdx); else closeTv(); return; }
      tvTip(saveMoment(c, tvVid) ? `⭐ 명장면 저장 (${moments.length}개)` : '⭐ 재생 중에만 저장돼요');
    });
    const spd = Object.assign(document.createElement('button'), { type: 'button', id: 'tvSpd' });   // v19.3: ⚡ 속도 (1 → 1.5 → 2 → 4)
    const showSpd = () => { spd.textContent = store.get('ms.rate', 1) + '배'; };
    spd.addEventListener('click', () => { const r = SPEEDS[(SPEEDS.indexOf(store.get('ms.rate', 1)) + 1) % SPEEDS.length]; store.set('ms.rate', r); if (tvVid) tvVid.playbackRate = tvVid.defaultPlaybackRate = r; showSpd(); tvTip(`⚡ ${r}배`); });
    showSpd();
    nav.append(star, spd, sleepButton());   // v18.9: 😴
    const chip = Object.assign(document.createElement('button'), { type: 'button', id: 'tvChan', className: 'tv-chan' });   // v19.2: 지금 채널 · 누르면 다음 채널
    chip.addEventListener('click', () => tvSetChannel(tvCh + 1));
    const quad = Object.assign(document.createElement('button'), { type: 'button', textContent: '🔲', title: '4분할' });   // v19.2: 🔲 4분할
    quad.addEventListener('click', () => openQuad(tvList.slice(tvIdx, tvIdx + 4)));
    nav.append(quad);
    m.append(chip, Object.assign(document.createElement('div'), { id: 'tvPlayer', className: 'tv-player' }),
      Object.assign(document.createElement('div'), { id: 'tvInfo', className: 'tv-info' }),
      Object.assign(document.createElement('div'), { className: 'tv-bar' }), x, nav,
      Object.assign(document.createElement('div'), { id: 'tvTip', className: 'tv-tip' }));
    m.querySelector('.tv-bar').appendChild(Object.assign(document.createElement('i'), { id: 'tvProg' }));
    document.body.appendChild(m);
  }
  document.body.classList.add('tv-on');
  $('tvStar').textContent = tvMode === 'moments' ? '🗑' : '⭐';
  ovPush('tv');
  tvChanInfo();
  tvShow(0);
  tvTip(tvChans.length > 1 ? `📺 채널 ${tvChans.length}개 · 좌우로 밀면 채널 · 위로 밀면 다음 · 누르면 그 영상으로` : tvMode === 'moments' ? `⭐ 명장면 ${tvList.length}개 · 위로 밀면 다음 · 🗑 지우기` : '위로 밀면 다음 · 탭하면 계속 보기 · ⭐ 명장면 저장 · 양옆 두 번 탭 ∓10초', 3500);
}
/* ───────── v19.2: 📺 채널 ─────────
   지금 검색(있으면) · 🔥 내 취향 조합 3개(없으면 기본 조합) · 🔔 즐겨찾기 새 영상(있으면) · ⭐ 명장면(있으면)
   취향 채널은 그 채널로 처음 갈 때 우리 플레이어 사이트 6곳에서 바로 찾음 (검색창은 안 바뀜 · 30분 기억) */
const TV_CH_SITES = ['XVideos', 'Eporner', 'XHamster', 'TXXX', 'PornTrex', 'SexVid'];
const tvChCache = {};
function tvBuildChannels() {
  const chs = [], cur = tvCards(), kw = $('keyword').value.trim();
  if (cur.length) chs.push({ name: '🔎 ' + (kw || '지금 검색'), cards: cur });
  const combos = (tasteOn && tasteCombos(3)) || [];
  for (const q of [...combos, '유부녀 질내사정', '거유 후배위', '아마추어 커플'].filter(q => q !== kw).filter((q, i, a) => a.indexOf(q) === i).slice(0, 3))
    chs.push({ name: '🔥 ' + q, q, cards: null });
  if (newFound.length) chs.push({ name: '🔔 새 영상', isNew: true, cards: newFound.slice() });
  if (moments.length) chs.push({ name: '⭐ 명장면', moments: true, cards: moments.map(m => ({ ...m, sites: [m.label || m.site], _t0: m.t0, _t1: m.t1 })) });
  return chs;
}
async function tvChannelCards(ch) {
  const hit = tvChCache[ch.q];
  if (hit && Date.now() - hit.t < 1800e3) return (ch.cards = hit.cards);
  const en = favEnglish(ch.q); if (!en) return (ch.cards = []);
  const lists = await Promise.all(TV_CH_SITES.map(async name => {
    const s = ALL_SITES.find(x => x.name === name); if (!s || !s.search || isHidden(s)) return [];
    try { const r = await fetch('/check?u=' + encodeURIComponent(s.search.replace('{base}', baseOf(s)).replace('{q}', encodeURIComponent(en)))).then(x => x.json());
      return (r.items || []).filter(it => it.href && ownPlayable(it.href)).map(it => ({ ...it, site: name, sites: [name] })); } catch { return []; }
  }));
  const out = [], seen = new Set();
  for (let i = 0; i < 40; i++) for (const l of lists) { const c = l[i]; if (c && !seen.has(c.href)) { seen.add(c.href); out.push(c); } }   // 사이트를 번갈아
  const fresh = out.filter(c => !seenMap[c.href]).map((c, i) => [c, titleTaste(c.title), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(x => x[0]);
  ch.cards = [...fresh, ...out.filter(c => seenMap[c.href])];
  tvChCache[ch.q] = { t: Date.now(), cards: ch.cards };
  return ch.cards;
}
function tvChanInfo() {
  const el = $('tvChan'); if (!el) return;
  const ch = tvChans[tvCh];
  el.textContent = ch ? `📺 ${tvCh + 1}/${tvChans.length} ${ch.name} ▸` : '';
  el.hidden = tvChans.length < 2;
}
async function tvSetChannel(k) {
  if (tvChans.length < 2) return;
  tvCh = (k + tvChans.length) % tvChans.length;
  const ch = tvChans[tvCh], my = ++tvTok;
  tvChanInfo(); tvTip(`📺 ${ch.name}` + (ch.cards ? '' : ' · 불러오는 중…'), 1500);
  if (!ch.cards) await tvChannelCards(ch);
  if (my !== tvTok) return;   // 그 사이에 다른 채널로 감
  if (!ch.cards.length) { tvTip(`📺 ${ch.name} · 지금 틀 영상이 없어요 — 다음 채널로`, 1500); return setTimeout(() => tvSetChannel(tvCh + 1), 900); }
  tvMode = ch.moments ? 'moments' : ''; $('tvStar').textContent = ch.moments ? '🗑' : '⭐';
  tvList = ch.cards; tvShow(0);
}

/* ───────── v19.2: 🔲 4분할 ─────────
   영상 4개를 한 화면에 같이 (모두 소리 끔 · 볼만한 곳부터) · 한 칸 누르면 그 칸만 소리 · 두 번 누르면 그 영상을 TV로 크게
   칸을 위로 밀면 그 칸만 다음 영상 · 데이터를 4배 쓰니 와이파이에서 */
let quadPool = [], quadNext = 0;
function openQuad(cards) {
  quadPool = (tvList.length ? tvList : cards).slice(); quadNext = 0;
  const start = Math.max(0, quadPool.indexOf(cards[0]));
  quadNext = start;
  if (!quadPool.length) return;
  if (tvVid) tvVid.pause();
  ++tvTok; clearTimeout(tvTimer);   // 불러오던 채널·자동 다음은 멈춤 (4분할 뒤에서 TV가 바뀌지 않게)
  closeQuad();
  const box = Object.assign(document.createElement('div'), { id: 'quadMode', className: 'quad-mode' });
  const x = Object.assign(document.createElement('button'), { type: 'button', className: 'tv-x', textContent: '✕' });
  x.addEventListener('click', () => { closeQuad(); if (tvVid) { tvVid.play().catch(() => {}); const my = tvTok; tvTimer = setTimeout(() => my === tvTok && !tvKeep && tvShow(tvIdx + 1), TV_SEG * 1000); } });
  for (let i = 0; i < 4; i++) { const cell = Object.assign(document.createElement('div'), { className: 'quad-cell' }); box.appendChild(cell); quadFill(cell); }
  const qs = speedRow(() => [...document.querySelectorAll('#quadMode video')]); qs.classList.add('quad-spd'); box.appendChild(qs);   // v19.3: ⚡ 4칸 같이
  box.append(x, Object.assign(document.createElement('div'), { id: 'quadTip', className: 'tv-tip on', textContent: '칸을 누르면 그 칸 소리 · 두 번 누르면 크게 · 칸을 위로 밀면 다음 영상' }));
  document.body.appendChild(box);
  setTimeout(() => { const t = $('quadTip'); if (t) t.classList.remove('on'); }, 3500);
}
function quadFill(cell) {
  const old = cell.querySelector('video'); if (old) { old._alive = false; old.pause(); if (old._hls) old._hls.destroy(); old.removeAttribute('src'); try { old.load(); } catch {} }
  const c = quadPool[quadNext++ % quadPool.length]; if (!c) return;
  const v = makeOwnVideo(c, () => { if (v._alive) setTimeout(() => cell.isConnected && quadFill(cell), 500); }, true);
  v.controls = false; v.muted = true; applyRate(v);
  v.addEventListener('loadedmetadata', () => { v.currentTime = c._t0 != null ? c._t0 : tvStartAt(c, v.duration || 0); }, { once: true });
  markSeen(c.href);
  const lab = Object.assign(document.createElement('div'), { className: 'quad-lab', textContent: (c.title || '').slice(0, 40) });
  let lastTap = 0, sy = 0;
  v.addEventListener('pointerdown', e => { sy = e.clientY; });
  v.addEventListener('pointerup', e => {
    if (sy - e.clientY > 50) { quadFill(cell); return; }   // 위로 밀기 = 이 칸만 다음
    const now = Date.now();
    if (now - lastTap < 300) {   // 두 번 탭 = 크게 (TV로)
      const t = v.currentTime; closeQuad();
      const i = quadPool.findIndex(x => x.href === c.href);
      if ($('tvMode') && i >= 0) { tvList = quadPool; tvShow(i); const tv = tvVid; if (tv) tv.addEventListener('loadedmetadata', () => { tv.currentTime = t; }, { once: true }); }
      return;
    }
    lastTap = now;
    document.querySelectorAll('#quadMode video').forEach(o => { o.muted = o !== v; o.closest('.quad-cell').classList.toggle('on', o === v); });
    v.play().catch(() => {});
  });
  cell.replaceChildren(v, lab);
}
function closeQuad() {
  const b = $('quadMode'); if (!b) return;
  b.querySelectorAll('video').forEach(v => { v._alive = false; v.pause(); if (v._hls) v._hls.destroy(); v.removeAttribute('src'); try { v.load(); } catch {} });
  b.remove();
}

function tvOpenInPlayer() {   // v19.3: TV에서 누른 영상을 재생 화면으로 (TV 목록이 그대로 이전/다음)
  const c = tvList[tvIdx]; if (!c) return;
  const t = tvVid && tvVid.currentTime > 0 ? Math.floor(tvVid.currentTime) : null, list = tvList.slice(), i = tvIdx;
  closeTv(true);   // 뒤로가기 기록은 그대로 두고 재생 화면이 이어받음 (TV를 닫으며 뒤로 가면 새로 연 재생 화면까지 닫혔음)
  try { history.replaceState({ jv: 'modal' }, ''); } catch {}
  pvList = list; pvSeekOnOpen = t; openPvModal(i);
}

function closeTv(fromBack = false) {
  const m = $('tvMode'); if (!m) return;
  closeQuad();
  if (!fromBack) ovPop('tv');
  tvTok++; clearTimeout(tvTimer); finishWatch();
  if (tvVid) { tvVid.pause(); if (tvVid._hls) tvVid._hls.destroy(); tvVid = null; }
  if (ownVideo && !ownVideo.isConnected) ownVideo = null;
  m.remove(); document.body.classList.remove('tv-on'); tvMode = '';
  pvSig = ''; schedulePreview();
}
document.addEventListener('keydown', e => {
  if (!$('tvMode')) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeTv(); }
  else if (e.key === 'ArrowDown') tvShow(tvIdx + 1);
  else if (e.key === 'ArrowUp') tvShow(tvIdx - 1);
  else if (e.key === 'ArrowRight') tvSetChannel(tvCh + 1);
  else if (e.key === 'ArrowLeft') tvSetChannel(tvCh - 1);
}, true);

// 👆 손가락 조작 — 아래쪽 조작 막대(56px)는 건드리지 않음
function attachGestures(v, opt = {}) {
  let sx = 0, sy = 0, st = 0, lp = 0, lpOn = false, lpRate = 1, lastTap = 0, lastX = 0, tapT = 0, down = false;
  const tip = text => {   // 영상 위에 잠깐 글자
    const host = v.parentElement; if (!host) return;
    let t = host.querySelector(':scope > .g-tip');
    if (!t) { t = Object.assign(document.createElement('div'), { className: 'g-tip' }); host.appendChild(t); }
    t.textContent = text; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 700);
  };
  const inBar = y => v.controls && y > v.getBoundingClientRect().bottom - 56;
  let scrub = null;   // v19.4: 좌우로 끌어서 시간 이동 (opt.scrub · 재생 화면)
  let adj = null;     // v20.1: 큰 화면에서 위아래로 밀기 — 왼쪽 ☀️ 밝기 · 오른쪽 🔊 소리
  const bigNow = () => !opt.onSwipe && typeof isBig === 'function' && isBig(v.parentElement);
  v.addEventListener('pointerdown', e => {
    if (inBar(e.clientY)) return;
    down = true; sx = e.clientX; sy = e.clientY; st = Date.now(); lpOn = false; scrub = null; adj = null;
    if (bigNow()) try { v.setPointerCapture(e.pointerId); } catch {}   // 큰 화면 아래 버튼 칸 위로 손가락이 가도 끝까지 받음
    clearTimeout(lp);
    lp = setTimeout(() => { if (!down) return; lpOn = true; lpRate = v.playbackRate; v.playbackRate = 2; tip('⏩ 2배 (떼면 원래대로)'); }, 450);
  });
  v.addEventListener('pointermove', e => {
    if (!down || lpOn) return;
    if (!scrub && bigNow()) {
      const dx0 = e.clientX - sx, dy0 = e.clientY - sy;
      if (!adj && Math.abs(dy0) > 24 && Math.abs(dy0) > Math.abs(dx0) * 1.5) {
        clearTimeout(lp); const r = v.getBoundingClientRect();
        adj = { bright: sx - r.left < r.width / 2, b0: fsBright, v0: v.muted ? 0 : v.volume };
      }
      if (adj) {
        const h = (v.getBoundingClientRect().height || 300) * 0.7, d = -dy0 / h;
        if (adj.bright) { fsBright = Math.round(Math.max(0.15, Math.min(1, adj.b0 + d)) * 100) / 100; v.style.filter = fsBright < 1 ? `brightness(${fsBright})` : ''; tip(`☀️ 밝기 ${Math.round(fsBright * 100)}%`); }
        else { const nv = Math.round(Math.max(0, Math.min(1, adj.v0 + d)) * 100) / 100; v.volume = nv; v.muted = nv === 0; tip(nv === 0 ? '🔇 소리 끔' : `🔊 소리 ${Math.round(nv * 100)}%`); }
        return;
      }
    }
    if (!opt.scrub || !(v.duration > 0)) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (!scrub && Math.abs(dx) > 24 && Math.abs(dx) > Math.abs(dy) * 1.5) { clearTimeout(lp); scrub = { t0: v.currentTime }; }
    if (!scrub) return;
    const w = v.getBoundingClientRect().width || 300, d = Math.round(dx / w * Math.min(180, v.duration / 3));   // 화면 너비 = 최대 3분
    scrub.to = Math.max(0, Math.min(v.duration - 1, scrub.t0 + d));
    tip(`${d >= 0 ? '⏩ +' : '⏪ '}${d}초 → ${fmtSec(scrub.to)}`);
  });
  const end = e => {
    if (!down) return; down = false; clearTimeout(lp);
    if (adj) { if (adj.bright) store.set('ms.fsBright', fsBright); adj = null; return; }
    if (scrub) { if (scrub.to != null) v.currentTime = scrub.to; scrub = null; return; }
    if (lpOn) { lpOn = false; v.playbackRate = lpRate; tip(`▶ ${lpRate}배`); return; }
    const dx = e.clientX - sx, dy = e.clientY - sy, dt = Date.now() - st;
    if (opt.onSwipe && Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx) * 1.5 && dt < 700) { opt.onSwipe(dy < 0 ? 'up' : 'down'); return; }
    if (opt.onSwipe && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5 && dt < 700) { opt.onSwipe(dx < 0 ? 'left' : 'right'); return; }   // v19.2: 좌우 = 채널
    if (Math.abs(dx) > 12 || Math.abs(dy) > 12 || dt > 350) return;
    const r = v.getBoundingClientRect(), x = e.clientX - r.left, side = x < r.width / 3 ? -1 : x > r.width * 2 / 3 ? 1 : 0;
    const now = Date.now();
    if (now - lastTap < 300 && Math.abs(e.clientX - lastX) < 60 && !side) {   // v19.4: 가운데 두 번 탭 = 재생/멈춤
      clearTimeout(tapT); lastTap = 0; v.paused ? v.play().catch(() => {}) : v.pause(); tip(v.paused ? '⏸ 멈춤' : '▶ 재생'); return;
    }
    if (now - lastTap < 300 && Math.abs(e.clientX - lastX) < 60 && side) {   // 두 번 탭
      clearTimeout(tapT); lastTap = 0;
      v.currentTime = Math.max(0, Math.min((v.duration || 1e9) - 1, v.currentTime + side * 10));
      tip(side < 0 ? '⏪ 10초' : '10초 ⏩'); return;
    }
    lastTap = now; lastX = e.clientX;
    if (opt.onTap) { clearTimeout(tapT); tapT = setTimeout(() => { if (lastTap === now) opt.onTap(); }, 300); }
  };
  v.addEventListener('pointerup', end);
  v.addEventListener('pointercancel', () => { down = false; clearTimeout(lp); if (lpOn) { lpOn = false; v.playbackRate = lpRate; } });
  v.addEventListener('contextmenu', e => { if (lpOn || down) e.preventDefault(); });   // 꾹 누를 때 메뉴 안 뜨게
}

/* ───────── v18.8: ⭐ 명장면 모음 ─────────
   재생 창·TV에서 ⭐ 를 누르면 그 앞 15초 ~ 뒤 15초를 '명장면'으로 기억 (영상 파일은 안 받고 위치만 · 200개까지)
   미리보기 위 [⭐ 명장면 n개 이어보기] → TV처럼 명장면만 차례로 (끝나면 다음 · 탭하면 그 영상 계속 · 🗑 지우기) */
var moments = store.get('ms.moments', []);   // var: 미리보기가 먼저 그려져도 안전하게
function saveMoment(c, v) {
  if (!v || !(v.duration > 0)) return false;
  const t = v.currentTime, t0 = Math.max(0, Math.floor(t - 15)), t1 = Math.min(Math.floor(v.duration), Math.floor(t + 15));
  if (moments.some(m => m.href === c.href && Math.abs(m.t0 - t0) < 10)) return true;   // 거의 같은 곳은 하나만
  moments = [{ href: c.href, title: c.title, thumb: c.thumb, site: c.site, label: c.label, dur: c.dur, t0, t1, at: Date.now() }, ...moments].slice(0, 200);
  store.set('ms.moments', moments);
  return true;
}
function momentButton(c, getV) {
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '⭐ 명장면', title: '이 앞뒤 15초를 명장면으로' });
  b.addEventListener('click', () => { const ok = saveMoment(c, getV()); b.textContent = ok ? `⭐ ${moments.length}` : '⭐ 재생 중'; setTimeout(() => { b.textContent = '⭐ 명장면'; }, 1500); pvSig = ''; });
  return b;
}
function openMoments() {
  if (!moments.length) return;
  tvMode = 'moments';
  openTv();
}

/* ───────── v18.8: 🕶 위장 화면 ─────────
   화면을 세 손가락으로 톡 → 바로 계산기 화면 (보던 영상은 멈추고 소리 끔 · 탭 제목도 '계산기')
   계산기는 진짜로 계산됨 · 돌아오기: 잠금 PIN이 있으면 PIN을 누르고 = · 없으면 0000 = */
function showDisguise() {
  if ($('disguise')) return;
  document.querySelectorAll('video').forEach(v => { try { v.pause(); v.muted = true; } catch {} });
  const oldTitle = document.title; document.title = '계산기';
  const box = Object.assign(document.createElement('div'), { id: 'disguise', className: 'disguise' });
  const disp = Object.assign(document.createElement('div'), { className: 'calc-disp', textContent: '0' });
  const keys = Object.assign(document.createElement('div'), { className: 'calc-keys' });
  let expr = '', typed = '';
  const show = () => { disp.textContent = expr || '0'; };
  const calc = () => { if (!/^[\d+\-*/.() ]+$/.test(expr)) return ''; try { const r = Function('"use strict";return (' + expr + ')')(); return Number.isFinite(r) ? String(+r.toFixed(10)) : '오류'; } catch { return '오류'; } };
  const unlock = () => { const pin = store.get('ms.pin', ''); return pin ? pinHash(typed) === pin : typed === '0000'; };
  for (const k of ['C', '(', ')', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '⌫', '=']) {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: k, className: /[÷×−+=]/.test(k) ? 'op' : '' });
    b.addEventListener('click', () => {
      if (k === 'C') { expr = ''; typed = ''; }
      else if (k === '⌫') { expr = expr.slice(0, -1); typed = typed.slice(0, -1); }
      else if (k === '=') { if (unlock()) { box.remove(); document.title = oldTitle; return; } expr = calc(); typed = ''; }
      else { expr += { '÷': '/', '×': '*', '−': '-' }[k] || k; typed = /\d/.test(k) ? typed + k : ''; }
      show();
    });
    keys.appendChild(b);
  }
  box.append(disp, keys);
  document.body.appendChild(box);
}
document.addEventListener('touchstart', e => { if (e.touches.length >= 3 && !$('disguise')) { e.preventDefault(); showDisguise(); } }, { passive: false, capture: true });
