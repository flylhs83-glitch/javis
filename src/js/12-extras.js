/* ───────── 🚫 거르는 말 · 넣지 않은 말 ─────────
   ① 미리보기: 자비스 서버가 제목에 아래 말이 있으면 카드를 숨김 (서버 HIDE_TITLE과 같은 목록)
   ② 사전: 한글로 쳐도 영어·일본어로 바꾸지 않는 말
   사이트 버튼으로 들어가서 보는 결과는 거르지 않음 */
const BAN_INFO = [
  { title: '① 미리보기에서 숨기는 제목', note: '자비스 서버(3.0)가 영상 제목에 아래 말(영어·일본어·중국어·태국어·베트남어·스페인어·포르투갈어·러시아어·체코어·우크라이나어)이 있으면 미리보기에 보여주지 않아요. 영상 자체가 범죄일 수 있는 것만 걸러요. 한국어로 번역된 제목은 검사하지 않아요.', groups: [
    ['미성년', [['미성년·아동', 'underage, preteen, child, children, kid, kids', '児童'], ['로리', 'loli, lolita, jailbait', 'ロリ'], ['중국어', '未成年, 幼女, 萝莉, 初中, 高中生, 小学', ''], ['태국어', 'มัธยม, ม.ต้น, ม.ปลาย, ประถม, เด็กนักเรียน', ''], ['베트남어', 'học sinh, cấp 2, cấp 3, trẻ em, ấu dâm', ''], ['라틴·동유럽 (언어마다 1개)', 'menor de idade/edad, несовершеннолетн, neplnolet, неповнолітн', '']]],
    ['동물', [['수간 (언어마다 1개)', 'bestiality, 兽交', '獣姦']]],
    ['강제 (힌디어) · PornID에만', [['힌디어 \'강제로\' 1개 (서버 10.3부터 PornID 미리보기에만 · 사용자와 합의)', 'jabardasti, zabardasti', '']]],
    ['몰카', [['몰래카메라 (언어마다 1개)', 'hidden cam, 偷拍, แอบถ่าย, quay lén, câmera escondida, cámara oculta, скрытая камера, skrytá kamera, прихована камера', '盗撮']]],
  ] },
  { title: '② 사전에 넣지 않은 말', note: '한글로 검색창에 쳐도 영어·일본어 검색어로 바꾸지 않아요. (그록이 넣은 옵션·단어는 별도)', groups: [
    ['미성년 암시', [['여고생, 중학생, 학생, 교복, 소녀, 딸, 여동생, 아들, 과외, 베이비시터', '', '']]],
    ['비동의', [['강간 (대표) · 수면, 치한, 납치, 감금 (실제 범죄 영상이 걸리기 쉬워서 유지)', '', '']]],
    ['몰카·유출', [['몰카, 도촬', '', '']]],
    ['동물·약물', [['수간, 동물, 마약, 코카인', '', '']]],
    ['신체 위해', [['피 (대표)', '', '']]],
  ] },
  { title: '③ 해제된 말 (변경 이력)', note: '처음에는 막았다가 사용자와 협의해서 푼 말이에요. 이제 미리보기에 그대로 나오거나 사전에서 바뀌어요.',
    heads: ['언제', '분류', '영어', '일본어·기타'], groups: [
    ['서버 2.4 · 미리보기', [
      ['10대·학생 연출', 'teen, teens, teenager, schoolgirl, school girl, young girl, barely legal', '女子校生, JK'],
      ['비동의 연출', 'rape, raped, forced, forcing, non consent', 'レイプ, 強姦'],
      ['수면·약물·만취', 'sleeping, asleep, drugged, unconscious, passed out', '睡眠, 昏睡, 泥酔'],
      ['최면·세뇌', 'hypno, hypnosis, mind control, brainwash', '催眠, 洗脳'],
      ['치한', 'chikan, groped, groping, molest', '痴漢'],
      ['기타', 'stealth(ing), removes condom, blackmail, abuse', '—'],
      ['동물 일반어', 'animal, dog, horse', '—'],
    ]],
    ['서버 2.6 · 미리보기', [
      ['몰카 (언어마다 1개만 남김)', '—', 'กล้องแอบ (태국어), camera ẩn (베트남어)'],
    ]],
    ['서버 2.7 · 미리보기', [
      ['몰카 (언어마다 1개만 남김)', 'spy cam, upskirt', '—'],
      ['동물 (언어마다 1개만 남김)', 'zoophilia', '—'],
    ]],
    ['화면 v9.8 · 사전', [
      ['한글 → 외국어로 바뀌게 됨', '최면 → hypnosis · 마인드컨트롤 → mind control · 사육 → pet play · 돌림빵 → gangbang · 질식 → choking · 구토 → puke · 탈장 → prolapse · 생리혈 → period sex · 고문 → bdsm torture', '催眠 · 洗脳 · ペット 調教 · 乱交 · 首絞め · ゲロ · 脱肛 · 生理 · SM 拷問'],
    ]],
    ['화면 v6.4 · 사전', [
      ['한글 → 외국어로 바뀌게 됨', '틴 → teen 18', '18歳'],
    ]],
  ] },
];
function renderBanList() {
  const box = $('banList');
  const parts = [];
  for (const sec of BAN_INFO) {
    parts.push(Object.assign(document.createElement('div'), { className: 'ban-sec', textContent: sec.title }));
    parts.push(Object.assign(document.createElement('p'), { className: 'hint', textContent: sec.note }));
    const tbl = document.createElement('table');
    tbl.className = 'ban-table';
    const head = document.createElement('tr');
    for (const h of sec.heads || ['분류', '한국어', '영어', '일본어']) head.appendChild(Object.assign(document.createElement('th'), { textContent: h }));
    tbl.appendChild(head);
    for (const [cat, rows] of sec.groups) rows.forEach((r, i) => {
      const tr = document.createElement('tr');
      tr.appendChild(Object.assign(document.createElement('td'), { textContent: i ? '' : cat, className: 'ban-cat' }));
      for (const v of r) tr.appendChild(Object.assign(document.createElement('td'), { textContent: v || '—' }));
      tbl.appendChild(tr);
    });
    parts.push(tbl);
  }
  box.replaceChildren(...parts);
}
renderBanList();
/* 🌏 지역 고르기: 검색창 아래 한 곳에서 (미리보기 · 사이트 섹션이 같이 따라감) */
const REGION_SEC = { kr: 'krLinks', jp: 'javLinks', cn: 'cnLinks', sea: 'seaLinks', lat: 'latLinks', ee: 'eeLinks' };
const regionAutoOpened = new Set();
function setRegion(k) {
  pvJp = k === 'jp'; pvCn = k === 'cn'; pvSea = !!MREG[k];
  if (pvSea && pvSeaR !== k) { pvSeaR = k; pvSeaC = 'all'; store.set('ms.pvSeaR', k); store.set('ms.pvSeaC', 'all'); }
  store.set('ms.pvJp', pvJp); store.set('ms.pvCn', pvCn); store.set('ms.pvSea', pvSea);
  // 그 지역 사이트 칸을 펼치고, 앞서 자동으로 펼쳤던 다른 지역 칸은 접음 (직접 펼친 칸은 그대로)
  for (const id of [...regionAutoOpened]) if (id !== REGION_SEC[k]) { openSection(id, false); regionAutoOpened.delete(id); }
  if (REGION_SEC[k] && !$(REGION_SEC[k]).classList.contains('open')) { openSection(REGION_SEC[k], true); regionAutoOpened.add(REGION_SEC[k]); }
  renderRegionBar();
  if (k !== 'all' && $('english').value.trim()) checkResults();
  else if (!$('english').value.trim()) { startTrend(); return; }   // v11.9: 검색어 없이 지역만 → 🔥 지금 뜨는
  pvSig = ''; renderPreview();
}
function renderRegionBar() {
  setTimeout(regionQueryLine, 0);   // v16.7: 나라 바꾸면 실제 검색어 줄도
  const region = pvJp ? 'jp' : pvCn ? 'cn' : pvSea ? pvSeaR : 'all';
  $('regionBar').replaceChildren(...[['all', '🌐', '전체'], ['kr', '🇰🇷', '한국'], ['jp', '🇯🇵', '일본'], ['cn', '🇨🇳', '중화권'], ['sea', '🌏', '동남아'], ['lat', '🌎', '라틴'], ['ee', '🇪🇺', '동유럽']].map(([k, ic, nm]) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: region === k ? 'on' : '' });
    b.append(ic, Object.assign(document.createElement('small'), { textContent: nm }));   // v22.2: 그림만으로는 뭔지 몰라서 이름을 늘 밑에
    b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', region === k); b.title = nm; b.setAttribute('aria-label', nm);
    b.addEventListener('click', () => { if (region !== k) setRegion(k); });
    return b;
  }));
  $('regionSub').hidden = !pvSea || Object.keys(MREG[pvSeaR].countries).length < 2;   // 나라 하나짜리(한국)는 나라 고르기 줄 없음
  $('regionSub').replaceChildren(...(pvSea ? [['all', '전체'], ...Object.entries(MREG[pvSeaR].countries).map(([k, c]) => [k, c[0] + ' ' + c[1]])].map(([k, t]) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: pvSeaC === k ? 'on' : '', textContent: t });
    b.addEventListener('click', () => { pvSeaC = k; store.set('ms.pvSeaC', k); renderRegionBar(); if ($('english').value.trim()) checkResults(); else if (trendOn) scheduleTrend(); pvSig = ''; renderPreview(); });
    return b;
  }) : []));
}
renderRegionBar();
renderHardBar();
function hiddenByFilter() {   // 이번 검색에서 서버 필터로 숨긴 카드 수
  const urls = regionOn() ? regionSources().map(x => x[2]) : resTargets();
  return [...new Set([...urls, ...uncTargets().map(x => x[1])])].reduce((a, u) => a + ((resInfo[u] || {}).hid || 0), 0);
}
// v17.0: 🔎 숨김 이유 — 종류별 개수만 (미성년·몰카·동물 · 제목·링크는 안 보여줌 · 서버 5.6부터)
function hiddenKinds() {
  const urls = regionOn() ? regionSources().map(x => x[2]) : resTargets(), k = { minor: 0, cam: 0, animal: 0, force: 0 };
  for (const u of new Set([...urls, ...uncTargets().map(x => x[1])])) for (const [n, c] of Object.entries((resInfo[u] || {}).hidk || {})) if (n in k) k[n] += c;
  return [['미성년', k.minor], ['몰카', k.cam], ['동물', k.animal], ['강제', k.force]].filter(x => x[1]).map(([n, c]) => `${n} ${c}`).join(' · ');
}
function openBanList() {
  $('banBox').open = true;
  setTimeout(() => $('banBox').scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
}

/* ───────── 아래 탭: 긴 화면을 오르내리지 않고 바로 이동 ───────── */
function goTo(el) {
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY - ($('topBar').offsetHeight || 0) - 8;
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
}
const NAV = {
  top: () => { window.scrollTo({ top: 0, behavior: 'smooth' }); const k = $('keyword'); k.focus({ preventScroll: true }); k.select(); },
  pv: () => goTo($('pvBox').childElementCount ? $('pvBox') : $('resBar')),
  sites: () => goTo(document.querySelector('h2[data-target="intlLinks"]')),
  fav: () => { if (!$('playerBox').classList.contains('open')) openSection('playerBox', true); setTimeout(() => goTo($('watchList').previousElementSibling || $('watchList')), 50); },
  set: () => { $('toolsBox').open = true; $('setBox').open = true; goTo($('setBox')); },
  codes: () => { $('codesBox').open = true; goTo($('codesBox')); },   // v12.7
};
document.querySelectorAll('#bottomNav button[data-go]').forEach(b => b.addEventListener('click', () => NAV[b.dataset.go]()));
function updateNavFav() {
  const n = window.__watchExport ? window.__watchExport().length : 0;
  $('navFavN').hidden = !n; $('navFavN').textContent = n;
}
// 지금 보고 있는 위치에 맞춰 탭 표시
function updateNavActive() {
  const y = window.scrollY + ($('topBar').offsetHeight || 0) + 40;
  const pos = id => { const e = typeof id === 'string' ? $(id) : id; return e ? e.getBoundingClientRect().top + window.scrollY : Infinity; };
  let cur = 'top';
  if ($('pvBox').childElementCount && y >= pos('pvBox')) cur = 'pv';
  if (y >= pos(document.querySelector('h2[data-target="intlLinks"]'))) cur = 'sites';
  if ($('playerBox').classList.contains('open') && y >= pos(document.querySelector('h2[data-target="playerBox"]'))) cur = 'fav';
  if (y >= pos('toolsBox')) cur = 'set';
  document.querySelectorAll('#bottomNav button[data-go]').forEach(b => b.classList.toggle('on', b.dataset.go === cur));
}
window.addEventListener('scroll', () => { if (!updateNavActive.t) updateNavActive.t = requestAnimationFrame(() => { updateNavActive.t = 0; updateNavActive(); }); }, { passive: true });

/* ───────── 📂 차례로 열기 ─────────
   브라우저는 한 번 누를 때 탭 하나만 열 수 있어서, 누를 때마다 '다음 사이트'를 열어줌.
   순서: 🔥 자주 가는 곳 → 해외 주요 → 숏폼 → JAV → 음지 (검색 되는 곳만, 검색어 바뀌면 처음부터) */
let seqIdx = 0, seqKey = '';
function seqList() {
  const ids = ['intlLinks', 'amateurLinks', 'javLinks', 'undergroundLinks'];
  const query = $('english').value.trim(), ja = jaQuery(), nomo = $('nomo').checked;
  const ordered = ids.flatMap(id => (SITES[id] || []).filter(s => s.search && !isHidden(s) && !PAID.has(s.name)))
    .filter(s => (resInfo[siteHref(s, query, ja, nomo)] || {}).st !== 'no')   // 🔎 결과 없다고 확인된 곳은 건너뜀
    .map((s, i) => [s, i, (resInfo[siteHref(s, query, ja, nomo)] || {}).st === 'yes' ? 0 : 1])
    .sort((x, y) => x[2] - y[2] || x[1] - y[1]).map(x => x[0]);              // 결과 있는 곳 먼저
  const top = topSites(3).map(n => ordered.find(s => s.name === n)).filter(Boolean);
  return [...new Set([...top, ...ordered])];
}
function renderSeqBar() {
  const query = $('english').value.trim();
  const box = $('seqBar');
  if (!query) { box.replaceChildren(); return; }
  const key = query + '|' + JSON.stringify(curFilter()) + '|' + $('nomo').checked;
  if (key !== seqKey) { seqKey = key; seqIdx = 0; }
  const list = seqList();
  if (!list.length) { box.replaceChildren(); return; }
  const site = list[seqIdx % list.length];
  const a = Object.assign(document.createElement('a'), {
    href: siteHref(site, query, jaQuery(), $('nomo').checked), target: '_blank', rel: 'noopener noreferrer', className: 'seq-go',
  });
  a.dataset.site = site.name;
  a.append(`▶ ${site.name} 열기`);
  a.appendChild(Object.assign(document.createElement('small'), { textContent: `사이트 차례로 ${(seqIdx % list.length) + 1}/${list.length}` }));
  // 누른 직후 다음 사이트로 넘김 (링크는 이미 열리는 중)
  a.addEventListener('click', () => setTimeout(() => { seqIdx++; renderSeqBar(); }, 50));
  const reset = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '↺ 처음', title: '처음 사이트부터' });
  reset.addEventListener('click', () => { seqIdx = 0; renderSeqBar(); });
  box.replaceChildren(a, reset);
}

