/* ───────── v12.0: 🧹 기록 지우기 (누를 때만) · 🔒 잠금 PIN ───────── */
$('clrGo').addEventListener('click', () => {
  const what = [$('clrHist').checked && '최근 검색어', $('clrSeen').checked && '본 영상', $('clrBad').checked && '뒤로 보낸 사이트', $('clrTaste').checked && '취향 학습'].filter(Boolean);
  if (!what.length || !confirm(what.join(' · ') + ' 을(를) 지울까요?')) return;
  if ($('clrHist').checked) { histList = []; store.set('ms.histList', []); unkLog = {}; store.set('ms.unkLog', {}); renderUnkLog(); }   // v25.2: 자주 빠진 말도 검색어라 같이
  if ($('clrSeen').checked) { seenMap = {}; store.set('ms.seen', {}); recentWatch = []; store.set('ms.recentWatch', []); watchPct = {}; store.set('ms.pct', {}); watchPos = {}; store.set('ms.pos', {}); renderRecent(); }
  if ($('clrBad').checked) { badSites = {}; store.set('ms.badSites', {}); siteRec = {}; store.set('ms.siteRec', {}); }   // v25.2: 사이트 품질 순서도
  if ($('clrTaste').checked) { taste = { sites: {}, words: {}, n: 0 }; store.set('ms.taste', taste); watchW = {}; store.set('ms.watchW', {}); watchSite = {}; store.set('ms.watchSite', {}); pvRate = {}; store.set('ms.vrate', {}); updateTasteInfo(); }
  pvSig = ''; renderPreview(); renderPanel();
});
const pinHash = v => { let h = 2166136261; for (const ch of 'jv|' + v) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };
function pinInfo() { $('pinInfo').textContent = store.get('ms.pin', '') ? '켜짐' : '꺼짐'; }
$('pinSet').addEventListener('click', () => { const v = $('pinNew').value.trim(); if (!/^\d{4,8}$/.test(v)) return alert('숫자 4~8자리로 넣어 주세요'); store.set('ms.pin', pinHash(v)); $('pinNew').value = ''; pinInfo(); });
$('pinOff').addEventListener('click', () => { if (store.get('ms.pin', '') && confirm('잠금을 끌까요?')) { store.set('ms.pin', ''); pinInfo(); } });
function lockNow() {
  if (!store.get('ms.pin', '') || $('lockScreen')) return;
  const box = Object.assign(document.createElement('div'), { id: 'lockScreen', className: 'lock-screen' });
  const inp = Object.assign(document.createElement('input'), { type: 'password', inputMode: 'numeric', maxLength: 8, autocomplete: 'off' });
  const msg = Object.assign(document.createElement('div'), { className: 'msg', textContent: '🔒 PIN을 넣어 주세요' });
  inp.addEventListener('input', () => {
    if (pinHash(inp.value) === store.get('ms.pin', '')) { box.remove(); document.body.style.overflow = ''; }
    else if (inp.value.length >= 8) { inp.value = ''; msg.textContent = '틀렸어요'; }
  });
  box.append(Object.assign(document.createElement('div'), { textContent: '자비스', style: 'font-size:22px;font-weight:700' }), inp, msg);
  document.body.appendChild(box); document.body.style.overflow = 'hidden';
  if (store.get('ms.fp', '') && fpOk()) {   // 👆 지문 먼저 (취소하면 PIN)
    const fb = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '👆 지문으로 열기' });
    const go = async () => { msg.textContent = '👆 지문을 대 주세요'; if (await fpUnlock()) { box.remove(); document.body.style.overflow = ''; } else msg.textContent = '지문이 안 됐어요 · PIN을 넣거나 다시 눌러 주세요'; };
    fb.addEventListener('click', go); box.append(fb); setTimeout(go, 300);
  } else setTimeout(() => inp.focus(), 50);
}
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); stopMotion(); }
  else if (hiddenAt && Date.now() - hiddenAt > 60e3) lockNow();
});
// v12.4: 👆 지문(폰 화면 잠금)으로 풀기 — 브라우저 패스키(WebAuthn) · PIN은 그대로 예비로 남음
//   패스키는 주소가 이름(localhost)이어야 함: 127.0.0.1·파일로 열면 안 됨
const fpOk = () => !!(window.PublicKeyCredential && navigator.credentials && window.isSecureContext && location.hostname === 'localhost');
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
function fpInfo() {
  const on = !!store.get('ms.fp', '');
  $('fpInfo').textContent = on ? '👆 지문 켜짐 (안 되면 PIN으로 열어요)'
    : fpOk() ? '먼저 PIN을 설정한 뒤 켜세요. 폰에 지문(화면 잠금)이 등록돼 있어야 해요.'
    : location.protocol === 'file:' ? '파일로 연 화면에서는 안 돼요. 자비스 서버 주소 http://localhost:' + (location.port || 8765) + ' 로 열어야 해요.'
    : location.hostname === '127.0.0.1' ? '주소를 127.0.0.1 대신 http://localhost:' + location.port + ' 로 열어야 해요. (주소가 바뀌면 이 브라우저 기록이 따로라서, 먼저 백업하고 새 주소에서 불러오세요)'
    : '이 브라우저에서는 지문 잠금을 쓸 수 없어요.';
}
$('fpSet').addEventListener('click', async () => {
  if (!store.get('ms.pin', '')) return alert('먼저 PIN을 설정해 주세요 (지문이 안 될 때 쓰는 예비)');
  if (!fpOk()) { fpInfo(); return alert($('fpInfo').textContent); }
  try {
    const cred = await navigator.credentials.create({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: '자비스', id: location.hostname },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'jarvis', displayName: '자비스' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000 } });
    store.set('ms.fp', b64(cred.rawId)); fpInfo(); alert('👆 지문 잠금을 켰어요');
  } catch (e) { alert('지문 등록이 안 됐어요: ' + (e.name || e.message)); }
});
$('fpOff').addEventListener('click', () => { if (store.get('ms.fp', '') && confirm('지문 잠금을 끌까요? (PIN은 남아요)')) { store.set('ms.fp', ''); fpInfo(); } });
async function fpUnlock() {
  const id = store.get('ms.fp', '');
  if (!id || !fpOk()) return false;
  try {
    await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rpId: location.hostname,
      allowCredentials: [{ type: 'public-key', id: unb64(id) }], userVerification: 'required', timeout: 60000 } });
    return true;   // 폰이 지문(또는 화면 잠금)을 확인했을 때만 성공함
  } catch { return false; }
}
pinInfo(); fpInfo(); lockNow();
/* ───────── 빠른 숨김: 🙈 버튼 또는 Esc ───────── */
let hideMode = store.get('ms.hideMode', 'cover');
$('hideMode').value = hideMode;
$('hideMode').addEventListener('change', () => { hideMode = $('hideMode').value; store.set('ms.hideMode', hideMode); });
function setCover(on) {
  if (on && hideMode === 'away') { try { stopMotion(); if (ownVideo) ownVideo.pause(); } catch {} location.href = 'https://www.google.com/'; return; }   // 뒤로가기로 돌아옴
  if (on && hideMode === 'calc') { $('calc').hidden = false; document.body.style.overflow = 'hidden'; try { if (ownVideo) ownVideo.pause(); stopMotion(); } catch {} document.activeElement?.blur(); return; }
  if (!on) { $('calc').hidden = true; document.body.style.overflow = ''; }
  $('cover').hidden = !on; if (on) document.activeElement?.blur();
}
// 가짜 계산기: 진짜로 계산도 됨 · '=' 를 0.8초 이상 누르면 돌아옴
{ let cur = '0';
  const out = () => { $('calcOut').textContent = cur; };
  const press = k => {
    if (k === 'C') cur = '0';
    else if (k === '=') { try { const v = Function('"use strict";return (' + cur.replace(/×/g, '*').replace(/÷/g, '/') + ')')(); cur = String(Math.round(v * 1e9) / 1e9); } catch { cur = '0'; } }
    else if (k === '⌫') cur = cur.length > 1 ? cur.slice(0, -1) : '0';
    else cur = (cur === '0' && /[0-9.]/.test(k) ? '' : cur) + k;
    out();
  };
  for (const k of ['C', '⌫', '÷', '×', '7', '8', '9', '-', '4', '5', '6', '+', '1', '2', '3', '=', '0', '.']) {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: k, className: k === '=' ? 'eq' : '' });
    if (k === '=') { let t = 0; b.addEventListener('pointerdown', () => { t = setTimeout(() => { t = 0; cur = '0'; out(); setCover(false); }, 800); }); b.addEventListener('pointerup', () => { if (t) { clearTimeout(t); t = 0; press('='); } }); b.addEventListener('pointerleave', () => { if (t) { clearTimeout(t); t = 0; } }); }
    else b.addEventListener('click', () => press(k));
    document.querySelector('#calc .calc-keys').appendChild(b);
  } }
