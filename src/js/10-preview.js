/* ───────── 🖼 결과 미리보기 ─────────
   서버가 각 사이트 검색 결과에서 뽑아준 영상(썸네일·제목·길이)을 한 화면에 모아 보여줌.
   사이트를 번갈아 섞어서 보여주고, 여러 사이트에 같은 제목이 있으면 하나로 묶음 */
// v19.1: 결과가 들어오는 중(확인 중)엔 0.8초에 한 번만 다시 그림 (예전: 결과 하나 올 때마다 → 검색 두 번에 56번)
//   다 들어오면 0.25초 뒤 마지막으로 한 번 더
function schedulePreview() {
  const busy = Object.values(resInfo).some(x => x.st === 'wait');
  if (busy) { if (pvTimer) return; pvTimer = setTimeout(() => { pvTimer = 0; renderPreview(); }, 800); return; }
  clearTimeout(pvTimer); pvTimer = setTimeout(() => { pvTimer = 0; renderPreview(); }, 250);
}
// v16.0: 🔁 같은 작품 묶기 — 제목이 달라도 같은 품번 + 같은 판(무수정·유출·모자이크 제거·보통)이면 한 카드로
function sameWorkKey(it) {
  const t = (it.orig || '') + ' ' + it.title, code = findCodes(t)[0];
  if (!code) return '';
  const kind = LEAK_TITLE.test(t) ? 'leak' : DECENSOR_TITLE.test(t) ? 'dec' : UNC_TITLE.test(t) ? 'unc' : 'std';
  return 'code:' + String(code).toUpperCase().replace(/[^A-Z0-9]/g, '') + ':' + kind;
}
function pvKey(title) { return title.toLowerCase().replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9fff가-힣]+/g, '').slice(0, 40); }
// 🎬 맛보기 판별: 제목에 trailer/sample 등 · 유료 사이트로 넘기는 링크(/out/) · 5분 미만
const SAMPLE_RE = /\b(?:trailer|preview|teaser|sample|promo|sneak peek)\b|予告|サンプル|맛보기|미리보기|티저/i;
function durSec(d) { if (!d) return -1; return d.split(':').reduce((a, x) => a * 60 + (+x || 0), 0); }
// pvMin: 0 = 끔 · 그 외 = 그 분 미만은 맛보기로 봄 (제목·/out/ 링크 기준은 켜져 있을 때 항상 적용)
// ⏱ 길이 필터를 미리보기에도 적용: 사이트가 길이 필터를 지원하지 않아도, 길이를 아는 카드는 여기서 거름
function durOk(it) {
  const s = durSec(it.dur), d = +curFilter().dur || 0;
  if (s < 0 || !d) return true;                 // 길이 모름 · 필터 없음 → 통과
  return d < 0 ? s <= -d * 60 : s >= d * 60;    // -3·-10: 그 분 이하 / 10·20: 그 분 이상
}
function isSample(it) { const s = durSec(it.dur); return SAMPLE_RE.test(it.title) || it.href.includes('/out/?l=') || (s >= 0 && s < pvMin * 60); }
const STORY_SITES = new Set((SITES.storyLinks || []).map(s => s.name));
// 🇯🇵 일본만 모드: JAV 사이트 + 큰 튜브 사이트를 일본어(또는 japanese+영어)로 검색한 결과만 모아 보기
// (실측: Eporner·XVideos·XNXX는 일본어 검색 시 일본 작품 위주, TNAFlix·YouPorn은 'japanese' 붙이면 일본 작품 위주)
// v9.9 실측(일본 작품 수): XVideos 'japanese+영어' 90 > 일본어만 52 · XNXX 'japanese+일본어' 133 > 64 · Eporner 183 > 182 · Pornhub '일본어+日本' 70 > 20
//   en = japanese + 영어 · jaen = japanese + 일본어 · ja日 = 일본어 + 日本 · ja = 일본어만
const JP_TUBES = [['XVideos', 'en'], ['XNXX', 'jaen'], ['Eporner', 'jaen'], ['Pornhub', 'ja日'], ['TNAFlix', 'en'], ['YouPorn', 'en']];
/* ───────── 🎚 강도 (v10.9) ─────────
   기본 · 🔥 하드 · 💥 극한 — 모든 사이트 검색어 끝에 그 나라 말로 강도 말을 붙임 (품번 검색·소설·연결만 한 곳은 그대로)
   결과가 0이면 서버의 ✂(단어 줄여 다시 찾기)가 알아서 넓혀 줌 */
// v11.5: 여러 개 같이 고르기 — 고른 단계 중 가장 낮은 단계로 먼저 찾고, 나머지 단계는 결과가 있는 사이트만 더 찾아서 합침
let hardSet = new Set(store.get('ms.hardSet', null) || (() => { const o = store.get('ms.hardLv', 0); return o === 3 ? [0, 1, 2] : [o]; })());
const hardBase = () => Math.min(...hardSet);
const hardExtra = () => [...hardSet].filter(l => l !== hardBase()).sort();
function setHardSet(arr) { hardSet = new Set(arr.length ? arr : [0]); store.set('ms.hardSet', [...hardSet]); renderHardBar(); render(); scheduleCheck(); }
const HARD_ADD = { en: ['', 'hardcore', 'rough hardcore extreme'],   // v11.6 실측: 극한에 extreme 붙이면 하드한 제목 +21~35%
  ja: ['', 'ハード', 'ハード 激しい'], zh: ['', '激烈', '重口'] };