/* ───────── 🎚 기분 프리셋 ─────────
   버튼 하나로 필터(정렬·길이·HD·노모)와 단어를 한 번에 세팅. 다시 누르면 필터만 원래대로 */
const MOODS = [
  { id: 'soft', label: '💋 부드럽게', words: ['로맨틱'], f: { sort: 'rating', dur: 0, hd: true } },
  { id: 'quick', label: '⚡ 빨리', words: [], f: { sort: 'views', dur: -10, hd: false } },
  { id: 'clip', label: '⏱ 3분 클립', words: [], f: { sort: 'views', dur: -3, hd: false } },
  { id: 'full', label: '🎬 풀영상', words: [], f: { sort: 'rating', dur: 20, hd: true } },
  { id: 'new', label: '🆕 최신', words: [], f: { sort: 'new', dur: 0, hd: false } },
];
let moodOn = store.get('ms.mood', '');
let moodAdded = store.get('ms.moodAdded', []);   // 프리셋이 검색창에 넣은 단어 (끌 때 빼려고)
function renderMoodBar() {
  const ama = Object.assign(document.createElement('button'), { type: 'button', textContent: '📱 아마추어 위주', className: 'ama' + (amaOn ? ' on' : ''), title: '검색어에 amateur·素人를 붙이고 아마추어 영상을 앞으로 (품번 붙은 JAV 작품은 뒤로)' });
  ama.addEventListener('click', () => { amaOn = !amaOn; store.set('ms.amaOn', amaOn); renderMoodBar(); render(); scheduleCheck(); pvSig = ''; renderPreview(); });
  const jpu = Object.assign(document.createElement('button'), { type: 'button', textContent: '🇯🇵 일본은 노모만', className: 'ama' + (jpUncOnly ? ' on' : ''), title: '여러 나라 영상과 함께, 일본 영상은 무수정으로 찾아서 섞어 줘요 (JAV 사이트를 無修正로 검색 · 모자이크판은 숨김 · 다른 나라는 그대로)' });
  jpu.addEventListener('click', () => { jpUncOnly = !jpUncOnly; store.set('ms.jpUncOnly', jpUncOnly); renderMoodBar(); render(); scheduleCheck(); pvSig = ''; renderPreview(); });   // v17.8: 검색어가 바뀌어서 다시 확인
  $('moodBar').replaceChildren(ama, jpu, ...MOODS.map(m => {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: m.label, className: moodOn === m.id ? 'on' : '' });
    b.addEventListener('click', () => applyMood(m));
    return b;
  }));
}
function applyMood(m) {
  const off = moodOn === m.id;
  moodOn = off ? '' : m.id;
  store.set('ms.mood', moodOn);
  // 이전 프리셋이 넣은 단어는 먼저 빼기
  if (moodAdded.length) {
    $('keyword').value = kwTokens().filter(w => !moodAdded.includes(w)).join(' ');
    moodAdded = [];
  }
  if (off) {
    $('fSort').value = 'rel'; $('fDur').value = '0'; $('fHd').checked = false;
  } else {
    if (m.f) { $('fSort').value = m.f.sort; $('fDur').value = String(m.f.dur); $('fHd').checked = m.f.hd; }
    if (m.nomo) setNomo(true);
    // 단어 추가 (이미 있으면 그대로)
    const toks = kwTokens();
    const add = m.words.filter(w => !toks.includes(w));
    if (add.length) $('keyword').value = [...toks, ...add].join(' ');
    moodAdded = add;
  }
  store.set('ms.moodAdded', moodAdded);
  store.set('ms.filter', curFilter());
  renderMoodBar();
  clearTimeout(liveTimer);
  convert();
  renderPanel();
  if (!off && m.id === 'unc') setTimeout(() => $('uncBar').scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
}

/* ───────── 🎮 창의 모드 ─────────
   🎰 슬롯머신(누구·무엇을·어디서) / 🔺 단계 올리기(1 부드럽게 → 5 끝판) / 🧭 안 해본 맛 */
const REELS = [
  { label: '누구', cats: ['인물 / 역할', '👩 일본 배우', '👩 서양 배우', '트랜스', '🤰 임산부', '국가 / 인종', '가족 / 근친', '업소 / 서비스', '🇯🇵 무수정 제작사'] },
  { label: '무엇을', cats: ['행위', '체위', '먹기 / 핥기', '사정 / 정액', '🔥 극한', '변태 플레이', '플레이 / 페티시'] },
  { label: '어디서·어떻게', cats: ['장소 / 상황', '의상', '몸 / 외모', '🔊 소리', '꾸미는 말'] },
];
let playOpen = store.get('ms.playOpen', false);
let reelVals = ['', '', ''], reelLock = [false, false, false], reelSpun = [];
let escLevel = 0, escAdded = [];
const catWords = n => (CATEGORIES.find(c => c.name === n)?.words || []).filter(w => DICT[w]);
function spinReel(i) {
  if (reelLock[i]) return;
  const pool = REELS[i].cats.flatMap(catWords).filter(w => !reelVals.includes(w));
  reelVals[i] = pick(pool) || '';
  reelSpun.push(i);
}
// 단계별 추가 단어 + 필터 (내 검색어는 그대로 두고 단계 단어만 바꿈)
const ESC_LEVELS = [
  { name: '1 부드럽게', words: () => ['로맨틱'], f: { sort: 'rating', dur: 0, hd: true } },
  { name: '2 보통', words: () => [], f: { sort: 'rel', dur: 10, hd: false } },
  { name: '3 하드', words: () => ['하드코어'], f: { sort: 'views', dur: 10, hd: false } },
  { name: '4 극한', words: () => ['하드코어', pick(catWords('🔥 극한'))], f: { sort: 'long', dur: 20, hd: false } },
  { name: '5 끝판', words: () => { const p = catWords('🔥 극한'); const a = pick(p); return [a, pick(p.filter(w => w !== a)), pick(['정액범벅', '연속질싸', '연발', '갱뱅', '사정후계속'])]; }, f: { sort: 'long', dur: 20, hd: true } },
];
function applyEscalation(level) {
  escLevel = Math.max(0, Math.min(ESC_LEVELS.length, level));
  const base = kwTokens().filter(w => !escAdded.includes(w));
  escAdded = escLevel ? ESC_LEVELS[escLevel - 1].words().filter(w => w && !base.includes(w)) : [];
  $('keyword').value = [...new Set([...base, ...escAdded])].join(' ');
  const f = escLevel ? ESC_LEVELS[escLevel - 1].f : { sort: 'rel', dur: 0, hd: false };
  $('fSort').value = f.sort; $('fDur').value = String(f.dur); $('fHd').checked = f.hd;
  store.set('ms.filter', curFilter());
  if (moodOn) { moodOn = ''; moodAdded = []; store.set('ms.mood', ''); store.set('ms.moodAdded', []); renderMoodBar(); }
  clearTimeout(liveTimer);
  convert();
  renderPlayBox();
}
// 🧭 안 해본 맛: 취향 기록에 없는(점수 0) 단어를 서로 다른 분류에서 2~3개
function noveltyCombo() {
  const cats = ['행위', '체위', '먹기 / 핥기', '사정 / 정액', '🔥 극한', '몸 / 외모', '의상', '장소 / 상황', '인물 / 역할', '변태 플레이'];
  const chosen = [], used = new Set();
  const n = 2 + Math.floor(Math.random() * 2);
  for (let tries = 0; chosen.length < n && tries < 30; tries++) {
    const c = pick(cats.filter(x => !used.has(x)));
    const fresh = catWords(c).filter(w => !wordScore(w) && !chosen.includes(w));
    if (fresh.length) { chosen.push(pick(fresh)); used.add(c); }
  }
  return chosen.join(' ');
}
function renderPlayBox() {
  const box = $('playBox');
  const head = Object.assign(document.createElement('div'), { className: 'play-head',
    textContent: (playOpen ? '▼ ' : '▶ ') + '🎮 창의 모드 (슬롯 · 단계 · 새 맛)' });
  head.addEventListener('click', () => { playOpen = !playOpen; store.set('ms.playOpen', playOpen); renderPlayBox(); });
  if (!playOpen) { box.replaceChildren(head); return; }
  if (!reelVals.some(Boolean)) [0, 1, 2].forEach(spinReel);

  const sub1 = Object.assign(document.createElement('div'), { className: 'play-sub', textContent: '🎰 칸을 누르면 그 칸만 다시 · 🔒 잠그면 고정' });
  const reels = document.createElement('div'); reels.className = 'reels';
  REELS.forEach((r, i) => {
    const col = document.createElement('div'); col.className = 'reel';
    col.appendChild(Object.assign(document.createElement('div'), { className: 'rl', textContent: r.label }));
    const w = Object.assign(document.createElement('button'), { type: 'button', className: 'rw' + (reelSpun.includes(i) ? ' spin' : ''), textContent: reelVals[i] || '—' });
    w.addEventListener('click', () => { reelSpun = []; spinReel(i); renderPlayBox(); });
    const lk = Object.assign(document.createElement('button'), { type: 'button', className: 'lk' + (reelLock[i] ? ' on' : ''), textContent: reelLock[i] ? '🔒 고정' : '🔓' });
    lk.addEventListener('click', () => { reelLock[i] = !reelLock[i]; reelSpun = []; renderPlayBox(); });
    col.append(w, lk);
    reels.appendChild(col);
  });
  reelSpun = [];
  const row1 = document.createElement('div'); row1.className = 'play-row';
  const spin = Object.assign(document.createElement('button'), { type: 'button', textContent: '🎰 돌리기' });
  spin.addEventListener('click', () => { [0, 1, 2].forEach(spinReel); renderPlayBox(); });
  const go = Object.assign(document.createElement('button'), { type: 'button', textContent: '🔍 이걸로 검색' });
  go.addEventListener('click', () => { escAdded = []; escLevel = 0; $('keyword').value = reelVals.filter(Boolean).join(' '); clearTimeout(liveTimer); convert(); renderPlayBox(); });
  row1.append(spin, go);

  const sub2 = Object.assign(document.createElement('div'), { className: 'play-sub',
    textContent: `🔺 단계 올리기 · 지금 ${escLevel ? ESC_LEVELS[escLevel - 1].name : '0 (원래대로)'} — 내 검색어는 두고 단어·필터만 바뀜` });
  const bar = document.createElement('div'); bar.className = 'esc-bar';
  ESC_LEVELS.forEach((_, i) => bar.appendChild(Object.assign(document.createElement('span'), { className: i < escLevel ? 'on' : '' })));
  const row2 = document.createElement('div'); row2.className = 'play-row';
  const up = Object.assign(document.createElement('button'), { type: 'button', textContent: escLevel >= 5 ? '🔥 끝판 다시 섞기' : '🔺 더 세게' });
  up.addEventListener('click', () => applyEscalation(escLevel >= 5 ? 5 : escLevel + 1));
  const down = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '🔻 낮추기' });
  down.disabled = !escLevel;
  down.addEventListener('click', () => applyEscalation(escLevel - 1));
  const nov = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '🧭 새 맛' });
  nov.addEventListener('click', () => { escAdded = []; escLevel = 0; $('keyword').value = noveltyCombo(); clearTimeout(liveTimer); convert(); renderPlayBox(); });
  row2.append(up, down, nov);
  box.replaceChildren(head, sub1, reels, row1, sub2, bar, row2);
}

