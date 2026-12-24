// v25.1: 결과 확인 한 곳에 최대 35초 (서버가 느린 사이트를 30초까지 기다리니 그보다 조금 더) — 느린 사이트 몇 곳 때문에 '확인 중'이 1분 가까이 남던 것 (넘으면 '?'로)
const CHECK_MAX_MS = 35000;
// v32.0: 여러 곳을 한 번에 (/checks · 서버 12.1) — 브라우저는 같은 서버에 6개씩만 보내서 194곳이면 줄 서느라 27초 걸렸음
//   서버가 16개씩 같이 확인하고 끝나는 대로 한 줄씩 보내 줌 → 받는 대로 onItem. 못 받은 곳은 끝에 'slow'로
// v32.4: 🆕 새로 올라온 영상 덧붙이기 — 서버가 기억해 둔 결과를 먼저 보여 준 곳은, 서버가 뒤에서 새로 받은 결과를 한 번 더 받아서
//   전에 없던 영상만 붙이고 🆕 표시 (기다리지 않게 화면은 그대로 두고 뒤에서)
const freshNew = new Set();
function freshMerge(urls, run, jpTube) {
  checkBatch(urls.map(u => ({ u, c: resCtl[u] || '', o: jpTube && jpTube.has(u) ? 1 : 0, w: HREF_Q.get(u) || '', f: 1 })), (u, r) => {
    const old = resInfo[u];
    if (!r || r.st !== 'yes' || !old || !Array.isArray(r.items)) return;
    const had = new Set((old.items || []).map(i => i.href));
    let n = 0;
    for (const it of r.items) if (!had.has(it.href)) { freshNew.add(it.href); n++; }
    resInfo[u] = { ...old, st: 'yes', n: r.n || old.n, items: r.items, hid: r.hid || 0, hidk: r.hidk || null };
    if (n) { freshCount += n; clearTimeout(freshT); freshT = setTimeout(() => { schedulePreview(); }, 300); }
  }, () => run === resRun);
}
let freshCount = 0, freshT = 0;
async function checkBatch(jobs, onItem, alive) {
  if (!jobs.length) return;
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), CHECK_MAX_MS + 25000), left = new Set(jobs.map(j => j.u));
  const stop = setInterval(() => { if (!alive()) ac.abort(); }, 500);
  try {
    const res = await fetch('/checks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(jobs), signal: ac.signal });
    if (!res.ok || !res.body) throw new Error('http ' + res.status);
    const rd = res.body.getReader(), dec = new TextDecoder();
    let buf = '';
    for (;;) {
      const { value, done } = await rd.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let k;
      while ((k = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, k); buf = buf.slice(k + 1);
        if (!line) continue;
        try { const o = JSON.parse(line); if (left.delete(o.u) && alive()) onItem(o.u, o.r || {}); } catch {}
      }
    }
  } catch (e) {} finally { clearTimeout(t); clearInterval(stop); }
  if (alive()) for (const u of left) onItem(u, null);
}
function checkFetch(url) { const ac = new AbortController(), t = setTimeout(() => ac.abort(), CHECK_MAX_MS); return fetch(url, { signal: ac.signal }).then(x => x.json()).finally(() => clearTimeout(t)); }
/* ───────── 🔎 결과 있는 곳 확인 ─────────
   브라우저는 CORS 때문에 다른 사이트 검색 결과를 못 읽음 → Termux의 자비스 서버(server.py)가
   대신 검색 페이지를 받아서 '영상 링크 수 / 결과 없음 문구'로 판단해 줌.
   그래서 http://localhost:8765 로 열었을 때만 동작 (content:// 파일로 열면 안내만 표시) */
