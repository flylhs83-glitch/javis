/* ───────── 🗂 품번 모음 (v11.1) ─────────
   자비스 서버(3.5)가 X 제작사 계정 글에서 모은 품번·제목·발매일. 품번을 누르면 그 품번으로 검색 */
let codesData = null;
async function loadCodes(q = '') {
  if (!RES_OK) { $('codesList').replaceChildren(Object.assign(document.createElement('p'), { className: 'hint', textContent: '자비스 서버로 열었을 때만 돼요.' })); return; }
  $('codesSum').textContent = '불러오는 중…';
  try { codesData = await fetch('/codes' + q).then(r => r.json()); } catch { $('codesSum').textContent = '서버에 연결이 안 돼요 (서버 3.5 이상 필요)'; return; }
  const seen = store.get('ms.codesSeen', '');
  const fresh = codesData.items.filter(it => it.id > seen).length;
  $('codesSum').textContent = `${codesData.items.length}개` + (fresh ? ` · 새로 ${fresh}` : '') + (codesData.at ? ` · ${new Date(codesData.at * 1000).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })} 확인` : '');
  if (codesData.items[0]) store.set('ms.codesSeen', codesData.items[0].id);
  renderCodes();
}
// v11.8: 작품 한 줄 한글 설명 — 서버가 번역한 것(it.ko) · 없으면 제목 속 일본어를 사전으로 뽑은 핵심어
//   학교·교복·어린 여자를 떠올리게 하는 제목은 설명 안 만듦 (서버와 같은 기준)
const KO_SKIP_RE = /J系|ＪＫ|\bJK\b|女子校生|女子高生|女子学生|学生|生徒|制服|メスガキ|ロリ|少女|幼|児童|園児|ランドセル|小[○●〇◯]?生|中[○●〇◯]?生|女子[○●〇◯]生|J[○●〇◯]|女子校|学園|教室|放課後|部活|修学旅行|保健室|担任|教え子|teacher and student|classroom|school ?girl|student|high ?school|\bloli|little girl|\bchild|\bminor\b/i;
const KO_NONCON_RE = /レイプ|レ[●○〇◯]プ|強姦|輪姦|輪[●○〇◯]|凌辱|陵辱|鬼畜|監禁|拉致|痴漢|痴[●○〇◯]|睡眠|昏睡|泥酔|催眠|洗脳|脅迫|弱みを握|\brap(?:e|ed|ing)\b|forced(?! orgasm)|non ?consent|molest|abduct|kidnap|hypno|drugged|unconscious|asleep|blackmail/i;
const KO_FAMILY_RE = /近親|義母|義父|義姉|義妹|義兄|義弟|継母|継父|実母|実父|実姉|実妹|実兄|実弟|母親|お母さん|息子|娘|姉妹|姉弟|兄妹|叔母|伯母|叔父|伯父|甥|姪|連れ子|\bstep ?(?:mom|mother|dad|father|sister|sis|brother|bro|daughter|son|family)|\bincest\b|\bmother\b|\bdaughter\b|\bsister\b|\bfather\b|\bbrother\b|\baunt\b|\buncle\b|\bcousin\b|\bniece\b|\bnephew\b|in[- ]law/i;
let JA_REV = null;
function jaKeywords(title) {
  if (!JA_REV) {
    JA_REV = new Map();
    // v18.7: 사전 순서에 기대지 않게 — 일본어 값이 그 말 하나뿐인 것(中出し → 질싸)을 먼저, 여러 말을 이어 쓴 값(中出し 精液)은 나중에
    const ents = Object.entries(JA_DICT);
    for (const pass of [1, 2]) for (const [ko, ja] of ents) { const ts = String(ja).split(/\s+/); if ((ts.length === 1) !== (pass === 1)) continue; for (const t of ts) if (t.length >= 2 && !JA_REV.has(t)) JA_REV.set(t, ko); }
    JA_REV = [...JA_REV].sort((a, b) => b[0].length - a[0].length);
  }
  let t = title; const out = [];
  for (const [ja, ko] of JA_REV) if (t.includes(ja)) { if (!out.includes(ko)) out.push(ko); t = t.split(ja).join(' '); if (out.length >= 6) break; }
  return out;
}
function codeDesc(it) {
  if (it.manual && !it.title && it.codes[0] && classifyCode(it.codes[0].toLowerCase()).cn) return ['kw', `🇨🇳 중화권 품번 (${classifyCode(it.codes[0].toLowerCase()).studio}) — 제목을 찾을 곳이 없어서 ✏ 직접 쓰기`];
  if (it.manual && !it.title) return ['kw', it.t_why === 'geo' ? '🌐 사이트가 막혀서 못 찾았어요 — VPN을 켜면 다시 찾아요' : it.t_try >= 4 ? '🔎 제목을 못 찾았어요 (아직 안 나왔거나 없는 품번)' : it.t_try ? `🔎 아직 못 찾음 · 30분 뒤 다시 (${it.t_try}/4)` : '⏳ 제목 찾는 중…'];
  const why = codeSkipWhy(it);
  if (why) return ['skip', `✏ 직접 입력 필요 — ${why}`];
  if (it.ko) return ['ko', it.ko];
  const kw = jaKeywords(it.title || '');
  return kw.length ? ['kw', '🔑 ' + kw.join(' · ')] : ['', ''];
}
// v13.5: 자동 설명을 만들지 않는 제목 (사용자가 ✏ 직접 씀)
// v15.3: 설명을 만들지 않는 이유 (종류별 한두 문장) · 표지는 미성년 연상·학교 설정만 안 보임
const SKIP_DETAIL = {
  '미성년 연상·학교 설정': '제목에 학생·교복·학교·어린 여자아이를 뜻하는 말이 있어요. 배우가 성인이어도 학생이나 미성년처럼 읽히는 인물의 성적인 설정이라 설명을 만들지 않고, 표지도 보여주지 않아요.',
  '비동의 설정': '제목에 강간·감금·납치·최면·약물·만취·협박처럼 동의 없이 하는 설정을 뜻하는 말이 있어요. 그런 설정의 성적인 내용은 설명을 만들지 않아요.',
  '가족 설정': '제목에 엄마·딸·누나·여동생·의붓가족처럼 가족 사이를 뜻하는 말이 있어요. 의붓을 포함해 가족 사이의 성적인 설정은 설명을 만들지 않아요.',
};
const skipKind = it => { const t = it.title || ''; return KO_SKIP_RE.test(t) ? '미성년 연상·학교 설정' : KO_NONCON_RE.test(t) ? '비동의 설정' : KO_FAMILY_RE.test(t) ? '가족 설정' : ''; };
function codeSkipWhy(it) {
  const t = it.title || '';
  const hit = (re, cat) => { const w = [...new Set((t.match(new RegExp(re.source, 'gi')) || []))].slice(0, 3); return `${cat} (제목에 ${w.map(x => `'${x}'${SKIP_MEAN[x] ? '=' + SKIP_MEAN[x] : ''}`).join(' · ')})`; };
  if (KO_SKIP_RE.test(t)) return hit(KO_SKIP_RE, '미성년 연상·학교 설정');
  if (KO_NONCON_RE.test(t)) return hit(KO_NONCON_RE, '비동의 설정');
  if (KO_FAMILY_RE.test(t)) return hit(KO_FAMILY_RE, '가족 설정');
  return it.ko_skip ? '설명 안 함' : '';
}
// v13.6: 걸린 말의 뜻 (왜 직접 입력인지 바로 알게)
const SKIP_MEAN = { 'Student': '학생', 'student': '학생', 'Students': '학생', 'School': '학교', 'school': '학교', 'Schoolgirl': '여학생', 'schoolgirl': '여학생', 'High School': '고등학교', 'Teacher and student': '교사와 학생', 'classroom': '교실', 'Classroom': '교실', 'Little girl': '어린 여자아이', 'Rape': '강간', 'rape': '강간', 'raped': '강간', 'Forced': '강제', 'forced': '강제', 'Molest': '추행', 'molest': '추행', 'Hypno': '최면', 'hypno': '최면', 'Drugged': '약물', 'drugged': '약물', 'Asleep': '잠든', 'asleep': '잠든', 'Unconscious': '의식 없는', 'Blackmail': '협박', 'blackmail': '협박', 'Kidnap': '납치', 'Abduct': '납치', 'Step Mom': '의붓엄마', 'Stepmom': '의붓엄마', 'stepmom': '의붓엄마', 'Step Sister': '의붓누나·동생', 'Stepsister': '의붓누나·동생', 'Step Daughter': '의붓딸', 'Stepdaughter': '의붓딸', 'Stepdad': '의붓아빠', 'Step Dad': '의붓아빠', 'Mother': '엄마', 'mother': '엄마', 'Daughter': '딸', 'daughter': '딸', 'Sister': '자매', 'sister': '자매', 'Brother': '형제', 'Father': '아빠', 'Aunt': '이모·고모', 'Uncle': '삼촌', 'Cousin': '사촌', 'In-law': '인척', 'in-law': '인척', 'Incest': '근친', '女子校': '여학교', '小○生': '초등학생', '中○生': '중학생', '制服': '교복', 'J系': '여고생 풍', '娘': '여자아이·딸', 'メスガキ': '건방진 어린 여자애(속어)', 'ロリ': '로리', '少女': '소녀', '学園': '학교', '教室': '교실', '放課後': '방과 후', '部活': '동아리 활동', '保健室': '보건실', '担任': '담임', '教え子': '제자', '学生': '학생', '生徒': '학생', '女子校生': '여고생', '女子高生': '여고생',
  '義母': '의붓엄마·시어머니', '義父': '의붓아빠·시아버지', '義姉': '의붓누나·시누이', '義妹': '의붓여동생', '連れ子': '재혼으로 데려온 자식', '近親': '근친', '息子': '아들', '母親': '엄마', '姉妹': '자매', '叔母': '이모·고모', '伯母': '이모·고모',
  '監禁': '감금', '拉致': '납치', '痴漢': '치한', '睡眠': '수면', '昏睡': '혼수', '泥酔': '만취', '催眠': '최면', '洗脳': '세뇌', '脅迫': '협박', 'レイプ': '강간', '強姦': '강간', '輪姦': '윤간', '凌辱': '능욕', '鬼畜': '귀축' };