$('hideBtn').addEventListener('click', () => setCover(true));
$('cover').addEventListener('click', () => setCover(false));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented) setCover($('cover').hidden); });

/* ───────── 백업 / 불러오기 ───────── */
// v16.0: 백업 내용 만들기 (버튼·자동 백업 같이 씀) · ls = 설정·기록 전체 (잠금 번호·지문은 빼고)
const BACKUP_SKIP = /^ms\.(pin|fp)$/;
async function makeBackup() {
  let codes = null;   // v14.6: 품번 모음(서버 codes.json)도 같이 — 직접 추가 품번·묶음·✏ 내 설명·계정
  if (RES_OK) try { const d = await fetch('/codes').then(r => r.json());
    codes = { accounts: d.accounts || [], kinds: d.kinds || {}, manual: (d.items || []).filter(x => x.manual).map(x => ({ code: x.codes[0], grp: x.acc })), memos: (d.items || []).filter(x => x.memo && x.codes[0]).map(x => ({ code: x.codes[0], memo: x.memo })) }; } catch {}
  const ls = {};
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('ms.') && !BACKUP_SKIP.test(k)) ls[k] = localStorage.getItem(k); } } catch {}
  return { app: 'multi-search', v: 2, at: Date.now(), codes, userDict, extraMirrors, history: histOn ? histList : [], favs: favList, taste, watch: window.__watchExport ? window.__watchExport() : [], ls };
}
$('exportBtn').addEventListener('click', async () => {
  const data = await makeBackup(), codes = data.codes;
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'multi-search-backup.json' });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  $('backupMsg').textContent = '백업 파일을 저장했어요.' + (codes ? ` (품번 직접 추가 ${codes.manual.length}개 · 내 설명 ${codes.memos.length}개 포함)` : '');
});
$('importBtn').addEventListener('click', () => $('importFile').click());
$('importFile').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try { $('backupMsg').textContent = await applyBackup(JSON.parse(await file.text())); }
  catch (err) { $('backupMsg').textContent = '불러오기 실패: 올바른 백업 파일이 아니에요.'; }
});
async function applyBackup(d) {
  {
    if (!d || d.app !== 'multi-search') throw new Error('형식이 다름');
    const isObj = o => o && typeof o === 'object' && !Array.isArray(o);
    let nd = 0, nm = 0;
    if (isObj(d.userDict)) for (const [k, v] of Object.entries(d.userDict)) {
      const arr = asArr(v).filter(x => typeof x === 'string' && x.trim());
      if (typeof k === 'string' && k.trim() && arr.length) { userDict[k.trim()] = arr; nd++; }
    }
    if (isObj(d.extraMirrors)) for (const [k, v] of Object.entries(d.extraMirrors)) {
      for (const u of asArr(v)) {
        try {
          const o = new URL(u).origin;
          if (!/^https?:/.test(o)) continue;
          (extraMirrors[k] ||= []).includes(o) || (extraMirrors[k].push(o), nm++);
        } catch {}
      }
    }
    if (d.codes && RES_OK) try {   // v14.6: 품번 모음 되살리기
      const c = d.codes;
      for (const a of (c.accounts || []).filter(x => typeof x === 'string')) await fetch('/codes?add=' + encodeURIComponent(a));
      const byGrp = new Map(); for (const m of (c.manual || [])) if (m && m.code) { const g = String(m.grp || '직접 추가').slice(0, 20); if (!byGrp.has(g)) byGrp.set(g, []); byGrp.get(g).push(m.code); }
      for (const [g, list] of byGrp) await fetch('/codes?addcodes=' + encodeURIComponent(list.join(',')) + '&grp=' + encodeURIComponent(g));
      for (const m of (c.memos || [])) if (m && m.code && m.memo) await fetch('/codes?memo=' + encodeURIComponent(m.code) + '&text=' + encodeURIComponent(String(m.memo).slice(0, 200)));
      for (const [a, k] of Object.entries(c.kinds || {})) await fetch('/codes?kind=' + encodeURIComponent(a + ':' + k));
      codesData = null;
    } catch {}
    if (Array.isArray(d.history) && histOn)
      histList = [...new Set([...histList, ...d.history.filter(h => typeof h === 'string')])].slice(0, 20);
    if (d.taste && typeof d.taste === 'object') {
      for (const kind of ['sites', 'words']) for (const [k, v] of Object.entries(d.taste[kind] || {})) {
        if (typeof k !== 'string' || !v || typeof v.c !== 'number') continue;
        const cur = taste[kind][k] || { c: 0, t: 0 };
        taste[kind][k] = { c: cur.c + Math.max(0, Math.min(v.c, 1e5)), t: Math.max(cur.t, +v.t || 0) };
      }
      taste.n = (taste.n || 0) + (+d.taste.n || 0);
      store.set('ms.taste', taste);
    }
    if (Array.isArray(d.watch) && window.__watchImport) window.__watchImport(d.watch);
    if (Array.isArray(d.favs)) favList = [...new Set([...favList, ...d.favs.filter(h => typeof h === 'string')])].slice(0, 50);
    store.set('ms.userDict', userDict); store.set('ms.extraMirrors', extraMirrors); store.set('ms.histList', histList); store.set('ms.favs', favList);
    // v16.0: 설정·기록 전체 — 지금 폰에 없는 것만 채움 (있는 건 덮어쓰지 않음)
    let nl = 0;
    if (isObj(d.ls)) for (const [k, v] of Object.entries(d.ls)) {
      if (typeof k !== 'string' || !k.startsWith('ms.') || BACKUP_SKIP.test(k) || typeof v !== 'string') continue;
      try { if (localStorage.getItem(k) === null) { localStorage.setItem(k, v); nl++; } } catch {}
    }
    rebuildDict(); renderUserDict(); renderMirrorUI(); renderPanel(); render();
    return `불러오기 완료: 단어 ${nd}개, 주소 ${nm}개` + (nl ? ` · 설정·기록 ${nl}개 (새로고침하면 전부 적용)` : '');
  }
}