document.body.classList.toggle('hide-nores', resHide);
function paintRes(a) {
  const r = resInfo[a.href];
  a.classList.toggle('res-no', !!r && r.st === 'no');
  let b = a.querySelector('.res');
  if (!r) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('span'); a.appendChild(b); }
  b.className = 'res ' + r.st;
  b.textContent = { wait: '…', yes: (r.n >= 20 ? '✅ 20+' : `✅ ${r.n}`) + (r.alt ? ' ✂' : ''), no: '❌ 없음', unk: '?' }[r.st];
  b.title = r.alt && r.st === 'yes' ? '모든 단어로는 0개라 끝 단어를 빼고 찾은 결과예요 (누르면 그 검색으로 열려요)'
    : { wait: '확인 중', yes: '검색 결과 있음 (영상 링크 수 추정)', no: '검색 결과 없음', unk: '확인 불가 (로봇 확인·로그인·앱 전용 화면 등)' }[r.st];
  if (r.alt && r.st === 'yes') a.dataset.alt = r.alt; else delete a.dataset.alt;
}
// v10.2: ✂ 표시된 버튼은 단어를 줄여 결과가 나온 주소로 열기
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a.site-btn');
  if (!a || !a.dataset.alt) return;
  e.preventDefault();
  const w = window.open(a.dataset.alt, '_blank');
  if (w) try { w.opener = null; } catch {}
}, true);
function resRank(a) {
  if (a.classList.contains('home') || PAID.has(a.dataset.site)) return 3;
  const r = resInfo[a.href];
  return !r ? 1 : { yes: 0, unk: 1, wait: 1, no: 2 }[r.st] ?? 1;
}
function sortByRes(box) {
  const btns = [...box.querySelectorAll(':scope > a.site-btn')];
  if (btns.length < 2 || btns.some(a => (resInfo[a.href] || {}).st === 'wait')) return;
  const sorted = btns.map((a, i) => [a, resRank(a), i]).sort((x, y) => x[1] - y[1] || x[2] - y[2]).map(x => x[0]);
  if (sorted.every((a, i) => a === btns[i])) return;
  const anchor = btns[btns.length - 1].nextSibling;
  sorted.forEach(a => box.insertBefore(a, anchor));
}
function paintAllRes() {
  document.querySelectorAll('.section a.site-btn').forEach(paintRes);
  renderResBar();
}
// '… 中文' 칸(XVideos 中文 등)은 같은 사이트를 중국어로 한 번 더 찾는 것 → 🇨🇳 중화권만이거나 중화권 섹션을 펼쳤을 때만 확인 (요청 절약)
// 🌏🌎🇪🇺 나라를 고르는 지역들 (동남아·라틴·동유럽) — 섹션 · 나라 · 제목으로 나라 구분하는 말
const MREG = {
  kr: { sec: 'krLinks', icon: '🇰🇷', label: '한국', countries: {
    kr: ['🇰🇷', '한국', /korean|korea|한국|[가-힣]|\bkbj\b|seoul|busan|k-?pop|韩国|韓國|韓国/i] } },
  sea: { sec: 'seaLinks', icon: '🌏', label: '동남아', loose: 'ph', countries: {
    th: ['🇹🇭', '태국', /[\u0E00-\u0E7F]|\bthai(?:land)?\b/i],
    ph: ['🇵🇭', '필리핀', /\b(?:pinay|pinoy|filipina|philippin\w*|kantot|iyot|jakol|chupa|sarap|libog|tagalog|ang|ng|mga|ni|habang|grabe|ganda|pinasok|pinasuk|kwarto|lalake|tol|muna|naman|talaga|tamod|pekpek|burat|kabayo|kantutan|sayo|ako|siya)\b/i],   // v28.5: 타갈로그어 흔한 말도
    vi: ['🇻🇳', '베트남', /[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]|vietnam|\bviet\b/i] } },
  lat: { sec: 'latLinks', icon: '🌎', label: '라틴', countries: {
    br: ['🇧🇷', '브라질', /bra[sz]il|brasileir|[ãõ]|gostos|safad|caseir|corno|novinh|putinha|\bbucet|\bgoz(?:ou|ada|ando|ar)\b|\bporra\b|\bmeu\b|\bminha\b|\bdele\b|\bnamorad|\bfud(?:er|endo)|\bfod(?:er|endo|eu)|\bpau\b|\bleitinho|\bpeituda|\brabuda|\bloirinha|\bmorena(?:ça)?\b/i],   // v28.5: 포르투갈어 흔한 말도
    co: ['🇨🇴', '콜롬비아', /colombi|paisa|culioner|caleñ|medell|\bverga\b|\bcogiendo|\bculo\b|\bmamada|\bfoll(?:a|ando)\b|\bpanocha|\bcachond|\bcorrida|\bmi (?:novia|esposa|vecina|hermanastra|madrastra)/i],   // v28.5: 스페인어 흔한 말도
    mx: ['🇲🇽', '멕시코', /mexic|chilang|culona|casera|pendej|\bverga\b|\bcogiendo|\bculo\b|\bmamada|\bfoll(?:a|ando)\b|\bpanocha|\bcachond|\bcorrida|\bmi (?:novia|esposa|vecina|hermanastra|madrastra)/i] } },
  ee: { sec: 'eeLinks', icon: '🇪🇺', label: '동유럽', countries: {
    cz: ['🇨🇿', '체코', /czech|česk|prague|praha|tchec|\bchec[ao]s?\b|\bpie4k\b/i],   // v28.5: 다른 나라 말로 쓴 '체코'(tcheca·checa)도
    ru: ['🇷🇺', '러시아', /russian|russia|[а-яё]{3}/i],
    ua: ['🇺🇦', '우크라이나', /ukrain|україн|kyiv|kiev/i] } },
};
const SECS_OF_FLAGS = Object.values(MREG).map(r => r.sec);
const MFLAG = Object.fromEntries(Object.values(MREG).flatMap(r => Object.entries(r.countries).map(([k, c]) => [k, c[0]])));
const SEA_FLAG = MFLAG;   // (옛 이름 — 내 조합 이름 붙일 때 씀)
// v10.5: 제목에 다른 나라 작품이라는 표시 (나라 확인을 느슨하게 할 때 이것만 뺌)
const COUNTRY_MARK = { br: /bra[sz]il/i, co: /colombi/i, mx: /mexic/i, cz: /czech|česk/i, ru: /russian|russia|русск/i, ua: /ukrain|україн/i,
  th: /\bthai|[\u0E00-\u0E7F]/i, ph: /pinay|filipin|philippin/i, vi: /vietnam|\bviet\b/i, jp: /japan|\bjav\b|[\u3040-\u30ff]/i, kr: /korea/i,
  cn: /chinese|china|国产|國產/i, in: /indian|\bdesi\b/i };