// v14.0: 🗂 카테고리 — 제목(일본어·영어)·한글 설명·내 설명에서 자동으로 (한 작품이 여러 칸에 들어갈 수 있음)
//   ✏ 직접 입력 필요인 작품은 칸에 넣지 않음
const CODE_CATS = [
  ['💦 질싸', /中出し|膣出し|種付け|中出|creampie|内射|질내|질싸|중출/i],
  ['👄 구강', /フェラ|イラマ|口内|ごっくん|精飲|ベロ|唾|deep ?throat|blow ?job|throat|펠라|구강|입싸|딥스로트/i],
  ['🌊 절정·조수', /潮|イキ|イカされ|絶頂|痙攣|ポルチオ|squirt|orgasm|조수|분수|절정|경련|포르치오/i],
  ['🍒 거유·파이즈리', /巨乳|爆乳|おっぱい|パイズリ|乳圧|[G-Q]カップ|big tits|breasts|titjob|boobs|거유|폭유|가슴|파이즈리/i],
  ['🤰 임산부', /妊婦|ボテ腹|妊娠|pregnan|임산부|임신/i],
  ['💔 NTR·불륜', /NTR|寝取|不倫|浮気|元カレ|cheat|cuckold|불륜|바람|네토/i],
  ['👩 유부녀', /人妻|奥さん|妻|花嫁|wife|married|bride|유부녀|아내|신부/i],
  ['👔 직장·OL', /OL|上司|部下|秘書|社長|会社|CA|オフィス|office|boss|secretary|직장|상사|비서/i],
  ['💆 업소·에스테', /風俗|ソープ|エステ|デリヘル|メンエス|マッサージ|massage|esthe|업소|마사지/i],
  ['⛓ 하드·조교', /調教|拘束|緊縛|肉便器|SM|M女|ドM|bondage|bdsm|하드|조교|육변기/i],
  ['🥽 VR', /\bVR\b|【VR】/i],
  ['🇨🇳 중화권', /(?!)/],   // v15.2: 품번으로 판단 (codeCats)
];
const codeCats = it => codeSkipWhy(it) ? [] : [...((it.codes || []).some(c => classifyCode(c.toLowerCase()).cn) ? ['🇨🇳 중화권'] : []), ...CODE_CATS.filter(([, re]) => re.test([it.title, it.ko, it.memo, it.text].filter(Boolean).join(' '))).map(([n]) => n)];
let codesCat = '';
// v12.1: 정렬 · 레이블만 보기 · 누른 품번 숨기기 · 계정 성격(🆕 신규 / ⭐ 인기) · ℹ 자세히 · 🔎 비슷한 작품
let codesSort = store.get('ms.codesSort', 'add'), codesLab = '', codesHideSeen = store.get('ms.codesHideSeen', false);
let codesClicked = store.get('ms.codesClicked', {});
let codesShow = 30, codesSrc = '', codesKey = '', codesHidePending = store.get('ms.codesHidePending', false);   // v13.3: 30개씩 · 출처(계정·묶음)만 보기
const codesOpenRows = new Set();                    // 펼친 줄
const codePrefix = c => (c.match(/^[A-Z]+/) || [''])[0];
const relKey = it => { const m = (it.dates || []).join(' ').match(/(\d{1,2})\/(\d{1,2})/); if (!m) return ''; const y = (it.at || '').slice(0, 4) || String(new Date().getFullYear()); return `${y}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`; };
function codeClick(c) {
  codesClicked[c] = Date.now();
  const ks = Object.keys(codesClicked); if (ks.length > 2000) ks.sort((x, y) => codesClicked[x] - codesClicked[y]).slice(0, ks.length - 2000).forEach(k => delete codesClicked[k]);
  store.set('ms.codesClicked', codesClicked);
  $('keyword').value = c; afterPick(); window.scrollTo({ top: 0, behavior: 'smooth' });
}
function codeDetail(it) {
  const box = Object.assign(document.createElement('div'), { className: 'code-detail' });
  if (it.thumb && skipKind(it) !== '미성년 연상·학교 설정') { const im = Object.assign(document.createElement('img'), { className: 'big-cover', loading: 'lazy', referrerPolicy: 'no-referrer', alt: '' }); im.addEventListener('error', () => { if (!im.dataset.p) { im.dataset.p = 1; im.src = '/img?u=' + encodeURIComponent(it.thumb); } else im.remove(); }); im.src = it.thumb; box.append(im); }   // v13.9: 큰 표지
  const line = (k, v) => v && box.append(Object.assign(document.createElement('div'), { textContent: k + ' ' + v }));
  line('🎬', it.title); line('🏷', it.label); line('📅', (it.dates || []).join(' · '));
  line('📮', (it.accs || [it.acc]).map(a => '@' + a).join(' · ') + (it.at ? ' · ' + it.at.slice(0, 10) : ''));
  const raw = (it.text || '').replace(/https?:\/\/\S+/g, '').trim();
  if (raw && raw !== it.title) box.append(Object.assign(document.createElement('pre'), { textContent: raw }));
  const c = it.codes[0] || '', links = Object.assign(document.createElement('div'), { className: 'links' });
  const ln = (t, h) => links.append(Object.assign(document.createElement('a'), { href: h, target: '_blank', rel: 'noopener noreferrer', textContent: t }));
  if (it.link) ln('FANZA ↗', it.link);
  if (c) { ln('JavDB ↗', 'https://javdb.com/search?q=' + encodeURIComponent(c)); ln('MissAV ↗', 'https://missav.ai/search/' + encodeURIComponent(c)); if (cosmosHref(c)) ln('🌌 JavCosmos ↗', cosmosHref(c)); }
  ln('X 글 ↗', `https://x.com/${it.acc}/status/${it.id}`);
  box.append(links);
  return box;
}
/* ───────── v12.7: 품번이 아직 없을 때 ─────────
   ① 없음 (품번 모음에 있으면 발매일) ② 🎯 같은 시리즈(품번 앞글자 같은 다른 번호) ③ 💡 같은 내용(제목 핵심어) ④ 👩 같은 배우
   ⑤ ⏰ 나오면 알려줘 (앱을 열 때 JAV 사이트 몇 곳에서 확인) ⑥ 숫자만 같은 다른 품번은 접어 둠 */