/* ───────── 🔥 취향 학습 ─────────
   실제로 연 검색(사이트 버튼·🎯·품번)만 기록. 오래된 기록은 하루에 3%씩 영향이 줄어듦.
   이 폰 브라우저에만 저장, 외부로 안 나감 */
function tScore(e) { return e ? e.c * Math.pow(tasteSlow ? 0.99 : 0.97, (Date.now() - e.t) / 864e5) : 0; }
function bump(map, key) { const e = map[key] || { c: 0, t: 0 }; e.c += 1; e.t = Date.now(); map[key] = e; }
function recordTaste(siteName) {
  if (!tasteOn) return;
  if (siteName) bump(taste.sites, siteName);
  for (const p of parts) if (HANGUL_RE.test(p.src)) bump(taste.words, p.src);
  taste.n = (taste.n || 0) + 1;
  for (const [kind, max] of [['words', 300], ['sites', 100]]) {
    const ks = Object.keys(taste[kind]);
    if (ks.length > max) ks.sort((a, b) => tScore(taste[kind][a]) - tScore(taste[kind][b]))
      .slice(0, ks.length - max).forEach(k => delete taste[kind][k]);
  }
  store.set('ms.taste', taste);
  updateTasteInfo();
}
function siteScore(name) { return tasteOn ? tScore(taste.sites[name]) : 0; }
function wordScore(w) { return tasteOn ? tScore(taste.words[w]) : 0; }
function topSites(n) {
  return Object.keys(taste.sites).filter(k => siteScore(k) > 0 && ALL_SITES.some(s => s.name === k))
    .sort((a, b) => siteScore(b) - siteScore(a)).slice(0, n);
}
function topWords(n) {
  return Object.keys(taste.words).filter(k => DICT[k] && wordScore(k) > 0).sort((a, b) => wordScore(b) - wordScore(a)).slice(0, n);
}
function updateTasteInfo() {
  $('tasteInfo').textContent = tasteOn ? `학습한 검색 ${taste.n || 0}회` : '꺼져 있음';
}
// 내 취향 조합: 자주 쓴 단어 중 분류가 다른 두 개를 짝지음
function tasteCombos(n) {
  const tw = topWords(10), out = [];
  for (let i = 0; i < tw.length; i++) for (let j = i + 1; j < tw.length; j++) {
    const ci = wordCat().get(tw[i])?.name, cj = wordCat().get(tw[j])?.name;
    if (ci && cj && ci === cj) continue;
    out.push([`${tw[i]} ${tw[j]}`, wordScore(tw[i]) + wordScore(tw[j])]);
  }
  return out.sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]);
}
function renderTasteBar() {
  const query = $('english').value.trim();
  const box = $('tasteBar');
  const top = query ? topSites(3).map(n => ALL_SITES.find(s => s.name === n)).filter(s => s && !isHidden(s)) : [];
  if (!top.length) { box.replaceChildren(); return; }
  const ja = jaQuery(), nomo = $('nomo').checked;
  box.replaceChildren(Object.assign(document.createElement('span'), { className: 'lbl', textContent: '🔥', title: '자주 가는 곳' }),
    ...top.map(site => Object.assign(document.createElement('a'), {
      href: siteHref(site, query, ja, nomo), target: '_blank', rel: 'noopener noreferrer', textContent: site.name,
      className: 'taste-go',
    })));
  box.querySelectorAll('a').forEach((a, i) => { a.dataset.site = top[i].name; });
}