const NEED104 = /^https:\/\/(?:www\.)?(?:ukdevilz\.com|avjb\.com)\//, NEED107 = /^https:\/\/(?:www\.)?tokyomotion\.net\//, NEED109 = /^https:\/\/(?:www\.)?pornolandia\.xxx\//; const NEED110 = /^https:\/\/(?:www\.)?(?:serviporno\.com|porn300\.com|javbangers\.com|pornditt\.com)\//;   // v29.4: 미리보기가 서버 11.0부터   // v29.0: TokyoMotion은 서버 10.7부터 (거르는 말 1개 · 미리보기)
   // v28.7: 이 사이트에만 거르는 말 2개 → 서버 10.4 이상에서만 확인
const NATIVE = new Set(Object.values(SITES).flat().filter(s => s.native).map(s => s.name));   // v9.8: 그 나라 현지 사이트
const seaCountry = name => Object.keys(MFLAG).find(k => name.includes(MFLAG[k]));
const secOpen = id => !!($(id) && $(id).classList.contains('open'));
const zhDupSkip = s => !(koOnly() && koOnlySite(s) && !s.noCheck) && (s.noCheck || (s.lazy && !(typeof pvJp !== 'undefined' && pvJp) && !(typeof jpUncOnly !== 'undefined' && jpUncOnly) && !secOpen('javLinks'))
  || (/ 中文$/.test(s.name) && !(typeof pvCn !== 'undefined' && pvCn) && !secOpen('cnLinks'))
  || (/🇰🇷|🇹🇭|🇵🇭|🇻🇳|🇧🇷|🇨🇴|🇲🇽|🇨🇿|🇷🇺|🇺🇦/.test(s.name) && !(typeof pvSea !== 'undefined' && pvSea && SITES[MREG[pvSeaR].sec].includes(s)) && !SECS_OF_FLAGS.some(id => secOpen(id) && SITES[id].includes(s))));   // v16.2: 한글만 검색이면 한글 사이트는 칸이 닫혀 있어도 확인   // 동남아 칸도 같은 사이트를 다른 말로 한 번 더 → 필요할 때만
function resTargets() {
  const query = $('english').value.trim(), ja = jaQuery(), nomo = $('nomo').checked;
  if (cmdOnly) return query || koOnly() ? [siteHref(cmdOnly, query, ja, nomo)] : [];   // v31.5: 그 사이트만
  return ALL_SITES.filter(s => s.search && !isHidden(s) && !PAID.has(s.name) && !SILENT.has(s.name) && !zhDupSkip(s) && !isBroken(s) && (query || koSearchable(s)))
    .map(s => siteHref(s, query, ja, nomo));
}
/* ───────── v15.8: 🩺 사이트 상태 자동 확인 ─────────
   하루 한 번(앱을 연 뒤 뒤에서) 사이트마다 흔한 단어로 검색 → ✅ 정상 · 🚫 막힘(봇 차단·통신사 차단 — 사이트는 살아 있음) · ⚠ 깨짐(결과가 안 나옴 — 주소·화면이 바뀜)
   깨진 사이트는 결과 확인·미리보기에서 건너뜀 (검색이 빨라짐) · 다음 확인에서 살아나면 다시 씀
   절반 넘게 '막힘'이면 VPN이 꺼진 것으로 보고 깨짐 표시를 하지 않음 */
let health = store.get('ms.health', {}), healthAt = store.get('ms.healthAt', 0), healthRun = false;
// v15.9: 🔧 자동으로 고친 검색 주소 (사이트 이름 → 검색 주소 모양) · 원래 모양은 _search0 에 둠
let searchFix = store.get('ms.searchFix', {}), repairLog = store.get('ms.repairLog', []);
for (const s of ALL_SITES) if (searchFix[s.name] && s.search) { s._search0 = s._search0 || s.search; s.search = searchFix[s.name]; }
const HEALTH_MS = 24 * 3600e3;
const isBroken = s => /^(broken|app)$/.test((health[s.name] || {}).st || '');   // 깨짐·앱 방식은 결과 확인에서 건너뜀
function healthSites() { return ALL_SITES.filter(s => s.search && !isHidden(s) && !PAID.has(s.name) && !SILENT.has(s.name) && !s.linkOnly && !s.noCheck); }
const healthUrl = s => s.lang === 'zh' ? s.search.replace('{base}', baseOf(s)).replace('{q}', encodeURIComponent(s.zhT ? toZhT('做爱') : '做爱'))   // v29.8: 번체 사이트(PPP.Porn)는 번체로 — 간체로 물으면 0개라 '깨짐'으로 잘못 표시됐음
  : s.ctl ? s.search.replace('{base}', baseOf(s)).replace('{q}', encodeURIComponent(s.ctl)) : siteHref(s, 'sex', 'セックス', false);