const altJav = () => trendSites(['javLinks']).filter(s => !/\{tag|\{dash/.test(s.search) && s.lang === 'ja' || s.jav && !/\{tag|\{dash/.test(s.search)).slice(0, 8);
function codeItem(code) { return codesData && codesData.items.find(x => x.codes.some(c => c.toLowerCase() === code.toLowerCase())); }
function altPlan(code) {
  const plan = [], pre = (code.match(/^[a-z]+(?=[-_ ]?\d)/i) || [''])[0], it = codeItem(code), jav = altJav();
  if (pre.length >= 2 && !/^(fc|n|k)$/i.test(pre)) plan.push({ name: `🎯 같은 시리즈 ${pre.toUpperCase()}`, urls: jav.map(s => siteHref(s, pre, pre, false)), inc: new RegExp('(?<![a-z])' + pre + '[-_ ]?\\d{2,5}', 'i'), exc: codeRe(code) });
  if (it && codeDesc(it)[0] !== 'skip') {
    const kws = jaKeywords(it.title).slice(0, 3);
    if (kws.length) { const [en, ja] = comboQueries(kws.join(' ')); if (en) plan.push({ name: '💡 같은 내용: ' + kws.join(' '), urls: [...jav.slice(0, 5).map(s => siteHref(s, en, ja, false)), ...trendSites(['intlLinks']).slice(0, 3).map(s => siteHref(s, 'japanese ' + en, null, false))] }); }
    for (const [ko] of titleActs(it.title).slice(0, 1)) { const a = [...ACTRESSES_JP, ...ACTRESSES_WEST].find(x => compactKo(x[0]) === compactKo(ko)); if (a) plan.push({ name: '👩 ' + a[0], urls: jav.slice(0, 5).map(s => siteHref(s, a[1], a[2] || null, false)) }); }
  }
  return plan;
}
async function altRun(code) {
  if (altKey === code) return;
  altKey = code; altPlanNow = altPlan(code); altStamp++;
  const urls = [...new Set(altPlanNow.flatMap(p => p.urls))].filter(u => !resInfo[u] || resInfo[u].st === 'unk');
  urls.forEach(u => resInfo[u] = { st: 'wait' });
  let i = 0;
  const worker = async () => { while (i < urls.length && altKey === code) { const u = urls[i++];
    try { const r = await fetch('/check?u=' + encodeURIComponent(u)).then(x => x.json()); resInfo[u] = { st: r.st || 'unk', n: r.n || 0, items: r.items || [], hid: r.hid || 0, why: r.why || '' }; } catch { resInfo[u] = { st: 'unk' }; }
    altStamp++; schedulePreview(); } };
  await Promise.all(Array.from({ length: 8 }, worker));
}
function altCards(p) {
  const seen = new Set(), out = [];
  const lists = p.urls.map(u => [u, srcItems(u)]), max = Math.max(0, ...lists.map(x => x[1].length));
  for (let i = 0; i < max && out.length < 12; i++) for (const [u, items] of lists) {   // 사이트를 번갈아 (한 곳이 다 차지하지 않게)
    const it = items[i]; if (!it) continue;
    const t = (it.orig || '') + ' ' + it.title + ' ' + it.href, k = pvKey(it.title) || it.href;
    if (seen.has(k) || (p.inc && !p.inc.test(t)) || (p.exc && p.exc.test(t))) continue;
    seen.add(k); out.push({ ...it, site: siteOfUrl(u), label: siteOfUrl(u), sites: [siteOfUrl(u)] });
  }
  return out.slice(0, 12);
}
const siteOfUrl = u => (ALL_SITES.find(s => { try { return new URL(baseOf(s)).hostname === new URL(u).hostname; } catch { return false; } }) || {}).name || hostOf(u);
function noCodeView(codeMiss) {
  const code = findCodes($('keyword').value)[0] || '', it = codeItem(code);
  altRun(code);
  const out = [];
  const head = Object.assign(document.createElement('div'), { className: 'pv-nocode' });
  head.append(Object.assign(document.createElement('b'), { textContent: `🔎 ${code.toUpperCase()} — 아직 없음` }));
  if (it) head.append(Object.assign(document.createElement('div'), { className: 'hint', textContent: [it.memo || it.title, it.label, ...(it.dates || [])].filter(Boolean).join(' · ') + ' — 발매 전이거나 막 나온 작품이면 며칠 뒤에 올라와요.' }));
  const row = Object.assign(document.createElement('div'), { className: 'acts' });
  const w = waitCodes.find(x => x.code === code.toUpperCase());
  const wb = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary' + (w ? ' on' : ''), textContent: w ? '⏰ 기다리는 중 (나오면 알려줘요)' : '⏰ 나오면 알려줘' });
  wb.addEventListener('click', () => { toggleWait(code); pvSig = ''; renderPreview(); });
  row.append(wb);
  if (it && it.link) row.append(Object.assign(document.createElement('a'), { href: it.link, target: '_blank', rel: 'noopener noreferrer', textContent: 'FANZA ↗' }));
  head.append(row); out.push(head);
  const all = [];
  if (codeTrailers.length) {
    out.push(Object.assign(document.createElement('div'), { className: 'pv-alt-h', textContent: `🎞 예고편만 있어요 · ${codeTrailers.length}` }));
    const g = Object.assign(document.createElement('div'), { className: 'pv-grid' }); codeTrailers.forEach(c => g.appendChild(pvCard(c, c.label || c.site))); out.push(g); all.push(...codeTrailers);
  }
  for (const p of altPlanNow) {
    const cs = altCards(p), wait = p.urls.some(u => (resInfo[u] || {}).st === 'wait');
    out.push(Object.assign(document.createElement('div'), { className: 'pv-alt-h', textContent: `${p.name}${cs.length ? ' · ' + cs.length : wait ? ' · 찾는 중…' : ' · 없음'}` }));
    if (cs.length) { const g = Object.assign(document.createElement('div'), { className: 'pv-grid' }); cs.forEach(c => g.appendChild(pvCard(c, c.label))); out.push(g); all.push(...cs); }
  }
  if (!altPlanNow.length) out.push(Object.assign(document.createElement('p'), { className: 'hint', textContent: '추천할 시리즈·내용 정보가 없는 품번이에요.' }));
  pvList = all;
  const more = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary pv-cm', textContent: `숫자만 같은 다른 품번 ${codeMiss}개 보기` });
  more.addEventListener('click', () => { pvShowCodeMiss = true; pvSig = ''; renderPreview(); });
  out.push(more);
  return out;
}
function toggleWait(code) {
  code = code.toUpperCase();
  waitCodes = waitCodes.some(x => x.code === code) ? waitCodes.filter(x => x.code !== code) : [{ code, t: Date.now() }, ...waitCodes].slice(0, 30);
  store.set('ms.waitCodes', waitCodes);
}
// ⏰ 앱을 열 때 기다리는 품번 확인 (6개까지 · JAV 사이트 4곳씩) → 나왔으면 🔥 버튼에 표시
setTimeout(async () => {
  if (!RES_OK) return;
  const todo = waitCodes.filter(x => !x.found).slice(0, 6), jav = altJav().slice(0, 4);
  for (const w of todo) {
    const re = codeRe(w.code); if (!re) continue;
    if (msvKey(w.code) && !isHidden(ALL_SITES.find(x => x.name === 'MissAV') || {}) && await msvProbe(msvKey(w.code))) { w.found = Date.now(); continue; }   // v22.5: MissAV(Cloudflare)도 표지 서버로
    for (const s of jav) {
      try { const r = await fetch('/check?u=' + encodeURIComponent(siteHref(s, w.code, w.code, false))).then(x => x.json());
        if ((r.items || []).some(i => re.test((i.orig || '') + ' ' + i.title + ' ' + i.href))) { w.found = Date.now(); break; } } catch {}
    }
  }
  store.set('ms.waitCodes', waitCodes);
  const got = waitCodes.filter(x => x.found);
  for (const w of got) {
    const b = Object.assign(document.createElement('span'), { className: 'new-badge', textContent: `🆕 ${w.code} 나왔어요` });
    b.addEventListener('click', e => { e.stopPropagation(); $('keyword').value = w.code; waitCodes = waitCodes.filter(x => x.code !== w.code); store.set('ms.waitCodes', waitCodes); b.remove(); afterPick(); });
    $('trendBtn').querySelector('small').append(' · ', b);
  }
}, 4000);
// v14.7: 표지 그림을 다시 만들지 않고 재사용 (목록이 몇 초마다 새로 그려져서 그림이 받다가 끊기던 것)
const _covers = new Map();
function coverEl(url) {
  const small = url.replace(/(jdbstatic\.com)\/covers\//, '$1/thumbs/');
  let im = _covers.get(small);
  if (!im) {
    im = Object.assign(document.createElement('img'), { className: 'cover', referrerPolicy: 'no-referrer', alt: '', decoding: 'async' });
    im.addEventListener('error', () => { if (!im.dataset.p) { im.dataset.p = 1; im.src = '/img?u=' + encodeURIComponent(small); } else im.style.visibility = 'hidden'; });
    im.src = small; _covers.set(small, im);
    if (_covers.size > 400) _covers.delete(_covers.keys().next().value);
  }
  return im;
}
function renderCodes() {
  if (!codesData) return;
  const kinds = codesData.kinds || {}, KN = { '': '구분 없음', new: '🆕 신규', pop: '⭐ 인기' };
  const acc = codesData.accounts.map(a => {
    const b = Object.assign(document.createElement('span'), { className: 'acc', textContent: '@' + a + ' ' });
    const k = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary kind', textContent: KN[kinds[a] || ''], title: '계정 성격 바꾸기 (신규 위주 / 인기·리뷰)' });
    k.addEventListener('click', () => { const nx = { '': 'new', new: 'pop', pop: '' }[kinds[a] || '']; loadCodes('?kind=' + encodeURIComponent(a + ':' + nx)); });
    const x = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '✕', title: '이 계정 빼기' });
    x.style.cssText = 'padding:0 6px;font-size:12px';
    x.addEventListener('click', () => { if (confirm(`@${a} 을(를) 빼고 모은 품번도 지울까요?`)) loadCodes('?del=' + encodeURIComponent(a)); });
    b.append(k, x); return b;
  });
  const inp = Object.assign(document.createElement('input'), { type: 'text', placeholder: '@계정 추가' });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && inp.value.trim()) loadCodes('?add=' + encodeURIComponent(inp.value.trim().replace(/^@/, ''))); });
  $('codesAcc').replaceChildren(...acc, inp);
  // 정렬 · 누른 것 숨기기 · 레이블 칩
  const all = codesData.items;
  const cnt = new Map();
  for (const it of all) for (const k of new Set([...it.codes.map(codePrefix).filter(Boolean), it.label].filter(Boolean))) cnt.set(k, (cnt.get(k) || 0) + 1);
  if (codesLab && codesLab !== '✏' && !cnt.has(codesLab)) codesLab = '';
  const sel = Object.assign(document.createElement('select'), { ariaLabel: '정렬' });
  for (const [v, t] of [['add', '🕘 올라온 순'], ['rel', '📅 발매일 순'], ['label', '🏷 레이블 순']]) sel.append(Object.assign(document.createElement('option'), { value: v, textContent: t, selected: v === codesSort }));
  sel.addEventListener('change', () => { codesSort = sel.value; store.set('ms.codesSort', codesSort); renderCodes(); });
  const hs = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary' + (codesHideSeen ? ' on' : ''), textContent: (codesHideSeen ? '✓ ' : '') + '누른 품번 숨기기' });
  hs.addEventListener('click', () => { codesHideSeen = !codesHideSeen; store.set('ms.codesHideSeen', codesHideSeen); renderCodes(); });
  // v13.9: 레이블·출처·✏ 입력 필요를 드롭다운 하나로 (칩 줄이 길어서)
  const needN = all.filter(it => codeSkipWhy(it) && !it.memo).length;
  const sc = new Map(); for (const it of all) for (const a of (it.accs || [it.acc])) sc.set(a, (sc.get(a) || 0) + 1);
  const view = Object.assign(document.createElement('select'), { ariaLabel: '보기' });
  const opts = [['', `🗂 전체 ${all.length}`], ...(needN ? [['✏', `✏ 입력 필요 ${needN}`]] : []),
    ...[...cnt].sort((x, y) => y[1] - x[1]).map(([k, n]) => [k, `🏷 ${k} ${n}`])];
  const cur = codesSrc ? 'src:' + codesSrc : codesLab;
  if (!opts.some(o => o[0] === cur)) { codesLab = ''; codesSrc = ''; }
  for (const [v, t] of opts) view.append(Object.assign(document.createElement('option'), { value: v, textContent: t, selected: v === (codesSrc ? 'src:' + codesSrc : codesLab) }));
  view.addEventListener('change', () => { codesShowAll(); const v = view.value; if (v.startsWith('src:')) { codesSrc = v.slice(4); codesLab = ''; } else { codesLab = v; codesSrc = ''; } renderCodes(); });
  const waits = waitCodes.map(w => { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'lab', textContent: (w.found ? '🆕 ' : '⏰ ') + w.code + ' ✕', title: '기다리는 품번 · 누르면 빼기' }); b.addEventListener('click', () => { toggleWait(w.code); renderCodes(); }); return b; });
  const notFound = all.filter(x => x.manual && !x.title && (x.t_try || 0) >= 1).length;
  const purge = notFound ? (() => { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: `🗑 제목 못 찾은 ${notFound}개 지우기` });
    b.addEventListener('click', () => { if (confirm(`제목을 못 찾은 직접 추가 품번 ${notFound}개를 지울까요?`)) loadCodes('?purge=1'); }); return b; })() : null;
  const pendN = all.filter(x => x.manual && !x.title).length;
  const hp = pendN ? (() => { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary' + (codesHidePending ? ' on' : ''), textContent: (codesHidePending ? '✓ ' : '') + `⏳ 찾는 중 ${pendN}개 숨기기` });
    b.addEventListener('click', () => { codesHidePending = !codesHidePending; store.set('ms.codesHidePending', codesHidePending); renderCodes(); }); return b; })() : null;
  $('codesTools').replaceChildren(view, sel, hs, ...(hp ? [hp] : []), ...(purge ? [purge] : []), ...waits);
  { const cc = new Map(CODE_CATS.map(([n]) => [n, 0])); for (const it of all) for (const n of codeCats(it)) cc.set(n, cc.get(n) + 1);
    if (codesCat && !cc.get(codesCat)) codesCat = '';
    const row = Object.assign(document.createElement('div'), { className: 'cat-row' });
    row.append(...[['', `전체 ${all.length}`], ...[...cc].filter(([, n]) => n).map(([k, n]) => [k, `${k} ${n}`])].map(([k, t]) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', className: 'lab' + (codesCat === k && !codesOnly ? ' on' : ''), textContent: t });
      b.addEventListener('click', () => { codesShowAll(); codesCat = k; renderCodes(); }); return b; }));
    $('codesTools').append(row); }
  const q = ($('codesQ').value || '').trim().toLowerCase();
  let items = all.filter(it => (!q || [it.codes.join(' '), it.title, it.label, it.text, it.memo || '', codeDesc(it)[1]].join(' ').toLowerCase().includes(q))
    && (!codesLab || (codesLab === '✏' ? codeSkipWhy(it) && !it.memo : it.label === codesLab || it.codes.some(c => codePrefix(c) === codesLab)))
    && (!codesHideSeen || !it.codes.some(c => codesClicked[c]))
    && (!codesSrc || (it.accs || [it.acc]).includes(codesSrc))
    && (!codesCat || codeCats(it).includes(codesCat))
    && (!codesOnly || it.codes.some(c => codesOnly.has(c))));
  { const k = [q, codesLab, codesSrc, codesCat, codesSort, codesHideSeen, codesHidePending].join('|'); if (k !== codesKey) { codesKey = k; codesShow = 30; } }
  if (codesHidePending && !codesOnly) items = items.filter(it => !(it.manual && !it.title));
  if (codesSort === 'rel') items = [...items].sort((x, y) => relKey(y).localeCompare(relKey(x)));
  else if (codesSort === 'label') items = [...items].sort((x, y) => (x.label || '~').localeCompare(y.label || '~') || (x.codes[0] || '').localeCompare(y.codes[0] || ''));
  { const pend = it => it.manual && !it.title && !(it.codes[0] && classifyCode(it.codes[0].toLowerCase()).cn) ? 1 : 0; items = items.map((it, i) => [it, i]).sort((a, b) => pend(a[0]) - pend(b[0]) || a[1] - b[1]).map(x => x[0]); }   // v14.7: 제목 찾는 중은 맨 아래
  $('codesList').replaceChildren(...(items.length ? items.slice(0, codesShow).map(it => {
    const rk = it.id, open = codesOpenRows.has(rk);
    const row = Object.assign(document.createElement('div'), { className: 'code-row' + (open ? '' : ' compact') });
    for (const c of it.codes) {
      const b = Object.assign(document.createElement('button'), { type: 'button', className: 'cd' + (codesClicked[c] ? ' seen' : ''), textContent: (codesClicked[c] ? '✓ ' : '') + c, title: `${c} 검색 (품번만 — 품번 검색은 다른 말을 붙이면 결과가 줄어요)` });
      b.addEventListener('click', () => codeClick(c));
      row.append(b);
    }
    const kn = (it.accs || [it.acc]).map(a => kinds[a]).find(Boolean);
    if (kn) row.append(Object.assign(document.createElement('span'), { className: 'kn', textContent: KN[kn] }));
    const [dk, dt] = codeDesc(it);
    if (it.thumb && skipKind(it) !== '미성년 연상·학교 설정') { row.append(coverEl(it.thumb)); row.classList.add('has-cover'); }   // v13.8: 작은 표지 (v14.7: 같은 그림을 다시 그리지 않음 · JavDB는 작은 그림)
    const tog = el => { el.addEventListener('click', () => { if (codesOpenRows.has(rk)) codesOpenRows.delete(rk); else codesOpenRows.add(rk); renderCodes(); }); return el; };
    row.append(tog(Object.assign(document.createElement('span'), { className: 'fold', textContent: open ? '▲' : '▼', title: open ? '접기' : '펼치기' })));
    if (it.memo) row.append(tog(Object.assign(document.createElement('span'), { className: 'ko memo', textContent: '✏ ' + it.memo })));   // v13.1: 내가 쓴 설명이 맨 위
    if (dt && !(it.memo && dk !== 'skip')) row.append(tog(Object.assign(document.createElement('span'), { className: 'ko ' + (it.memo ? 'skip' : dk), textContent: dt })));
    if (dk === 'skip' && open && SKIP_DETAIL[skipKind(it)]) row.append(Object.assign(document.createElement('span'), { className: 'skip-why', textContent: 'ⓘ ' + SKIP_DETAIL[skipKind(it)] }));   // v15.3: 상세 이유
    if (dk === 'skip' && it.codes[0]) {   // v13.6: 줄거리는 원문 작품 정보에서 직접
      const src = Object.assign(document.createElement('span'), { className: 'skip-src' });
      src.append('원문 작품 정보: ', Object.assign(document.createElement('a'), { href: 'https://javdb.com/search?q=' + encodeURIComponent(it.codes[0]) + '&f=all', target: '_blank', rel: 'noopener noreferrer', textContent: 'JavDB ↗' }));
      if (it.link) src.append(' · ', Object.assign(document.createElement('a'), { href: it.link, target: '_blank', rel: 'noopener noreferrer', textContent: 'FANZA ↗' }));
      if (skipKind(it) !== '미성년 연상·학교 설정') src.append(' · ', Object.assign(document.createElement('a'), { href: 'https://missav.ai/search/' + encodeURIComponent(it.codes[0]), target: '_blank', rel: 'noopener noreferrer', textContent: 'MissAV ↗' }));   // v15.4
      row.append(src);
    }
    if (!dt && !it.memo) row.append(tog(Object.assign(document.createElement('span'), { className: 'ko kw', textContent: it.title })));
    { const cs = codeCats(it); if (cs.length) row.append(Object.assign(document.createElement('span'), { className: 'cats', textContent: cs.map(c => c.split(' ')[0]).join(' ') })); }
    if (!open) return row;   // 접힌 줄: 품번 + 한 줄 설명만
    row.append(Object.assign(document.createElement('span'), { className: 't', textContent: it.title }));
    row.append(Object.assign(document.createElement('span'), { className: 'm', textContent: [it.label, ...(it.dates || []), it.at ? it.at.slice(0, 10) : '', (it.accs || [it.acc]).map(a => it.manual ? '✍ ' + a : '@' + a).join(' ')].filter(Boolean).join(' · ') }));
    const act = Object.assign(document.createElement('div'), { className: 'acts' });
    const info = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: 'ℹ 자세히' });
    info.addEventListener('click', () => { const d = row.querySelector('.code-detail'); if (d) d.remove(); else row.append(codeDetail(it)); });
    act.append(info);
    { const eb = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: it.memo ? '✏ 설명 고치기' : '✏ 설명 쓰기' });
      eb.addEventListener('click', () => { const v = prompt(`${it.codes[0] || ''} 설명 (200자까지 · 비우면 지움)`, it.memo || ''); if (v !== null && it.codes[0]) loadCodes('?memo=' + encodeURIComponent(it.codes[0]) + '&text=' + encodeURIComponent(v)); });
      act.append(eb); }
    { const c0 = it.codes[0]; if (c0) { const on = waitCodes.some(x => x.code === c0.toUpperCase()); const wb = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary' + (on ? ' on' : ''), textContent: on ? '⏰ 기다리는 중' : '⏰ 나오면 알려줘' }); wb.addEventListener('click', () => { toggleWait(c0); renderCodes(); }); act.append(wb); } }
    const sim = dk === 'skip' ? [] : jaKeywords(it.title).slice(0, 3);
    if (sim.length) { const sb = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '🔎 비슷한 작품: ' + sim.join(' ') });
      sb.addEventListener('click', () => { $('keyword').value = sim.join(' '); afterPick(); window.scrollTo({ top: 0, behavior: 'smooth' }); }); act.append(sb); }
    if (it.link) act.append(Object.assign(document.createElement('a'), { href: it.link, target: '_blank', rel: 'noopener noreferrer', textContent: 'FANZA ↗' }));
    if (it.manual) { const x = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '✕' , title: '이 품번 빼기' }); x.addEventListener('click', () => { if (confirm(it.codes[0] + ' 을(를) 뺄까요?')) loadCodes('?delcode=' + encodeURIComponent(it.codes[0])); }); act.append(x); }
    row.append(act);
    return row;
  }) : [Object.assign(document.createElement('p'), { className: 'hint', textContent: all.length ? '찾는 품번이 없어요.' : '아직 모은 품번이 없어요. ↻ 지금을 눌러 보세요.' })]));
  if (items.length > codesShow) {
    const more = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary codes-more', textContent: `더 보기 (${items.length - codesShow}개 남음)` });
    more.addEventListener('click', () => { codesShow += 30; renderCodes(); });
    $('codesList').append(more);
  }
  if (items.length > 10) {
    const up = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary codes-more', textContent: '↑ 품번 모음 맨 위로' });
    up.addEventListener('click', () => goTo($('codesBox')));
    $('codesList').append(up);
  }
  $('codesSum').dataset.n = items.length;
  { const wait = all.filter(x => x.manual && !x.title && (x.t_try || 0) < 4).length; if (wait) $('codesSum').textContent = $('codesSum').textContent.replace(/ · 제목 찾는 중 \d+개$/, '') + ` · 제목 찾는 중 ${wait}개`; }
  if (codesData.hid) $('codesSum').textContent = $('codesSum').textContent.replace(/ · 거르는 말로 숨김 \d+$/, '') + ` · 거르는 말로 숨김 ${codesData.hid}`;
}
$('codesBox').addEventListener('toggle', () => { if ($('codesBox').open) loadCodes(); });   // v12.1: 열 때마다 최신 (서버가 한 시간 지났으면 새로 읽음)
$('recentBox').addEventListener('toggle', renderRecent);
renderRecent();
$('codesRefresh').addEventListener('click', () => loadCodes('?refresh=1'));
$('codesQ').addEventListener('input', renderCodes);
// v13.0: 사용자가 보낸 품번 목록 — 새 화면을 처음 열 때 한 번만 서버 품번 모음에 넣음 (이미 있는 품번은 건너뜀)
const CODE_SEEDS = [['게시물 1', 'Fc2-3121790 EDD-202 SSNI-392 ABP-668 MMNA-018 KDG-022 PRED-068 IPX-058 MKMP-094 ABP-487 IPX-232 KAWD-348 SNIS-852 ABP-324 SOE-920 PGD-911'], ['게시물 2', 'SNIS-074 EYAN-001 IPX-019 SSNI-139 SSNI-266 STAR-599 EBOD-441 EBOD-601 YSN-418'], ['게시물 3', 'MBDD-2198 MBDD-2199 BEBL-081 CJOD-543 CJOD-545 CJOD-547 DSOD-142 HMN-916 JQJ-007 JUR-908 JUR-910 JUR-913 KAVR-524 KIWVR-927 MSAJ-023 MTHG-002 PRVR-096 ROE-576 SNOS-422 SNOS-429 SNOS-442 SNOS-455 SNOS-459 SNOS-462 SNOS-469 SNOS-470 SNOS-471 SNOS-473 SNOS-474 SNOS-475 SNOS-477 SNOS-518 SNOS-521'], ['추천', 'SSIS-798 MIDV-312 SSIS-912 JUL-1356 PRED-701 IPX-1245 SSIS-845 MIAA-914 STARS-1021 TYSF-145 IPX-1189 FSDSS-734 SSIS-445 MIDV-267']];
setTimeout(async () => {
  if (!RES_OK || store.get('ms.seed136', false)) return;
  // v13.6: 서버가 직접 추가를 아는지(4.2 이상) 확인하고, 받은 품번이 실제로 들어갔을 때만 '끝'으로 (전에는 서버가 옛 버전이어도 끝으로 해서 빠졌음)
  try {
    let ok = true;
    for (const [grp, list] of CODE_SEEDS) {
      const r = await fetch('/codes?addcodes=' + encodeURIComponent(list.split(' ').join(',')) + '&grp=' + encodeURIComponent(grp)).then(x => x.json());
      const have = new Set((r.items || []).flatMap(x => x.codes || []));
      const want = list.split(' ').map(c => /^fc2/i.test(c) ? 'FC2-PPV-' + c.replace(/\D/g, '') : c.toUpperCase());
      if (want.some(c => !have.has(c)) && !(r.items || []).some(x => x.manual)) ok = false;
    }
    if (ok) store.set('ms.seed136', true);
  } catch {}
}, 5000);
// v13.9: 두 번째 목록 (이미 있는 SSIS-798은 하나만) · 못 찾은 제목은 새 방법으로 한 번 더 찾고 그래도 없으면 서버가 지움
const CODE_SEEDS2 = [['추천 2', 'PRED-716 PRED-557 START-023 SSIS-798 PRED-036 SSIS-776 PRED-781 SSIS-980'], ['추천 3', 'SSIS-784 SSIS-799 BONY-078 BONY-062'],
  ['추천 4', 'MIDV-218 MIDV-345 MIDV-412 SSIS-512 SSIS-645 PRED-489 PRED-623 PRED-812 HMN-412 SSIS-678 SSIS-834 SSIS-901 SSIS-321 SSIS-456 STARS-789 IPX-987 MIDV-512 START-156 BONY-112 HMN-678 IPX-178 SSIS-189 PRED-234 MIDV-089']];