function recordHistory() {
  const kw = $('keyword').value.trim();
  if (!histOn || !kw) return;
  histList = [kw, ...histList.filter(h => h !== kw)].slice(0, 20);
  store.set('ms.histList', histList);
  if (TABS[catIdx].recent) renderPanel();
}
document.addEventListener('click', e => {
  const a = e.target.closest('.site-btn, .site-btn-go, .code-bar a, .taste-bar a, .unc-bar a, .seq-bar a, .pv-card');
  if (!a) return;
  recordHistory();
  recordTaste(a.dataset.site || '');
  if (a.classList.contains('pv-card')) learnFromTitle(a.title);
});
// 🖼 미리보기에서 실제로 누른 영상의 제목 → 사전 단어로 바꿔 취향에 반영 ('이런 걸 좋아함')
// v19.1: 제목 속 사전 말 — 예전엔 제목마다 사전 1,669개를 다 훑음(자비스 TV 순서 매기기 0.5초) → '영어 첫 표현 → 한국어' 표를 한 번 만들고
//   제목의 1~5단어 묶음만 찾아봄 (결과는 예전과 같음: 사전 순서대로 최대 5개)
let _enIdx = null, _enIdxOf = null;
function titleDictWords(title, limit = 5) {
  const d = fullDict();
  if (_enIdxOf !== d) {
    _enIdx = new Map(); _enIdxOf = d; let i = 0;
    for (const [ko, ens] of Object.entries(d)) {
      const en = (ens[0] || '').toLowerCase(); i++;
      if (en.length < 4 || /^[A-Z]/.test(ens[0])) continue;
      const k = en.split(/\s+/).join(' ');
      if (!_enIdx.has(k)) _enIdx.set(k, []);
      _enIdx.get(k).push([i, ko]);
    }
  }
  const w = String(title || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean), hit = [];
  for (let a = 0; a < w.length; a++) for (let n = 1; n <= 5 && a + n <= w.length; n++) { const g = _enIdx.get(w.slice(a, a + n).join(' ')); if (g) hit.push(...g); }
  return [...new Map(hit.sort((x, y) => x[0] - y[0]).map(x => [x[1], x])).keys()].slice(0, limit);
}
function learnFromTitle(title) {
  if (!tasteOn || !title) return;
  const ws = titleDictWords(title);
  for (const ko of ws) bump(taste.words, ko);
  if (ws.length) { store.set('ms.taste', taste); updateTasteInfo(); }
}