// v11.2: 🔀 전체 — 기본 검색을 하고, 결과가 있는 사이트만 하드·극한으로도 한 번 더 찾아서 미리보기에 합침
const HARD_VARS = new Map();   // 기본 검색 주소 → [하드 주소, 극한 주소]
function hardWrap(q, site) { return hardWrapLv(q, site, hardBase()); }
// v15.7: 📱 아마추어 위주 — 검색어에 amateur / 素人 를 붙이고, 미리보기는 아마추어 표시·아마추어 칸 사이트 먼저 · 품번 붙은 JAV 작품은 뒤로
let amaOn = store.get('ms.amaOn', false);
// v17.7: 🇯🇵 일본은 노모만 — 여러 나라가 섞인 결과에서 일본 영상은 무수정·유출·모자이크 제거 표시가 있는 것만 (다른 나라는 그대로)
let jpHid = 0;   // jpUncOnly · JAV_SITE_NAMES 는 03-core.js (주소 만들 때 먼저 필요)
const isJpCard = c => { const t = (c.orig || '') + ' ' + c.title; return COUNTRY_MARK.jp.test(t) || JAV_CODE_TITLE.test(t) || JAV_SITE_NAMES.has(c.site); };
// v24.8: 주소에 깨진 %가 있으면 decodeURIComponent가 오류 → 품번 검색 미리보기가 통째로 비던 것 (FC2 검색에서 발견)
const decHref = h => { try { return decodeURIComponent(h); } catch { return h; } };
const isUncCard = c => { let h = c.href; try { h = decodeURIComponent(h); } catch {} const t = (c.orig || '') + ' ' + c.title + ' ' + h; return UNC_LIKE(t) || LEAK_TITLE.test(t) || tagUnc(c.href); };
const AMA_TITLE = /amateur|homemade|home ?made|self[- ]?shot|selfie|素人|ハメ撮り|個人撮影|个人|自拍|onlyfans|fansly|fc2|real couple|amador|amatoriale|webcam/i;
const JAV_CODE_TITLE = /\b[A-Z]{2,6}-\d{3,5}\b/;
const AMA_SITES = new Set((SITES.amateurLinks || []).map(s => s.name));
function amaWrap(q, site) {
  if (!amaOn || !q || (site && (site.linkOnly || site.lang === 'ko' || STORY_SITES.has(site.name) || AMA_SITES.has(site.name))) || findCodes(q).length) return q;
  if (/[\u3040-\u30ff]/.test(q)) return /素人/.test(q) ? q : q + ' 素人';
  if (/[\u4e00-\u9fff]/.test(q) || HANGUL_RE.test(q)) return q;
  return /\bamateur\b/i.test(q) ? q : q + ' amateur';
}
function hardWrapLv(q, site, lv) {
  if (!lv || !q || (site && (site.linkOnly || site.lang === 'ko' || (typeof STORY_SITES !== 'undefined' && STORY_SITES.has(site.name)))) || findCodes(q).length) return q;
  const lg = /[\u3040-\u30ff]/.test(q) ? 'ja' : /[\u4e00-\u9fff]/.test(q) ? 'zh' : HANGUL_RE.test(q) ? '' : 'en';
  if (!lg) return q;
  const low = q.toLowerCase();
  const add = HARD_ADD[lg][lv].split(' ').filter(w => w && !low.includes(w.toLowerCase()));
  return add.length ? q + ' ' + add.join(' ') : q;
}
function renderHardBar() {
  const all = hardSet.size === 3;
  $('hardBar').setAttribute('role', 'group');
  $('hardBar').replaceChildren(...[[0, '🎚 기본'], [1, '🔥 하드'], [2, '💥 극한'], [3, '🔀 전체']].map(([v, t]) => {
    const on = v === 3 ? all : hardSet.has(v);
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: t, className: (on ? 'on' : '') + (v === 2 ? ' lv2' : '') });
    b.setAttribute('aria-pressed', on);
    b.title = ['검색어 그대로', '검색어에 hardcore · ハード · 激烈을 붙여요', '검색어에 rough hardcore · ハード 激しい · 重口를 붙여요',
      '기본 · 하드 · 극한을 모두 켜요 (한 번 더 누르면 기본만) · 여러 개 켜면 결과를 합쳐서 보여줘요'][v];
    b.addEventListener('click', () => {
      if (v === 3) return setHardSet(all ? [0] : [0, 1, 2]);
      const n = new Set(hardSet);
      if (n.has(v)) { if (n.size === 1) return; n.delete(v); } else n.add(v);   // 하나는 늘 켜져 있게
      setHardSet([...n]);
    });
    return b;
  }));
}
// 미리보기 '🔥 하드한 순': 제목에 하드한 말이 몇 종류 있는지로 정렬
const HARD_RE = /hardcore|rough|brutal|extreme|intense|pound|gangbang|orgy|anal|\bdp\b|double|triple|fist|gap(?:e|ing)|deep ?throat|throat|gag|chok|slap|spank|bdsm|bondage|tied|bukkake|cum ?covered|creampie|squirt|facial|ハード|激しい|イラマ|拘束|緊縛|二穴|三穴|大量|連続|中出し|ぶっかけ|潮吹き|アナル|乱交|重口|激烈|内射|하드|거칠|갱뱅|애널|질싸|부카케/gi;
const hardScore = t => new Set(((t || '').match(HARD_RE) || []).map(x => x.toLowerCase())).size;
function tubeHref(site, q) {
  q = hardWrap(q, site);
  const url = site.search.replace('{base}', baseOf(site)).replace('{q}', encodeURIComponent(q));
  const k = kindOf(site.name);
  const fin = k && filterActive() ? FILTERS[k](url, curFilter()) : url;
  HREF_Q.set(fin, q);
  return fin;
}
// 일본 작품에서 실제로 쓰는 표현 (한국어 장면을 그대로 옮기면 결과가 적은 것들)
const JA_ALT = {
  '정액산책': ['中出し 外出', 'ノーパン 散歩'], '흘리며산책': ['中出し 垂れ流し', '中出し 外出'], '크림파이외출': ['中出し 外出', 'ノーパン 散歩'],
  '길거리정액질질': ['中出し 垂れ流し', '中出し 外出'], '정액질질산책': ['中出し 垂れ流し', '中出し 外出'], '흘리면서걷기': ['中出し 垂れ流し', '中出し 外出'],
  '팬티크림파이': ['中出し パンティ'], '야외크림파이': ['野外 中出し', '露出 中出し'], '스타킹정액': ['パンスト ぶっかけ', 'パンスト 射精'],
  '사정폭발': ['大量射精'], '기구사정': ['電マ イキ', 'バイブ 射精'],
};
// 일본만 결과가 적을 때 자동으로 더 찾을 검색어: 일본식 표현 → 앞 두 단어 → 첫 단어
const UNC_TITLE = /無修正|uncensored|無碼|无码|モザイクなし|モザ無し|無修整/i;
// v14.2: 🤖 AI 모자이크 제거본 표시 — 노모에 포함(표시로 구분) · '모자이크 제거' 단어를 넣으면 이것만
const DECENSOR_TITLE = /decensor|de-censor|モザイク除去|モザイク破壊|モザイク消し|モザ消し|モザイク軽減|薄消し|AI ?(?:去码|去碼|修復|解除|無修正)|去码版|mosaic ?remov|reduc(?:ing|ed) ?mosaic|mosaic ?reduc|uncensored[- ]?edit/i;
// v14.3: 표시를 제목대로 — AI가 적혀 있으면 🤖 · 약하게만 했으면 🌫 · 그 밖 제거판 🧹
const decensorMark = t => !DECENSOR_TITLE.test(t) ? '' : /\bAI\b|AI去|ＡＩ/i.test(t) ? '🤖 AI 제거' : /モザイク軽減|薄消し|reduc(?:ing|ed) ?mosaic|mosaic ?reduc/i.test(t) ? '🌫 모자이크 약함' : '🧹 모자이크 제거';
const UNC_LIKE = t => UNC_TITLE.test(t) || DECENSOR_TITLE.test(t);
const DECENSOR_WORDS = ['모자이크 제거', 'AI 모자이크 제거'];
const wantDecensor = () => DECENSOR_WORDS.some(w => $('keyword').value.includes(w));
const LEAK_TITLE = /流出|\bleak(?:ed|s)?\b|unc(?:ensored)? ?leak/i;   // v11.4: ＋流出 표시
let pvMarkOnly = store.get('ms.pvMarkOnly', false);   // v11.4: 🔓 무수정(流出) 표시 있는 영상만
// v25.1: 🎞 FC2만 — 검색어에 fc2를 붙였을 때 제목·주소에 FC2가 있는 영상만 (보기 모드 · 끄면 그대로 · 거르는 말 아님)
let pvFc2Only = store.get('ms.pvFc2Only', false);
const fc2Kw = () => /(?:^|[^a-z0-9])fc2(?![0-9])/i.test($('keyword').value) && !findCodes($('keyword').value).length;
const isFc2Card = c => /fc2/i.test((c.orig || '') + ' ' + c.title + ' ' + decHref(c.href));
const withUnc = q => q && $('nomo').checked && !q.includes('無修正') ? q + ' 無修正' : q;
const jaOfPart = p => JA_DICT[p.src] || (!HANGUL_RE.test(p.src) ? p.opts[p.sel] : '');
function jpAltQueries() {   // 자동: 조건은 그대로, 표현만 바꿈 (단어를 몰래 빼지 않음)
  const plain = (jaQuery() || '').replace(/\s*無修正/g, '').trim();
  const out = [];
  for (const p of parts) (JA_ALT[p.src] || []).forEach(q => out.push(withUnc(q)));
  if ($('nomo').checked && plain) out.push(plain);       // 노모인데 결과가 적으면 無修正 없이 한 번 (유모가 섞일 수 있음)
  return [...new Set(out)].filter(q => q && q !== withUnc(plain)).slice(0, 3);
}
// 🔎 '조건 하나 빼고 더 찾기' 버튼 · v25.7: 결과에 가장 적게 나온 말부터 뺌 (같으면 뒤에 쓴 말) · 두 단어보다 줄이지 않음 · 모든 지역
function dropPick(n) {
  const kw = $('keyword').value, df = pvDf.key === $('english').value.trim() ? pvDf.m : {};
  const ps = parts.filter(p => (p.opts[p.sel] || '').trim());
  if (ps.length - n < 2) return null;
  const order = ps.map(p => [p, df[p.src] ?? 1e9, kw.indexOf(p.src)]).sort((a, b) => a[1] - b[1] || b[2] - a[2]).map(x => x[0]);
  const drop = new Set(order.slice(0, n));
  return { keep: ps.filter(p => !drop.has(p)), dropped: ps.filter(p => drop.has(p)).map(p => p.src) };
}
function jpDropQuery(n) {
  const r = dropPick(n); if (!r) return null;
  const ks = r.keep.filter(jaOfPart); if (ks.length < 2) return null;
  return { q: withUnc([...new Set(ks.map(jaOfPart).join(' ').split(' '))].join(' ')), dropped: r.dropped };
}
function dropQuery(n) {   // 전체·중화권·동남아용: 영어·일본어 검색어를 같이 만듦
  const r = dropPick(n); if (!r) return null;
  const en = [...new Set(r.keep.map(p => p.opts[p.sel]).join(' ').split(' ').filter(Boolean))].join(' ');
  const jw = r.keep.map(jaOfPart).filter(Boolean), ja = jw.length ? [...new Set(jw.join(' ').split(' '))].join(' ') : null;
  return { en, ja, dropped: r.dropped };
}
let pvDrop = { key: '', qs: [] };   // 넓혀 찾은 검색어 [{en, ja}] (검색어마다 새로)
let pvDf = { key: '', m: {} };      // 말마다 결과 제목에 나온 수 (빼는 말 고르기용)
function dropSources() {   // [표시 이름, 사이트 이름, 검색 주소, true=넓혀 찾음]
  const query = $('english').value.trim();
  if (pvJp || pvDrop.key !== query || !pvDrop.qs.length) return [];
  const nomo = $('nomo').checked, out = [];
  for (const q of pvDrop.qs) {
    if (pvCn) cnSources(q.en, q.ja).forEach(x => out.push([...x, true]));
    else if (pvSea) seaSources(q.en, q.ja).forEach(x => out.push([...x, true]));
    else ALL_SITES.filter(s => s.search && !isHidden(s) && !PAID.has(s.name) && !SILENT.has(s.name) && !zhDupSkip(s) && !isBroken(s) && !(pvNoStory && STORY_SITES.has(s.name)))
      .map((s, i) => [s, siteQuality(s.name), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).slice(0, 12)   // 잘 나오던 12곳만 (데이터 절약)
      .forEach(([s]) => out.push([s.name, s.name, siteHref(s, q.en, q.ja, nomo), true]));
  }
  return out;
}
let pvJpDrop = 0;
// 🇨🇳 중화권만: 중화권 섹션 사이트를 중국어로. 큰 튜브(XVideos·XNXX·Eporner 中文)는 중국어 아닌 영상이 섞여서 제목으로 거름(라벨 끝 🇨🇳)
const CN_TUBES = new Set(['XVideos 中文', 'XNXX 中文', 'Eporner 中文', 'XHamster 中文']);
function cnSources(query = $('english').value.trim(), ja = jaQuery()) {   // [표시 이름, 사이트 이름, 검색 주소]
  const nomo = $('nomo').checked;
  if (!query) return [];
  return (SITES.cnLinks || []).filter(s => s.search && !isHidden(s) && s.name !== 'Jable 中文').map(s => [CN_TUBES.has(s.name) ? s.name + ' 🇨🇳' : s.name, s.name, siteHref(s, query, ja, nomo)]);
}
// 🌏 동남아만: 나라를 고르면 그 나라 칸만
function seaSources(query = $('english').value.trim(), ja = jaQuery()) {
  const nomo = $('nomo').checked;
  if (!query) return [];
  return (SITES[MREG[pvSeaR].sec] || []).filter(s => !isHidden(s) && (pvSeaC === 'all' || seaCountry(s.name) === pvSeaC)).map(s => [s.name, s.name, siteHref(s, query, ja, nomo)]);
}
const regionOn = () => pvJp || pvCn || pvSea;
const regionSources = () => pvJp ? jpSources() : pvCn ? [...cnSources(), ...dropSources()] : pvSea ? [...seaSources(), ...dropSources()] : [];
function jpSources() {   // [표시 이름, 사이트 이름, 검색 주소]
  const query = $('english').value.trim(), ja = jaQuery(), nomo = $('nomo').checked;
  if (!query) return [];
  const out = (SITES.javLinks || []).filter(s => s.search && !s.noCheck && !isHidden(s) && !PAID.has(s.name)).map(s => [s.name, s.name, siteHref(s, query, ja, nomo)]);
  const jaPlain = (ja || '').replace(/\s*無修正/g, '').trim();
  for (const [name, mode] of JP_TUBES) {
    const s = ALL_SITES.find(x => x.name === name);
    if (!s || isHidden(s)) continue;
    const jaMode = mode !== 'en';
    const jaWrap = j => !j ? '' : mode === 'jaen' ? 'japanese ' + j : mode === 'ja日' ? (/日本/.test(j) ? j : j + ' 日本') : j;
    const q = jaMode ? (jaPlain ? jaWrap(withUnc(jaPlain)) : '') : (/\bjapanese\b/i.test(query) ? query : 'japanese ' + query);   // 노모면 일본어 검색에도 無修正
    if (q) out.push([name + ' 🇯🇵', name, tubeHref(s, q)]);
    // 결과가 적어서 넓혀 찾는 중이면, 일본어로 검색하는 사이트에 대체 검색어도 추가 (4번째 칸 true = 넓혀 찾은 결과 → 뒤에 붙임)
    if (jaMode && pvJpAltKey === query) for (const aq of pvJpAlt) out.push([name + ' 🇯🇵', name, tubeHref(s, jaWrap(aq)), true]);
  }
  return out;
}
// ── 🔄 다음 페이지 불러오기 ── (실측: 2페이지가 새 영상을 돌려주는 18곳만)
const srcItems = u => { const i = resInfo[u] || {}; return (i.items || []).concat(i.more || [], ...(HARD_VARS.get(u) || []).map(v => (resInfo[v] || {}).items || [])); };
const setQ = (u, k, v) => { const x = new URL(u); x.searchParams.set(k, v); return x.toString(); };
const addPath = (u, seg) => { const x = new URL(u); x.pathname = x.pathname.replace(/\/?$/, '/') + seg; return x.toString(); };
const PAGE_RULES = {
  Pornhub: (u, n) => setQ(u, 'page', n), XVideos: (u, n) => setQ(u, 'p', n - 1), XNXX: (u, n) => addPath(u, String(n - 1)),
  XHamster: (u, n) => setQ(u, 'page', n), Eporner: (u, n) => addPath(u, n + '/'), TNAFlix: (u, n) => setQ(u, 'page', n),
  YouJizz: (u, n) => u.replace(/-\d+\.html/, `-${n}.html`), DrTuber: (u, n) => addPath(u, String(n)), PornTrex: (u, n) => addPath(u, n + '/'),
  HQPorner: (u, n) => setQ(u, 'p', n), JavGuru: (u, n) => u.replace(/\/\?s=/, `/page/${n}/?s=`), Javmost: (u, n) => addPath(u, `page/${n}/`),
  PornOne: (u, n) => setQ(u, 'page', n), '4tube': (u, n) => setQ(u, 'p', n), NudeVista: (u, n) => setQ(u, 'start', (n - 1) * 25),
  TubeOrigin: (u, n) => setQ(u, 'page', n), SxyPrn: (u, n) => setQ(u, 'page', (n - 1) * 30),
};
// v10.6: 이번 대화에서 넣은 사이트들 2쪽 규칙 (실측: 2쪽이 새 영상을 5개 이상 돌려준 방식만)
{
  const qpage = (u, n) => setQ(u, 'page', n), qfrom = (u, n) => setQ(u, 'from', n), fromV = (u, n) => setQ(u, 'from_videos', n);
  const wp = (u, n) => addPath(u, `page/${n}/`);
  const wpSearch = (u, n) => { const x = new URL(u); return `${x.origin}/search/${encodeURIComponent(x.searchParams.get('s') || '')}/page/${n}/`; };   // ?s= → /search/말/page/2/
  for (const k of ['YouPorn', 'RedTube', 'TKTube', 'Javtiful', 'JavTrailers', 'nJAV', 'AV01', '123AV', 'TaiAV', 'Tube8', 'Thumbzilla', 'HotMovs', 'TXXX', 'HClips', 'Upornia', 'VJAV', 'PornDroids']) PAGE_RULES[k] = qpage;
  for (const k of ['JavGiga', 'JavGG', 'Roshy', 'WatchFree', 'JavXXX', 'TwistedAsian', 'Pornuj', 'XGroovy', 'KoreanPornMovie']) PAGE_RULES[k] = wp;
  for (const k of ['CNNAmador', 'ZBPorn', 'SexVid']) PAGE_RULES[k] = qfrom;
  for (const k of ['XAsiat', 'Yaeby', 'FPO', 'Amaporn', 'SoloPornoItaliani', 'Segavideo', 'ItPornIt']) PAGE_RULES[k] = fromV;
  for (const k of ['BestJavPorn', 'JavHDPorn', 'JavDock']) PAGE_RULES[k] = wpSearch;
  PAGE_RULES.Nuvid = (u, n) => u.replace(/\/?$/, '') + '/' + n;   // v21.9: /search/videos/말/2
  PAGE_RULES.AnyPorn = fromV;
  PAGE_RULES.AnySex = (u, n) => { const x = new URL(u); x.pathname = x.pathname.replace(/\/?$/, '/') + n + '/'; return x.toString(); };   // /search/2/?q=
  PAGE_RULES.XXXBunker = (u, n) => u.replace(/\/?$/, '') + '/page-' + n;
  PAGE_RULES.LuxureTV = (u, n) => { const x = new URL(u); const q = (x.searchParams.get('q') || '').trim().toLowerCase().split(/\s+/).map(encodeURIComponent).join('-'); return `${x.origin}/searchgate/videos/${q}/page${n}.html`; };
}
// v10.5: 'XVideos 🇷🇺'·'XNXX 中文'처럼 이름 뒤에 붙은 말은 떼고 같은 사이트 규칙을 씀 (전에는 나라별 칸에서 더 보기·필터가 안 됐음)
const baseName = n => n.split(' ')[0];
function pageRule(n) { return PAGE_RULES[n] || PAGE_RULES[baseName(n)]; }
function pageSources() {   // [사이트 이름, 1페이지 주소] — 지금 보는 모드 기준, 결과가 있던 곳만
  const query = $('english').value.trim(), ja = jaQuery(), nomo = $('nomo').checked;
  const list = cmdOnly ? [[cmdOnly.name, siteHref(cmdOnly, query, ja, nomo)]] : regionOn() && !koOnly() ? regionSources().map(x => [x[1], x[2]])
    : ALL_SITES.filter(s => s.search && !isHidden(s) && !PAID.has(s.name) && !SILENT.has(s.name) && !zhDupSkip(s) && !isBroken(s) && !(pvNoStory && STORY_SITES.has(s.name)) && (query || koSearchable(s))).map(s => [s.name, siteHref(s, query, ja, nomo)]);
  return list.filter(([n, u]) => pageRule(n) && (resInfo[u] || {}).st === 'yes');
}
async function loadMorePages() {
  if (pvLoading || !RES_OK) return;
  const srcs = pageSources();
  if (!srcs.length) return;
  pvLoading = true; pvPage++;
  const run = resRun, page = pvPage;
  pvLimit += 48;                                   // 불러온 걸 한꺼번에 다 그리지 않음 (나머지는 '더 보기')
  pvSig = ''; renderPreview();
  let i = 0;
  const worker = async () => {
    while (i < srcs.length && run === resRun) {
      const [n, u] = srcs[i++];
      let pu; try { pu = pageRule(n)((resInfo[u] || {}).alt || u, page); } catch { continue; }   // ✂ 줄여 찾은 곳은 그 검색으로 다음 쪽
      try {
        const r = await fetch('/check?u=' + encodeURIComponent(pu)).then(x => x.json());
        const info = resInfo[u]; if (!info || run !== resRun) continue;
        const have = new Set(srcItems(u).map(x => x.href));
        info.more = (info.more || []).concat((r.items || []).filter(x => !have.has(x.href)));
        info.hid = (info.hid || 0) + (r.hid || 0);
      } catch {}
      schedulePreview();
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  pvLoading = false; pvSig = ''; renderPreview();
}

// ── 👩 결과 속 배우 ── 미리보기 제목에 나온 배우 이름(사전 70명)을 모아 칩으로
let ACT_RE = null;
function actressHits(cards) {
  if (!ACT_RE) ACT_RE = [...ACTRESSES_JP, ...ACTRESSES_WEST].map(a => [a[0], actRe(a), a[2]]);   // v23.4: 별명·뒤집은 이름·중국어 표기도
  const kw = $('keyword').value.replace(/\s/g, '');
  const hit = [];
  for (const [ko, re, jp] of ACT_RE) {
    if (kw.includes(ko.replace(/\s/g, ''))) continue;
    const n = cards.reduce((a, c) => a + (re.test(c.title) || (jp && c.title.includes(jp)) ? 1 : 0), 0);
    if (n) hit.push([ko, n]);
  }
  return hit.sort((a, b) => b[1] - a[1]).slice(0, 8);
}

// v30.4: 사용자 결정 — Noodle 🇰🇷(noFilm)에만 한국 성인영화(가리고 연기하는 영화) 거름 · 실측 169개 중 26개 모두 영화였음
const FILM_RE = /korean erotic|erotic (?:film|movie|drama)|\bkorea(?:n)? (?:hot )?movies?\b|full movie|\((?:19|20)\d\d\)|,\s*(?:19|20)\d\d\b|sex scenes?\b|bed scenes?|celebrity sex|\brate r\b/i;
let _jpAct = null;   // v28.5: 일본 배우 이름 (한 번만 만듦)
function previewData() {
  const query = $('english').value.trim(), ja = jaQuery(), nomo = $('nomo').checked;
  let hidden = 0, notJp = 0;
  const hidBy = { sample: 0, dur: 0, mark: 0, fc2: 0, minus: 0, film: 0 };   // v25.2: 숨김 이유별 개수
  const mre = minusRe();   // v25.5: ➖ 빼고 찾기
  const keep = it => { const s = pvMin > 0 && isSample(it), d = !s && !durOk(it), m = !s && !d && !!mre && mre.test((it.orig || '') + ' ' + it.title); if (s) hidBy.sample++; if (d) hidBy.dur++; if (m) hidBy.minus++; if (s || d || m) hidden++; return !(s || d || m); };
  // 🇯🇵 일본만: 큰 튜브 사이트(XVideos 🇯🇵 등)는 일본어로 검색해도 일본과 무관한 영상이 섞임 → 제목이 일본 작품으로 보이는 것만
  // (일본어 글자·japan·JAV·품번 모양·'일본' — XVideos는 제목을 한국어로 번역해서 보여주기도 함)
  const JP_TITLE = /[\u3040-\u30ff\u4e00-\u9fff]|japan|\bjav\b|日本|일본|\b[A-Z]{2,5}-\d{3,5}\b/i;
  // v28.5: 일본 표시 넓힘 (실측 '질싸' 🇯🇵에서 빠진 52개 중 20여 개가 진짜 일본 작품이었음)
  //   띄어 쓴 품번(CAW 590·DASD 734) · 사전 일본 배우 이름 · 일본식 로마자 이름 두 단어(Hitomi Enjoji·Yumi Kazama) · JAV 표시(모자이크 제거·Sub Indo 등)
  const JP_CODE_SP = /\b[A-Z]{2,6} ?\d{3,5}\b/, JP_MARK2 = /mosaic|decensored|uncensored jav|eng ?subs?\b|english sub|sub indo|chikan|\bnhdta|\bsone\b/i;
  const JP_ROMA = /^(?:(?:[kgsztdnhbpmr]y?|sh|ch|ts|[jfwy])?[aiueo]{1,2}|n)+$/i;
  const JP_ROMA_NOT = /^(?:asian|indian|desi|babes?|teens?|petite|mature|home|time|takes?|makes?|same|games?|names?|tube|mama|papa|mommy|dame|tease|wifey?|rides?|hides?|side|bones?|done|gone|none|note|nudes?|cute|cutie|taboo|bikini|amateur|nine|five|demo|meme|sumo|tokyo|osaka|kinky|hotwife|monster|sheer)$/i;   // 영어인데 일본 이름처럼 생긴 말
  const jpName = t => { const w = (t.match(/\b[A-Z][a-z]{3,}\b/g) || []).filter(x => !JP_ROMA_NOT.test(x)); for (let i = 0; i + 1 < w.length; i++) if (JP_ROMA.test(w[i]) && JP_ROMA.test(w[i + 1]) && t.includes(w[i] + ' ' + w[i + 1])) return true; return false; };
  const JP_ACT = _jpAct || (_jpAct = ACTRESSES_JP.map(actRe));
  const jpTitle = t => JP_TITLE.test(t) || JP_CODE_SP.test(t) || JP_MARK2.test(t) || jpName(t) || JP_ACT.some(re => re.test(t));
  // v10.6: 🇯🇵·🇨🇳도 동유럽처럼 — 다른 나라 표시가 있는 제목만 뺌 (나라 표시 없는 제목은 남김 · 전에는 다 빼서 일본 50~65개, 중화권 45~86개씩 빠졌음)
  const otherMark = (t, self) => Object.entries(COUNTRY_MARK).some(([k, re]) => k !== self && re.test(t));
  // v28.4: 큰 사이트 🇯🇵 칸은 일본 표시 있는 것만
  const jpOk = (label, it) => { const t = it.orig || it.title; if (!label.endsWith('🇯🇵') || NATIVE.has(label) || jpTitle(t)) return true; notJp++; return false; };   // orig: 번역 전 원래 제목
  const CN_TITLE = it => { const t = it.orig || it.title; return /国产|國產|麻豆|chinese|china|taiwan|台湾|台灣|hong ?kong|香港/i.test(t) || (/[\u4e00-\u9fff]/.test(t) && !/[\u3040-\u30ff]/.test(t)); };
  // v28.4: 큰 사이트 🇨🇳 칸은 중화권 표시 있는 것만
  const cnOk = (label, it) => { const t = it.orig || it.title; if (!label.endsWith('🇨🇳') || NATIVE.has(label) || CN_TITLE(it)) return true; notJp++; return false; };   // 일본 작품(가나·japan·jav)은 COUNTRY_MARK.jp 로 빠짐
  // 동남아: 그 나라 표시가 있으면 남김. 필리핀은 글자로 구분이 안 돼서 '동남아 전체'일 때는 표시 없어도 남김
  // v10.5: 그 나라 표시가 있으면 남기고, 다른 나라 표시(japanese·latina·russian 등)가 있으면 뺌. 아무 표시도 없으면 남김
  //        (나라 이름을 붙여 검색한 결과라 표시 없는 제목은 대부분 그 나라 작품 — 전에는 이걸 다 빼서 결과가 적었음)
  // v28.3: 🇰🇷 한국은 '한국 표시'(korean·한글·kbj 등)가 있는 제목만 — 표시 없는 제목은 실측 대부분 외국 영상이었음 (Pornhub 🇰🇷 31개 중 한국 0)
  //   한국 영화 전용 KoreanPornMovie만 표시 없어도 남김 · Eporner 한글도 검색어에 따라 외국 영상이 섞여서 표시 확인
  // v28.4: 모든 나라 — 큰 사이트의 나라 칸(XVideos 🇷🇺·Pornhub 🇲🇽 등 나라 말을 붙여 찾는 곳)은 그 나라 표시가 있는 제목만
  //   실측('질싸'): 표시 없는 제목이 동유럽 243/450 · 동남아 212/510 · 라틴 103/318 — 대부분 외국 영상이었음
  //   그 나라 전용 사이트(Pornuj·CNNAmador·TukTukPatrol 등 · 이름에 국기 없거나 native)는 그대로 · 지역 전체를 볼 땐 같은 지역 나라 표시도 인정
  const REG_EXTRA = { lat: /latin[ao]s?\b|latinas?\b/i, ee: /\beuro(?:pean)?\b|slav/i };
  const seaOk = (label, it) => { const c = seaCountry(label), R = MREG[pvSeaR], t = it.orig || it.title;
    if (!c || !R.countries[c] || (NATIVE.has(label) && label !== 'Eporner 한글 🇰🇷')) return true;
    if (R.countries[c][2].test(t) || nameHit(t)) return true;   // v30.9: 친 닉네임이 제목에 있으면 남김 (사용자 승인)
    if (pvSeaC === 'all' && (Object.values(R.countries).some(x => x[2].test(t)) || (REG_EXTRA[pvSeaR] && REG_EXTRA[pvSeaR].test(t)))) return true;
    notJp++; return false; };
  const lists = cmdOnly && (query || koOnly())   // v31.5: 'nuvid만' → 그 사이트 결과만 (지역·숨김·깨짐 상관없이)
    ? [[cmdOnly, srcItems(siteHref(cmdOnly, query, ja, nomo)).filter(keep)]].filter(x => x[1].length)
    : trendActive()
    ? trendSrc.map(([label, name, u]) => [{ name, label }, srcItems(u).filter(keep).filter(it => pvSea ? seaOk(name, it) : pvCn ? cnOk(name, it) : pvJp ? jpOk(name, it) : true)]).filter(x => x[1].length)   // v28.4: 🔥 지금 뜨는도 나라 표시 확인
    : regionOn() && !koOnly()
    ? regionSources().map(([label, name, u, alt]) => [{ name, label, alt }, srcItems(u).filter(keep).filter(it => pvSea ? seaOk(label, it) : pvCn ? cnOk(label, it) : jpOk(label, it))]).filter(x => x[1].length)
    : ALL_SITES.filter(s => s.search && !isHidden(s) && !PAID.has(s.name) && !SILENT.has(s.name) && !zhDupSkip(s) && !isBroken(s) && !(pvNoStory && STORY_SITES.has(s.name)) && (query || koOnlySite(s)))
      .map(s => [s, srcItems(siteHref(s, query, ja, nomo)).filter(keep).filter(it => !(s.noFilm && FILM_RE.test(it.orig || it.title)) || (hidBy.film++, hidden++, false))])
      .filter(x => x[1].length)
      .map((x, i) => [x, siteQuality(x[0].name) + siteWatchW(x[0].name), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(x => x[0])
      .concat(dropSources().map(([label, name, u]) => [{ name, label, alt: true }, srcItems(u).filter(keep)]).filter(x => x[1].length));   // v25.2: 잘 나오던 사이트부터 번갈아 · v25.7: 넓혀 찾은 결과는 뒤에
  const cards = [], byKey = new Map();
  const codeQ = findCodes($('keyword').value).length > 0;   // 품번 검색일 땐 품번으로 묶지 않음 (사이트마다 판이 달라서 골라 봐야 함)
  for (const group of [lists.filter(x => !x[0].alt), lists.filter(x => x[0].alt)]) {   // 원래 검색 결과 먼저, 넓혀 찾은 결과는 뒤에
  const max = Math.max(0, ...group.map(x => x[1].length));
  for (let i = 0; i < max; i++) for (const [s, items] of group) {      // 사이트를 번갈아 (한 사이트가 도배하지 않게)
    const it = items[i];
    if (!it) continue;
    const k = (!codeQ && sameWorkKey(it)) || pvKey(it.title);
    const lab = s.label || s.name;
    if (k && byKey.has(k)) { const c = byKey.get(k); if (!c.pv && it.pv) c.pv = it.pv; if (!c.thumb && it.thumb) c.thumb = it.thumb; if (!c.sites.includes(lab)) { c.sites.push(lab); c.alts.push({ lab, href: it.href }); } continue; }
    const c = { ...it, site: s.name, label: lab, sites: [lab], alts: [] };
    if (k) byKey.set(k, c);
    cards.push(c);
  }
  }
  if (thumbSame.size && !codeQ) {   // v25.8: 🖼 길이·썸네일이 같은 카드 묶기 (thumbDedup이 찾아 둠)
    const byH = new Map(cards.map(c => [c.href, c])), gone = new Set();
    for (const c of cards) { const r = sameRoot(c.href), p = r !== c.href && byH.get(r);
      if (!p || gone.has(p) || gone.has(c)) continue;
      for (const x of [{ lab: c.label, href: c.href }, ...(c.alts || [])]) if (!p.sites.includes(x.lab) && x.href !== p.href) { p.sites.push(x.lab); p.alts.push(x); }
      if (!p.pv && c.pv) p.pv = c.pv;
      gone.add(c); }
    if (gone.size) { const k = cards.filter(c => !gone.has(c)); cards.length = 0; cards.push(...k); }
  }
  // v11.4 순서: ① 노모·流出 표시 (필터라서 가장 먼저) → ② 그 안에서 검색 주제(지하철·사무실 등)가 제목에 있는 것 → ③ 나머지
  const leak = $('leakOn').checked, core = coreTerms();
  const miss = c => { const t = (c.orig || '') + ' ' + c.title; return (nomo && !UNC_LIKE(t) ? 1 : 0) + (leak && !LEAK_TITLE.test(t) ? 1 : 0); };
  const low = c => ((c.orig || '') + ' ' + c.title).toLowerCase();
  const off = c => { const t = low(c); return core.length && !core.some(w => t.includes(w)) ? 1 : 0; };
  // v25.1: 같은 순위 안에서는 움직이는 미리보기가 있는 카드 먼저 (실측: 카드의 약 28%가 미리보기 없음 · 사이트 번갈아 섞기는 그대로)
  const noPv = c => (c.pv || javFill(c).pv) ? 0 : 1;   // 품번 작품은 javFill이 미리보기를 채움
  // v25.5: 🏅 같은 영상이 여러 사이트에 있으면 먼저 (SearXNG 점수 방식 · 인기 있고 풀버전일 가능성이 큼) — 같은 순위 안에서만 · 3곳 이상은 같게
  const multi = c => -Math.min(3, c.sites.length);
  const cov = coverageOf(cards, low);   // v25.7: 🎯 검색어를 많이 맞힌 영상 먼저 (BM25 방식 · 드문 말일수록 무겁게)
  const wb = watchBoostOf();            // v25.7: 👁 오래 본 영상의 말이 든 카드를 같은 순위 안에서 조금 앞으로
  if (core.length || nomo || leak) {
    let ranked = cards.map((c, i) => [c, miss(c) * 2 + off(c), i, noPv(c), multi(c), cov(c), wb(c)]).sort((x, y) => x[1] - y[1] || x[5] - y[5] || x[4] - y[4] || x[3] - y[3] || x[6] - y[6] || x[2] - y[2]).map(x => x[0]);
    if (pvMarkOnly && (nomo || leak)) { const before = ranked.length; ranked = ranked.filter(c => !miss(c)); hidden += before - ranked.length; hidBy.mark += before - ranked.length; }   // 🔓 표시 있는 것만
    cards.length = 0; cards.push(...ranked);
  } else if (!codeQ) { const r = cards.map((c, i) => [c, noPv(c), i, multi(c), wb(c)]).sort((x, y) => x[3] - y[3] || x[1] - y[1] || x[4] - y[4] || x[2] - y[2]).map(x => x[0]); cards.length = 0; cards.push(...r); }
  if (pvFc2Only && fc2Kw()) { const keepC = cards.filter(isFc2Card); hidden += cards.length - keepC.length; hidBy.fc2 += cards.length - keepC.length; cards.length = 0; cards.push(...keepC); }
  if (trendActive()) { const a = cards.filter(c => !seenMap[c.href]), b = cards.filter(c => seenMap[c.href]); cards.length = 0; cards.push(...a, ...b); }   // 🔥 본 영상은 뒤로
  if (amaOn && !findCodes($('keyword').value).length) {   // v15.7: 📱 아마추어 먼저 · 품번 JAV 작품은 뒤로
    const sc = c => { const t = (c.orig || '') + ' ' + c.title; return AMA_TITLE.test(t) || AMA_SITES.has(c.site) ? 0 : JAV_CODE_TITLE.test(t) ? 2 : 1; };
    const r = cards.map((c, i) => [c, sc(c), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0]); cards.length = 0; cards.push(...r);
  }
  jpHid = 0;
  if (jpUncOnly && !findCodes($('keyword').value).length) {   // 품번 검색은 원래 노모·流出 규칙이 따로 있음
    const keepC = cards.filter(c => !isJpCard(c) || isUncCard(c)); jpHid = cards.length - keepC.length;
    cards.length = 0; cards.push(...keepC);
  }
  { const a = cards.filter(c => pvRate[c.href] !== -1), b = cards.filter(c => pvRate[c.href] === -1); if (b.length) { cards.length = 0; cards.push(...a, ...b); } }   // v25.8: 👎 누른 영상은 뒤로
  if (Object.keys(badSites).length) { const a = cards.filter(c => !isBadSite(c.label || c.site)), b = cards.filter(c => isBadSite(c.label || c.site)); if (b.length) { cards.length = 0; cards.push(...a, ...b); } }   // v12.0: 바로 닫았던 사이트는 뒤로
  // v12.6: 품번 검색이면 제목·주소에 그 품번이 정확히 있는 영상만 (사이트들이 숫자만 같은 다른 작품을 섞어서 보여줌: BTBR-002 → ANKK-002·DIDZ-002 …)
  let codeMiss = 0;
  codeTrailers = []; codeCensored = 0;
  { const kwNow = $('keyword').value.trim(); if (kwNow !== pvShowKw) { pvShowKw = kwNow; pvShowCensored = false; pvShowCodeMiss = false; } }   // v14.5: '보기'는 그 검색에서만
  if (!trendActive() && !pvShowCodeMiss) {
    const res = findCodes($('keyword').value).map(codeRe).filter(Boolean);
    if (res.length) {
      const keepC = cards.filter(c => res.some(r => r.test((c.orig || '') + ' ' + c.title + ' ' + decHref(c.href))));
      codeMiss = cards.length - keepC.length;
      // v12.8: 예고편만 있는 사이트(JavTrailers)는 '나왔다'로 안 침 → 그것뿐이면 '아직 없음' + 예고편 따로
      const real = keepC.filter(c => !TRAILER_SITES.has(c.site));
      codeTrailers = real.length ? [] : keepC;
      cards.length = 0; cards.push(...real);
      if (!real.length && keepC.length && !codeMiss) codeMiss = keepC.length;
      // v14.1: 품번 검색에서 노모·流出은 '거르기' — 표시 없는 모자이크판은 숨기고 개수만 (보기 버튼으로 펼침)
      const nomoOn = $('nomo').checked, leakOn = $('leakOn').checked;
      const codesNow = findCodes($('keyword').value);
      const censoredWork = codesNow.length && codesNow.every(c => classifyCode(c, $('keyword').value).unc === false);   // v14.5: 원래 모자이크 작품일 때만 거름
      if ((nomoOn || leakOn) && real.length && !pvShowCensored && censoredWork) {
        const ok = real.filter(c => { const t = (c.orig || '') + ' ' + c.title + ' ' + decHref(c.href); return (nomoOn && (UNC_LIKE(t) || tagUnc(c.href))) || (leakOn && LEAK_TITLE.test(t)); });
        queueTags(real.filter(c => !ok.includes(c)).map(c => c.href));   // 제목에 표시가 없으면 태그 확인 → 무수정이면 다시 보임
        codeCensored = real.length - ok.length; codeTagWait = real.some(c => !ok.includes(c) && tagWait.has(c.href));
        // v14.4: 노모만 → 정식 무수정 → 유출 → 모자이크 제거판 / 노모+流出 → 유출 먼저 (전에는 둘이 똑같았음)
        const tx = c => (c.orig || '') + ' ' + c.title + ' ' + decHref(c.href);
        const rank = c => { const t = tx(c), lk = LEAK_TITLE.test(t), dc = DECENSOR_TITLE.test(t); return nomoOn && leakOn ? (lk ? 0 : dc ? 2 : 1) : (dc ? 2 : lk ? 1 : 0); };
        ok.sort((x, y) => rank(x) - rank(y));
        cards.length = 0; cards.push(...ok);
      }
      // v22.4: MissAV는 Cloudflare라 서버가 목록을 못 읽음 → MissAV 미리보기 서버(표지)로 그 품번이 있는지 확인해서 카드 (v22.5: 무수정 유출판·영어 자막판까지)
      { const add = [...codesNow.flatMap(fc2Cards), ...codesNow.flatMap(missavCards)].filter(m => !cards.some(c => c.href === m.href));   // v24.7: FC2 공식 샘플 카드
        if (add.length) { cards.unshift(...add); codeMiss = Math.max(0, codeMiss - add.length); } }
    }
  }
  if (!trendActive() && wantDecensor() && !pvShowCensored) {   // v14.2: '모자이크 제거' → AI 제거본만
    const ok = cards.filter(c => DECENSOR_TITLE.test((c.orig || '') + ' ' + c.title + ' ' + decHref(c.href)));
    decensorHid = cards.length - ok.length; hidden += decensorHid;
    cards.length = 0; cards.push(...ok);
  } else decensorHid = 0;
  return { cards, nSites: lists.length, hidden, hidBy, notJp, codeMiss };
}
// 품번 → 정확히 그 품번만 맞는 정규식 (앞 0은 있어도 없어도: SSIS-123 = SSIS123 = ssis_123 · 다른 글자가 앞에 붙은 건 안 됨: ANKK-002 ≠ NKK-002)
function codeRe(code) {
  const m = String(code).match(/^(.*?)[-_ ]?(\d+)$/);
  if (!m || !m[1]) return null;
  const pre = m[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[-_ ]+/g, '[-_ ]?');
  return new RegExp('(?<![a-z])' + pre + '[-_ ]?0*' + String(+m[2]) + '(?!\\d)', 'i');
}
// 검색 주제 말: 고른 단어들의 영어·일본어·중국어 (sex·uncensored·hardcore처럼 어디에나 붙는 말은 빼고)
const GENERIC_TERMS = new Set(['sex', 'fuck', 'fucking', 'fucked', 'porn', 'video', 'girl', 'woman', 'guy', 'man', 'uncensored', 'hardcore', 'rough', 'hard', 'japanese', 'korean', 'chinese', 'amateur',
  'セックス', 'ハード', '激しい', '無修正', '流出', '做爱', '激烈', '重口', '国产', 'public']);
let _coreKey = '', _core = [];
// v25.8: 🖼 같은 영상 묶기 — 화면에 뜬 카드 중 길이가 ±3초 안으로 겹치는 것만 썸네일 지문(dHash 64칸)을 비교 (데이터 절약)
const thumbSame = new Map(), _tHash = new Map();   // 주소 → 묶을 카드 주소 · 썸네일 → 지문('0'/'1' 64자, 못 받으면 '')
const sameRoot = h => { for (let i = 0; i < 10 && thumbSame.has(h); i++) h = thumbSame.get(h); return h; };
let _tdRun = false;
async function thumbHash(u) {
  if (_tHash.has(u)) return _tHash.get(u);
  let h = '';
  try { const b = await (await fetch('/img?u=' + encodeURIComponent(u))).blob(); const bm = await createImageBitmap(b);
    const cv = document.createElement('canvas'); cv.width = 9; cv.height = 8; const x = cv.getContext('2d', { willReadFrequently: true });
    x.drawImage(bm, 0, 0, 9, 8); bm.close && bm.close(); const d = x.getImageData(0, 0, 9, 8).data, g = i => d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
    for (let r = 0; r < 8; r++) for (let q = 0; q < 8; q++) h += g(r * 9 + q) > g(r * 9 + q + 1) ? '1' : '0';
    if (/^(0+|1+)$/.test(h)) h = '';   // 빈 그림
  } catch { h = ''; }
  if (_tHash.size > 2000) _tHash.clear();
  _tHash.set(u, h); return h;
}
const hamming = (a, b) => { let n = 0; for (let i = 0; i < 64; i++) if (a[i] !== b[i]) n++; return n; };
async function thumbDedup(shown) {
  if (!RES_OK || _tdRun || findCodes($('keyword').value).length) return;
  const cs = shown.filter(c => c.thumb && durSec(c.dur) > 30 && !TRAILER_SITES.has(c.site));
  const pairs = [];
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++)
    if (Math.abs(durSec(cs[i].dur) - durSec(cs[j].dur)) <= 3 && cs[i].thumb !== cs[j].thumb && sameRoot(cs[i].href) !== sameRoot(cs[j].href)) pairs.push([cs[i], cs[j]]);
  const need = [...new Set(pairs.flatMap(p => [p[0].thumb, p[1].thumb]))].filter(u => !_tHash.has(u)).slice(0, 16);
  if (!pairs.length) return;
  _tdRun = true; let n = 0;
  try {
    for (const u of need) await thumbHash(u);
    for (const [a, b] of pairs) { const ha = _tHash.get(a.thumb), hb = _tHash.get(b.thumb);
      if (ha && hb && hamming(ha, hb) <= 6 && sameRoot(a.href) !== sameRoot(b.href)) { thumbSame.set(sameRoot(b.href), sameRoot(a.href)); n++; } }
    if (thumbSame.size > 1000) thumbSame.clear();
  } finally { _tdRun = false; }
  if (n) { pvSig = ''; schedulePreview(); }
}
// v25.7: 🎯 말(검색 칸)마다 찾을 표현 — 영어·일본어·중국어 (흔한 말은 뺌)
function partTerms() {
  const key = parts.map(p => p.src + p.sel).join('|');
  if (key === _ptKey) return _pt;
  _pt = parts.map(p => { const out = new Set(); for (const ph of [p.opts[p.sel], JA_DICT[p.src], ZH_DICT[p.src]]) for (const w of (ph || '').toLowerCase().split(/\s+/)) if (w.length >= 2 && !GENERIC_TERMS.has(w)) out.add(w); return [p.src, [...out]]; }).filter(x => x[1].length);
  _ptKey = key; return _pt;
}
let _ptKey = null, _pt = [];
// 맞힌 말의 무게 합 / 전체 무게 → 4칸으로 나눔 (칸 안에서는 사이트 번갈아 순서 유지) · 말이 2개 이상일 때만
function coverageOf(cards, low) {
  const pt = partTerms(), N = cards.length;
  pvDf = { key: $('english').value.trim(), m: {} };
  if (pt.length < 2 || !N) return () => 0;
  const hit = new Map(cards.map(c => { const t = low(c); return [c, pt.map(([, ws]) => ws.some(w => t.includes(w)))]; }));
  const df = pt.map((_, j) => cards.reduce((a, c) => a + (hit.get(c)[j] ? 1 : 0), 0));
  pt.forEach(([src], j) => { pvDf.m[src] = df[j]; });
  const idf = df.map(d => Math.log(1 + (N - d + 0.5) / (d + 0.5))), tot = idf.reduce((a, b) => a + b, 0) || 1;
  return c => -Math.round(4 * hit.get(c).reduce((a, h, j) => a + (h ? idf[j] : 0), 0) / tot);
}
// v25.7: 👁 끝까지(70%↑) 본 영상 제목의 말 (17-gifts learnByWatch가 기록 · 이 폰에만 · 취향 학습을 끄면 안 씀)
let watchW = store.get('ms.watchW', {});
let watchSite = store.get('ms.watchSite', {});   // v26.8: 사이트 → {c 끝까지 본 수, t}
const siteWatchW = name => tasteOn && watchSite[baseName(name)] ? Math.min(0.25, 0.05 * watchSite[baseName(name)].c) : 0;   // 한 번에 +0.05 · 최대 +0.25 (잘 나오는 사이트 점수 0~1 위에 조금만)
const _wbMemo = new Map();
function watchBoostOf() {
  if (!tasteOn || !Object.keys(watchW).length) return () => 0;
  const q = new Set(parts.map(p => p.src));
  return c => {
    let ws = _wbMemo.get(c.title);
    if (!ws) { ws = titleWords(c.title || ''); if (_wbMemo.size > 3000) _wbMemo.clear(); _wbMemo.set(c.title, ws); }
    const v = ws.reduce((a, k) => a + (q.has(k) ? 0 : tScore(watchW[k])), 0); return v >= 1.5 ? -1 : v <= -1 ? 1 : 0;   // v26.0: 👎 말은 조금 뒤로
  };
}
function coreTerms() {
  const key = parts.map(p => p.src + p.sel).join('|');
  if (key === _coreKey) return _core;
  const out = new Set();
  for (const p of parts) for (const ph of [p.opts[p.sel], JA_DICT[p.src], ZH_DICT[p.src]]) for (const w of (ph || '').toLowerCase().split(/\s+/))
    if (w.length >= 2 && !GENERIC_TERMS.has(w)) out.add(w);
  _coreKey = key; _core = [...out];
  return _core;
}
// 결과 제목에 자주 나온 표현 → 사전의 한글 단어로 되돌려서 '추가하면 좋은 말' 추천
const memoBy = fn => { let k = null, v = null; return cards => { const key = $('english').value + '|' + cards.length + '|' + (cards[0] || {}).href + '|' + (cards[cards.length - 1] || {}).href; if (key !== k) { k = key; v = fn(cards.slice(0, 400)); } return v; }; };
const frequentWordsMemo = memoBy(c => frequentWords(c));
const actressHitsMemo = memoBy(c => actressHits(c));
function frequentWords(cards) {
  // 제목마다 1~3단어 묶음을 한 번씩 세어 두고(같은 제목 안 중복은 1번) 사전 영어와 맞춰봄 → 사전 전체 × 제목 전체 비교보다 훨씬 빠름
  const q = $('english').value.toLowerCase();
  const GENERIC = /^(sex|porn|fuck|fucking|fucked|hot|sexy|video|girl|woman|women|hd|amateur|homemade|real|big|small|pussy|cock|dick|ass|cum|tits|boobs|man|guy|guys|old|wife|husband|new|best|top|full|free|latest|popular|movie|scene)$/;
  const grams = new Map();
  for (const c of cards) {
    const w = c.title.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean);
    const seen = new Set();
    for (let i = 0; i < w.length; i++) for (let n = 1; n <= 3 && i + n <= w.length; n++) seen.add(w.slice(i, i + n).join(' '));
    for (const g of seen) grams.set(g, (grams.get(g) || 0) + 1);
  }
  const out = new Map();
  // 같은 영어로 바뀌는 한글이 여럿이면 단어 사전 탭에 있는 대표 단어를 먼저 씀 ('흘러내리' 같은 어간 대신)
  const tabWords = new Set(CATEGORIES.flatMap(c => c.words || []));
  const entries = Object.entries(fullDict()).sort((a, b) => tabWords.has(b[0]) - tabWords.has(a[0]));
  for (const [ko, ens] of entries) {
    const en = (ens[0] || '').toLowerCase();
    if (!en || en.length < 3 || GENERIC.test(en) || q.includes(en) || out.has(en) || /^[A-Z]/.test(ens[0])) continue;
    if (!tabWords.has(ko) && /[리하되]$/.test(ko)) continue;
    const n = grams.get(en) || 0;
    if (n >= 2) out.set(en, [ko, n]);
  }
  return [...out.values()].sort((a, b) => b[1] - a[1]).slice(0, 8);
}
// 무수정 묶음: 제작사를 번갈아 섞고, 같은 제목은 하나로. 유출본도 포함, 맛보기 거르기 적용
function uncPreviewData() {
  const lists = uncTargets().map(([ko, u]) => [ko, ((resInfo[u] || {}).items || []).filter(it => !(pvMin > 0 && isSample(it)) && durOk(it))])
    .filter(x => x[1].length);
  const cards = [], byKey = new Map();
  const max = Math.max(0, ...lists.map(x => x[1].length));
  for (let i = 0; i < max; i++) for (const [ko, items] of lists) {
    const it = items[i];
    if (!it) continue;
    const k = pvKey(it.title);
    if (k && byKey.has(k)) { const c = byKey.get(k); if (!c.pv && it.pv) c.pv = it.pv; if (!c.thumb && it.thumb) c.thumb = it.thumb; if (!c.sites.includes(ko)) { c.sites.push(ko); c.alts.push({ lab: ko, href: it.href }); } continue; }
    const c = { ...it, site: 'MissAV', studio: ko, sites: [ko], alts: [] };
    if (k) byKey.set(k, c);
    cards.push(c);
  }
  const waiting = uncTargets().some(([, u]) => (resInfo[u] || {}).st === 'wait');
  return { cards, nStudios: lists.length, waiting, total: uncTargets().length };
}
/* v21.7: 일본 작품 품번이 보이면 (v21.8: 다른 사이트는 제목에 대문자 품번이 있을 때만) 공개 예고 미리보기(d.surrit.com)·표지(fourhoi.com)로 빈칸 채움 — 사이트가 안 줄 때만, 없는 품번은 영상이 안 떠서 그냥 사라짐 */
const JAV_FILL_SITE = /jav|av01|missav|jable|tktube|roshy|123av|sextb|supjav|watchfree/i;
const _javSite = new Map();
const _msvHas = new Map(), _msvWait = new Map();   // 'midv-402-uncensored-leak' → true(있음) · false(없음) / 확인 중이면 약속
function msvProbe(k) {   // MissAV 표지 서버(Cloudflare 없음)에 그 작품 표지가 있는지
  if (!_msvWait.has(k)) _msvWait.set(k, _msvHas.has(k) ? Promise.resolve(_msvHas.get(k)) : new Promise(ok => {
    const im = new Image(); im.referrerPolicy = 'no-referrer';
    im.onload = () => { _msvHas.set(k, true); ok(true); };
    im.onerror = () => { _msvHas.set(k, false); ok(false); };
    im.src = `https://fourhoi.com/${k}/cover-t.jpg`;
  }));
  return _msvWait.get(k);
}
// v22.5: 정식판 · 🔓 무수정 유출판 · 영어 자막판 (MissAV 주소 뒤에 붙는 말)
const MSV_KINDS = [['', ''], ['-uncensored-leak', '🔓 무수정 유출 [Uncensored Leaked]'], ['-english-subtitle', '영어 자막 [English Subtitle]']];
const msvKey = code => /^[a-z]{2,6}-?\d{1,5}$/i.test(code) && !classifyCode(code, '').cn ? code.toLowerCase().replace(/^([a-z]+)-?0*(\d+)$/, (_, a, n) => a + '-' + n.padStart(3, '0')) : '';   // SSIS-1·SSIS1 → ssis-001 · IPX-0177 → ipx-177
function missavCards(code) {
  const s = ALL_SITES.find(x => x.name === 'MissAV'), k = msvKey(code);
  if (!s || isHidden(s) || !k) return [];
  const it = typeof codeItem === 'function' ? codeItem(k) : null, name = (it && (it.title || it.memo)) || '';
  const out = [];
  for (const [suf, tag] of MSV_KINDS) {
    const key = k + suf;
    if (!_msvHas.has(key)) { msvProbe(key).then(y => { if (y) { pvSig = ''; renderPreview(); } }); continue; }
    if (_msvHas.get(key) !== true) continue;
    out.push({ href: baseOf(s) + '/' + key, title: [k.toUpperCase(), tag, name, '· MissAV'].filter(Boolean).join(' '),
      site: 'MissAV', label: 'MissAV', sites: ['MissAV'], alts: [], pv: `https://d.surrit.com/${key}/preview.mp4`, thumb: `https://fourhoi.com/${key}/cover-t.jpg`, dur: '', msv: suf || 'main' });
  }
  if ($('nomo').checked || $('leakOn').checked) out.sort((x, y) => (y.msv === '-uncensored-leak') - (x.msv === '-uncensored-leak'));   // 노모·유출 켜면 무수정판 먼저
  return out;
}
// v24.7: 🎞 FC2 — 공식 마켓 정보(서버 9.2+)의 표지·공식 샘플 영상으로 미리보기 카드 (거르는 말에 걸리면 서버가 안 줌)
const _fc2Wait = new Set();
function fc2Cards(code) {
  if (!/^fc2-ppv-\d{5,8}$/i.test(code) || !SRV82) return [];
  const k = code.toUpperCase(), r = _metaGot.get(k);
  if (!r) {
    if (!_fc2Wait.has(k)) { _fc2Wait.add(k); fetch('/meta?c=' + encodeURIComponent(k)).then(x => x.json()).then(y => { if (_metaGot.size > 300) _metaGot.clear(); _metaGot.set(k, y); if (y && y.ok) { pvSig = ''; renderPreview(); } }).catch(() => {}).finally(() => _fc2Wait.delete(k)); }
    return [];
  }
  if (!r.ok || !r.sample || !/^https:\/\/video\d*\.fc2\.com\//.test(r.sample)) return [];
  return [{ href: 'https://adult.contents.fc2.com/article/' + k.replace(/^FC2-PPV-/, '') + '/', title: [k, r.title, '· FC2 공식 샘플'].filter(Boolean).join(' '),
    site: 'FC2', label: 'FC2 공식 샘플', sites: ['FC2'], alts: [], pv: r.sample, thumb: /^https:\/\//.test(r.cover || '') ? r.cover : '', dur: r.mins ? r.mins + ':00' : '' }];
}
function javFill(c) {
  if (c.pv && c.thumb) return c;
  if (!_javSite.has(c.site)) { const s = ALL_SITES.find(x => x.name === c.site); _javSite.set(c.site, !!s && (s.lang === 'ja' || JAV_FILL_SITE.test(s.name))); }
  if (!_javSite.get(c.site) && !/(?:^|[^A-Za-z0-9])[A-Z]{2,6}-\d{3,5}(?![A-Za-z0-9])/.test(c.title || '')) return c;   // v21.8: 다른 사이트도 제목에 SSIS-001처럼 대문자 품번이 보이면
  let path = ''; try { path = decodeURIComponent(new URL(c.href).pathname); } catch (e) {}
  const txt = `${c.title || ''} ${path.replace(/[\/]/g, ' ')}`.replace(/(^|[^0-9a-z])\d{3}([a-z]{2,6}[-_]\d{3,5})/gi, '$1$2');   // 259LUXU-1567 → LUXU-1567
  let code = findCodes(txt).find(k => !/^fc2-/.test(k) && !classifyCode(k, c.title || '').cn);
  if (!code) return c;
  code = code.replace(/-0+(\d{3,})$/, '-$1');   // jjbk-00095 → jjbk-095
  return { ...c, pv: c.pv || `https://d.surrit.com/${code}/preview.mp4`, thumb: c.thumb || `https://fourhoi.com/${code}/cover-t.jpg` };
}
// v25.8: 🇰🇷 제목 옆 한국어 뜻 — 영어·일본어 제목 속 사전 말을 작은 글씨로 (사전으로 계산만 · 한국어 제목은 안 붙임)
const _glMemo = new Map();
function koGloss(title) {
  title = String(title || '');
  if (!title || HANGUL_RE.test(title)) return '';
  if (_glMemo.has(title)) return _glMemo.get(title);
  const out = [];
  for (const [ko] of titleActs(title)) { out.push(ko); break; }
  titleDictWords('');   // 영어 → 한글 찾기표 준비
  const w = title.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean), en = [];
  for (let a = 0; a < w.length;) {   // 제목 순서대로 · 긴 묶음 먼저 · 같은 영어 말은 한 번(애널·후장·똥꼬 → 애널) · 흔한 말(sex 등) 뺌
    let n = Math.min(5, w.length - a); for (; n > 0; n--) { const g = _enIdx.get(w.slice(a, a + n).join(' ')); if (g && !GENERIC_TERMS.has(w.slice(a, a + n).join(' '))) { en.push(g.reduce((x, y) => x[0] <= y[0] ? x : y)[1]); break; } }
    a += Math.max(1, n);
  }
  for (const k of [...en, ...(/[\u3040-\u30ff\u4e00-\u9fff]/.test(title) ? jaKeywords(title) : [])]) if (!out.some(x => x.includes(k) || k.includes(x))) out.push(k);   // 유부·유부녀는 하나만
  const g = out.slice(0, 4).join(' · ');
  if (_glMemo.size > 3000) _glMemo.clear();
  _glMemo.set(title, g); return g;
}
// v29.6(서버 11.1): 🇰🇷 카드 제목 한 줄 번역 — 화면 가까이 온 카드만 · 사이트 언어별로 묶어 서버에 물음 (사전 뜻은 번역이 올 때까지 그대로)
const _koT = new Map(), _koTq = new Map(), _koTels = new Map();
let _koTIO = null, _koTTimer = 0;
const koTWant = c => pvKoT && SRV111 && !!(c.orig || c.title) && !HANGUL_RE.test(c.orig || c.title);
function koTLang(c) {
  const t = c.orig || c.title, s = ALL_SITES.find(x => x.name === c.site) || {};
  if (/[\u3040-\u30ff]/.test(t)) return 'ja';
  if (/[\u4e00-\u9fff]/.test(t)) return 'zh';
  if (/[\u0E00-\u0E7F]/.test(t)) return 'th';
  if (/[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(t)) return 'vi';
  if (/[\u0400-\u04FF]/.test(t)) return s.loc === 'uk' ? 'uk' : 'ru';
  return s.loc && s.loc !== 'ru' && s.loc !== 'uk' ? s.loc : 'auto';
}
function koTWatch(el, c) {
  if (!koTWant(c)) return el;
  const t = c.orig || c.title, sl = koTLang(c), k = sl + '|' + t;
  el.dataset.kt = k;
  if (_koT.has(k)) { if (_koT.get(k)) { el.textContent = '🇰🇷 ' + _koT.get(k); el.title = _koT.get(k); } return el; }
  if (!_koTIO) _koTIO = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { _koTIO.unobserve(e.target); koTAsk(e.target); } }, { rootMargin: '600px 0px' });
  _koTIO.observe(el);
  return el;
}
function koTAsk(el) {
  const k = el.dataset.kt; if (!k) return;
  if (!_koTels.has(k)) _koTels.set(k, new Set());
  _koTels.get(k).add(el);
  if (_koT.has(k)) { koTShow(k); return; }
  const i = k.indexOf('|'), sl = k.slice(0, i);
  if (!_koTq.has(sl)) _koTq.set(sl, new Set());
  _koTq.get(sl).add(k.slice(i + 1));
  clearTimeout(_koTTimer); _koTTimer = setTimeout(koTFlush, 300);
}
function koTShow(k) {
  const v = _koT.get(k);
  for (const el of _koTels.get(k) || []) if (v && el.isConnected) { el.textContent = '🇰🇷 ' + v; el.title = v; }
  _koTels.delete(k);
}
async function koTFlush() {
  for (const [sl, set] of [..._koTq]) {
    _koTq.delete(sl);
    const all = [...set];
    for (let i = 0; i < all.length; i += 60) {
      const ts = all.slice(i, i + 60);
      let r = {};
      try { r = await fetch('/kot', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sl, t: ts }) }).then(x => x.json()); } catch (e) { r = {}; }
      for (const t of ts) { const k = sl + '|' + t; _koT.set(k, r[t] || ''); koTShow(k); }
      if (_koT.size > 5000) _koT.clear();
    }
  }
}
function pvCard(c, label) {
  c = javFill(c);
  const a = Object.assign(document.createElement('a'), { href: c.href, target: '_blank', rel: 'noopener noreferrer', className: 'pv-card', title: c.title });
  a.dataset.site = c.site;
  const th = document.createElement('div');
  th.className = 'pv-th';
  const img = Object.assign(document.createElement('img'), { loading: 'lazy', alt: '', referrerPolicy: 'no-referrer', decoding: 'async' });
  img.addEventListener('error', () => {
    if (!img.dataset.proxied) { img.dataset.proxied = 1; img.src = '/img?u=' + encodeURIComponent(c.thumb); }
    else img.remove();
  });
  img.src = c.thumb;
  th.appendChild(img);
  if (c.dur && !TRAILER_SITES.has(c.site)) th.appendChild(Object.assign(document.createElement('span'), { className: 'pv-dur', textContent: c.dur }));
  if (TRAILER_SITES.has(c.site)) th.appendChild(Object.assign(document.createElement('span'), { className: 'pv-dur', textContent: '🎞 예고편' }));
  if (ownPlayable(c.href) || /eporner\.[a-z]+\/(?:video-|hd-porn\/)/i.test(c.href)) th.appendChild(Object.assign(document.createElement('span'), { className: 'pv-scene', textContent: ownPlayable(c.href) ? '🎬 장면' : '🎬 장면(이동만)', title: '재생 창에서 장면 이동이 돼요' }));   // v12.9
  if (c.pv && pvMotion) { th.dataset.pv = c.pv; motionIO().observe(th); }
  if (c.sites.length > 1) {   // v16.0: 누르면 같은 영상이 있는 다른 사이트 목록 (이 사이트가 안 되면 다른 곳으로)
    const mb = Object.assign(document.createElement('span'), { className: 'pv-multi', textContent: `📎 ${c.sites.length}곳 ▾`, title: '같은 영상이 있는 다른 사이트' });
    mb.setAttribute('role', 'button');
    mb.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation();
      const old = a.querySelector('.pv-alts'); if (old) { old.remove(); return; }
      const box = Object.assign(document.createElement('div'), { className: 'pv-alts' });
      box.append(Object.assign(document.createElement('b'), { textContent: '다른 곳에서 보기' }));
      for (const x of (c.alts || []).slice(0, 8)) {
        const l = Object.assign(document.createElement('a'), { href: x.href, target: '_blank', rel: 'noopener noreferrer', textContent: x.lab });
        l.addEventListener('click', e2 => { e2.stopPropagation(); markSeen(x.href); });
        box.append(l);
      }
      if (!(c.alts || []).length) box.append(c.sites.slice(1).join(' · '));
      a.append(box);
    });
    th.appendChild(mb);
  }
  if (favPrev && !favPrev.has(c.href) && !seenMap[c.href]) th.appendChild(Object.assign(document.createElement('span'), { className: 'pv-new', textContent: 'NEW' }));
  else if (freshNew.has(c.href) && !seenMap[c.href]) th.appendChild(Object.assign(document.createElement('span'), { className: 'pv-new', textContent: '🆕' }));   // v32.4: 방금 새로 올라온 영상
  if (seenMap[c.href]) { a.classList.add('seen'); th.appendChild(Object.assign(document.createElement('span'), { className: 'pv-seen', textContent: (watchPct[c.href] >= 95 ? '✓ 다 봄' : watchPct[c.href] >= 3 ? `✓ ${watchPct[c.href]}%` : '✓ 봄') })); }
  if (watchPct[c.href] >= 3) { const bar = Object.assign(document.createElement('span'), { className: 'pv-prog', title: `${watchPct[c.href]}%까지 봤어요` }); bar.appendChild(Object.assign(document.createElement('i'), { style: `width:${watchPct[c.href]}%` })); th.appendChild(bar); }   // v18.2: 📊 본 만큼 막대
  if (canPlayIn(c.href) && pvInline) th.appendChild(Object.assign(document.createElement('span'), { className: 'pv-play', textContent: '▶' }));
  else th.appendChild(Object.assign(document.createElement('span'), { className: 'pv-out', textContent: '↗ 사이트', title: '이 사이트는 앱 안 재생이 안 돼서 사이트로 열려요' }));
  const heart = Object.assign(document.createElement('span'), { className: 'pv-heart' + (window.__watchHas && window.__watchHas(c.href) ? ' on' : ''), textContent: '♥', title: '찜하기 (📼 나중에 볼 목록)' });
  heart.setAttribute('role', 'button');
  heart.addEventListener('click', e => {
    e.preventDefault(); e.stopPropagation();
    const on = window.__watchToggle && window.__watchToggle({ url: c.href, title: c.title, thumb: c.thumb });
    heart.classList.toggle('on', !!on);
  });
  th.appendChild(heart);
  // v25.1: 🔎 제목에 품번(FC2 포함)이 있으면 — 누르면 그 품번으로 검색 (그 작품이 올라온 사이트·공식 정보를 한 번에)
  let codeBtn = null;
  { let path = ''; try { path = decodeURIComponent(new URL(c.href).pathname); } catch (e) {}
    const k = findCodes(`${c.title || ''} ${path.replace(/[\/]/g, ' ')}`)[0];
    if (k && !findCodes($('keyword').value).some(x => x.toUpperCase() === k.toUpperCase())) {
      const K = k.toUpperCase();
      codeBtn = Object.assign(document.createElement('div'), { className: 'pv-code', textContent: `🔎 ${K} 찾기`, title: '이 품번으로 검색 — 올라온 사이트를 모아 봐요' });
      codeBtn.setAttribute('role', 'button');
      codeBtn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); $('keyword').value = K; clearTimeout(liveTimer); convert(); doSearch(); });
    } }
  a.append(th,
    Object.assign(document.createElement('div'), { className: 'pv-t', textContent: c.title }),
    ...((g => g || koTWant(c) ? [koTWatch(Object.assign(document.createElement('div'), { className: 'pv-gl', textContent: g }), c)] : [])(koGloss(c.orig || c.title))),
    ...(codeBtn ? [codeBtn] : []),
    Object.assign(document.createElement('div'), { className: 'pv-s', textContent: (decensorMark((c.orig || '') + ' ' + c.title + ' ' + c.href) ? decensorMark((c.orig || '') + ' ' + c.title + ' ' + c.href) + ' · ' : tagUnc(c.href) ? '🏷 태그: 무수정 · ' : $('nomo').checked && UNC_TITLE.test(c.orig || c.title) ? '🔓 노모 · ' : '') + label }));
  return a;
}