async function runHealth(force = false) {
  if (!RES_OK || healthRun || (!force && Date.now() - healthAt < HEALTH_MS)) return;
  healthRun = true; renderHealth();
  const sites = healthSites(), res = {};
  let i = 0;
  const w = async () => { while (i < sites.length) { const s = sites[i++];
    let st = 'broken', why = '';
    try { const r = await fetch('/check?u=' + encodeURIComponent(healthUrl(s))).then(x => x.json());
      why = r.why || (r.code ? 'HTTP ' + r.code : '');
      // v20.6: 레딧 거절·이유 없는 실패(시간 초과·서버 오류)는 '막힘' (사이트는 살아 있음)
      st = r.st === 'yes' ? 'ok' : (r.why === 'blocked' || r.why === 'geo' || r.why === 'reddit' || r.err || (r.st === 'unk' && !r.why) || /Error|Timeout/.test(r.why || '')) ? 'blocked' : r.why === 'js-or-empty' ? 'app' : 'broken';
    } catch { st = 'blocked'; }
    // v20.6: 한 번 실패로는 ⚠ 안 붙임 — 두 번 연달아 결과가 안 나와야 '깨짐' (처음은 ? 확인 필요 · 미리보기는 계속 씀)
    if (st === 'broken' && !/^(broken|unsure)$/.test((health[s.name] || {}).st || '')) st = 'unsure';
    res[s.name] = { st, t: Date.now(), why }; renderHealth(res, sites.length); } };
  await Promise.all([w(), w(), w(), w()]);
  const n = Object.values(res), blocked = n.filter(x => x.st === 'blocked').length;
  if (blocked > n.length / 2) for (const k of Object.keys(res)) if (res[k].st === 'broken') res[k].st = 'unsure';   // VPN 꺼짐으로 보고 깨짐 표시 안 함
  health = res; healthAt = Date.now(); healthRun = false;
  store.set('ms.health', health); store.set('ms.healthAt', healthAt);
  renderHealth(); render();
  repairBroken();
}
// v15.9: 🔧 깨진 곳 고치기 — ① 옛 주소가 새 주소로 넘겨주면 그 주소로 (자동) ② 같은 주소에서 다른 검색 주소 모양이 되면 그걸로 (자동)
//   ③ 다른 도메인 후보는 가짜 사이트일 수 있어서 자동으로 안 바꾸고 '확인 필요'로 보여줌
let repairRun = false, repairCands = {};
async function repairBroken() {
  if (!RES_OK || repairRun) return;
  const targets = healthSites().filter(s => ['broken', 'blocked'].includes((health[s.name] || {}).st) && !/reddit|redgifs|fikfap|novelpia|joara|literotica/i.test(baseOf(s))).slice(0, 12);
  if (!targets.length) return;
  repairRun = true; renderHealth();
  for (const s of targets) {
    let fixed = '';
    try {
      const r = await fetch('/find?u=' + encodeURIComponent(baseOf(s))).then(x => x.json());
      if (r.moved) { useMirror(s.name, r.moved); fixed = '새 주소 ' + new URL(r.moved).host; }
      else if (r.alive && (health[s.name] || {}).st === 'broken' && s.search) {
        const q = s.lang === 'ja' ? 'セックス' : s.lang === 'zh' ? '做爱' : 'sex';
        const f = await fetch('/repair?u=' + encodeURIComponent(baseOf(s)) + '&w=' + encodeURIComponent(q)).then(x => x.json());
        if (f.ok && f.ok[0]) { s._search0 = s._search0 || s.search; s.search = f.ok[0].search; searchFix[s.name] = s.search; store.set('ms.searchFix', searchFix); fixed = '검색 주소 ' + s.search.replace('{base}', ''); }
      } else if ((r.ok || []).length) repairCands[s.name] = r.ok.slice(0, 3);
    } catch {}
    if (fixed) { health[s.name] = { st: 'ok', t: Date.now(), fixed }; repairLog = [{ name: s.name, fixed, t: Date.now() }, ...repairLog].slice(0, 30); store.set('ms.repairLog', repairLog); store.set('ms.health', health); }
    renderHealth();
  }
  repairRun = false; renderHealth(); render();
}
// v31.1: 🩺 진단 저장 — 폰 서버가 그 사이트 검색 화면을 '다운로드/jarvis-diag'에 파일로 저장 (서버 11.7) → 채팅에 ＋로 첨부하면 화면 구조를 보고 고칠 수 있음
let diagLast = null;
function diagRow(bad) {
  const row = Object.assign(document.createElement('div'), { className: 'hint diag-row' });
  const names = [...new Set([...bad, ...ALL_SITES.filter(s => s.search && !s.linkOnly).map(s => s.name)])];
  const sel = document.createElement('select');
  for (const n of names) sel.append(Object.assign(document.createElement('option'), { value: n, textContent: (bad.includes(n) ? '⚠ ' : '') + n }));
  const go = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '📄 진단 저장' });
  const out = Object.assign(document.createElement('div'), { className: 'hint' });
  const show = () => { if (!diagLast) return out.replaceChildren();
    const cp = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '📋 요약 복사' });
    cp.addEventListener('click', () => { const t = JSON.stringify(diagLast.sum); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { cp.textContent = '✅ 복사됨 — 채팅에 붙여넣기'; }, () => prompt('복사해서 채팅에 붙여넣기', t)); });
    out.replaceChildren(`✅ 저장: 다운로드/jarvis-diag/${diagLast.name} (${Math.round(diagLast.size / 1024)}KB) — 채팅에서 ＋(첨부)로 이 파일을 보내 주세요 · 첨부가 안 되면 요약 복사 `, cp); };
  go.addEventListener('click', async () => {
    const s = ALL_SITES.find(x => x.name === sel.value); if (!s) return;
    if (verLt(srvVer, '11.7')) { out.textContent = '서버가 옛날 버전이에요 — [서버 업데이트]를 먼저 눌러 주세요 (11.7 필요)'; return; }
    go.disabled = true; out.textContent = '받는 중…';
    try { const r = await (await fetch('/diag?u=' + encodeURIComponent(healthUrl(s)) + '&n=' + encodeURIComponent(s.name))).json(); diagLast = r.ok ? r : null; if (!r.ok) out.textContent = '저장 못 했어요'; else show(); }
    catch (e) { out.textContent = '저장 못 했어요 (서버 연결)'; }
    go.disabled = false; });
  row.append('📄 진단 파일 (안 되는 사이트를 고칠 때): ', sel, ' ', go, out); show();
  return row;
}
function renderHealth(partial, total) {
  const box = $('healthBox'); if (!box) return;
  const h = partial || health, v = Object.entries(h);
  const c = st => v.filter(([, x]) => x.st === st).map(([k]) => k);
  const head = healthRun ? `🩺 확인 중… ${v.length}/${total || healthSites().length}곳`
    : healthAt ? `🩺 ✅ 정상 ${c('ok').length} · 🚫 막힘 ${c('blocked').length} · ⚠ 깨짐 ${c('broken').length} · 📱 앱 방식 ${c('app').length}${c('unsure').length ? ` · ? ${c('unsure').length}` : ''} · ${new Date(healthAt).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' })} 확인`
    : '🩺 아직 확인 안 함';
  const kids = [Object.assign(document.createElement('div'), { textContent: head })];
  if (!healthRun && c('broken').length) kids.push(Object.assign(document.createElement('div'), { className: 'hint', textContent: '⚠ 깨짐 (검색에서 건너뜀): ' + c('broken').join(' · ') }));
  if (!healthRun && c('app').length) kids.push(Object.assign(document.createElement('div'), { className: 'hint', textContent: '📱 앱 방식 (화면을 스크립트로 그려서 결과를 못 읽음 · 사이트 버튼으로 들어가면 돼요 · 결과 확인에서 건너뜀): ' + c('app').join(' · ') }));
  if (!healthRun && c('blocked').length) kids.push(Object.assign(document.createElement('div'), { className: 'hint', textContent: '🚫 막힘 (VPN을 켜면 될 수 있음): ' + c('blocked').join(' · ') }));
  if (!healthRun && c('unsure').length && c('blocked').length > Object.keys(health).length / 2) kids.push(Object.assign(document.createElement('div'), { className: 'hint', textContent: '절반 넘게 막혀서 VPN이 꺼진 것 같아요 — 깨짐 판단은 미뤘어요. VPN을 켜고 지금 확인을 눌러 보세요.' }));
  if (repairRun) kids.push(Object.assign(document.createElement('div'), { className: 'hint', textContent: '🔧 깨진 곳 고치는 중… (새 주소·검색 주소 찾기)' }));
  const fixedNow = v.filter(([, x]) => x.fixed);
  if (!healthRun && fixedNow.length) kids.push(Object.assign(document.createElement('div'), { className: 'hint', textContent: '🔧 고침: ' + fixedNow.map(([k, x]) => `${k} (${x.fixed})`).join(' · ') }));
  for (const [name, cands] of Object.entries(repairCands)) {
    const row = Object.assign(document.createElement('div'), { className: 'hint' });
    row.append(`🔍 ${name} 새 주소 후보 (가짜일 수 있어서 열어보고 고르세요): `);
    for (const cd of cands) {
      const a = Object.assign(document.createElement('a'), { href: cd.url, target: '_blank', rel: 'noopener noreferrer', textContent: new URL(cd.url).host });
      const u = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '이 주소 쓰기' });
      u.style.cssText = 'padding:1px 8px;font-size:12px;margin:0 6px 0 4px';
      u.addEventListener('click', () => { useMirror(name, cd.url); delete repairCands[name]; health[name] = { st: 'ok', t: Date.now(), fixed: '새 주소 ' + new URL(cd.url).host }; store.set('ms.health', health); renderHealth(); });
      row.append(a, u);
    }
    kids.push(row);
  }
  if (Object.keys(searchFix).length) { const rb = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: `🔧 고친 검색 주소 되돌리기 (${Object.keys(searchFix).length})` });
    rb.addEventListener('click', () => { for (const s of ALL_SITES) if (s._search0) s.search = s._search0; searchFix = {}; store.set('ms.searchFix', {}); renderHealth(); render(); }); kids.push(rb); }
  if (!healthRun) kids.push(diagRow(c('broken').concat(c('blocked'), c('app'), c('unsure'))));
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '지금 확인', disabled: healthRun });
  b.addEventListener('click', () => runHealth(true));
  kids.push(b);
  box.replaceChildren(...kids);
}
setTimeout(() => { renderHealth(); runHealth(); }, 15000);
// v18.1: 🇰🇷 한국어 사이트는 한글 그대로 찾음 → 질내사정을 골라도 '질싸'·'중출'로 쓴 글은 안 나옴
//   그래서 같은 뜻 묶음(04 SYN_GROUPS)의 다른 말 최대 2개로 한 번씩 더 찾아 미리보기에 합침 (해외 사이트는 이미 같은 말로 찾아서 안 함)
function koSynVariants() {
  const alts = parts.filter(p => HANGUL_RE.test(p.src) && synOf(p.src))
    .map(p => [p.src, synOf(p.src).filter(w => w !== p.src && !w.includes(' '))]).filter(x => x[1].length);
  if (!alts.length) return [];
  const query = $('english').value.trim(), ja = jaQuery(), nomo = $('nomo').checked, out = [];
  const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const s of ALL_SITES.filter(s => s.lang === 'ko' && s.search && !isHidden(s) && !isBroken(s))) {
    const u = siteHref(s, query, ja, nomo);
    if (!resInfo[u]) continue;
    const vs = [];
    for (let k = 0; k < 2; k++) {
      let v = u, q = HREF_Q.get(u) || '';
      for (const [src, al] of alts) {
        if (k >= al.length) continue;
        const re = new RegExp('(^|=|%20|/|\\+)' + esc(encodeURIComponent(src)) + '(?=%20|&|/|\\+|$)');
        if (re.test(v)) { v = v.replace(re, '$1' + encodeURIComponent(al[k])); q = q.split(' ').map(t => t === src ? al[k] : t).join(' '); }
      }
      if (v !== u && !vs.includes(v)) { vs.push(v); if (q) HREF_Q.set(v, q); }
    }
    if (vs.length) out.push([u, vs]);
  }
  return out;
}
// v18.8: 🌏 나라 사이트(태국·베트남·중화권·필리핀)는 그 나라 말로 찾음 → 결과가 10개 안 되면 '나라 이름 + 영어'로도 한 번 더 찾아 미리보기 뒤에 붙임
//   (실측: Pornhub 태국 '첫날밤 신부' 태국어 8개 · 영어였을 땐 35개 — 0개가 아니라서 ✂ 줄여 찾기도 안 돌았음)
const FEW_PRE = { th: 'thai', vi: 'vietnamese', zh: 'chinese', ph: 'pinay' };
function fewVariants() {
  const query = $('english').value.trim(), ja = jaQuery(), nomo = $('nomo').checked, out = [];
  if (!query || findCodes(query).length) return out;
  for (const s of ALL_SITES.filter(s => FEW_PRE[s.lang] && s.search && !isHidden(s) && !isBroken(s))) {
    const u = siteHref(s, query, ja, nomo), info = resInfo[u];
    if (!info || !(info.st === 'yes' || info.st === 'no') || (info.items || []).length >= 10) continue;
    const pre = FEW_PRE[s.lang], q = new RegExp('\\b' + pre + '\\b', 'i').test(query) ? query : pre + ' ' + query;
    const v = s.search.replace('{base}', baseOf(s)).replace('{q}', encodeURIComponent(q));
    if (v !== u) { HREF_Q.set(v, q); out.push([u, [v]]); }
  }
  return out;
}
// 대조용 주소: 같은 사이트에 흔한 단어(sex / セックス)로 검색 → '없음' 판정이 진짜인지 서버가 확인
const resCtl = {};
let resBarT = 0;
function resTargetPairs() {
  const query = $('english').value.trim(), ja = jaQuery(), nomo = $('nomo').checked;
  return ALL_SITES.filter(s => s.search && !isHidden(s) && !PAID.has(s.name) && !SILENT.has(s.name) && !zhDupSkip(s) && !isBroken(s) && (query || koOnlySite(s)))
    .map(s => [siteHref(s, query, ja, nomo), s.lang === 'zh' ? s.search.replace('{base}', baseOf(s)).replace('{q}', encodeURIComponent('做爱'))
      : s.ctl ? s.search.replace('{base}', baseOf(s)).replace('{q}', encodeURIComponent(s.ctl)) : siteHref(s, 'sex', 'セックス', false)]);   // ctl: 사이트별 대조 단어   // 중국어 사이트 대조 검색은 做爱
}
// ⚡ Cloudflare 등으로 서버 확인이 막힌 사이트(주소)는 30분 동안 다시 묻지 않음 → 요청·시간 절약
//    (사이트 버튼은 그대로 열림 · '다시 확인'을 누르면 바로 다시 물어봄 · VPN 위치 차단(geo)은 VPN을 바꿀 수 있어서 기억 안 함)
const blockedHosts = {};
const BLOCK_MS = 30 * 60 * 1000;
const hostOf = u => { try { return new URL(u).hostname; } catch { return ''; } };
const isBlockedNow = u => { const t = blockedHosts[hostOf(u)]; return !!t && Date.now() - t < BLOCK_MS; };
// v25.2: 📊 사이트 품질 기억 — 검색할 때마다 '결과가 나왔나 · 움직이는 미리보기가 있나'를 사이트별로 기억 (최근 것일수록 크게)
//   미리보기에서 사이트를 번갈아 섞는 순서에만 씀: 늘 0개·미리보기 없는 사이트는 뒤로 (빼지 않음 · 이 폰에만 저장)
let siteRec = store.get('ms.siteRec', {}), _sqKey = '';
function recordSiteQuality() {
  if (trendActive() || regionOn()) return;
  const query = $('english').value.trim(), ja = jaQuery(), nomo = $('nomo').checked;
  const key = query + '|' + ja + '|' + nomo; if (key === _sqKey) return; _sqKey = key;   // 같은 검색을 다시 확인해도 한 번만 셈
  let n = 0;
  for (const s of ALL_SITES) {
    if (!s.search) continue;
    const info = resInfo[siteHref(s, query, ja, nomo)];
    if (!info || (info.st !== 'yes' && info.st !== 'no')) continue;   // 확인 못 한 곳('?')은 기록 안 함
    const its = info.items || [], hit = info.st === 'yes' && its.length ? 1 : 0, pv = its.length ? its.filter(x => x.pv).length / its.length : 0;
    const r = siteRec[s.name] || { h: 0.5, p: 0.5, n: 0 };
    siteRec[s.name] = { h: +(r.h * 0.8 + hit * 0.2).toFixed(3), p: hit ? +(r.p * 0.8 + pv * 0.2).toFixed(3) : r.p, n: Math.min(99, r.n + 1) }; n++;
  }
  if (n) store.set('ms.siteRec', siteRec);
}
const siteQuality = name => { const r = siteRec[name]; return !r || r.n < 3 ? 0.5 : r.h * 0.6 + r.p * 0.4; };

