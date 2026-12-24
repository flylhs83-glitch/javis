/* ───────── 🔥 지금 뜨는 (v11.9): 검색어 없이 🔥 버튼이나 지역만 눌러도 미리보기 ─────────
   ① 사이트 인기 목록 (실측으로 되는 61곳 · 오늘 인기·급상승·베스트, 없으면 첫 화면 최신·인기 · v15.0: 9곳을 '오늘' 주소로)
   ② 시간대 조합 3개 (낮: 흔한 조합 · 저녁: 하드 1 · 새벽: 하드 2 · 🔥 내 취향 조합 1개 섞음) → 큰 사이트 몇 곳에서 검색
   노모·流出은 '찾는 조건': 켜면 처음부터 무수정·流出로 찾아옴 (인기 목록 대신 그 조건으로 검색) · 강도·거르는 말은 검색과 같음 */
const TREND_PAGES = {"koreanpornmovie.com": "/", "www.eporner.com": "/most-viewed/daily", "xhamster.com": "/most-viewed/daily", "www.xvideos.com": "/", "www.xnxx.com": "/hits/", "www.pornhub.com": "/video?o=ht", "www.youporn.com": "/most_viewed/?period=day", "www.redtube.com": "/hot/", "hqporner.com": "/", "www.nudevista.com": "/", "www.pornmd.com": "/popular/", "www.xasiat.com": "/most-popular/?sort_by=video_viewed_today", "tktube.live": "/", "javtiful.com": "/videos?sort=most_viewed&period=today", "javgiga.com": "/", "kissjav.li": "/most-popular/?sort_by=video_viewed_today", "javtrailers.com": "/videos?o=mv&t=t", "sextb.net": "/", "brutaljav.com": "/best/", "roshy.tv": "/video?o=ht", "njavtv.com": "/", "www.bestjavporn.com": "/", "www.javhdporn.net": "/", "www.javdock.com": "/", "www.javxxx.me": "/", "www.av01.media": "/video?o=ht", "javdb.com": "/", "jav.guru": "/best/", "www.javmost.ws": "/", "taiav.com": "/", "asiansexdiary.com": "/", "tuktukpatrol.com": "/video?o=ht", "twistedasian.com": "/", "cnnamador.com": "/", "www.pornuj.cz": "/", "www.yaeby.pro": "/top-rated/", "www.tube8.com": "/", "www.tnaflix.com": "/", "www.youjizz.com": "/", "www.thumbzilla.com": "/", "www.drtuber.com": "/", "www.4tube.com": "/popular/?time=24h", "xxxbunker.com": "/", "www.sunporno.com": "/trending/", "pornone.com": "/", "luxuretv.com": "/most-viewed/", "www.fpo.xxx": "/video?o=ht", "zbporn.tv": "/most-popular/?sort_by=video_viewed_today", "www.sexvid.xxx": "/", "www.amaporn.com": "/", "www.solopornoitaliani.xxx": "/", "segavideo.it": "/most-popular/", "www.itpornit.com": "/most-popular/", "xgroovy.com": "/best/", "www.porndroids.com": "/most-viewed/", "www.porntrex.com": "/most-popular/daily/", "sxyprn.com": "/popular/", "www.tubeorigin.com": "/trending/", "fapindex.com": "/", "www.nuvid.club": "/", "anyporn.com": "/popular/", "www.anysex.com": "/most-popular/"};
const TREND_WORD = { kr: 'korean', jp: 'japanese', cn: 'chinese', sea: 'asian', lat: 'latina', ee: 'czech' };
const TREND_MS = 3 * 3600e3;   // 인기 목록은 3시간 지나면 새로 읽음
let trendActs = false, trendSubs = false;   // v23.3: 📺 구독 새 영상만   // v16.0: ⭐ 따라가는 배우 신작만 모아 보기
let trendOn = false, trendSeed = 0, trendSrc = [], trendCombos = [], trendTimer = 0;
const trendActive = () => trendOn && RES_OK && !$('english').value.trim() && !koOnly();
const curRegionKey = () => pvJp ? 'jp' : pvCn ? 'cn' : pvSea ? pvSeaR : 'all';
const trendSlot = () => { const h = new Date().getHours(); return h < 6 ? ['🌙 새벽', 2] : h < 18 ? ['☀️ 낮', 0] : ['🌆 저녁', 1]; };
function seeded(n) { let x = (n >>> 0) || 1; return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296; }
function pickTrendCombos() {
  const d = new Date();
  let [, nHard] = trendSlot();
  { const x = (taste.hours || {})[d.getHours()]; if (tasteOn && x && x.n >= 4) nHard = x.hard / x.n > 0.6 ? 2 : x.hard / x.n > 0.3 ? 1 : 0; }   // v12.0: 이 시간대에 실제로 본 영상이 하드했는지
  const rnd = seeded(d.getFullYear() * 1e6 + (d.getMonth() + 1) * 1e4 + d.getDate() * 100 + Math.floor(d.getHours() / 3) + trendSeed * 7919);
  const hw = new Set((PANEL_GROUPS.find(g => g.name.includes('하드')) || { subs: [] }).subs.flatMap(x => x[1]));
  const pool = COMBOS.filter(c => !findCodes(c).length);
  const hard = pool.filter(c => c.split(' ').some(w => hw.has(w))), soft = pool.filter(c => !hard.includes(c));
  const out = [];
  const add = arr => { for (let k = 0; k < 12 && arr.length; k++) { const c = arr[Math.floor(rnd() * arr.length)]; if (!out.includes(c)) { out.push(c); return; } } };
  if (tasteOn) { const tc = tasteCombos(4); if (tc.length && rnd() < 0.7) out.push(tc[Math.floor(rnd() * tc.length)]); }
  for (let k = 0; out.length < 3 && k < 6; k++) add(k < nHard ? hard : soft);
  return out.slice(0, 3);
}
// 조합 → 영어·일본어 검색어 (사전 그대로, 같은 영어 단어는 한 번만)
function comboQueries(combo) {
  const r = translate(combo), seen = new Set(), en = [];
  for (const p of r.parts || []) for (const w of String(p.opts[p.sel || 0] || '').split(' ')) if (w && !seen.has(w.toLowerCase())) { seen.add(w.toLowerCase()); en.push(w); }
  const ja = [...new Set((r.parts || []).map(p => JA_DICT[p.src]).filter(Boolean))].join(' ');
  return [en.join(' '), ja || null];
}
function trendSites(ids) {
  return ids.flatMap(id => SITES[id] || []).filter(s => s.search && !isHidden(s) && !PAID.has(s.name) && !SILENT.has(s.name) && !STORY_SITES.has(s.name) && !s.noCheck);
}
function buildTrend() {
  const reg = curRegionKey(), nomo = $('nomo').checked, leak = $('leakOn').checked, word = TREND_WORD[reg] || '';
  const general = new Set(trendSites(['intlLinks', 'amateurLinks']).map(s => hostOf(baseOf(s))));
  const ids = reg === 'all' ? ['intlLinks', 'amateurLinks', 'undergroundLinks', ...(nomo || leak ? ['javLinks'] : [])]
    : [REGION_SEC[reg], ...((nomo || leak) && reg !== 'jp' ? ['javLinks'] : [])];
  const sites = trendSites(ids);
  const src = [], seenU = new Set();
  const push = (s, u, tag) => { if (u && !seenU.has(u) && !isBlockedNow(u)) { seenU.add(u); src.push([s.name, s.name, u, tag]); } };
  const subSite = p => ALL_SITES.find(x => !isHidden(x) && hostOf(baseOf(x)) === hostOf(p));
  if (trendSubs && chanSubs.length) {   // v23.3: 📺 구독한 업로더 최신 영상 (최대 12명)
    for (const c of chanSubs) { const s = subSite(c.p); if (s) push(s, c.p, '📺 ' + c.n); }
    trendCombos = [];
    return src;
  }
  if (trendActs && followActs.length) {   // ⭐ 배우 신작: 따라가는 배우 최대 8명 × 사이트 4곳 · 사이트 최신순
    if (!ACT_RE) actressHits([]);
    filterOverride = { sort: 'new', dur: 0, hd: false };
    try {
      for (const ko of followActs.slice(0, 8)) {
        const a = [...ACTRESSES_JP, ...ACTRESSES_WEST].find(x => compactKo(x[0]) === compactKo(ko)); if (!a) continue;
        const pool = trendSites(a[2] ? ['javLinks'] : ['intlLinks']).filter(s => !/\{tag|\{dash/.test(s.search)).slice(0, 4);
        for (const s of pool) push(s, siteHref(s, a[1] + (nomo && a[2] ? ' uncensored' : ''), a[2] || null, nomo), '⭐ ' + ko);
      }
    } finally { filterOverride = null; }
    trendCombos = [];
    return src;
  }
  // ① 인기 목록 (노모·流出이면 그 조건 말로 검색)
  for (const s of sites) {
    const host = hostOf(baseOf(s));
    if (nomo || leak) {
      if (leak && !nomo && s.lang !== 'ja') continue;            // 流出은 일본어로 찾는 사이트에만 붙음
      const en = [word || 'japanese', nomo ? 'uncensored' : ''].filter(Boolean).join(' ');
      push(s, siteHref(s, en, nomo ? '無修正' : '日本人', nomo), 'pop');
    } else if (TREND_PAGES[host] && !(reg !== 'all' && general.has(host))) push(s, baseOf(s).replace(/\/$/, '') + TREND_PAGES[host], 'pop');
    else if (reg !== 'all') push(s, siteHref(s, word, null, false), 'pop');   // 나라 칸의 큰 사이트: 나라 말로
  }
  // v20.4: 검색은 막혀 있고 첫 화면(새 작품)만 열린 사이트 → 첫 화면을 인기 목록처럼 (일본·전체 · 노모·流出 아닐 때)
  if (!nomo && !leak)   // v20.8: 그 지역 칸에 있는 사이트만 (Jable 中文 → 중화권)
    for (const s of (reg === 'all' ? ALL_SITES : SITES[REGION_SEC[reg]] || []).filter(s => (s.trendHome && s.home || s.feed) && !isHidden(s))) push(s, baseOf(s).replace(/\/$/, '') + (s.feed || s.home), 'pop');   // v20.7: Jable 새 영상 알림(RSS)
  // ⭐ 따라가는 배우 (최대 3명): 일본 배우는 JAV 사이트 3곳 · 서양 배우는 큰 사이트 3곳에서 이름으로
  if (!ACT_RE) actressHits([]);
  for (const ko of followActs.slice(0, 3)) {
    const a = [...ACTRESSES_JP, ...ACTRESSES_WEST].find(x => compactKo(x[0]) === compactKo(ko)); if (!a) continue;
    const pool = trendSites(a[2] ? ['javLinks'] : ['intlLinks']).filter(s => !/\{tag|\{dash/.test(s.search)).slice(0, 3);
    for (const s of pool) push(s, siteHref(s, a[1] + (nomo && a[2] ? ' uncensored' : ''), a[2] || null, nomo), '⭐ ' + ko);
  }
  // v23.3: 📺 구독한 업로더 (최대 3명, 돌아가며)
  for (let k = 0; k < Math.min(3, chanSubs.length); k++) { const c = chanSubs[(k + trendSeed) % chanSubs.length], s = subSite(c.p); if (s) push(s, c.p, '📺 ' + c.n); }
  // ② 시간대 조합: 조합마다 사이트 몇 곳씩 나눠서 (같은 사이트에 조합이 몰리지 않게)
  trendCombos = pickTrendCombos();
  const big = sites.filter(s => !/\{tag|\{dash/.test(s.search)).slice(0, 18);
  trendCombos.forEach((c, i) => {
    let [en, ja] = comboQueries(c);
    if (!en) return;
    if (word && !en.toLowerCase().includes(word)) en = word + ' ' + en;
    if (nomo && !/\buncensored\b/.test(en)) en += ' uncensored';
    for (let k = 0; k < 6 && big.length; k++) { const s = big[(i * 6 + k) % big.length]; push(s, siteHref(s, en, ja, nomo), c); }
  });
  return src;
}
async function trendRun() {
  if (!trendActive()) return;
  const run = ++resRun;
  trendSrc = buildTrend();
  const now = Date.now();
  const todo = [...new Set(trendSrc.map(x => x[2]))].filter(u => !resInfo[u] || resInfo[u].st === 'unk' || (resInfo[u].st === 'wait' && resInfo[u].run !== run) || (resInfo[u].t && now - resInfo[u].t > TREND_MS));
  // v16.0: 이미 보이는 카드(지난번 저장분)는 새로 받는 동안 그대로 둠 → 화면이 비지 않음
  todo.forEach(u => { const o = resInfo[u]; if (o && o.st === 'yes' && (o.items || []).length) o.re = run; else resInfo[u] = { st: 'wait', run }; });
  pvSig = ''; renderPreview();
  let i = 0;
  const worker = async () => {
    while (i < todo.length && run === resRun) {
      const u = todo[i++];
      try {
        const r = await fetch('/check?u=' + encodeURIComponent(u)).then(x => x.json());
        resInfo[u] = { st: r.st || 'unk', n: r.n || 0, items: r.items || [], hid: r.hid || 0, hidk: r.hidk || null, why: r.why || '', t: Date.now() };
        if (r.st === 'unk' && r.why === 'blocked') blockedHosts[hostOf(u)] = Date.now();
      } catch { if (resInfo[u] && resInfo[u].re === run) delete resInfo[u].re; else resInfo[u] = { st: 'unk' }; }   // 새로 받기 실패하면 지난번 카드 유지
      schedulePreview();
    }
  };
  await Promise.all(Array.from({ length: 12 }, worker));
  if (run === resRun) { pvSig = ''; renderPreview(); saveTrendCache(); }
}
// v16.0: ⚡ 바로 뜨는 첫 화면 — 지금 뜨는 결과를 저장해 두고, 다음에 앱을 열면 그걸 먼저 보여준 뒤 뒤에서 새로 받음
const TREND_CACHE_MS = 24 * 3600e3;
const trendCond = () => [trendActs ? 'acts' : trendSubs ? 'subs' : '', curRegionKey(), $('nomo').checked ? 1 : 0, $('leakOn').checked ? 1 : 0].join('|');
function saveTrendCache() {
  const data = {};
  for (const u of [...new Set(trendSrc.map(x => x[2]))]) {
    const r = resInfo[u];
    if (r && r.st === 'yes' && (r.items || []).length && Object.keys(data).length < 60) data[u] = { st: 'yes', n: r.n, items: r.items.slice(0, 24), hid: r.hid || 0, hidk: r.hidk || null, t: r.t || Date.now() };
  }
  if (Object.keys(data).length) try { store.set('ms.trendCache', { at: Date.now(), cond: trendCond(), data }); } catch {}
}
function restoreTrendCache() {
  const c = store.get('ms.trendCache', null);
  if (!c || !c.data || Date.now() - c.at > TREND_CACHE_MS || c.cond !== trendCond()) return false;
  for (const [u, r] of Object.entries(c.data)) if (!resInfo[u]) resInfo[u] = r;
  return true;
}
$('trendBtn').addEventListener('click', () => startTrend(trendOn && trendActive()));
// v12.0: 🆕 새 품번 알림 — 앱을 열면 품번 모음을 한 번 조용히 확인해서 새로 들어온 게 있으면 버튼에 표시
setTimeout(async () => {
  if (!RES_OK) return;
  try {
    const d = await fetch('/codes').then(r => r.json()), seen = store.get('ms.codesSeen', '');
    const n = (d.items || []).filter(it => it.id > seen).length;
    if (n) { const b = Object.assign(document.createElement('span'), { className: 'new-badge', textContent: `🆕 새 품번 ${n}` });
      b.addEventListener('click', e => { e.stopPropagation(); $('codesBox').open = true; $('codesBox').scrollIntoView({ behavior: 'smooth' }); b.remove(); });
      $('trendBtn').querySelector('small').append(' · ', b); }
  } catch {}
}, 2500);
function scheduleTrend() { clearTimeout(trendTimer); trendTimer = setTimeout(trendRun, 300); }
function startTrend(reshuffle = false, quiet = false) {
  trendOn = true; if (reshuffle) trendSeed++;
  pvOpen = true; scheduleTrend();
  if (!quiet) setTimeout(() => $('pvBox').scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
}
// 미리보기 위 '지금 뜨는' 줄: 시간대 · 조합(누르면 그 조합으로 검색) · 🎲 다시 섞기 · 진행 상황
function trendBar() {
  const bar = Object.assign(document.createElement('div'), { id: 'pvTrend', className: 'pv-trend' });
  const urls = [...new Set(trendSrc.map(x => x[2]))], wait = urls.filter(u => (resInfo[u] || {}).st === 'wait').length;
  const ok = urls.filter(u => (resInfo[u] || {}).st === 'yes').length, re = urls.filter(u => (resInfo[u] || {}).re === resRun).length;
  const cond = [$('nomo').checked && '🇯🇵 노모', $('leakOn').checked && '流出'].filter(Boolean).join(' + ');
  if (trendSubs) bar.append(Object.assign(document.createElement('div'), { className: 'h', textContent: `📺 구독 새 영상 · ${chanSubs.map(c => c.n).join(' · ')}` }));
  else if (trendActs) bar.append(Object.assign(document.createElement('div'), { className: 'h', textContent: `⭐ 따라가는 배우 신작 · ${followActs.slice(0, 8).join(' · ')} · 사이트 최신순` }));
  else bar.append(Object.assign(document.createElement('div'), { className: 'h', textContent: `🔥 지금 뜨는 ${{ all: '', kr: '🇰🇷', jp: '🇯🇵', cn: '🇨🇳', sea: '🌏', lat: '🌎', ee: '🇪🇺' }[curRegionKey()] || ''}${cond ? ' · ' + cond : ''} · ${trendSlot()[0]} 조합` }));
  const row = Object.assign(document.createElement('div'), { className: 'cs' });
  for (const c of trendCombos) {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: c, title: '이 조합으로 검색' });
    b.addEventListener('click', () => { $('keyword').value = c; afterPick(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    row.append(b);
  }
  const sh = Object.assign(document.createElement('button'), { type: 'button', className: 'shuffle', textContent: '🎲 다시 섞기' });
  sh.addEventListener('click', () => startTrend(true));
  if (!trendActs && !trendSubs) row.append(sh);
  const ab = Object.assign(document.createElement('button'), { type: 'button', className: 'shuffle' + (trendActs ? ' on' : ''), textContent: trendActs ? '🔥 지금 뜨는으로' : '⭐ 배우 신작' + (followActs.length ? ` (${followActs.length})` : ''),
    title: followActs.length ? '따라가는 배우들의 새 작품만 모아 보기' : '재생 창에서 ☆ 따라가기를 누른 배우가 여기 모여요' });
  ab.addEventListener('click', () => { if (!followActs.length && !trendActs) { ab.textContent = '재생 창에서 ☆ 배우 따라가기를 먼저 눌러 주세요'; return; } trendActs = !trendActs; trendSubs = false; startTrend(false, true); });
  if (!trendSubs) row.append(ab);
  const sb = Object.assign(document.createElement('button'), { type: 'button', className: 'shuffle' + (trendSubs ? ' on' : ''), textContent: trendSubs ? '🔥 지금 뜨는으로' : '📺 구독' + (chanSubs.length ? ` (${chanSubs.length})` : ''),
    title: chanSubs.length ? '구독한 업로더들의 새 영상만 모아 보기' : '재생 창 ⋯ 더보기에서 📺 구독을 누른 업로더가 여기 모여요' });
  sb.addEventListener('click', () => { if (!chanSubs.length && !trendSubs) { sb.textContent = '재생 창 ⋯ 더보기에서 📺 구독을 먼저 눌러 주세요'; return; } trendSubs = !trendSubs; trendActs = false; startTrend(false, true); });
  if (!trendActs) row.append(sb);
  if (followActs.length) row.append(Object.assign(document.createElement('span'), { className: 'fol', textContent: '⭐ ' + followActs.slice(0, 3).join(' · ') }));
  bar.append(row, Object.assign(document.createElement('div'), { className: 'st', textContent: wait ? `가져오는 중… ${urls.length - wait}/${urls.length}곳` : re ? `⚡ 지난번 결과 먼저 보여줌 · 새로 받는 중… ${re}곳 남음` : `${ok}곳에서 가져옴 · 인기 목록은 3시간마다 새로 · 본 영상은 뒤로` }));
  return bar;
}
function scheduleCheck() {
  if (!$('english').value.trim() && !koOnly()) { if (trendOn) scheduleTrend(); return; }   // v11.9: 검색어 없으면 🔥 지금 뜨는
  clearTimeout(resTimer);
  if (resAuto && RES_OK) resTimer = setTimeout(checkResults, 1200);
}
function renderResBar() {
  const box = $('resBar');
  const query = $('english').value.trim();
  if (!query) { box.replaceChildren(); return; }
  const urls = [...new Set(resTargets())];
  const c = { yes: 0, no: 0, unk: 0, wait: 0 };
  urls.forEach(u => { const r = resInfo[u]; if (r) c[r.st]++; });
  const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: c.wait ? `확인 중… ${urls.length - c.wait}/${urls.length}` : '다시 확인' });
  btn.disabled = !!c.wait;
  btn.addEventListener('click', () => resRecheck(urls));
  const info = document.createElement('span');
  info.textContent = !RES_OK ? '결과 확인은 자비스 서버로 열 때만 돼요'
    : (c.yes + c.no + c.unk) ? `사이트 ✅ ${c.yes} · ❌ ${c.no} · ? ${c.unk}` : '';
  // 🌐 VPN 안내: 연결 자체가 막힌 곳이 많으면 VPN 꺼짐(한국 통신사 차단), 지역 차단 화면이면 VPN 국가 문제
  const NET = /URLError|Connection|RemoteDisconnected|timeout|Timeout|SSL|OSError|IncompleteRead/;
  const whys = urls.map(u => (resInfo[u] || {}).why || '');
  const net = whys.filter(w => NET.test(w)).length, geo = whys.filter(w => w === 'geo').length;
  const tip = RES_OK && !c.wait && (net >= 5 || geo) ? Object.assign(document.createElement('div'), { className: 'vpn-tip',
    textContent: net >= 5 && net >= c.yes
      ? `⚠ 사이트 ${net}곳에 연결이 안 돼요. VPN이 켜져 있는지, VPN 앱에서 Termux를 빼 두지 않았는지(분할 터널링) 확인하세요.`
      : `🌐 VPN 위치에서 막힌 사이트 ${geo}곳 (Pornhub 계열 등). VPN 국가를 바꾸면 보일 수 있어요.` }) : null;
  // v26.8: 확인이 다 끝나고 안내할 것도 없으면 이 줄은 접고, 숫자·↻는 미리보기 제목 줄에 붙임 (첫 화면에 카드가 더 보이게)
  const fold = RES_OK && !c.wait && !tip && !!$('pvBox').querySelector('.pv-head');
  resHeadInfo = fold && info.textContent ? `✅${c.yes} ❌${c.no} ?${c.unk}` : '';
  box.replaceChildren(...(fold ? [] : [info, ...(RES_OK ? [btn] : []), ...(tip ? [tip] : [])]));
  schedulePreview();
}
let resHeadInfo = '';
function resRecheck(urls) {
  if (!RES_OK) { alert('이 기능은 Termux 자비스 서버(http://localhost:8765)로 열었을 때만 돼요.\n파일(content://)로 열면 브라우저가 다른 사이트 내용을 읽지 못하게 막아요.\n\njarvis-setup.sh를 한 번 다시 실행한 뒤 홈 화면 "자비스" 위젯으로 열어주세요.'); return; }
  (urls || [...new Set(resTargets())]).forEach(u => { if (resInfo[u] && resInfo[u].st !== 'wait') delete resInfo[u]; });
  for (const h in blockedHosts) delete blockedHosts[h];
  fetch('/brk-reset').catch(() => {}).finally(() => checkResults());   // 서버 10.1~: 쉬는 사이트도 다시 (예전 서버는 404 → 그냥 진행)
}