/* ───────── ▶ 미리보기에서 바로 재생 ─────────
   임베드를 지원하는 사이트(Pornhub·XVideos·XNXX·XHamster·Eporner·SpankBang·YouPorn·RedTube·Tube8)는
   카드를 누르면 사이트로 넘어가지 않고 자비스 안에서 재생. 나머지는 지금처럼 새 탭 */
let pvList = [];          // 지금 화면에 보이는 카드 순서 (이전/다음용)
let pvListMain = null;    // v22.0: 검색 결과에서 만든 목록일 때만 (끝에서 ▶ → 다음 쪽 불러오기)
let pvNow = -1;
/* ───────── 🎞 움직이는 미리보기 (v12.0) ─────────
   사이트가 주는 짧은 미리보기 영상 — 저절로: 화면에 보이는 카드 최대 6개(v27.6) · 또는 꾹 누른 카드만 소리 없이 반복 재생 */
// v22.7: YouPorn·RedTube·Tube8 미리보기는 그 사이트에서 온 요청(Referer)이어야 줌 (아니면 410) → 우리 서버 중계로 (서버 5.0부터 있는 기능)
//   v22.7(서버 7.9): Pornhub ew.phncdn(410·404)·XGroovy 미리보기(403)도 같은 문제
const PV_REF = [[/(?:^|\.)ypncdn\.com$/i, 'https://www.youporn.com/'], [/(?:^|\.)rdtcdn\.com$/i, 'https://www.redtube.com/'], [/(?:^|\.)t8cdn\.com$/i, 'https://www.tube8.com/'],
  [/^ew\.phncdn\.com$/i, 'https://www.pornhub.com/', '7.9'], [/^preview\.xgroovy\.com$/i, 'https://www.xgroovy.com/', '7.9'],
  [/(?:^|\.)analdin\.com$/i, 'https://www.analdin.com/', '10.2'], [/^pornditt\.com$/i, 'https://pornditt.com/', '11.0']];   // v29.4: Pornditt도 다른 곳에서 온 요청이면 403   // v27.3(서버 10.2): Analdin 미리보기는 다른 곳에서 온 요청이면 403