/* ───────── 📌 즐겨찾기 ───────── */
let favList = store.get('ms.favs', []);
function updateFavBtn() {
  const kw = $('keyword').value.trim();
  const on = !!kw && favList.includes(kw);
  $('favBtn').classList.toggle('on', on);
  $('favBtn').title = on ? '즐겨찾기에서 삭제' : '즐겨찾기에 저장';
}
$('favBtn').addEventListener('click', () => {
  const kw = $('keyword').value.trim();
  if (!kw) return;
  favList = favList.includes(kw) ? favList.filter(f => f !== kw) : [kw, ...favList].slice(0, 50);
  store.set('ms.favs', favList);
  updateFavBtn();
  renderPanel();
});
$('keyword').addEventListener('input', updateFavBtn);

/* ───────── 📌 즐겨찾기 새 영상 알림 ─────────
   즐겨찾기한 검색어를 볼 때 결과(영상 주소)를 기억해 두고, 다음에 자비스를 열면
   큰 사이트 몇 곳만 다시 확인해서 '지난번 이후 새로 올라온 수'를 보여줌 (30분에 한 번까지) */
const FAV_SITES = ['Pornhub', 'XVideos', 'XNXX', 'Eporner', 'XHamster', 'TNAFlix'];
function saveFavSnap() {
  const kw = $('keyword').value.trim();
  if (!favList.includes(kw)) return;
  const query = $('english').value.trim(), ja = jaQuery(), nomo = $('nomo').checked;
  const urls = FAV_SITES.map(n => ALL_SITES.find(s => s.name === n)).filter(Boolean).map(s => [s.name, siteHref(s, query, ja, nomo)]).filter(([, u]) => (resInfo[u] || {}).st === 'yes');
  const seen = new Set([...(favSnap[kw] ? favSnap[kw].seen : []), ...ALL_SITES.flatMap(s => srcItems(siteHref(s, query, ja, nomo)).map(i => i.href))]);
  favSnap[kw] = { urls, seen: [...seen].slice(-800), at: Date.now() };
  for (const k of Object.keys(favSnap)) if (!favList.includes(k)) delete favSnap[k];
  favNew[kw] = 0;
  store.set('ms.favSnap', favSnap); store.set('ms.favNew', favNew);
  renderFavNew();
}
async function checkFavNew(force = false) {
  if (!RES_OK) return;
  const last = store.get('ms.favCheckAt', 0);
  if (!force && Date.now() - last < 30 * 60 * 1000) { renderFavNew(); return; }
  store.set('ms.favCheckAt', Date.now());
  for (const kw of favList.slice(0, 8)) {
    const snap = favSnap[kw];
    if (!snap || !snap.urls.length) continue;
    const seen = new Set(snap.seen), fresh = new Set();
    for (const [, u] of snap.urls) {
      try { const r = await fetch('/check?u=' + encodeURIComponent(u)).then(x => x.json()); (r.items || []).forEach(i => { if (!seen.has(i.href)) fresh.add(i.href); }); } catch {}
    }
    favNew[kw] = fresh.size;
    store.set('ms.favNew', favNew);
    renderFavNew();
  }
}
function renderFavNew() {
  const box = $('favNewBar');
  const list = favList.filter(k => favNew[k] > 0);
  if (!list.length) { box.replaceChildren(); return; }
  const chips = list.map(k => {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: k });
    b.appendChild(Object.assign(document.createElement('small'), { textContent: ` NEW ${favNew[k]}` }));
    b.addEventListener('click', () => { $('keyword').value = k; afterPick(); });
    return b;
  });
  box.replaceChildren(Object.assign(document.createElement('span'), { className: 'lbl', textContent: '새 영상' }), ...chips);
}
setTimeout(() => checkFavNew(), 3000);