async function checkResults() {
  const query = $('english').value.trim();
  if ((!query && !koOnly()) || !RES_OK) return;
  const run = ++resRun;
  // v27.8: 같은 검색어로 다시 확인할 땐 [더 보기]로 늘린 개수·불러온 쪽을 그대로 둠 (전에는 24개로 줄어 화면이 미리보기 아래로 밀렸음)
  { const k = query + '|' + $('keyword').value.trim(); if (k !== pvLimitKey) { pvLimitKey = k; pvLimit = 24; pvPage = 1; } }
  if (pvJpAltKey !== query) { pvJpAlt = []; pvJpDrop = 0; }
  if (pvDrop.key !== query) pvDrop = { key: query, qs: [] };
  { const kw = $('keyword').value.trim(); favPrev = favList.includes(kw) && favSnap[kw] ? new Set(favSnap[kw].seen) : null; }
  resTargetPairs().forEach(([u, c]) => { resCtl[u] = c; });
  { const keep = new Set([...resTargets(), ...uncTargets().map(x => x[1]), ...regionSources().map(x => x[2]), ...dropSources().map(x => x[2])]);
    const keys = Object.keys(resInfo);
    if (keys.length > 300) for (const k of keys.slice(0, keys.length - 200)) if (!keep.has(k)) { delete resInfo[k]; delete resCtl[k]; } }
  const todo = [...new Set([...resTargets(), ...uncTargets().map(x => x[1]), ...regionSources().map(x => x[2]), ...dropSources().map(x => x[2])])].filter(u => !resInfo[u] || resInfo[u].st === 'unk' || (resInfo[u].st === 'wait' && resInfo[u].run !== run))
    .filter(u => (SRV104 || !NEED104.test(u)) && (SRV107 || !NEED107.test(u)) && (SRV109 || !NEED109.test(u)) && (SRV110 || !NEED110.test(u)));   // v29.3: Pornolandia는 서버 10.9부터 미리보기   // v28.7: 옛 서버면 거르지 않은 결과가 나오니 확인 안 함
  // ↑ 앞 확인이 중간에 새 확인으로 바뀌면 그때 '확인 중'으로 남은 곳도 다시 맡음 (안 그러면 영영 '확인 중')
  todo.forEach(u => resInfo[u] = { st: 'wait', run });
  // 막힌 사이트는 묻지 않고 바로 '?'로
  for (let k = todo.length - 1; k >= 0; k--) if (isBlockedNow(todo[k])) { resInfo[todo[k]] = { st: 'unk', why: 'blocked', skipped: true }; todo.splice(k, 1); }
  const jpTube = new Set(regionSources().filter(x => /🇰🇷|🇯🇵|🇨🇳|🇹🇭|🇵🇭|🇻🇳|🇧🇷|🇨🇴|🇲🇽|🇨🇿|🇷🇺|🇺🇦/.test(x[0]) && /xvideos|xnxx/.test(x[2])).map(x => x[2]));   // 원래 제목(번역 전)으로 받기
  paintAllRes();
  HARD_VARS.clear();
  const staleU = [];   // v32.4: 서버가 기억해 둔(10분~1시간 전) 결과를 준 곳 → 끝나고 새 결과를 다시 받아 덧붙임
  const got1 = (u, r) => {
    if (r && r.stale) staleU.push(u);
    if (!r) resInfo[u] = { st: 'unk', why: 'slow' };
    else { resInfo[u] = { st: r.st || 'unk', n: r.n || 0, items: r.items || [], hid: r.hid || 0, hidk: r.hidk || null, why: r.why || '', alt: r.alt || '' };
      if (r.st === 'unk' && (r.why === 'blocked' || r.why === 'reddit')) blockedHosts[hostOf(u)] = Date.now(); }
    document.querySelectorAll('.section a.site-btn').forEach(a => { if (a.href === u) paintRes(a); });
    clearTimeout(resBarT); resBarT = setTimeout(renderResBar, 300);   // v19.1: 결과마다 말고 몰아서
    schedulePreview();
  };
  if (SRV121) await checkBatch(todo.map(u => ({ u, c: resCtl[u] || '', o: jpTube.has(u) ? 1 : 0, w: HREF_Q.get(u) || '' })), got1, () => run === resRun);
  else {
  let i = 0;
  const worker = async () => {
    while (i < todo.length && run === resRun) {
      const u = todo[i++];
      try { got1(u, await checkFetch('/check?u=' + encodeURIComponent(u) + '&c=' + encodeURIComponent(resCtl[u] || '') + (jpTube.has(u) ? '&o=1' : '') + '&w=' + encodeURIComponent(HREF_Q.get(u) || ''))); }
      catch (e) { resInfo[u] = { st: 'unk', why: e && e.name === 'AbortError' ? 'slow' : '' }; got1(u, resInfo[u]); }
    }
  };
  await Promise.all(Array.from({ length: 12 }, worker));
  }
  if (SRV124 && staleU.length && run === resRun) freshMerge(staleU.splice(0), run, jpTube);
  // 🔀 전체: 결과가 있던 사이트만 하드·극한 주소로 한 번 더 (검색어 끝에 강도 말을 붙인 주소)
  const koSyn = run === resRun ? [...koSynVariants(), ...fewVariants()] : [];   // v18.1: 한국어 사이트 같은 뜻 말 · v18.8: 결과 적은 나라 사이트는 영어로도
  if (run === resRun && (hardExtra().length || koSyn.length)) {
    const extra = [];
    if (hardExtra().length) for (const u of [...new Set([...resTargets(), ...regionSources().map(x => x[2])])]) {
      const q = HREF_Q.get(u), info = resInfo[u];
      if (!q || !info || info.st !== 'yes') continue;
      const enc = encodeURIComponent(q), vs = [];
      for (const lv of hardExtra()) {
        const q2 = hardWrapLv(q, null, lv);
        if (q2 === q || !u.includes(enc)) continue;
        const v = u.replace(enc, encodeURIComponent(q2));
        HREF_Q.set(v, q2); vs.push(v);
        if (!resInfo[v]) extra.push([v, u]);
      }
      if (vs.length) HARD_VARS.set(u, vs);
    }
    for (const [u, vs] of koSyn) { HARD_VARS.set(u, [...(HARD_VARS.get(u) || []), ...vs]); for (const v of vs) if (!resInfo[v]) extra.push([v, u]); }
    const got2 = (v, r) => { if (r && r.stale) staleU.push(v); resInfo[v] = r ? { st: r.st || 'unk', n: r.n || 0, items: r.items || [], hid: r.hid || 0, hidk: r.hidk || null, why: r.why || '', alt: r.alt || '' } : { st: 'unk' }; schedulePreview(); };
    if (SRV121) await checkBatch(extra.map(([v, base]) => ({ u: v, c: '', o: jpTube.has(base) ? 1 : 0, w: HREF_Q.get(v) || '' })), got2, () => run === resRun);
    else {
    let k = 0;
    const w2 = async () => {
      while (k < extra.length && run === resRun) {
        const [v, base] = extra[k++];
        try { got2(v, await checkFetch('/check?u=' + encodeURIComponent(v) + (jpTube.has(base) ? '&o=1' : '') + '&w=' + encodeURIComponent(HREF_Q.get(v) || ''))); }
        catch { got2(v, null); }
      }
    };
    await Promise.all(Array.from({ length: 12 }, w2));
    }
    if (SRV124 && staleU.length && run === resRun) freshMerge(staleU.splice(0), run, jpTube);
  }
  if (run === resRun) recordSiteQuality();
  if (run === resRun) { seqKey = ''; renderSeqBar(); saveFavSnap(); document.querySelectorAll('.section.open').forEach(sortByRes); }
  if (run === resRun) { const ut = uncTargets();
    if (ut.length && ut.every(([, u]) => (resInfo[u] || {}).st === 'unk')) { uncBlocked = true; pvSig = ''; renderPreview(); } }
  // 🇯🇵 일본만인데 일본 작품이 적으면: 일본식 표현·더 넓은 검색어로 한 번 더 (검색어마다 한 번만)
  if (run === resRun && pvJp && pvJpAltKey !== query && previewData().cards.length < 24) {
    pvJpAlt = jpAltQueries(); pvJpAltKey = query;
    if (pvJpAlt.length) checkResults();
  }   // 차례로 열기 목록을 결과 있는 곳 위주로 다시 짬 · 즐겨찾기면 지금 결과 기억
}