setTimeout(async () => {
  if (!RES_OK) return;
  try {
    if (!store.get('ms.seed146', false)) {
      let ok = true;
      for (const [grp, list] of CODE_SEEDS2) {
        const r = await fetch('/codes?addcodes=' + encodeURIComponent(list.split(' ').join(',')) + '&grp=' + encodeURIComponent(grp)).then(x => x.json());
        const have = new Set((r.items || []).flatMap(x => x.codes || []));
        if (list.split(' ').some(c => !have.has(c))) ok = false;
      }
      if (ok) store.set('ms.seed146', true);
    }
    if (!store.get('ms.retry139', false)) { const r = await fetch('/codes?retry=1').then(x => x.json()); if (r && r.items) store.set('ms.retry139', true); }
  } catch {}
}, 7000);
$('codesAddBtn').addEventListener('click', async () => {   // v13.0: ✍ 품번 직접 추가 · v20.1: 결과를 버튼 아래에
  const raw = $('codesPaste').value.trim(); if (!raw) return;
  const list = [...new Set((raw.match(/\bfc2[-_ ]?(?:ppv[-_ ]?)?\d{5,8}\b|\b91k?cm[-_ ]?\d{2,4}\b|\b[a-z]{2,8}[-_ ]?\d{2,6}\b/gi) || []).map(x => codeNorm(x)))];   // v20.1: 'ENKI 100'처럼 띄어 쓴 것도 'ENKI-100'으로 (전엔 서버가 조용히 버렸음)
  if (!list.length) return alert('품번을 못 찾았어요');
  const btn = $('codesAddBtn'); btn.disabled = true; btn.textContent = '넣는 중…';
  const before = new Set(((codesData && codesData.items) || []).flatMap(it => it.codes || []));
  await loadCodes('?addcodes=' + encodeURIComponent(list.join(',')) + '&grp=' + encodeURIComponent($('codesGrp').value.trim() || '직접 추가'));
  btn.disabled = false; btn.textContent = '추가';
  const all = list.map(codeNorm).filter(c => ((codesData && codesData.items) || []).some(it => (it.codes || []).includes(c)));
  if (all.length) { codesOnly = new Set(all); $('codesPaste').value = ''; renderCodes(); }   // 넣은 품번만 보여 줌 (제목 없는 것도 맨 아래로 안 감)
  const r = codesAddResult(list, before);
  const t = Object.assign(document.createElement('div'), { className: 'pip-toast', textContent: r.fresh.length ? `✅ 품번 ${r.fresh.length}개 넣었어요` + (r.had.length ? ` · 이미 있던 ${r.had.length}개` : '') : r.had.length ? `ℹ️ 모두 이미 있는 품번이에요 (${r.had.length}개)` : '⚠️ 품번이 안 들어갔어요 — 서버를 확인해 주세요' });
  document.body.appendChild(t); setTimeout(() => t.remove(), 3500);
  let n = 0; const tm = setInterval(async () => { if (++n > 12 || !$('codesBox').open) return clearInterval(tm); await loadCodes(); codesAddResult(list, before); }, 8000);   // 제목·설명 채워지는 대로
});