/* ───────── 💾 내 조합 ─────────
   검색어 + 설정(정렬·길이·HD·노모·일본만·맛보기 기준)을 한 세트로 저장해서 버튼 하나로 불러오기 */
function applyCombo(c) {
  $('keyword').value = c.kw;
  $('fSort').value = c.sort; $('fDur').value = String(c.dur); $('fHd').checked = !!c.hd; setNomo(!!c.nomo);
  pvJp = !!c.jp; pvCn = !!c.cn && !pvJp; pvSea = !!c.sea && !pvJp && !pvCn; pvSeaR = c.seaR || 'sea'; pvSeaC = c.seaC || 'all'; store.set('ms.pvSeaR', pvSeaR); pvMin = c.min ?? pvMin;
  store.set('ms.filter', curFilter()); store.set('ms.pvJp', pvJp); store.set('ms.pvCn', pvCn); store.set('ms.pvSea', pvSea); store.set('ms.pvSeaC', pvSeaC);
  if (typeof renderRegionBar === 'function') renderRegionBar(); store.set('ms.pvMin', pvMin);
  pvSig = '';
}
function renderMyCombos() {
  const box = $('myComboBar');
  const kw = $('keyword').value.trim();
  const chips = myCombos.map((c, i) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'mc-chip', textContent: c.name, title: c.kw });
    b.addEventListener('click', e => {
      if (e.target.closest('.mc-x')) return;
      applyCombo(c); afterPick();
    });
    const x = Object.assign(document.createElement('span'), { className: 'mc-x', textContent: '✕', title: '삭제' });
    x.addEventListener('click', e => { e.stopPropagation(); if (!confirm(`'${c.name}' 조합을 지울까요?`)) return; myCombos.splice(i, 1); store.set('ms.myCombos', myCombos); renderMyCombos(); });
    b.appendChild(x);
    return b;
  });
  $('comboSaveBtn').disabled = !kw;
  $('comboSaveBtn').onclick = () => {
    const F = curFilter();
    const tag = [F.dur ? $('fDur').selectedOptions[0].textContent.replace('⏱ ', '') : '', F.hd ? 'HD' : '', pvJp ? '🇯🇵' : '', pvCn ? '🇨🇳' : '', pvSea ? (MFLAG[pvSeaC] || MREG[pvSeaR].icon) : ''].filter(Boolean).join(' ');
    const name = prompt('조합 이름', (kw + (tag ? ' · ' + tag : '')).slice(0, 30));
    if (!name) return;
    myCombos = [{ name: name.slice(0, 30), kw, sort: F.sort, dur: F.dur, hd: F.hd, nomo: $('nomo').checked, jp: pvJp, cn: pvCn, sea: pvSea, seaR: pvSeaR, seaC: pvSeaC, min: pvMin }, ...myCombos.filter(c => c.name !== name)].slice(0, 20);
    store.set('ms.myCombos', myCombos);
    renderMyCombos();
  };
  box.replaceChildren(...(myCombos.length ? [Object.assign(document.createElement('span'), { className: 'lbl', textContent: '내 조합' }), ...chips] : []));
}
$('keyword').addEventListener('input', renderMyCombos);
function setEnOpen(v) { enOpen = v; store.set('ms.enOpen', v); $('enBox').hidden = !v; $('enToggle').setAttribute('aria-expanded', v); }
$('enToggle').addEventListener('click', () => setEnOpen(!enOpen));
setEnOpen(enOpen);
renderMyCombos();