function pvSrc(u) {
  if (!RES_OK) return u;
  let h = ''; try { h = new URL(u).hostname; } catch { return u; }
  if (/(?:^|\.)tokyomotion\.net$/i.test(h) && SRV107) return '/vproxy?tp=' + encodeURIComponent(u);   // v29.0(서버 10.7): 목록에 미리보기가 없어 서버가 영상 페이지에서 찾아 줌
  if (/^www\.(?:serviporno|porn300|javbangers)\.com$/i.test(h) && SRV110) return '/vproxy?tp=' + encodeURIComponent(u);   // v29.4(서버 11.0): 같은 방식
  if (/(?:^|\.)avjb\.com$/i.test(h) && SRV104) return '/vproxy?kp=' + encodeURIComponent(u);   // v28.7(서버 10.4): AVJB 미리보기는 그 사이트 쿠키가 있어야 열림 → 서버가 받아 줌
  const r = PV_REF.find(([re, , v]) => re.test(h) && (!v || (srvVer && !verLt(srvVer, v))));
  return r ? '/vproxy?u=' + encodeURIComponent(u) + '&r=' + encodeURIComponent(r[1]) : u;
}
let _mIO = null, _mTimer = 0;
const _mNow = new Set(), _mVis = new Map();
// v22.9: 여러 장 동시에 (자동: 화면 가운데 줄 전체 — 전에는 왼쪽 카드만 움직였음 · 꾹 누르기: 누른 카드 하나)
function stopMotion(keep) {
  for (const th of [..._mNow]) {
    if (keep && keep.includes(th)) continue;
    const v = th.querySelector('video.pv-motion'); if (v) { if (v._hls) v._hls.destroy(); v.remove(); }
    th.classList.remove('pv-moving'); _mNow.delete(th);
  }
}
// v29.1: 91porny — 목록에 미리보기가 없어 영상 주소(HLS)를 서버에 물어서 틀음 (폰은 그대로 · 안 되면 hls.js)
const PV_HLS = /^https:\/\/(?:www\.)?91porny\.com\/video\/view\//;
async function setMotionSrc(v, pv) {
  if (!PV_HLS.test(pv)) { v.src = pvSrc(pv); v.play().catch(() => {}); return; }
  const bad = () => v.dispatchEvent(new Event('error'));
  try {
    const r = await (await fetch('/src?u=' + encodeURIComponent(pv.split('#')[0]))).json();
    if (!v.isConnected) return;
    if (r.st !== 'ok' || r.kind !== 'hls') return bad();
    if (v.canPlayType('application/vnd.apple.mpegurl')) v.src = r.src;
    else { const Hls = await loadHls(); if (!v.isConnected) return; if (!Hls || !Hls.isSupported()) return bad();
      const h = new Hls({ startLevel: 0, maxBufferLength: 4, capLevelToPlayerSize: true }); h.on(Hls.Events.ERROR, (e, d) => { if (d.fatal) bad(); }); h.loadSource(r.src); h.attachMedia(v); v._hls = h; }
    v.play().catch(() => {});
  } catch { bad(); }
}
function playMotion(ths, stagger = 0) {
  ths = [].concat(ths).filter(th => th && th.isConnected && th.dataset.pv);
  stopMotion(ths);
  if (!pvMotion) return;
  let n = 0;
  for (const th of ths) {
    if (_mNow.has(th)) continue;
    _mNow.add(th);
    // v27.6: 저절로 여러 개 켤 때는 0.15초씩 나눠서 시작 (한꺼번에 받고 풀면 폰이 버벅임)
    const start = () => {
      if (!_mNow.has(th) || !th.isConnected || th.querySelector('video.pv-motion')) return;
      const v = Object.assign(document.createElement('video'), { className: 'pv-motion', muted: true, loop: true, playsInline: true, autoplay: true, preload: 'auto', disableRemotePlayback: true });
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      v.addEventListener('error', () => { v.remove(); th.classList.remove('pv-moving'); _mNow.delete(th); delete th.dataset.pv; });
      th.appendChild(v); th.classList.add('pv-moving');
      setMotionSrc(v, th.dataset.pv);
    };
    if (stagger && n) setTimeout(start, stagger * n); else start();
    n++;
  }
}
// v27.6: 저절로 = 화면에 보이는 카드 전부 (가운데에 가까운 순 · 최대 PV_AUTO_MAX개 · 데이터 절약 모드면 2개)
//   스크롤이 멈추고 0.5초 뒤에만 고름 → 내리는 동안엔 새로 안 켜서 버벅이지 않음 · 화면 밖으로 나간 카드는 바로 멈춤
const PV_AUTO_MAX = 6;
let _mLastScroll = 0;
function autoMotionSoon() { clearTimeout(_mTimer); _mTimer = setTimeout(autoMotionPick, 500); }
function autoMotionPick() {
  if (pvHold || !pvMotion || document.hidden) return;
  if (Date.now() - _mLastScroll < 450) return autoMotionSoon();
  const max = (navigator.connection && navigator.connection.saveData) ? 2 : PV_AUTO_MAX, mid = innerHeight / 2;
  const vis = [..._mVis.keys()].filter(th => th.isConnected || (_mVis.delete(th), false))
    .map(th => { const r = th.getBoundingClientRect(); return [th, Math.abs(r.top + r.height / 2 - mid)]; })
    .sort((a, b) => a[1] - b[1]).slice(0, max).map(x => x[0]);
  if (vis.length) playMotion(vis, 150); else stopMotion();
}
addEventListener('scroll', () => { _mLastScroll = Date.now(); if (_mIO && !pvHold) autoMotionSoon(); }, { passive: true });
function motionIO() {
  if (_mIO) return _mIO;
  _mIO = new IntersectionObserver(es => {
    for (const e of es) {
      if (e.isIntersecting && e.intersectionRatio >= 0.6) _mVis.set(e.target, 1); else _mVis.delete(e.target);
      if (!e.isIntersecting && _mNow.has(e.target)) stopMotion([..._mNow].filter(t => t !== e.target));   // 화면 밖으로 나가면 멈춤
    }
    if (pvHold) return;   // 👆 꾹 누르기 모드: 저절로 틀지 않음
    autoMotionSoon();
  }, { threshold: [0, 0.6, 1] });
  return _mIO;
}
// v22.9: 👆 꾹 누르기 — 카드를 1초 누르고 있으면 그 카드가 움직임 (손 떼도 계속 · 화면 밖으로 나가면 멈춤) · v23.0: 여러 개 같이
let _lpT = 0, _lpAt = null, _lpDone = 0, _lpDown = 0, _lpCard = null;
const LP_TH = '#pvBox .pv-card .pv-th, .pvm-sim-card .pvm-sim-th';
document.addEventListener('pointerdown', e => {
  clearTimeout(_lpT); _lpAt = null;
  let th = pvMotion && e.target.closest && e.target.closest(LP_TH);   // v28.4: 재생 창 아래 관련 영상 카드도
  if (!th || !th.dataset.pv || e.button > 0) return;
  _lpAt = [e.clientX, e.clientY]; _lpDown = Date.now(); _lpCard = th.closest('.pv-card, .pvm-sim-card');
  // v27.5: 폰 브라우저(삼성 인터넷 등)는 링크를 꾹 누르면 자기 메뉴(링크 복사·저장)를 띄우고 누르기를 끊음 → 누르는 동안만 링크 표시를 떼어 둠
  const a = th.closest('a.pv-card, a.pvm-sim-card');
  if (a && a.hasAttribute('href')) { _lpA = a; a.dataset.lpHref = a.getAttribute('href'); a.removeAttribute('href'); }
  const pv = th.dataset.pv;
  _lpT = setTimeout(() => {
    _lpDone = Date.now();
    // v27.2: 누르는 사이 결과가 다시 그려졌으면 (검색 결과가 들어오는 중) 같은 영상의 새 카드로
    if (!th.isConnected) th = [...document.querySelectorAll('#pvBox .pv-th, .pvm-sim-th')].find(t => t.dataset.pv === pv) || th;
    _lpCard = th.closest('.pv-card, .pvm-sim-card');
    // v23.0: 여러 개 — 꾹 누른 것들이 같이 움직임 (움직이는 걸 다시 꾹 누르면 그것만 멈춤 · 폰이 버벅이지 않게 최대 PV_HOLD_MAX개, 넘으면 먼저 누른 것부터 멈춤)
    if (_mNow.has(th)) stopMotion([..._mNow].filter(t => t !== th));
    else playMotion([...[..._mNow].filter(t => t.isConnected), th].slice(-PV_HOLD_MAX));
    try { navigator.vibrate && navigator.vibrate(15); } catch {}
  }, PV_HOLD_MS);
}, { passive: true });
let _lpA = null;
const _lpRestore = () => { if (_lpA && _lpA.dataset.lpHref != null) { _lpA.setAttribute('href', _lpA.dataset.lpHref); delete _lpA.dataset.lpHref; } _lpA = null; };
const _lpCancel = () => { clearTimeout(_lpT); _lpAt = null; _lpRestore(); };
document.addEventListener('pointerup', _lpCancel, { passive: true });
document.addEventListener('pointercancel', _lpCancel, { passive: true });
document.addEventListener('pointermove', e => { if (_lpAt && Math.hypot(e.clientX - _lpAt[0], e.clientY - _lpAt[1]) > 12) _lpCancel(); }, { passive: true });
// 꾹 누른 뒤 손을 뗄 때 생기는 '누름'은 재생 창을 열지 않음 · 폰의 길게 누르기 메뉴(링크 복사 등)도 안 뜨게
document.addEventListener('click', e => { if ((Date.now() - _lpDone < 700 || (_lpDone >= _lpDown && Date.now() - _lpDone < 8000)) && e.target.closest && _lpCard && e.target.closest('#pvBox .pv-card, .pvm-sim-card') === _lpCard) { e.preventDefault(); e.stopImmediatePropagation(); _lpDone = 0; } }, true);
document.addEventListener('contextmenu', e => { if (pvMotion && e.target.closest && e.target.closest(LP_TH)) e.preventDefault(); });
function markSeen(href) {
  seenMap[href] = Date.now();
  const keys = Object.keys(seenMap);
  if (keys.length > 800) keys.sort((a, b) => seenMap[a] - seenMap[b]).slice(0, keys.length - 800).forEach(k => delete seenMap[k]);
  store.set('ms.seen', seenMap);
}
/* ◀ 휴대폰 뒤로가기: 재생 창·단어 패널이 열려 있으면 그것만 닫음 (앱이 꺼지지 않게)
   열 때 기록을 하나 넣고, 뒤로가기(popstate)가 오면 닫음. ✕로 닫을 땐 넣었던 기록을 빼 줌 */