/* ───────── v16.0: 📦 자동 백업 (하루 한 번 · 서버 5.3 · 폰 다운로드/jarvis-backup 폴더에 7일치) ───────── */
async function autoBackup(force = false) {
  if (!RES_OK || verLt(srvVer || '0', '5.3')) return renderAutoBackup('서버 5.3부터 돼요 (서버 업데이트를 눌러 주세요)');
  if (!force && Date.now() - store.get('ms.backupAt', 0) < 20 * 3600e3) return renderAutoBackup();
  try {
    const r = await fetch('/backup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(await makeBackup()) }).then(x => x.json());
    if (r.ok) { store.set('ms.backupAt', Date.now()); store.set('ms.backupDir', r.dir || ''); }
    renderAutoBackup(r.ok ? '' : '자동 백업 실패: ' + (r.err || ''));
  } catch { renderAutoBackup('자동 백업 실패 (서버 연결)'); }
}
async function renderAutoBackup(msg = '') {
  const box = $('autoBackupBox'); if (!box) return;
  const at = store.get('ms.backupAt', 0), dir = store.get('ms.backupDir', '');
  const head = Object.assign(document.createElement('div'), { textContent: msg || ('📦 자동 백업: ' + (at ? new Date(at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' 저장' : '아직 없음') + (dir ? ` · ${dir.replace(/^.*\/(Download\/)/, '$1')}` : '') + ' (하루 한 번 · 7일치)') });
  const now = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '지금 백업' });
  now.addEventListener('click', () => { now.disabled = true; autoBackup(true); });
  const kids = [head, now];
  if (RES_OK && !msg) try {
    const l = await fetch('/backup').then(x => x.json());
    if ((l.items || []).length) {
      const sel = Object.assign(document.createElement('select'), {});
      sel.append(new Option('되살리기…', ''), ...l.items.map(i => new Option(i.name.replace(/jarvis-backup-(\d{4})(\d\d)(\d\d)\.json/, '$1.$2.$3') + ` (${Math.ceil(i.size / 1024)}KB)`, i.name)));
      sel.addEventListener('change', async () => {
        const n = sel.value; if (!n || !confirm(n + ' 백업을 불러올까요? (지금 있는 건 지우지 않고 합쳐요)')) { sel.value = ''; return; }
        try { $('backupMsg').textContent = await applyBackup(await fetch('/backup?get=' + encodeURIComponent(n)).then(x => x.json())); }
        catch { $('backupMsg').textContent = '불러오기 실패'; }
        sel.value = '';
      });
      kids.push(sel);
    }
  } catch {}
  box.replaceChildren(...kids);
}

/* ───────── 시작 ───────── */
buildPlayer();
renderUserDict();
renderMirrorUI();
renderChips();
render();
updateNavFav(); requestAnimationFrame(updateNavActive);   // v24.1: 첫 화면 그린 뒤에 (처음 레이아웃 계산을 앞당기지 않게)
renderTabs();
renderPanel();
renderRelated();
renderMoodBar();
renderPlayBox();
openSet.forEach(id => $(id) && openSection(id, true));
// 미러가 여러 개인 사이트는 12시간마다 자동 점검
if (Date.now() - probeInfo.at > 12 * 3600 * 1000) probeAll(true);
// v16.0: ⚡ 검색어 없이 열면 지난번 '지금 뜨는'을 바로 보여주고 뒤에서 새로 받음 (저장분이 하루 안이고 나라·노모 조건이 같을 때)
if (RES_OK && !$('keyword').value.trim() && restoreTrendCache()) startTrend(false, true);