/* ───────── 🔁 관련 검색어 + 🎲 랜덤 조합 ─────────
   지금 검색어에서 단어 하나를 같은 분류의 다른 단어로 바꾼 조합을 제안 */
let WORD_CAT = null;
function wordCat() {
  if (WORD_CAT) return WORD_CAT;
  WORD_CAT = new Map();
  for (const c of CATEGORIES) if (c.words && c.name !== '꾸미는 말') for (const w of c.words) if (!WORD_CAT.has(w)) WORD_CAT.set(w, c);
  return WORD_CAT;
}
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
function randomCombo() {
  const byName = n => CATEGORIES.find(c => c.name === n)?.words || [];
  const tw = topWords(12);
  if (tw.length >= 2 && Math.random() < .5) {
    // 취향 단어 하나(점수 비례로 뽑기) + 다른 분류의 무작위 단어 하나
    const total = tw.reduce((a, w) => a + wordScore(w), 0);
    let r = Math.random() * total, first = tw[0];
    for (const w of tw) { r -= wordScore(w); if (r <= 0) { first = w; break; } }
    const myCat = wordCat().get(first)?.name;
    const other = pick(['사정 / 정액', '행위', '체위', '먹기 / 핥기', '몸 / 외모', '인물 / 역할', '장소 / 상황'].filter(n => n !== myCat));
    return [...new Set([first, pick(byName(other))].filter(Boolean))].join(' ');
  }
  const out = [];
  if (Math.random() < .6) out.push(pick(byName(pick(['인물 / 역할', '가족 / 근친', '트랜스', '국가 / 인종', '업소 / 서비스']))));
  out.push(pick(byName(pick(['사정 / 정액', '행위', '체위', '변태 플레이']))));
  if (Math.random() < .6) out.push(pick(byName(pick(['몸 / 외모', '의상', '장소 / 상황']))));
  return [...new Set(out.filter(Boolean))].join(' ');
}
// 💥 극한 랜덤: 극한·행위·몸·사정에서 3~5개, 분류가 겹치지 않게
function extremeCombo() {
  const byName = n => (CATEGORIES.find(c => c.name === n)?.words || []).filter(w => DICT[w]);
  const groups = ['🔥 극한', '행위', '몸 / 외모', '사정 / 정액', '🔥 극한'];
  const n = 3 + Math.floor(Math.random() * 3);
  const out = [];
  for (const g of groups.slice(0, n)) { const w = pick(byName(g)); if (w && !out.includes(w)) out.push(w); }
  return out.join(' ');
}