const ovPush = name => { try { if (!history.state || history.state.jv !== name) history.pushState({ jv: name }, ''); } catch {} };
const ovPop = name => { try { if (history.state && history.state.jv === name) history.back(); } catch {} };
window.addEventListener('popstate', () => {
  if ($('tvMode')) closeTv(true);   // v18.6: 📺 TV
  else if ($('pvModal')) closePvModal(true);
  else if (!$('wordPanel').hidden) closeSheet(false, true);
});
/* ───────── v12.0: 재생 창에서 배우기 ─────────
   · 90초 넘게 보면 그 제목의 말을 취향에 두 번 더 · 그 시간대에 본 하드한 정도도 기억 (🔥 지금 뜨는 조합에 반영)
   · 8초 안에 닫으면 '재생 안 됨'일 수 있어서 그 사이트를 기억 (하루 안에 2번이면 미리보기에서 뒤로) */
let watchNow = null, autoNextTimer = 0;
let recentWatch = store.get('ms.recentWatch', []);   // 🕘 최근 본 영상 (이어서 다시 열기)
let badSites = store.get('ms.badSites', {});         // 사이트 → [바로 닫은 횟수, 마지막 시각]
let chanSubs = store.get('ms.subs', []);   // v23.3: 📺 구독한 업로더·채널 [{n 이름, p 최신 영상 목록 주소, s 사이트}]
const CHAN_HOST = /(?:^|\.)(?:xvideos|pornhub|eporner|youporn|redtube|xhamster)\.com$/i;
let followActs = store.get('ms.follow', []);         // ⭐ 따라가는 배우 (한글 이름)
const BAD_MS = 24 * 3600e3;
const isBadSite = name => { const b = badSites[name]; return !!b && b[0] >= 2 && Date.now() - b[1] < BAD_MS; };
function finishWatch() {
  clearTimeout(autoNextTimer);
  const w = watchNow; watchNow = null;
  if (!w) return;
  const sec = (Date.now() - w.t) / 1000;
  learnByWatch(w, sec);   // v18.9: 🧠 끝까지 본 영상 · TV에서 바로 넘긴 영상 (17-gifts)
  if (sec >= 90 && tasteOn) {
    learnFromTitle(w.title); learnFromTitle(w.title);
    const h = new Date().getHours(), e = taste.hours = taste.hours || {};
    const x = e[h] = e[h] || { n: 0, hard: 0 }; x.n++; if (hardScore(w.title) >= 1) x.hard++;
    store.set('ms.taste', taste);
  }
  if (sec < 8 && w.site) {
    const b = badSites[w.site] && Date.now() - badSites[w.site][1] < BAD_MS ? badSites[w.site] : [0, 0];
    badSites[w.site] = [b[0] + 1, Date.now()]; store.set('ms.badSites', badSites);
  } else if (sec >= 30 && badSites[w.site]) { delete badSites[w.site]; store.set('ms.badSites', badSites); }   // 잘 보면 풀어줌
}
function rememberWatch(c) {
  recentWatch = [{ href: c.href, title: c.title, thumb: c.thumb, site: c.site, label: c.label, dur: c.dur, pv: c.pv, t: Date.now() }, ...recentWatch.filter(r => r.href !== c.href)].slice(0, 60);
  store.set('ms.recentWatch', recentWatch); renderRecent();
}
// 🔁 비슷한 거: 제목 속 말을 사전 한글로 되돌려서 (영어 → 사전 · 일본어 → 사전 · 배우 이름) 최대 3개
function similarWords(title) {
  const out = [], tt = ' ' + title.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ') + ' ';
  for (const [ko] of titleActs(title)) { out.push(compactKo(ko)); break; }
  const ens = Object.entries(fullDict()).filter(([, e]) => (e[0] || '').length >= 4 && !/^[A-Z]/.test(e[0])).sort((a, b) => b[1][0].length - a[1][0].length);
  let t2 = tt;
  for (const [ko, e] of ens) { const en = ' ' + e[0].toLowerCase() + ' '; if (t2.includes(en) && !out.includes(ko)) { out.push(ko); t2 = t2.split(en).join(' '); if (out.length >= 3) break; } }
  if (out.length < 3) for (const k of jaKeywords(title)) { if (!out.includes(k)) out.push(k); if (out.length >= 3) break; }
  return out;
}
function titleActs(title) {
  if (!ACT_RE) actressHits([]);
  return ACT_RE.filter(([, re, jp]) => re.test(title) || (jp && title.includes(jp)));
}
function toggleFollow(ko) {
  followActs = followActs.includes(ko) ? followActs.filter(x => x !== ko) : [ko, ...followActs].slice(0, 12);
  store.set('ms.follow', followActs);
  return followActs.includes(ko);
}
function playerExtras(c, nav) {
  const box = Object.assign(document.createElement('div'), { className: 'pvm-extra' });
  const mk = (txt, fn, on) => { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary' + (on ? ' on' : ''), textContent: txt }); b.addEventListener('click', () => fn(b)); return b; };
  const sec = durSec(c.dur);
  box.append(mk(pvAutoNext ? '⏯ 자동 다음 켜짐' : '⏯ 자동 다음', b => {
    pvAutoNext = !pvAutoNext; store.set('ms.pvAutoNext', pvAutoNext);
    b.textContent = pvAutoNext ? '⏯ 자동 다음 켜짐' : '⏯ 자동 다음'; b.classList.toggle('on', pvAutoNext);
    armAutoNext(sec, nav);
  }, pvAutoNext));
  { const tg = Object.assign(document.createElement('div'), { className: 'pvm-tags' });   // v14.8: 🏷 이 영상 태그 (누르면 그 태그로 검색)
    const draw = () => { const ts = tagsOf(c.href).slice(0, 16); tg.replaceChildren(...(ts.length ? [Object.assign(document.createElement('span'), { className: 'h', textContent: '🏷' }), ...ts.map(t => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: t }); b.addEventListener('click', () => { closePvModal(); $('keyword').value = t; afterPick(); window.scrollTo({ top: 0, behavior: 'smooth' }); }); return b; })] : [])); };
    draw(); if (!tagCache.has(c.href)) queueTags([c.href], draw);
    box.append(tg); }
  const sim = similarWords(c.title);
  if (sim.length) box.append(mk('🔁 비슷한 거: ' + sim.join(' '), () => { closePvModal(); $('keyword').value = sim.join(' '); afterPick(); window.scrollTo({ top: 0, behavior: 'smooth' }); }));
  for (const [ko] of titleActs(c.title).slice(0, 2)) {
    const on = followActs.includes(ko);
    box.append(mk((on ? '⭐ ' : '☆ ') + ko + (on ? ' 따라가는 중' : ' 따라가기'), b => { const v = toggleFollow(ko); b.textContent = (v ? '⭐ ' : '☆ ') + ko + (v ? ' 따라가는 중' : ' 따라가기'); b.classList.toggle('on', v); }, on));
  }
  if (SRV82 && CHAN_HOST.test(hostOf(c.href))) {   // v23.3: 📺 이 영상 올린 사람 구독 (서버가 영상 페이지에서 찾음)
    const cb = mk('📺 올린 사람 찾는 중…', () => {}); cb.disabled = true; box.append(cb);
    fetch('/chan?u=' + encodeURIComponent(c.href)).then(x => x.json()).then(r => {
      if (!r.ok) { cb.remove(); return; }
      const lab = () => { const on = chanSubs.some(x => x.p === r.page); cb.textContent = '📺 ' + r.name + (on ? ' 구독 중' : ' 구독'); cb.classList.toggle('on', on); };
      cb.disabled = false; lab();
      cb.onclick = () => { const on = chanSubs.some(x => x.p === r.page);
        chanSubs = on ? chanSubs.filter(x => x.p !== r.page) : [{ n: r.name, p: r.page, s: r.site }, ...chanSubs].slice(0, 12);
        store.set('ms.subs', chanSubs); lab(); };
    }).catch(() => cb.remove());
  }
  armAutoNext(sec, nav);
  return box;
}
// ⏯ 자동 다음: 다른 사이트 플레이어라 끝난 걸 알 수 없어서, 검색 결과에 나온 영상 길이만큼 지나면 다음으로
function armAutoNext(sec, nav) {
  clearTimeout(autoNextTimer);
  if (pvAutoNext && sec > 0 && !ownVideo) autoNextTimer = setTimeout(() => { if ($('pvModal')) nav(1); }, (sec + 4) * 1000);
}
function renderRecent() {
  const box = $('recentList'); if (!box) return;
  $('recentSum').textContent = recentWatch.length ? `${recentWatch.length}개` : '아직 없어요';
  if (!$('recentBox').open) return;
  box.replaceChildren(...recentWatch.map((r, i) => {
    const a = Object.assign(document.createElement('a'), { href: r.href, className: 'recent-row', target: '_blank', rel: 'noopener noreferrer' });
    const when = new Date(r.t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    a.append(Object.assign(document.createElement('b'), { textContent: r.title }), Object.assign(document.createElement('span'), { textContent: [r.dur && '⏱ ' + r.dur, r.label || r.site, when].filter(Boolean).join(' · ') }));
    a.addEventListener('click', e => { if (!canPlayIn(r.href)) return; e.preventDefault(); pvList = recentWatch.map(x => ({ ...x, sites: [x.label || x.site] })); openPvModal(i); });
    return a;
  }));
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && _mIO && !pvHold) autoMotionSoon(); });   // v27.6: 다른 앱 갔다 오면 다시 움직임