function renderRelated() {
  const box = $('related');
  const items = [];
  const lbl = Object.assign(document.createElement('span'), { className: 'lbl', textContent: '🔁 관련' });
  const srcs = parts.map(p => p.src);
  const seen = new Set();
  const empty = !$('keyword').value.trim();
  for (let i = 0; !empty && i < parts.length && items.length < 6; i++) {
    const cat = wordCat().get(parts[i].src);
    if (!cat) continue;
    // 검색어로 정해지는 순서 → 같은 검색어면 항상 같은 추천
    const seed = srcs.join('|');
    const h = w => { let x = 0; for (const ch of seed + w) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return x; };
    const alts = cat.words.filter(w => !srcs.includes(w) && DICT[w])
      .sort((a, b) => wordScore(b) - wordScore(a) || h(a) - h(b)).slice(0, 2);
    for (const w of alts) {
      const kw = srcs.map((s, j) => (j === i ? w : s)).join(' ');
      if (seen.has(kw)) continue;
      seen.add(kw);
      items.push([kw, w, srcs[i]]);
    }
  }
  const btn = (text, kw) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = text;
    b.addEventListener('click', () => { $('keyword').value = kw; afterPick(); });
    return b;
  };
  const dice = document.createElement('button');
  dice.type = 'button'; dice.textContent = '🎲 랜덤';
  dice.addEventListener('click', () => { $('keyword').value = randomCombo(); afterPick(); });
  const hard = document.createElement('button');
  hard.type = 'button'; hard.textContent = '💥 극한 랜덤';
  hard.addEventListener('click', () => { $('keyword').value = extremeCombo(); afterPick(); });
  // 칩에는 바뀌는 단어만 짧게 (예: '부카케 ⇄난교') → 긴 문장이 여러 줄 차지하던 것 줄임
  const chip = ([kw, w, from]) => {
    const b = btn(w, kw);
    b.title = kw;
    b.appendChild(Object.assign(document.createElement('small'), { textContent: ' ⇄' + from }));
    return b;
  };
  const cumWalk = document.createElement('button');
  cumWalk.type = 'button'; cumWalk.textContent = '🚶 정액질질';
  cumWalk.addEventListener('click', () => { $('keyword').value = '길거리 정액 질질 흘리며 산책'; afterPick(); });
  box.replaceChildren(...(items.length ? [lbl] : []), ...items.map(chip));
  $('randBar').replaceChildren(dice, hard, cumWalk);   // 첫 화면을 짧게: 랜덤은 🎲 분위기 칸 안에
}



// v19.4: 🔄 필터 모두 끄기 (🇯🇵 일본은 노모만 · 노모·流出은 취향이라 그대로)
function resetFilters() {
  const m = MOODS.find(x => x.id === moodOn); if (m) applyMood(m);   // 분위기 끄기 (넣었던 말도 뺌)
  if (amaOn) { amaOn = false; store.set('ms.amaOn', false); }
  $('fSort').value = 'rel'; $('fDur').value = '0'; $('fHd').checked = false; store.set('ms.filter', curFilter());
  if (!(hardSet.size === 1 && hardSet.has(0))) setHardSet([0]);
  renderMoodBar(); convert(); render(); scheduleCheck(); pvSig = ''; renderPreview();
}
