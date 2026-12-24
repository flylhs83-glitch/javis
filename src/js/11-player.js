/* ───────── v12.5: 🎬 우리 플레이어 (XVideos·XNXX·XHamster) ─────────
   서버가 영상 파일 주소를 받아와서 직접 재생 → 장면 이동·±10초·보던 곳부터 이어보기·끝나면 정확히 다음 */
let ownVideo = null;
let watchPos = store.get('ms.pos', {});   // 영상 주소 → 보던 위치(초)
let watchPct = store.get('ms.pct', {});
let pvOwnOnly = store.get('ms.pvOwnOnly', false);   // v19.6: ▶ 내 플레이어만   // v18.2: 영상 주소 → 가장 멀리 본 곳(%)
// v14.9: RedTube·YouPorn·Tube8(서버 중계)·TNAFlix 추가
const ownPlayable = href => RES_OK && ((SRV93 && OWN_93.test(href.replace(/^https?:\/\//, ''))) || /(?:^|\.)(?:xvideos|xnxx|xhamster|redtube|youporn|tube8|tnaflix|eporner)\.[a-z]+\//i.test(href.replace(/^https?:\/\//, ''))
  || (SRV59 && OWN_59.test(href.replace(/^https?:\/\//, ''))) || (SRV60 && OWN_60.test(href.replace(/^https?:\/\//, ''))) || (SRV61 && OWN_61.test(href.replace(/^https?:\/\//, ''))) || (SRV62 && OWN_62.test(href.replace(/^https?:\/\//, ''))) || (SRV78 && OWN_78.test(href.replace(/^https?:\/\//, ''))) || (SRV80 && OWN_80.test(href.replace(/^https?:\/\//, ''))) || (SRV85 && OWN_85.test(href.replace(/^https?:\/\//, ''))) || (SRV98 && OWN_98.test(href.replace(/^https?:\/\//, ''))) || (SRV110 && OWN_110.test(href.replace(/^https?:\/\//, ''))) || (SRV112 && OWN_112.test(href.replace(/^https?:\/\//, ''))) || (SRV114 && OWN_114.test(href.replace(/^https?:\/\//, ''))) || (SRV119 && OWN_119.test(href.replace(/^https?:\/\//, ''))) || (SRV120 && OWN_120.test(href.replace(/^https?:\/\//, ''))) || (SRV122 && OWN_122.test(href.replace(/^https?:\/\//, '').split('?')[0])));
// v18.5: 서버 5.9부터 우리 플레이어 — Thumbzilla·YouJizz·PornOne + KVS 계열(서버가 쿠키 받아 파일 주소를 풀어 줌: PornTrex·ZBPorn·SexVid·XGroovy·AmaPorn)
//   실측: 미리보기 카드 4,569개 중 우리 플레이어 25% → 이 곳들로 약 17% 더
var SRV59 = false;   // var: 화면을 처음 그릴 때(서버 버전 받기 전)도 안전하게 · renderVersion에서 켬
const OWN_59 = /^(?:[a-z0-9-]+\.)?(?:thumbzilla\.com|youjizz\.com|pornone\.com|porntrex\.com|zbporn\.tv|sexvid\.xxx|xgroovy\.com|amaporn\.com)\//i;
var SRV85 = false;   // v23.7: 8.5부터 PervertTube·Heavy-R 앱 안 재생
var SRV60 = false, SRV61 = false, SRV62 = false, SRV78 = false, SRV80 = false;   // v22.6: 7.8부터 myfans 속보
const OWN_85 = /^(?:www\.)?(?:perverttube\.com|heavy-r\.com)\/video\//i;
const OWN_93 = /^adult\.contents\.fc2\.com\/article\/\d{5,8}\//i;   // v24.7: 9.3부터 FC2 공식 샘플을 우리 플레이어로
var SRV93 = false, SRV97 = false, SRV98 = false;
var SRV119 = false;   // v31.4: 서버 11.9부터 Xozilla·WatchMyGF
const OWN_119 = /^(?:www\.)?(?:xozilla\.com\/videos\/\d+|watchmygf\.me\/video\/)/i;
var SRV122 = false;   // v32.1: 서버 12.2부터 AnyPorn·XXXBunker·PornID 전부
const OWN_122 = /^(?:www\.)?(?:pornid\.xxx\/[a-z0-9-]+\.html|anyporn\.com\/\d+\/?$|xxxbunker\.com\/\d+\/?$)/i;   // v32.1: PornID 주소가 '이름.html'로 바뀜(40개 중 1개만 됐음) · AnyPorn · XXXBunker
var SRV124 = false;   // v32.4: 서버 12.4부터 기억해 둔 결과 표시 · 새 결과 기다렸다 받기
var SRV121 = false;   // v32.0: 서버 12.1부터 /checks (여러 곳 한 번에 확인)
var SRV120 = false;   // v31.9: 서버 12.0부터 DrTuber·VivaTube (Nuvid와 같은 플레이어 · Nuvid도 12.0에서 다시 됨)
const OWN_120 = /^(?:[a-z0-9-]+\.)?(?:drtuber\.com|vivatube\.com)\/video\/\d+/i;
var SRV104 = false, SRV107 = false, SRV109 = false, SRV110 = false, SRV111 = false, SRV112 = false, SRV114 = false;   // v28.7: 10.4부터 UkDevilz·AVJB (서버가 정식 작품만 남김 — 옛 서버면 이 두 곳은 확인 안 함)
const OWN_114 = /^(?:www\.)?(?:perfectgirls\.xxx\/video\/\d+|pornhat\.com\/video\/[a-z0-9-]+|pornobrasil\.com\/(?!category|tag|page|categorias?|videos?\/?$)[a-z0-9-]{12,}\/?$)/i;   // v30.0: PerfectGirls·PornHat(HLS) · PornoBrasil(XVideos 창 안 영상) — 서버 11.4
const OWN_112 = /^(?:www\.)?(?:(?:analdin|ah-me|mylust|shooshtime|3movs|amateur8)\.com\/videos\/\d+|(?:crocotube|porngem)\.com\/videos\/[a-z0-9-]+|inxxx\.com\/v\/|sunporno\.com\/v\/\d+|anysex\.com\/video\/\d+|pornid\.xxx\/video-|yaeby\.pro\/porno-video\/|amateurporn\.me\/videos\/\d+|cnnamador\.com\/(?!search|tags?\/|categor|page)[a-z0-9-]{8,}\/?$)/i;   // v29.7: 서버 11.2가 전체 영상을 찾아 줌 (실측으로 재생 확인한 16곳)
const OWN_110 = /^(?:www\.)?(?:tokyomotion\.net\/video\/\d+|91porny\.com\/video\/view\/|pornolandia\.xxx\/video\/\d+|(?:serviporno|porn300)\.com\/video\/|javbangers\.com\/video\/\d+|(?:v\.)?pornditt\.com\/videos\/\d+)/i;   // v29.7: 서버가 이미 파일을 찾아 주던 곳 — 화면이 안 쓰고 있었음 (11.0부터 전부)
const OWN_98 = /^(?:[a-z0-9-]+\.)?(?:nuvid\.(?:com|club)\/video\/\d+|noodlemagazine\.com\/watch\/)/i;   // v25.4: 서버 9.8부터 Nuvid · Noodlemagazine
const OWN_80 = /^(?:www\.)?(?:rule34video\.com\/video|fyptt\.to\/\d+)\//i;   // v23.1: 8.0부터 Rule34Video · Fyptt
const OWN_78 = /^(?:www\.)?(?:fans-sokuhou\.com\/v|upornia\.com|vjav\.com)\//i;   // myfans 속보 · Upornia · VJAV
   // v19.5: 6.2부터 PornDroids · XAsiat
const OWN_62 = /^(?:[a-z0-9-]+\.)?(?:porndroids\.com|xasiat\.com)\//i;   // v18.8: 6.1부터 LuxureTV·TwistedAsian·KoreanPornMovie·TubeOrigin
const OWN_61 = /^(?:[a-z0-9-]+\.)?(?:luxuretv\.com|twistedasian\.com|koreanpornmovie\.com|tubeorigin\.com)\//i;   // v18.6: 서버 6.0부터 txxx 계열(txxx·hclips·hotmovs)
const OWN_60 = /^(?:[a-z0-9-]+\.)?(?:txxx\.com|txxx\.me|hclips\.com|hotmovs\.com)\//i;
// 재생 창에서 틀 수 있나 (원래 플레이어 임베드 또는 우리 플레이어)
const canPlayIn = href => !!toEmbed(href) || ownPlayable(href);
const fmtSec = t => { t = Math.floor(t); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };
let _hlsLoad = null;
const loadHls = () => _hlsLoad || (_hlsLoad = new Promise((ok, no) => { const sc = Object.assign(document.createElement('script'), { src: 'https://cdnjs.cloudflare.com/ajax/libs/hls.js/1.5.13/hls.min.js' }); sc.onload = () => ok(window.Hls); sc.onerror = no; document.head.appendChild(sc); }));
// v12.9: 🎬 장면 그림 — 같은 영상을 뒤에서 하나 더 열어 장면 시간마다 멈춰서 작은 그림으로 (XVideos·XNXX·XHamster)
let sceneToken = 0;
async function captureScenes(v, shots) {
  const my = sceneToken, info = v._srcInfo;
  const tv = Object.assign(document.createElement('video'), { muted: true, preload: 'auto', playsInline: true });
  tv.referrerPolicy = 'no-referrer'; tv.style.cssText = 'position:fixed;left:-9999px;width:160px;height:90px';
  document.body.appendChild(tv);
  let h = null;
  try {
    if (info.kind === 'hls' && !tv.canPlayType('application/vnd.apple.mpegurl')) { const Hls = await loadHls(); h = new Hls({ startLevel: 0, capLevelToPlayerSize: true, maxBufferLength: 4 }); h.loadSource(info.src); h.attachMedia(tv); }
    else tv.src = info.src;
    await new Promise((ok, no) => { tv.addEventListener('loadeddata', ok, { once: true }); tv.addEventListener('error', no, { once: true }); setTimeout(no, 15000); });
    for (const [t, cv] of shots) {
      if (my !== sceneToken || !cv.isConnected) break;
      tv.currentTime = Math.min(Math.max(1, t + 3), (tv.duration || t + 4) - 1);   // 장면 시작 3초 뒤 (검은 화면 피함)
      await new Promise(ok => { tv.addEventListener('seeked', ok, { once: true }); setTimeout(ok, 7000); });
      await new Promise(ok => setTimeout(ok, 120));
      try { cv.getContext('2d').drawImage(tv, 0, 0, cv.width, cv.height); cv.classList.add('on'); } catch {}
    }
  } catch {}
  if (h) h.destroy();
  tv.removeAttribute('src'); try { tv.load(); } catch {} tv.remove();
}
// v31.3: 재생이 안 될 때 📄 진단 저장 — 폰 서버가 받은 영상 페이지 + 영상 파일 찾기 결과를 다운로드/jarvis-diag에 (채팅에 첨부하면 고칠 수 있음)
function playDiagBtn(c) {
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '📄 진단 저장' });
  const out = Object.assign(document.createElement('div'), { className: 'hint' });
  b.addEventListener('click', async () => {
    if (verLt(srvVer, '11.8')) { out.textContent = '서버가 옛날 버전이에요 — [서버 업데이트]를 먼저 눌러 주세요 (11.8 필요)'; return; }
    b.disabled = true; out.textContent = '받는 중…';
    try { const r = await (await fetch('/diag?p=1&u=' + encodeURIComponent(c.href) + '&n=' + encodeURIComponent(c.site || ''))).json();
      if (!r.ok) out.textContent = '저장 못 했어요';
      else { const cp = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '📋 요약 복사' });
        cp.addEventListener('click', () => { const t = JSON.stringify(r.sum); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { cp.textContent = '✅ 복사됨 — 채팅에 붙여넣기'; }, () => prompt('복사해서 채팅에 붙여넣기', t)); });
        out.replaceChildren(`✅ 저장: 다운로드/jarvis-diag/${r.name} — 채팅에서 ＋(첨부)로 보내 주세요 · 첨부가 안 되면 `, cp); } }
    catch (e) { out.textContent = '저장 못 했어요 (서버 연결)'; }
    b.disabled = false; });
  const w = document.createElement('span'); w.append(b, out); return w;
}
const SRV_EMB_RE = /^https:\/\/(?:www\.)?(?:pornhub\.com\/embed\/[a-z0-9]+|youporn\.com\/embed\/\d+|xvideos\.com\/embedframe\/[a-z0-9]+|redtube\.com\/\?id=\d+)$/;   // v32.1: 서버 12.2가 알려 주는 영상 창 (이 모양만)
function makeOwnVideo(c, fallback, multi = false) {   // multi: 🔲 4분할처럼 여러 개를 같이 틀 때 (v19.2)
  const v = Object.assign(document.createElement('video'), { controls: true, playsInline: true, autoplay: true, preload: 'auto', className: 'own-video' });
  v.setAttribute('playsinline', ''); v.setAttribute('controlslist', 'nofullscreen');   // v19.3: 전체 화면은 우리 ⛶ (속도·이동 버튼이 같이 보이게) v.referrerPolicy = 'no-referrer';
  if (!multi) ownVideo = v;
  const gone = () => (multi ? !v._alive : ownVideo !== v);
  if (multi) v._alive = true;
  let failed = false;
  // v29.9: 왜 안 됐는지 남김 (폰에서만 안 되는 곳을 찾으려고) — 서버가 파일을 못 찾음 / 영상 서버가 거절(HTTP 번호) / 브라우저가 못 품
  const fail = (why, emb2) => { if (failed || gone()) return; failed = true; v._failWhy = why || v._failWhy || ''; fallback(v._failWhy, emb2); };
  const start = () => v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
  actx();   // v17.1: 🔊 소리 분석 준비 (누른 순간에 만들어야 폰에서 소리가 남)
  fetch('/src?u=' + encodeURIComponent(c.href)).then(r => r.json()).then(async r => {
    if (gone()) return;
    if (r.st !== 'ok') return fail('서버가 영상 파일을 못 찾음 (' + r.st + (r.why ? ' · ' + r.why : '') + ')', typeof r.embed === 'string' && SRV_EMB_RE.test(r.embed) ? r.embed : '');   // v32.1: 다른 사이트 영상 창을 넣어 둔 글 → 그 창으로
    v._srcInfo = r;
    if (!sndNoCors.has(hostOf(new URL(r.src, location.href).href))) v.crossOrigin = 'anonymous';   // v17.1: 소리 분석 허락 받기 (안 되는 곳은 아래에서 그냥 재생)
    if (r.kind === 'hls' && !v.canPlayType('application/vnd.apple.mpegurl')) {
      try { const Hls = await loadHls(); if (!Hls || !Hls.isSupported()) return fail(); const h = new Hls(); h.on(Hls.Events.ERROR, (e, d) => { if (d.fatal) fail('HLS ' + d.details + (d.response && d.response.code ? ' (HTTP ' + d.response.code + ')' : '')); }); h.loadSource(r.src); h.attachMedia(v); v._hls = h; }
      catch { return fail(); }
    } else v.src = r.src;
    start();
  }).catch(() => fail('우리 서버 연결 실패'));
  v.addEventListener('error', () => {
    // v17.1: 소리 분석 허락(CORS)을 안 주는 곳이면 → 허락 없이 다시 받아서 평소처럼 재생 · 그 주소는 기억해서 다음부터 바로 평소대로
    if (v.crossOrigin && v._srcInfo && v._srcInfo.kind !== 'hls' && !v._corsRetry) {
      v._corsRetry = true; sndNoCors.add(hostOf(new URL(v._srcInfo.src, location.href).href));
      v.removeAttribute('crossorigin'); v.src = v._srcInfo.src; start(); return;
    }
    // v18.4: 허락 없이 다시 받아도 안 되면 허락 문제가 아니라 그냥 연결 오류 → '분석 안 됨' 기억을 지움
    if (v._corsRetry && v._srcInfo) sndNoCors.del(hostOf(new URL(v._srcInfo.src, location.href).href));
    const code = v.error ? v.error.code : 0, src = v._srcInfo && v._srcInfo.src;
    if (src && src.startsWith('/vproxy')) fetch(src, { headers: { Range: 'bytes=0-0' } }).then(x => fail(x.ok ? `받았지만 폰이 못 틂 (오류 ${code})` : `영상 서버 연결 실패 (HTTP ${x.status})`)).catch(() => fail('영상 서버 연결 실패'));
    else fail(code === 4 ? '이 형식은 폰이 못 틂' : `재생 오류 ${code}`);
  });
  // ⏯ 이어보기: 15초 넘게 봤던 영상은 그 자리부터 (끝 20초 전까지만)
  v.addEventListener('loadedmetadata', () => { const p = watchPos[c.href]; if (p > 15 && p < v.duration - 20) v.currentTime = p; });
  let last = 0;
  v.addEventListener('timeupdate', () => {
    if (Date.now() - last < 5000) return; last = Date.now();
    watchPos[c.href] = v.currentTime > v.duration - 20 ? 0 : Math.floor(v.currentTime);
    const ks = Object.keys(watchPos); if (ks.length > 300) delete watchPos[ks[0]];
    store.set('ms.pos', watchPos);
    // v18.2: 📊 어디까지 봤나 — 가장 멀리 본 곳(%)을 기억해서 미리보기 썸네일 아래 막대로
    if (v.duration > 30) { const pc = Math.min(100, Math.round(v.currentTime / v.duration * 100));
      if (pc > (watchPct[c.href] || 0)) { watchPct[c.href] = pc; const kp = Object.keys(watchPct); if (kp.length > 300) delete watchPct[kp[0]]; store.set('ms.pct', watchPct); } }
  });
  return v;
}
function closePvModal(fromBack = false) {
  const m = $('pvModal');
  if (!m) return;
  if (fromBack && m.querySelector('.player.fs-pseudo')) { exitBig(); ovPush('modal'); return; }   // v20.1: 크게 볼 때 뒤로 = 작게만
  if (m.querySelector('.player.fs-pseudo')) exitBig();
  if (!fromBack) ovPop('modal');
  stopMotion([..._mNow].filter(t => !m.contains(t)));   // v28.4: 창 닫으면 관련 영상 미리보기도 멈춤
  finishWatch();
  if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
  clearMediaSession();
  if (ownVideo) { ownVideo.pause(); if (ownVideo._hls) ownVideo._hls.destroy(); ownVideo = null; }
  sceneToken++;
  m.remove();
  document.body.style.overflow = '';
  paintSeen(); setTimeout(renderPreview, 250);     // 본 영상 표시 반영 · v30.0: 전체를 다시 그리지 않고 '✓ 봄'만 그 자리에 (뒤로가기 때 화면이 잠깐 멈추던 것)
}
function paintSeen() {
  for (const a of document.querySelectorAll('#pvBox a.pv-card:not(.seen)')) {
    const h = a.dataset.lpHref != null ? a.dataset.lpHref : a.getAttribute('href'), th = a.querySelector('.pv-th');
    if (!seenMap[h] || !th) continue;
    a.classList.add('seen'); const nw = th.querySelector('.pv-new'); if (nw) nw.remove();
    th.appendChild(Object.assign(document.createElement('span'), { className: 'pv-seen', textContent: (watchPct[h] >= 95 ? '✓ 다 봄' : watchPct[h] >= 3 ? `✓ ${watchPct[h]}%` : '✓ 봄') }));
  }
}
// v22.0: 재생 창에서 다음 쪽 불러와 이어 보기 — 불러오는 동안 영상 위에 안내, 새 영상이 생기면 바로 그 영상으로
let pvMoreWait = null;
async function navMore(href) {
  if (pvMoreWait) return;
  const pl = document.querySelector('#pvModal > .player');
  const tip = Object.assign(document.createElement('div'), { className: 'pv-more-tip', textContent: '⏭ 다음 쪽 불러오는 중…' });
  if (pl) pl.append(tip);
  const token = pvMoreWait = {};
  try { await loadMorePages(); } catch {}
  tip.remove();
  if (pvMoreWait !== token) return;
  pvMoreWait = null;
  if (!$('pvModal') || $('pvModal').hidden) return;
  const k = pvList.findIndex(x => x.href === href);
  for (let j = k + 1; j < pvList.length; j++) if (canPlayIn(pvList[j].href)) return openPvModal(j);
  for (let j = 0; j < pvList.length; j++) if (canPlayIn(pvList[j].href) && pvList[j].href !== href) return openPvModal(j);   // 새로 나온 게 없으면 처음으로
}
// v32.2: ⚡ 다음 영상 미리 준비 — 지금 영상이 나오기 시작하면 다음에 틀 영상의 파일 주소를 서버가 미리 찾아 둠 (15분 기억) → ▶ 누르면 바로
function warmNext(idx) {
  for (let i = 1; i <= Math.min(pvList.length - 1, 6); i++) {
    const n = pvList[(idx + i) % pvList.length];
    if (n && canPlayIn(n.href)) { if (ownPlayable(n.href) && !warmed.has(n.href)) { warmed.add(n.href); fetch('/src?u=' + encodeURIComponent(n.href)).catch(() => {}); } return; }
  }
}
const warmed = new Set();
// v32.2: 👆 영상 위 손짓 — 두 번 톡: 왼쪽 ⏪10초 · 오른쪽 ⏩10초 (연달아 톡톡톡 하면 계속 더함) · 위로 쓸기: 다음 영상 · 아래로 쓸기: 이전 영상
function vidGestures(v, box, go) {
  let t0 = 0, x0 = 0, y0 = 0, lastTap = 0, streak = 0, badgeT = 0;
  const badge = Object.assign(document.createElement('div'), { className: 'gest-badge' });
  box.appendChild(badge);
  const show = txt => { badge.textContent = txt; badge.classList.add('on'); clearTimeout(badgeT); badgeT = setTimeout(() => badge.classList.remove('on'), 700); };
  v.addEventListener('touchstart', e => { if (e.touches.length !== 1) return; const p = e.touches[0]; t0 = Date.now(); x0 = p.clientX; y0 = p.clientY; }, { passive: true });
  v.addEventListener('touchend', e => {
    const p = e.changedTouches[0], dx = p.clientX - x0, dy = p.clientY - y0, dt = Date.now() - t0;
    if (dt < 600 && Math.abs(dy) > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) { show(dy < 0 ? '⏭ 다음 영상' : '⏮ 이전 영상'); setTimeout(() => go(dy < 0 ? 1 : -1), 150); return; }
    if (dt > 300 || Math.abs(dx) > 25 || Math.abs(dy) > 25) return;
    const now = Date.now(), r = v.getBoundingClientRect(), side = p.clientX < r.left + r.width / 3 ? -1 : p.clientX > r.right - r.width / 3 ? 1 : 0;
    if (now - lastTap < 350 && side) {
      e.preventDefault(); streak = Math.min(streak + 1, 12);
      if (v.duration > 0) v.currentTime = Math.max(0, Math.min(v.duration - 1, v.currentTime + side * 10));
      show((side < 0 ? '⏪ ' : '⏩ ') + streak * 10 + '초');
      lastTap = now; return;
    }
    streak = 0; lastTap = now;
  }, { passive: false });
}
function openPvModal(idx) {
  const c = pvList[idx];
  if (!c) return;
  let emb = toEmbed(c.href);
  if (!emb && !ownPlayable(c.href)) { const w = window.open(c.href, '_blank'); if (w) try { w.opener = null; } catch {} markSeen(c.href); return; }
  pvNow = idx;
  if (ownVideo) { ownVideo.pause(); if (ownVideo._hls) ownVideo._hls.destroy(); ownVideo = null; }
  finishWatch(); watchNow = { href: c.href, title: c.title, site: c.label || c.site, t: Date.now() }; rememberWatch(c);
  markSeen(c.href);
  let m = $('pvModal');
  if (!m) {
    m = Object.assign(document.createElement('div'), { id: 'pvModal', className: 'pv-modal' });
    document.body.appendChild(m);
    ovPush('modal');
    document.body.style.overflow = 'hidden';
  }
  const bar = document.createElement('div');
  bar.className = 'pvm-bar';
  const x = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '✕' });
  x.addEventListener('click', () => closePvModal());
  // v10.3: 제목 아래에 재생 시간 · 사이트 · 몇 번째 (재생 창 안 플레이어 시간은 다른 사이트라 읽을 수 없어서, 검색 결과에 나온 길이를 보여줌)
  const tbox = Object.assign(document.createElement('div'), { className: 'pvm-head' });
  const meta = Object.assign(document.createElement('div'), { className: 'pvm-meta' });
  if (c.dur) meta.append('⏱ ', Object.assign(document.createElement('b'), { textContent: c.dur }), ' · ');
  meta.append(`${c.label || c.site || ''} · ${idx + 1}/${pvList.length}`);
  tbox.append(Object.assign(document.createElement('div'), { className: 'pvm-title', textContent: c.title }), meta);
  bar.append(tbox, x);
  const pl = document.createElement('div');
  pl.className = 'player on';
  const f = document.createElement('iframe');
  if (adBlockOn) f.setAttribute('sandbox', AD_SANDBOX);   // 주소를 넣기 전에 걸어야 적용됨
  f.allow = 'autoplay; fullscreen; picture-in-picture'; f.allowFullscreen = true; f.referrerPolicy = 'no-referrer';
  // v12.5: XVideos·XNXX·XHamster는 우리 플레이어 (장면 이동·±10초·이어보기·끝나면 다음) · 안 되면 원래 임베드
  const own = ownPlayable(c.href);
  let vid = null;
  const sndRow = Object.assign(document.createElement('div'), { className: 'snd-row' });   // v17.1: 🔊 소리 기반 이동
  const pipBox = Object.assign(document.createElement('div'), { className: 'pvm-pip' });   // v19.3: 📺 작은 화면 버튼은 더보기 안으로
  const timeRow = Object.assign(document.createElement('div'), { className: 'pvm-time' });   // v17.3: ⏱ 지금 몇 분 · 몇 % 봤는지
  const embTime = () => { timeRow.replaceChildren(`⏱ 전체 ${c.dur || '?'} · 이 사이트 플레이어는 지금 몇 분인지 알려주지 않아요 (플레이어 안 진행 막대로 보세요)`); };
  if (own) { vid = makeOwnVideo(c, (why, emb2) => { vid = null; ownVideo = null; sndRow.replaceChildren();
      if (!emb && emb2) emb = emb2;
      if (emb) { try { deadCtl(); } catch {} f.src = emb; pl.replaceChildren(f); renderScenes(); embTime(); }
      else {   // v19.8: 잠깐 끊긴 경우가 많아서 🔄 다시 시도 (예전엔 안내만 떠서 다시 할 방법이 없었음)
        const again = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '🔄 다시 시도' });
        again.addEventListener('click', () => openPvModal(idx));
        pl.replaceChildren(Object.assign(document.createElement('div'), { className: 'hint pvm-nofile', textContent: '이 영상은 파일을 못 받았어요 (잠깐 끊겼을 수 있어요) — 다시 시도하거나 더보기 안 🔗 사이트에서 열기' + (why ? ` · 이유: ${why}` : '') }), again, ' ', playDiagBtn(c));
        // v32.2: ⏯ 자동 다음이 켜져 있으면 안 되는 영상에서 멈추지 않고 3초 뒤 다음으로 (그 사이 아무 데나 누르면 그대로 둠)
        if (pvAutoNext && pvList.length > 1) { const cd = Object.assign(document.createElement('div'), { className: 'hint', textContent: '⏯ 3초 뒤 다음 영상으로 넘어가요 (화면을 누르면 멈춤)' }); pl.append(cd);
          const tm = setTimeout(() => { if (pvNow === idx && $('pvModal')) nav(1); }, 3000);
          const stop = () => { clearTimeout(tm); cd.remove(); }; pl.addEventListener('pointerdown', stop, { once: true }); } renderScenes(); timeRow.replaceChildren(); } }); pl.appendChild(vid); attachGestures(vid, { scrub: true, onTap: () => { if (isBig(pl)) pl.classList.toggle('fs-hide'); } }); setupSound(vid, c, sndRow); setupTime(vid, c, timeRow, pipBox); }   // v18.6: 👆 두 번 탭 ∓10초 · 꾹 2배
  else { f.src = emb; pl.appendChild(f); embTime(); }
  const row = document.createElement('div');
  row.className = 'pvm-row';
  const nav = d => {   // 다음/이전 재생 가능한 카드로
    { const k = pvList.findIndex(x => x.href === c.href); if (k >= 0) idx = k; }   // v30.0: 결과가 새로 그려져 순서가 바뀌었어도 지금 영상 자리에서
    // v22.0: 검색 결과 끝에서 ▶ → 처음으로 돌아가지 않고 다음 쪽을 불러와서 이어서 (불러올 곳이 없으면 예전처럼 처음으로)
    if (d > 0 && pvList === pvListMain && !pvList.slice(idx + 1).some(x => canPlayIn(x.href)) && RES_OK && pageSources().length) return navMore(c.href);
    for (let i = 1; i <= pvList.length; i++) { const j = (idx + d * i + pvList.length) % pvList.length; if (canPlayIn(pvList[j].href)) return openPvModal(j); }
  };
  // v21.1: ◀ ▶ 영상 위 양쪽 — 아래로 내려 비슷한 영상을 보면서도 (영상이 위에 붙어 있을 때) 바로 이전·다음으로
  if (pvList.length > 1) {
    const ov = [[-1, '◀', 'prev'], [1, '▶', 'next']].map(([d, t, k]) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', className: 'pv-nav ' + k, textContent: t, title: d < 0 ? '이전 영상' : '다음 영상' });
      b.addEventListener('pointerdown', e => e.stopPropagation());
      b.addEventListener('click', e => { e.stopPropagation(); nav(d); });
      return b;
    });
    const rc = pl.replaceChildren.bind(pl);
    pl.replaceChildren = (...k) => { rc(...k); pl.append(...ov); };   // 영상이 임베드로 바뀌어도 버튼은 남게
    pl.append(...ov);
  }
  const btn = (txt, fn, cls = 'secondary') => { const b = Object.assign(document.createElement('button'), { type: 'button', className: cls, textContent: txt }); b.addEventListener('click', fn); return b; };
  const fav = btn(window.__watchHas && window.__watchHas(c.href) ? '♥ 찜' : '♡ 찜', () => {
    const on = window.__watchToggle({ url: c.href, title: c.title, thumb: c.thumb });
    fav.textContent = on ? '♥ 찜' : '♡ 찜';
  });
  const site = Object.assign(document.createElement('a'), { href: c.href, target: '_blank', rel: 'noopener noreferrer', className: 'pvm-link', textContent: `🔗 ${c.label || c.site}에서 열기` });
  row.append(btn('⏮', () => nav(-1)), fav, btn('⏭', () => nav(1)));
  if (vid) row.append(momentButton(c, () => vid), sleepButton());   // v18.8: ⭐ 명장면 · v18.9: 😴 타이머 (우리 플레이어일 때)
  row.append(...rateButtons(c));   // v25.8: 👍·👎
  { const t0 = pvSeekOnOpen; pvSeekOnOpen = null;   // v18.9: 🎞 장면 6컷에서 고른 곳부터 · v19.1: 우리 플레이어가 아니어도 바로 지움 (다음 영상에 남지 않게)
    if (vid && t0 != null) vid.addEventListener('loadedmetadata', () => { vid.currentTime = t0; }, { once: true }); }
  // 🎬 장면: 열자마자 결과에 나온 길이로 바로 그림 (우리 플레이어는 실제 길이를 알면 다시 그림)
  const scenes = Object.assign(document.createElement('div'), { className: 'pvm-scenes' });
  const isEp = /eporner\./.test(emb);
  const renderScenes = () => {
    const len = vid && isFinite(vid.duration) && vid.duration > 0 ? vid.duration : durSec(c.dur);
    const go = t => { if (vid) { vid.currentTime = t; vid.play().catch(() => {}); } else if (isEp) { f.src = emb.replace(/[?#].*$/, '') + '?t=' + Math.floor(t); } };
    const can = !!vid || isEp;
    const kids = [];
    sceneToken++;
    if (can && len > 0) {
      const n = len > 1800 ? 12 : len > 600 ? 10 : 6;
      const shots = [];
      // v30.1: 사이트가 준 장면 사진(Eporner 12장 정도)이 있으면 버튼 시간을 그 사진의 실제 시간으로 (전엔 가까운 사진을 빌려 써서 1분 넘게 어긋날 수 있었음)
      const th = vid && vid._srcInfo && vid.duration > 0 && Array.isArray(vid._srcInfo.thumbs) && vid._srcInfo.thumbs.length ? vid._srcInfo.thumbs : null;
      let lastT = -1;
      for (let i = 0; i < n; i++) {
        let t = Math.floor(len * i / n);
        if (th && i) { const near = th.reduce((a, x) => Math.abs(x[0] - t) < Math.abs(a[0] - t) ? x : a, th[0])[0]; if (Math.abs(near - t) <= len / n / 2 && near > lastT) t = near; }
        if (t <= lastT) continue;
        lastT = t;
        const b = Object.assign(document.createElement('button'), { type: 'button', className: vid ? 'sc' : '' });
        if (vid) { const cv = Object.assign(document.createElement('canvas'), { width: 160, height: 90, className: 'sc-th' }); b.append(cv); shots.push([t, cv]); }   // v12.9: 그 시간대 장면 그림
        b.append(Object.assign(document.createElement('span'), { textContent: (i ? '' : '▶ ') + fmtSec(t) }));
        b.dataset.t = t; b.dataset.t2 = Math.floor(len * (i + 1) / n);   // v17.2: 소리 큰 구간이 이 장면 안에 있으면 🔊
        b.addEventListener('click', () => go(t)); kids.push(b);
      }
      if (vid && vid._srcInfo && vid.duration > 0) paintScenes(vid, shots);
      if (vid) setTimeout(() => sndMarkScenes(c.href), 0);
    }
    if (!can) kids.push(Object.assign(document.createElement('span'), { className: 'hint', textContent: '이 사이트 플레이어는 장면 이동이 안 돼요 (XVideos·XNXX·XHamster·RedTube·YouPorn·Tube8·TNAFlix·Eporner만 돼요)' }));
    else if (!(len > 0)) kids.push(Object.assign(document.createElement('span'), { className: 'hint', textContent: '영상 길이를 알면 장면 버튼이 생겨요' }));
    // v18.3: Eporner 원래 플레이어는 휴대폰에서 자동 재생을 스스로 끔 (주소로 못 켬) → 시간 누른 뒤 ▶ 한 번 · 우리 플레이어는 서버 5.8부터
    if (!vid && isEp && len > 0) kids.push(Object.assign(document.createElement('span'), { className: 'hint', textContent: verLt(srvVer || '0', '5.8')
      ? `⚠️ 서버 ${srvVer || '?'}라 Eporner 원래 플레이어로 열렸어요 — 시간을 누르면 멈춰서 ▶를 한 번 눌러야 해요. 서버를 5.8 이상으로 올리면 우리 플레이어로 바로 이어서 재생돼요.`
      : 'Eporner 원래 플레이어로 열렸어요 (우리 플레이어가 이 영상 파일을 못 받음) — 휴대폰에선 시간을 누른 뒤 ▶를 한 번 눌러야 해요.' }));
    scenes.replaceChildren(...kids);
  };
  renderScenes();
  if (vid) { vid.addEventListener('loadedmetadata', renderScenes); vid.addEventListener('ended', () => { if (pvAutoNext) nav(1); }); }
  if (vid) { vidGestures(vid, pl, d => nav(d)); vid.addEventListener('playing', () => warmNext(idx), { once: true }); }
  // v19.3: 단순하게 — 영상 · 조작 한 줄(±10초·속도·⛶) · 장면 · 이전/찜/다음 · 나머지는 [⋯ 더보기] 안에
  const stFn = () => vid && vid.duration > 0 ? [...scenes.querySelectorAll('button[data-t]')].map(b => +b.dataset.t) : [];
  const ctl = vid ? playerControls([vid], pl, stFn) : null;
  // v30.3: 우리 플레이어가 파일을 못 받아 사이트 플레이어로 바뀌면 ±10·30초·배속·크게는 안 먹음 → 버튼은 두되 흐리게 + 안내 (전엔 눌러도 아무 일 없었음)
  function deadCtl() { if (!ctl || ctl._dead) return; ctl._dead = true; ctl.querySelectorAll('button').forEach(b => { b.disabled = true; }); ctl.classList.add('dead');
    ctl.append(Object.assign(document.createElement('div'), { className: 'hint', textContent: '사이트 플레이어로 바뀌어서 이 버튼들은 안 돼요 — 영상 안 플레이어 막대로 옮겨 주세요' })); }
  m._big = vid ? () => toggleBig(pl, vid, stFn, true) : null;   // v20.1: 📱 가로로 돌리면 크게
  m.classList.toggle('stick', pvStick);   // v20.1: 📌 내려도 영상이 위에
  const more = Object.assign(document.createElement('details'), { className: 'pvm-more' });
  more.open = store.get('ms.pvMore', false);
  more.addEventListener('toggle', () => store.set('ms.pvMore', more.open));
  more.append(Object.assign(document.createElement('summary'), { textContent: '⋯ 더보기 (작은 화면 · 소리로 찾기 · 태그 · 비슷한 거 · 사이트)' }), pipBox, sndRow, playerExtras(c, nav), site);
  m.replaceChildren(bar, pl, ...(ctl ? [ctl] : []), timeRow, scenes, row, ...[metaBox(c), cosmosLink(c.title)].filter(Boolean), similarBox(idx), more,
    Object.assign(document.createElement('p'), { className: 'hint', textContent: '🔊 휴대폰은 음소거로 시작해요. 플레이어의 스피커를 눌러 소리를 켜세요. 재생이 안 되면 위 링크로 사이트에서 여세요.' }));
}
// v23.3: 🎞 품번 정보 — 제목에 품번이 있으면 서버(r18.dev)에서 배우·출시일·길이·제작사·시리즈·장르를 받아 보여 줌 · 배우·시리즈는 누르면 그 말로 검색
const _metaGot = new Map();
function metaBox(c) {
  const code = SRV82 && findCodes(String(c.title || '')).find(x => /^(?:[a-z0-9]{2,8}-\d{2,6}|fc2-ppv-\d{5,8})$/i.test(x));   // v24.6: FC2도 (서버 9.2+)
  if (!code) return null;
  const box = Object.assign(document.createElement('div'), { className: 'pvm-info', hidden: true });
  const el = (t, cl, x) => Object.assign(document.createElement(t), { className: cl || '', textContent: x || '' });
  const find = w => { closePvModal(); $('keyword').value = w; $('keyword').dispatchEvent(new Event('input')); doSearch(); };
  // v25.2: 🔎 이 품번으로 찾기 — 재생 창에서도 (그 작품이 올라온 사이트·풀버전을 모아 봄 · 지금 이 품번을 찾는 중이면 안 보임)
  const searching = () => findCodes($('keyword').value).some(x => x.toUpperCase() === code.toUpperCase());
  const findBtn = K => { const b = Object.assign(el('button', 'secondary', '🔎 이 품번으로 찾기'), { type: 'button', title: K + ' 검색 — 올라온 사이트를 모아 봐요' }); b.addEventListener('click', () => find(K)); return b; };
  const draw = r => {
    if (!r || (!r.ok && r.why === 'hidden')) return;
    if (!r.ok) { if (searching()) return; const row = el('div', 'pvm-info-row'); row.append(el('b', '', '🎞 ' + code.toUpperCase() + ' '), findBtn(code.toUpperCase())); box.replaceChildren(row); box.hidden = false; return; }
    const head = el('div', 'pvm-info-h'); head.append(el('b', '', '🎞 ' + r.code), ' ', el('span', '', [r.date, r.mins ? r.mins + '분' : '', r.maker, r.label !== r.maker ? r.label : ''].filter(Boolean).join(' · ')));
    const out = [head];
    if (!searching()) { const row = el('div', 'pvm-info-row'); row.append(findBtn(r.code)); out.push(row); }
    if (r.acts.length) { const row = el('div', 'pvm-info-row'); row.append('👩 ');
      r.acts.forEach(a => { const nm = (a.ja || a.en).replace(/[（(].*$/, '').trim(), b = Object.assign(el('button', 'secondary', nm + (a.en && a.ja ? ' · ' + a.en : '')), { type: 'button', title: nm + ' 검색' }); b.addEventListener('click', () => find(nm)); row.append(b); });
      out.push(row); }
    if (r.series) { const b = Object.assign(el('button', 'secondary', '📚 ' + r.series), { type: 'button', title: '시리즈 검색' }); b.addEventListener('click', () => find(r.series)); const row = el('div', 'pvm-info-row'); row.append(b); out.push(row); }
    if (r.director) out.push(el('div', 'pvm-info-sub', '🎥 ' + r.director));
    if (r.tags.length) out.push(el('div', 'pvm-info-sub', '🏷 ' + r.tags.join(' · ')));
    if (r.sample && /^https:\/\/video\d*\.fc2\.com\//.test(r.sample)) {   // v24.6: FC2 공식 샘플 영상 (사이트가 주는 맛보기)
      const b = Object.assign(el('button', 'secondary', '▶ 공식 샘플 영상'), { type: 'button' }), row = el('div', 'pvm-info-row'); row.append(b);
      b.addEventListener('click', () => { const v = Object.assign(document.createElement('video'), { src: r.sample, controls: true, autoplay: true, playsInline: true, className: 'pvm-info-sample' }); v.style.width = '100%'; row.replaceChildren(v); });
      out.push(row); }
    if (r.seller && SRV97 && /^https:\/\/adult\.contents\.fc2\.com\/users\/[\w.-]+\/$/.test(r.seller)) {   // v25.2: 👤 FC2 판매자의 다른 작품 (서버 9.7+)
      const b = Object.assign(el('button', 'secondary', `👤 ${r.maker || '판매자'} 다른 작품`), { type: 'button' }), row = el('div', 'pvm-info-row'); row.append(b);
      b.addEventListener('click', () => {
        b.disabled = true; b.textContent = '👤 불러오는 중…';
        fetch('/fc2seller?u=' + encodeURIComponent(r.seller)).then(x => x.json()).then(d => {
          if (!d.ok || !d.items.length) { b.textContent = '👤 다른 작품을 못 찾았어요'; return; }
          const grid = el('div', 'pvm-seller');
          for (const it of d.items.filter(x => x.code !== r.code)) {
            const a = Object.assign(el('button', 'pvm-seller-it'), { type: 'button', title: it.code + ' 찾기' });
            const im = Object.assign(document.createElement('img'), { loading: 'lazy', alt: '', referrerPolicy: 'no-referrer', src: it.thumb });
            im.addEventListener('error', () => { if (!im.dataset.p) { im.dataset.p = 1; im.src = '/img?u=' + encodeURIComponent(it.thumb); } else im.remove(); });
            a.append(im, el('span', '', (it.dur ? it.dur + ' · ' : '') + it.title));
            a.addEventListener('click', () => find(it.code));
            grid.append(a);
          }
          row.replaceChildren(el('div', 'pvm-info-sub', `👤 ${r.maker || '판매자'}의 새 작품 — 누르면 그 번호로 찾아요`), grid);
        }).catch(() => { b.textContent = '👤 불러오기 실패'; b.disabled = false; });
      });
      out.push(row); }
    box.replaceChildren(...out); box.hidden = false;
  };
  const k = code.toUpperCase();
  if (_metaGot.has(k)) draw(_metaGot.get(k));
  else fetch('/meta?c=' + encodeURIComponent(k)).then(x => x.json()).then(r => { if (_metaGot.size > 300) _metaGot.clear(); _metaGot.set(k, r); draw(r); }).catch(() => {});
  return box;
}
/* v19.9: 🔁 비슷한 영상 — 재생 화면 아래에 지금 결과 중 닮은 영상 카드 (배우 같음 3 · 사전 말 2 · 일본어 말 2 · 태그 1점)
   바로 뜨게 이미 받은 결과에서만 고름 · 앱 안에서 재생되는 것 먼저 · 누르면 그 영상으로 · 닮은 게 적으면 나머지 결과로 채움 */
const _simKeys = new Map();
function simKeys(c) {
  let k = _simKeys.get(c.href);
  if (!k) {
    const t = c.title || '';
    k = { act: new Set(titleActs(t).map(x => x[0])), w: new Set([...titleDictWords(t, 8), ...jaKeywords(t).slice(0, 6)]) };
    if (_simKeys.size > 3000) _simKeys.clear();
    _simKeys.set(c.href, k);
  }
  return k;
}
// v20.4: 🌌 JavCosmos 바로 열기 — 검색은 사이트 자동 접속 검사로 서버가 못 읽어서, 품번이 보이면 폰 브라우저로 바로 여는 버튼
function cosmosHref(code) {
  const s = ALL_SITES.find(x => x.name === 'JavCosmos');
  if (!s || isHidden(s) || !code || /^fc2|^\d|^[nk]\d/i.test(code)) return '';   // FC2·날짜형 무수정은 이 사이트 목록에 없음
  return s.code.replace('{base}', baseOf(s)).replace('{code}', encodeURIComponent(code.toUpperCase()));
}
function cosmosLink(text) {
  const code = findCodes(String(text || '')).find(cosmosHref), h = code && cosmosHref(code);
  return h ? Object.assign(document.createElement('a'), { href: h, target: '_blank', rel: 'noopener noreferrer', className: 'pvm-link cosmos-link',
    textContent: `🌌 JavCosmos에서 ${code.toUpperCase()} 보기 (중국어 자막)` }) : null;
}
function simCard(x, onClick) {
  const a = Object.assign(document.createElement('a'), { href: x.href, className: 'pvm-sim-card' + (seenMap[x.href] ? ' seen' : ''), target: '_blank', rel: 'noopener noreferrer', title: x.title });
  const th = Object.assign(document.createElement('div'), { className: 'pvm-sim-th' });
  const img = Object.assign(document.createElement('img'), { loading: 'lazy', alt: '', referrerPolicy: 'no-referrer', decoding: 'async' });
  img.addEventListener('error', () => { if (!img.dataset.proxied) { img.dataset.proxied = 1; img.src = '/img?u=' + encodeURIComponent(x.thumb); } else img.remove(); });
  if (x.thumb) { img.src = x.thumb; th.append(img); }
  // v28.4: 👆 꾹 누르면 움직이는 미리보기 (검색 결과 카드와 같게 · 미리보기가 있는 영상만)
  { const pv = x.pv || ((pvList.find(y => y.href === x.href) || {}).pv); if (pv && pvMotion) th.dataset.pv = pv; }
  if (x.dur) th.append(Object.assign(document.createElement('span'), { className: 'pv-dur', textContent: x.dur }));
  if (x.code) th.append(Object.assign(document.createElement('span'), { className: 'pvm-sim-out', textContent: '🗂 ' + x.code }));
  else if (!canPlayIn(x.href)) th.append(Object.assign(document.createElement('span'), { className: 'pvm-sim-out', textContent: '↗ ' + (x.label || x.site || '') }));
  a.append(th, Object.assign(document.createElement('div'), { className: 'pvm-sim-t', textContent: x.title }));
  a.addEventListener('click', e => onClick(e, x));
  return a;
}
function similarBox(idx) {
  const c = pvList[idx], box = Object.assign(document.createElement('div'), { className: 'pvm-sim' });
  if (!c) return box;
  const tabs = simTabs(c, idx);
  if (!tabs.length) return box;
  const head = Object.assign(document.createElement('div'), { className: 'pvm-sim-tabs' });
  const grid = Object.assign(document.createElement('div'), { className: 'pvm-sim-grid' });
  const note = Object.assign(document.createElement('div'), { className: 'hint pvm-sim-note' });
  let cur = tabs.find(t => t.first) || tabs[0];
  const paint = () => {
    head.replaceChildren(...tabs.map(t => { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'sim-tab' + (t === cur ? ' on' : ''), textContent: t.label + (t.list ? ' ' + t.list.length : t.busy ? ' …' : '') }); b.addEventListener('click', () => { cur = t; if (t.id !== 'here') store.set('ms.simTab', t.id); show(); }); return b; }));
  };
  const show = () => {
    paint();
    if (!cur.list && !cur.busy) { cur.busy = true; grid.replaceChildren(); note.textContent = '🔎 찾는 중…';
      const t = cur; t.load().catch(() => []).then(list => { t.busy = false; t.list = list || []; show(); }); return; }
    if (cur.busy) { note.textContent = '🔎 찾는 중…'; grid.replaceChildren(); return; }
    note.textContent = cur.list.length ? (cur.note || '') : (cur.empty || '찾은 게 없어요');
    const pages = Math.max(1, Math.ceil(cur.list.length / SIM_N));
    cur.pg = Math.min(cur.pg || 0, pages - 1);
    stopMotion([..._mNow].filter(t => !grid.contains(t)));   // 다른 쪽으로 넘기면 움직이던 관련 영상 멈춤
    grid.replaceChildren(...cur.list.slice(cur.pg * SIM_N, cur.pg * SIM_N + SIM_N).map((x, j) => simCard(x, (e, x) => {
      if (x.code) { e.preventDefault(); closePvModal(); codeClick(x.code); return; }   // 🗂 내 품번 모음 → 그 품번으로 검색
      if (!canPlayIn(x.href)) { markSeen(x.href); return; }   // 앱 안 재생이 안 되는 곳은 사이트로
      e.preventDefault(); learnFromTitle(x.title);
      if (cur.local) { const j = pvList.findIndex(y => y.href === x.href); openPvModal(j >= 0 ? j : x._j); } else { pvList = cur.list.filter(y => !y.code); openPvModal(pvList.indexOf(x)); }
      $('pvModal') && $('pvModal').scrollTo({ top: 0, behavior: 'smooth' });
    })));
    // v22.1: 밑에 [다음 ▶] — 비슷한 영상 다음 묶음 · '이 결과'는 끝나면 다음 쪽을 불러와 이어서
    const more = cur.local && cur.pg === pages - 1 && RES_OK && pageSources().length > 0;
    pager.replaceChildren();
    if (pages > 1 || more) {
      const btn = (t, k, on, f) => { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'sim-pg ' + k, textContent: t, disabled: !on }); b.addEventListener('click', f); return b; };
      const top = () => { const y = box.getBoundingClientRect().top, m = $('pvModal'); if (m && y < 0) m.scrollBy({ top: y - 8, behavior: 'smooth' }); };
      pager.append(btn('◀ 이전', 'prev', cur.pg > 0, () => { cur.pg--; show(); top(); }),
        Object.assign(document.createElement('span'), { className: 'sim-pg-n', textContent: `${cur.pg + 1} / ${pages}${more ? '+' : ''}` }),
        btn(cur.pg < pages - 1 ? '다음 ▶' : more ? '다음 ▶ (더 불러오기)' : '다음 ▶', 'next', cur.pg < pages - 1 || more, async e => {
          if (cur.pg < pages - 1) { cur.pg++; show(); top(); return; }
          const t = cur, b = e.currentTarget; b.disabled = true; b.textContent = '⏭ 불러오는 중…';
          const n0 = pvList.length; try { await loadMorePages(); } catch {}
          if (!box.isConnected) return;
          if (pvList.length > n0) { t.keep = t.list; t.list = null; t.pg = (t.pg || 0) + 1; }
          else { b.textContent = '더 없어요'; return; }
          show(); top();
        }));
    }
  };
  const pager = Object.assign(document.createElement('div'), { className: 'pvm-sim-pager' });
  box.append(head, note, grid, pager);
  show();
  return box;
}
/* v20.2: 🔁 비슷한 영상 묶음 — 품번·배우가 있는 영상이면 탭으로 (👩 같은 배우 · 🎬 같은 시리즈 · 🏷 비슷한 장르 · 🗂 내 품번 모음)
   지금 결과에서 고르는 '🔁 이 결과'는 그대로 · 바깥은 탭을 누를 때만 받음 (첫 탭만 바로) · 서버 /check (거르는 말은 서버가 적용) */
const _simCache = new Map();
const SIM_PLAY = ['Eporner', 'XHamster', 'XVideos'];
const SIM_N = 8;   // v22.1: 한 묶음 카드 수 · 밑의 [다음 ▶]로 다음 묶음   // 앱 안에서 바로 재생 · 영어 이름으로
function simFetch(name, q) {
  const s = ALL_SITES.find(x => x.name === name); if (!s || !s.search || isHidden(s) || !q) return Promise.resolve([]);
  const k = name + '|' + q; if (_simCache.has(k)) return _simCache.get(k);
  const pr = fetch('/check?u=' + encodeURIComponent(s.search.replace('{base}', baseOf(s)).replace('{q}', encodeURIComponent(q)))).then(r => r.json())
    .then(r => (r.items || []).filter(it => it.href && it.title).map(it => ({ ...it, site: name, label: name, sites: [name] }))).catch(() => []);
  _simCache.set(k, pr); if (_simCache.size > 80) _simCache.delete(_simCache.keys().next().value);
  return pr;
}
function simMerge(lists, c, keep = () => true, n = 48) {
  const out = [], seen = new Set([c.href]);
  for (const l of lists) for (const x of l) if (!seen.has(x.href) && keep(x)) { seen.add(x.href); out.push(x); }
  return out.map((x, i) => [x, i]).sort((a, b) => (canPlayIn(b[0].href) - canPlayIn(a[0].href)) || (!seenMap[b[0].href] - !seenMap[a[0].href]) || a[1] - b[1]).map(x => x[0]).slice(0, n);
}
function simTabs(c, idx) {
  const tabs = [];
  // 🔁 이 결과: 지금 검색 결과 안에서 닮은 것 (예전 그대로)
  const here = { id: 'here', label: '🔁 이 결과', local: true, load: async () => {
    if (pvList.length < 2) return [];
    // v30.0: [다음 ▶ (더 불러오기)] 뒤엔 앞서 본 묶음은 그대로 두고 새로 나온 것만 뒤에 붙임 (전엔 다시 96개만 골라서 마지막 쪽이 또 나오고 끝났음)
    const pos = new Map(pvList.map((x, j) => [x && x.href, j]));
    const old = (here.keep || []).filter(x => pos.has(x.href)).map(x => ({ ...pvList[pos.get(x.href)], _j: pos.get(x.href) }));
    here.keep = null;
    const had = new Set(old.map(x => x.href));
    const me = simKeys(c), myTags = new Set(tagsOf(c.href)), scored = [];
    pvList.forEach((x, j) => {
      if (j === idx || !x || x.href === c.href || had.has(x.href)) return;
      const play = canPlayIn(x.href); if (pvOwnOnly && !play) return;
      const k = simKeys(x); let s = 0;
      for (const a of k.act) if (me.act.has(a)) s += 3;
      for (const w of k.w) if (me.w.has(w)) s += 2;
      for (const t of tagsOf(x.href)) if (myTags.has(t)) s += 1;
      scored.push([s, play ? 1 : 0, seenMap[x.href] ? 0 : 1, -j, j]);
    });
    scored.sort((a, b) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2] || b[3] - a[3]);
    here.note = scored.length && scored[0][0] > 0 ? '' : '닮은 게 없어 다른 결과를 보여 드려요';
    return [...old, ...scored.slice(0, 96).map(r => ({ ...pvList[r[4]], _j: r[4] }))];
  } };
  // v23.4: 🌐 사이트 추천 — 그 영상 페이지에 사이트가 넣어 둔 관련 영상 (서버 8.3+)
  const site = SRV83 && /^https?:/.test(c.href || '') ? { id: 'site', label: '🌐 사이트 추천', note: `${c.label || c.site || '이 사이트'}가 이 영상과 관련 있다고 고른 영상`, empty: '이 사이트는 관련 영상을 안 줘요',
    load: async () => { const r = await fetch('/related?u=' + encodeURIComponent(c.href)).then(x => x.json());
      const sn = c.site || c.label || ''; return (r.items || []).filter(x => x.href && x.title && !(pvOwnOnly && !canPlayIn(x.href))).map(x => ({ ...x, site: sn, label: c.label || sn, sites: [sn] })); } } : null;
  const kw = $('keyword').value || '';
  const code = (findCodes(c.title)[0] || findCodes(kw)[0] || '').toUpperCase();
  const actsAll = [...ACTRESSES_JP, ...ACTRESSES_WEST];
  const acts = titleActs(c.title + ' ' + tagsOf(c.href).join(' ') + ' ' + kw).map(a => actsAll.find(x => x[0] === a[0])).filter(Boolean).slice(0, 2);
  if (!code && !acts.length) { here.label = '🔁 비슷한 영상'; const ts = site ? [here, site] : [here]; (ts.find(t => t.id === store.get('ms.simTab', '')) || here).first = true; return ts; }   // 품번·배우가 없는 영상은 예전처럼 한 묶음
  if (acts.length) tabs.push({ id: 'act', label: '👩 ' + acts[0][0], note: `${acts.map(a => a[0]).join(' · ')}의 다른 영상 (앱 안 재생 먼저)`, empty: '이 배우의 다른 영상을 못 찾았어요',
    load: async () => {
      const [ko, en, jp] = acts[0], re = actRe(acts[0]);   // v23.4: 별명도
      const ls = await Promise.all([...SIM_PLAY.map(n => simFetch(n, en)), simFetch('123AV', jp || en), simFetch('nJAV', jp || en)]);
      return simMerge(ls, c, x => (!code || !x.title.toUpperCase().includes(code)) && (!SIM_PLAY.includes(x.site) || re.test(x.title + ' ' + x.href)));
    } });
  const m = /^([A-Z]{2,6})-(\d{2,5})$/.exec(code);
  if (m) tabs.push({ id: 'ser', label: '🎬 ' + m[1], note: `${m[1]} 시리즈·제작사 — 가까운 번호 먼저 (${code} 앞뒤)`, empty: `${m[1]} 시리즈를 못 찾았어요`,
    load: async () => {
      const re = new RegExp('\\b' + m[1] + '[-_ ]?(\\d{2,5})\\b', 'i'), n0 = +m[2];
      const ls = await Promise.all(['123AV', 'Javtiful', 'JavGG', 'BestJavPorn', 'JavXXX', 'Eporner'].map(n => simFetch(n, m[1])));
      const all = simMerge(ls, c, x => { const k = re.exec(x.title + ' ' + x.href); return !!k && +k[1] !== n0; }, 120);
      const num = x => +re.exec(x.title + ' ' + x.href)[1];
      const byNum = new Map(); for (const x of all) if (!byNum.has(num(x)) || canPlayIn(x.href)) byNum.set(num(x), x);   // 같은 작품은 하나만 (앱 안 재생 되는 것)
      return [...byNum.values()].sort((a, b) => Math.abs(num(a) - n0) - Math.abs(num(b) - n0)).slice(0, 48);
    } });
  { const actKo = new Set(actsAll.map(a => a[0]));   // 배우 이름은 장르가 아님 (👩 탭에서)
    const ws = [...new Set([...titleDictWords(c.title, 4), ...jaKeywords(c.title)])].filter(ko => !actKo.has(ko)).map(ko => [ko, (fullDict()[ko] || [])[0]]).filter(([, en]) => en && !/japanese|asian/i.test(en)).slice(0, 2);
    const tg = ws.length ? [] : tagsOf(c.href).filter(t => !/japan|asian|jav\b/i.test(t) && !actsAll.some(a => new RegExp(a[1], 'i').test(t))).slice(0, 2);
    const q = ['japanese', ...ws.map(w => w[1]), ...tg, ...($('nomo') && $('nomo').checked ? ['uncensored'] : [])].join(' ');
    if (ws.length || tg.length) tabs.push({ id: 'gen', label: '🏷 ' + (ws.length ? ws.map(w => w[0]).join('·') : '장르'), note: `일본 · ${ws.length ? ws.map(w => w[0]).join(' · ') : tg.join(' · ')}`, empty: '비슷한 장르를 못 찾았어요',
      load: async () => simMerge(await Promise.all(SIM_PLAY.map(n => simFetch(n, q))), c, x => !code || !x.title.toUpperCase().includes(code)) }); }
  tabs.push({ id: 'mine', label: '🗂 내 모음', note: '품번 탭에 모아 둔 것 중 닮은 것 — 누르면 그 품번으로 검색', empty: '내 품번 모음에서 닮은 걸 못 찾았어요',
    load: async () => {
      if (!codesData) try { codesData = await fetch('/codes').then(r => r.json()); } catch { return []; }
      const items = (codesData && codesData.items) || [], mine = items.find(it => (it.codes || []).includes(code));
      const myCats = new Set(mine ? codeCats(mine) : []), pre = m ? m[1] : '';
      const out = [];
      for (const it of items) {
        const cc = (it.codes || [])[0]; if (!cc || cc === code || !it.title || skipKind(it)) continue;
        let s = 0;
        if (pre && codePrefix(cc) === pre) s += 2;
        for (const a of acts) if ((a[2] && it.title.includes(a[2])) || (it.ko || '').includes(a[0])) s += 3;
        for (const k of codeCats(it)) if (myCats.has(k)) s += 1;
        if (s > 0) out.push([s, it]);
      }
      return out.sort((a, b) => b[0] - a[0]).slice(0, 48).map(([, it]) => ({ href: '#code-' + it.codes[0], code: it.codes[0], title: it.ko || it.title, thumb: it.thumb || '' }));
    } });
  tabs.push(here);
  if (site) tabs.push(site);
  const want = store.get('ms.simTab', '');
  (tabs.find(t => t.id === want) || tabs[0]).first = true;
  return tabs;
}
// Esc: 재생 창이 열려 있으면 창만 닫음 (🙈 화면 가리기가 같이 켜지지 않게)
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('pvModal')) { e.preventDefault(); e.stopImmediatePropagation(); closePvModal(); } });
// 카드 누르기: 본 영상으로 표시하고, 재생 가능하면 자비스 안에서 재생
document.addEventListener('click', e => {
  const a = e.target.closest('#pvBox .pv-card');
  if (!a || e.target.closest('.pv-heart')) return;
  const idx = pvList.findIndex(c => c.href === a.href);
  if (pvInline && canPlayIn(a.href) && idx >= 0) { e.preventDefault(); openPvModal(idx); }
  else { markSeen(a.href); setTimeout(() => { paintSeen(); renderPreview(); }, 300); }
});
function renderUncPreview() {
  const { cards, nStudios, waiting, total } = uncPreviewData();
  if (!total || (!cards.length && !waiting)) return null;
  const wrap = document.createElement('div');
  wrap.className = 'pv-unc';
  const tg = Object.assign(document.createElement('button'), { type: 'button', className: 'pv-toggle',
    textContent: `${pvUncOpen ? '▼' : '▶'} 🇯🇵 무수정·유출 · ${cards.length}개 (${nStudios}/${total} 제작사)${waiting ? ' · 확인 중…' : ''}` });
  tg.addEventListener('click', () => { pvUncOpen = !pvUncOpen; store.set('ms.pvUncOpen', pvUncOpen); pvSig = ''; renderPreview(); });
  wrap.appendChild(tg);
  if (pvUncOpen && cards.length) {
    const grid = document.createElement('div');
    grid.className = 'pv-grid';
    for (const c of cards.slice(0, pvLimit)) grid.appendChild(pvCard(c, c.sites.length > 1 ? `${c.studio} 외 ${c.sites.length - 1}곳` : c.studio));
    wrap.appendChild(grid);
  } else if (pvUncOpen && !cards.length) {
    wrap.appendChild(Object.assign(document.createElement('div'), { className: 'pv-hid', textContent: '제작사 검색 결과를 받는 중이에요' }));
  }
  return wrap;
}
// v9.8: 결과는 있는데(✅) 미리보기 카드가 0개인 사이트 → 카드 뽑는 규칙이 그 사이트에 안 맞는 것 (사이트 규칙을 손볼 곳)
function zeroPreviewSites() {
  const query = $('english').value.trim(), ja = jaQuery(), nomo = $('nomo').checked;
  const pool = regionOn() && !koOnly()
    ? regionSources().map(([label, , u]) => [label, u])
    : ALL_SITES.filter(s => s.search && !isHidden(s) && !PAID.has(s.name) && !SILENT.has(s.name) && !zhDupSkip(s) && !isBroken(s) && !(pvNoStory && STORY_SITES.has(s.name)))
      .map(s => [s.name, siteHref(s, query, ja, nomo)]);
  return [...new Set(pool.filter(([, u]) => (resInfo[u] || {}).st === 'yes' && !srcItems(u).length).map(([n]) => n))];
}
/* v25.8: 👍·👎 내 평가 — 👍 영상 제목의 말은 순서 학습(👁)에 크게, 👎는 조금 깎고 그 영상은 미리보기 뒤로 · 다시 누르면 취소 · 이 폰에만 */
// v26.0: 저장 이름을 ms.vrate로 (25.8~25.9는 재생 속도와 같은 ms.rate를 써서 👍를 누르면 속도 값이 덮여 재생이 멈출 수 있었음) → 섞인 값은 옮기고 속도는 1배로
let pvRate = store.get('ms.vrate', null);
{ const old = store.get('ms.rate', 1); if (old && typeof old === 'object') { if (!pvRate) pvRate = old; store.set('ms.rate', 1); } }
if (!pvRate || typeof pvRate !== 'object') pvRate = {};
store.set('ms.vrate', pvRate);
function rateEffect(c, v, sign) {
  if (!tasteOn || !v) return;
  for (const k of titleWords(c.title || '')) {
    const e = watchW[k] || { c: 0, t: Date.now() };   // v26.0: 👎는 0 아래로도 (그 말이 든 카드가 덜 앞으로) · 취소하면 정확히 되돌아감
    e.c += (v > 0 ? 2 : -1) * sign; if (v > 0 && sign > 0) e.t = Date.now();
    if (Math.abs(e.c) < 1e-9) delete watchW[k]; else watchW[k] = e;
  }
  store.set('ms.watchW', watchW);
}
function rateButtons(c) {
  const mk = (v, t, tip) => { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary pv-rate' + (pvRate[c.href] === v ? ' on' : ''), textContent: t, title: tip });
    b.addEventListener('click', () => { const old = pvRate[c.href] || 0, nv = old === v ? 0 : v;
      rateEffect(c, old, -1); rateEffect(c, nv, 1);
      if (nv) pvRate[c.href] = nv; else delete pvRate[c.href];
      const ks = Object.keys(pvRate); if (ks.length > 500) delete pvRate[ks[0]];
      store.set('ms.vrate', pvRate); bs.forEach(x => x.classList.toggle('on', pvRate[c.href] === +x.dataset.v)); pvSig = ''; schedulePreview(); });
    b.dataset.v = v; return b; };
  const bs = [mk(1, '👍', '좋아요 — 이 영상의 말이 든 카드를 앞으로'), mk(-1, '👎', '별로 — 이 영상은 미리보기 뒤로')];
  return bs;
}
/* v25.9: ▦ 카드 크기 — 한 줄에 1장(크게)·2장·3장(작게) · 기억함 */
let pvCols = store.get('ms.pvCols', 2);
const applyPvCols = () => { document.body.dataset.pvc = pvCols; };
applyPvCols();
function renderPreview() {
  renderPreview0();
  const box = $('pvBox'), old = $('pvTrend');
  if (!trendActive()) { if (old) old.remove(); return; }
  const nb = trendBar();
  if (old) old.replaceWith(nb); else box.prepend(nb);
}
// v25.5: 🏷 켜진 설정 칩 — 결과를 줄이거나 순서를 바꾸는 설정이 켜져 있으면 미리보기 위에 칩으로 보여 줌 · ✕ 누르면 그것만 끔
//   (전에는 설정 안에 들어가야 보여서 '왜 결과가 적지?' 헷갈렸음 · 25.2의 노모 켜짐 알림도 여기로)
function pvChips() {
  const out = [], redo = () => {};   // 끄기만 · 다시 그리기는 pvChipRow가 한 번에
  if ($('nomo').checked && !kwWords().some(w => NOMO_WORDS.includes(w))) out.push(['🔓 노모 켜짐', () => setNomo(false), true]);
  if ($('leakOn').checked && !kwWords().some(w => /流出|유출/.test(w))) out.push(['💧 流出 켜짐', () => { $('leakOn').checked = false; $('leakOn').dispatchEvent(new Event('change')); }, true]);
  for (const w of minusWords()) out.push(['➖ ' + w, () => { $('keyword').value = $('keyword').value.replace(new RegExp('(^|\\s)[-－]' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=\\s|$)'), ' ').replace(/\s+/g, ' ').trim(); redo(); }]);
  try { const F = curFilter(), on = [F.sort !== 'rel' && '정렬', +F.dur && '길이', F.hd && 'HD', moodOn && '분위기', amaOn && '아마추어', !(hardSet.size === 1 && hardSet.has(0)) && '강도'].filter(Boolean);
    if (on.length) out.push(['🎚 검색 필터 ' + on.join('·'), resetFilters]); } catch (e) {}
  if (pvOwnOnly) out.push(['▶ 내 플레이어만', () => { pvOwnOnly = false; store.set('ms.pvOwnOnly', false); redo(); }]);
  if (cmdOnly) { const nm = cmdOnly.name; out.push(['🎯 ' + nm + '만', () => { $('keyword').value = $('keyword').value.split(/\s+/).filter(t => !/만$/.test(t) || !t.toLowerCase().startsWith(nm.toLowerCase()) && SITE_ALIAS[t.slice(0, -1).toLowerCase()] !== nm).join(' '); }, true]); }
  if (pvSite) out.push(['🌐 ' + pvSite + '만', () => { pvSite = ''; redo(); }]);
  if (pvMin) out.push([`🎬 맛보기 ${pvMin}분↓ 제외`, () => { pvMin = 0; store.set('ms.pvMin', 0); redo(); }]);
  if (pvHideSeen) out.push(['👁 본 영상 숨김', () => { pvHideSeen = false; store.set('ms.pvHideSeen', false); redo(); }]);
  if (pvMarkOnly && ($('nomo').checked || $('leakOn').checked)) out.push(['🔓 표시 있는 것만', () => { pvMarkOnly = false; store.set('ms.pvMarkOnly', false); redo(); }]);
  if (jpUncOnly) out.push(['🇯🇵 모자이크 숨김', () => { jpUncOnly = false; store.set('ms.jpUncOnly', false); renderMoodBar(); render(); scheduleCheck(); redo(); }]);
  if (pvNoStory) out.push(['📖 소설 제외', () => { pvNoStory = false; store.set('ms.pvNoStory', false); redo(); }]);
  if (pvSort !== 'mix') out.push([{ hard: '🔥 하드한 순', long: '⏱ 긴 영상부터', short: '⏱ 짧은 영상부터' }[pvSort] || pvSort, () => { pvSort = 'mix'; store.set('ms.pvSort', 'mix'); redo(); }]);
  return out;
}
let pvSumOpen = false;   // v26.8: ⓘ 요약 줄 펼침 (이번에만)
function pvChipRow() {
  const cs = pvChips(); if (!cs.length) return null;
  const row = Object.assign(document.createElement('div'), { className: 'pv-chips' });
  const run = list => { let again = false; for (const [, off, srch] of list) { try { off(); again = again || !!srch; } catch (e) {} } if (again) { convert(); doSearch(); } else { pvSig = ''; renderPreview(); } };   // 다시 찾아야 하는 것(노모·流出)은 끈 뒤 한 번만
  for (const c of cs) {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: c[0] + ' ✕', title: '누르면 이것만 꺼요' });
    b.addEventListener('click', () => run([c])); row.append(b);
  }
  if (cs.length > 1) { const all = Object.assign(document.createElement('button'), { type: 'button', className: 'all', textContent: '모두 끄기' }); all.addEventListener('click', () => run(pvChips())); row.append(all); }
  return row;
}
function renderPreview0() {
  const box = $('pvBox');
  if (!RES_OK || (!$('english').value.trim() && !koOnly() && !trendActive())) {   // 검색 전: 비워 둠 (⭐ 명장면이 있으면 그 버튼만 · v18.8)
    if (RES_OK && moments.length) { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'tv-open mom', textContent: `⭐ 명장면 ${moments.length}개 이어보기` }); b.addEventListener('click', () => openMoments()); box.replaceChildren(b); }
    else box.replaceChildren();
    pvSig = ''; return; }
  const { cards: allCards0, nSites, hidden, hidBy = {}, notJp, codeMiss } = previewData();
  const hidWhy = () => [hidBy.sample ? `맛보기 ${hidBy.sample}` : '', hidBy.dur ? `⏱ 길이 ${hidBy.dur}` : '', hidBy.mark ? `🔓 표시 없음 ${hidBy.mark}` : '', hidBy.fc2 ? `FC2 아님 ${hidBy.fc2}` : '', hidBy.minus ? `➖ 뺀 말 ${hidBy.minus}` : '', hidBy.film ? `🎬 영화 ${hidBy.film}` : ''].filter(Boolean).join(' · ');   // v25.2
  // v19.6: ▶ 내 플레이어만 — 우리 플레이어로 바로 트는 영상만 (같은 영상이 다른 사이트에도 있으면 그쪽 주소로 바꿔서 살림)
  const ownN = allCards0.filter(c => ownPlayable(c.href) || (c.alts || []).some(a => ownPlayable(a.href))).length;
  const allCards = !pvOwnOnly ? allCards0 : allCards0.map(c => {
    if (ownPlayable(c.href)) return c;
    const a = (c.alts || []).find(a => ownPlayable(a.href));
    return a ? { ...c, href: a.href, label: a.lab, site: a.lab, alts: [{ lab: c.label || c.site, href: c.href }, ...c.alts.filter(x => x !== a)] } : null;
  }).filter(Boolean);
  const hidF = hiddenByFilter();
  const unc = uncPreviewData();
  // 👁 본 영상 숨기기 · 사이트 하나만 · 정렬
  const siteCount = new Map();
  allCards.forEach(c => siteCount.set(c.label || c.site, (siteCount.get(c.label || c.site) || 0) + 1));
  if (pvSite && !siteCount.has(pvSite)) pvSite = '';
  const seenN = allCards.filter(c => seenMap[c.href]).length;
  let cards = allCards.filter(c => (!pvHideSeen || !seenMap[c.href]) && (!pvSite || (c.label || c.site) === pvSite));
  if (pvSort === 'hard') cards = cards.map((c, i) => [c, hardScore(c.orig || c.title), i]).sort((x, y) => y[1] - x[1] || x[2] - y[2]).map(x => x[0]);
  else if (pvSort !== 'mix') cards = cards.map((c, i) => [c, durSec(c.dur), i]).sort((x, y) => (x[1] < 0) - (y[1] < 0) || (pvSort === 'long' ? y[1] - x[1] : x[1] - y[1]) || x[2] - y[2]).map(x => x[0]);
  const sig = [$('nomo').checked, $('leakOn').checked, minusWords().join(), pvFc2Only, pvOwnOnly, ownN, moments.length, jpUncOnly, jpHid, pvCn, pvSea, pvSeaC, pvSeaR, notJp, pvJpAlt.join(), pvDrop.qs.length, thumbSame.size, pvSetOpen, resAuto, resHide, resHeadInfo, pvSumOpen, pvOpen, pvBlur, pvLimit, pvJp, pvNoStory, pvMin, curFilter().dur, hidden, pvInline, pvHideSeen, pvSort, pvSite, (pvHideSeen || pvSetOpen || trendActive()) ? seenN : 0, codeMiss, codeTrailers.length, codeCensored, codeTagWait, tagCache.size, pvShowCensored, decensorHid, altStamp, pvShowCodeMiss, waitCodes.length, (pvHideSeen || pvSetOpen || trendActive()) ? Object.keys(seenMap).length : 0, pvPage, pvLoading, !!favPrev, hidF, pvUncOpen, unc.cards.length, unc.waiting, unc.cards.slice(0, pvLimit).map(c => c.href).join(), cards.length, nSites, cards.slice(0, pvLimit).map(c => c.href + c.sites.length).join(), zeroPreviewSites().join()].join('|');
  if (sig === pvSig) return;
  pvSig = sig;
  if (!allCards.length && codeCensored) {   // v14.1: 품번은 있는데 노모(流出) 표시판이 없음
    const code = (findCodes($('keyword').value)[0] || '').toUpperCase();
    const p = Object.assign(document.createElement('div'), { className: 'pv-nocode' });
    p.append(Object.assign(document.createElement('b'), { textContent: `🔒 ${code} 무수정${$('leakOn').checked ? '·流出' : ''}판은 아직 없어요` }),
      Object.assign(document.createElement('div'), { className: 'hint', textContent: `모자이크판만 ${codeCensored}개 있어요. 정식 모자이크 작품은 유출본이 나와야 무수정이 생겨요.` }));
    const row = Object.assign(document.createElement('div'), { className: 'acts' });
    const sb = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: `모자이크판 ${codeCensored}개 보기` });
    sb.addEventListener('click', () => { pvShowCensored = true; pvSig = ''; renderPreview(); });
    row.append(sb); p.append(row);
    // v20.9: 노모를 켜도 ⏰ 나오면 알려줘 · 🎯 같은 시리즈 · 💡 같은 내용 추천은 그대로 (전에는 안내 하나만 떠서 '0개'처럼 보였음)
    const ex = noCodeView(0), wb = ex[0].querySelector('.acts > button');
    if (wb) row.append(wb);
    box.replaceChildren(p, ...ex.slice(1, -1)); return;
  }
  if (!allCards.length && (codeMiss || codeTrailers.length)) { box.replaceChildren(...noCodeView(codeMiss)); return; }   // v12.7: 없음 + 추천
  if (!allCards.length && !hidden && !unc.cards.length && !unc.waiting && !regionOn() && !zeroPreviewSites().length) { box.replaceChildren(); return; }
  const head = document.createElement('div');
  head.className = 'pv-head';
  const tg = Object.assign(document.createElement('button'), { type: 'button', className: 'pv-toggle', textContent: `${pvOpen ? '▼' : '▶'} ${pvJp ? '🇯🇵 ' : pvCn ? '🇨🇳 ' : pvSea ? MREG[pvSeaR].icon + ' ' : ''}미리보기 ${cards.length}${cards.length !== allCards.length ? '/' + allCards.length : ''}개 · ${nSites}곳` });
  tg.addEventListener('click', () => { pvOpen = !pvOpen; store.set('ms.pvOpen', pvOpen); pvSig = ''; renderPreview(); });
  const st = Object.assign(document.createElement('button'), { type: 'button', className: 'pv-set' + (pvSetOpen ? ' on' : ''), textContent: pvSetOpen ? '설정 닫기' : '설정' });
  st.addEventListener('click', () => { pvSetOpen = !pvSetOpen; store.set('ms.pvSetOpen', pvSetOpen); pvSig = ''; renderPreview(); });
  if (resHeadInfo) {   // v26.8: 사이트 확인 결과를 이 줄에 (확인 줄은 접힘) · ↻ 다시 확인
    const ri = Object.assign(document.createElement('span'), { className: 'pv-res', textContent: resHeadInfo, title: '사이트 결과: 있음 · 없음 · 확인 불가' });
    const rb = Object.assign(document.createElement('button'), { type: 'button', className: 'pv-set pv-re', textContent: '↻', title: '사이트 다시 확인' });
    rb.addEventListener('click', () => resRecheck());
    head.append(tg, ri, rb, st);
  } else head.append(tg, st);
  if (fc2Kw()) {   // v25.1: 🎞 FC2만 — 검색어에 fc2가 있을 때 바로 보이는 자리 (보기 모드 · 끄면 그대로)
    const fb = Object.assign(document.createElement('button'), { type: 'button', className: 'pv-set' + (pvFc2Only ? ' on' : ''), textContent: pvFc2Only ? '✓ 🎞 FC2만' : '🎞 FC2만', title: '제목·주소에 FC2가 있는 영상만 보기' });
    fb.addEventListener('click', () => { pvFc2Only = !pvFc2Only; store.set('ms.pvFc2Only', pvFc2Only); pvSig = ''; renderPreview(); });
    head.append(fb);
  }
  box.classList.toggle('blur', pvBlur);
  const crow = pvChipRow();   // v25.5: 🏷 켜진 설정 칩 (Stash 조건 칩 방식)
  if (!pvOpen) { box.replaceChildren(head, ...(crow ? [crow] : [])); return; }
  const uncBox = renderUncPreview();
  // 거르기: 📖 소설 사이트 빼기 · 🎬 맛보기(예고편·샘플·5분 미만) 빼기
  const frow = document.createElement('div');
  frow.className = 'pv-filter';
  const ftog = (label, on, set) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: on ? 'on' : '', textContent: (on ? '✓ ' : '') + label });
    b.addEventListener('click', () => { set(!on); pvSig = ''; renderPreview(); });
    return b;
  };
  frow.append(
    ftog('흐리게', pvBlur, v => { pvBlur = v; store.set('ms.pvBlur', v); }),
    ftog('🎞 움직이는 미리보기', pvMotion, v => { pvMotion = v; store.set('ms.pvMotion', v); if (!v) stopMotion(); }),
    ...(pvMotion ? [ftog('👆 꾹 눌러야 움직임', pvHold, v => { pvHold = v; store.set('ms.pvHold', v); stopMotion(); })] : []),   // v22.9
    ...(SRV111 ? [ftog('🇰🇷 제목 번역', pvKoT, v => { pvKoT = v; store.set('ms.pvKoT', v); })] : []),   // v29.6
    ftog('📱 가로로 돌리면 크게', pvRotate, v => { pvRotate = v; store.set('ms.pvRotate', v); }),
    ftog('📌 내려도 영상 위에', pvStick, v => { pvStick = v; store.set('ms.pvStick', v); const m = $('pvModal'); if (m) m.classList.toggle('stick', v); }),
    ftog('소설 제외', pvNoStory, v => { pvNoStory = v; store.set('ms.pvNoStory', v); }),
    ...($('nomo').checked || $('leakOn').checked ? [ftog('🔓 무수정·流出 표시만', pvMarkOnly, v => { pvMarkOnly = v; store.set('ms.pvMarkOnly', v); })] : []),
    ftog('자동 확인', resAuto, v => { resAuto = v; store.set('ms.resAuto', v); if (v) scheduleCheck(); }),
    ftog('결과 없는 사이트 숨기기', resHide, v => { resHide = v; store.set('ms.resHide', v); document.body.classList.toggle('hide-nores', v); }),
    ftog('앱에서 재생', pvInline, v => { pvInline = v; store.set('ms.pvInline', v); }),
    ftog(`본 영상 숨기기${seenN ? ` (${seenN})` : ''}`, pvHideSeen, v => { pvHideSeen = v; store.set('ms.pvHideSeen', v); }),
    (() => {   // 누를 때마다 끔 → 1분 → 3분 → 5분 → 10분 미만 순서로 바뀜
      const steps = [0, 1, 3, 5, 10];
      const b = Object.assign(document.createElement('button'), { type: 'button', className: pvMin ? 'on' : '',
        textContent: pvMin ? `✓ 맛보기 제외 · ${pvMin}분 미만` : '맛보기 제외 (꺼짐)' });
      b.addEventListener('click', () => { pvMin = steps[(steps.indexOf(pvMin) + 1) % steps.length]; store.set('ms.pvMin', pvMin); pvSig = ''; renderPreview(); });
      return b;
    })(),
    Object.assign(document.createElement('span'), { className: 'pv-hid', textContent: hidden ? `${hidden}개 숨김 (${hidWhy()})` : '' }),
    (() => {
      const n = hidF;
      const b = Object.assign(document.createElement('button'), { type: 'button', className: 'pv-ban', textContent: n ? `거른 제목 ${n}개${hiddenKinds() ? ` (${hiddenKinds()})` : ''} · 목록` : '거르는 말 목록', title: '어떤 종류로 숨겼는지만 보여줘요 (제목·링크는 안 보여줌)' });
      b.addEventListener('click', openBanList);
      return b;
    })());
  const srow = document.createElement('div');
  srow.className = 'pv-sites';
  const ownBtn = Object.assign(document.createElement('button'), { type: 'button', className: 'own-only' + (pvOwnOnly ? ' on' : ''),
    textContent: pvOwnOnly ? `▶ 내 플레이어만 켜짐 (${allCards.length})` : `▶ 내 플레이어만 (${ownN})`, title: '앱 안에서 바로 재생되는 영상만 보기 (장면·속도·⭐ 다 됨)' });
  ownBtn.addEventListener('click', () => { pvOwnOnly = !pvOwnOnly; store.set('ms.pvOwnOnly', pvOwnOnly); pvSite = ''; pvSig = ''; renderPreview(); });
  if (RES_OK) srow.appendChild(ownBtn);
  const sortSel = document.createElement('select');
  sortSel.setAttribute('aria-label', '미리보기 정렬');
  for (const [v, l] of [['mix', '섞어서'], ['hard', '🔥 하드한 순'], ['long', '긴 영상부터'], ['short', '짧은 영상부터']]) sortSel.appendChild(Object.assign(document.createElement('option'), { value: v, textContent: l, selected: pvSort === v }));
  sortSel.addEventListener('change', () => { pvSort = sortSel.value; store.set('ms.pvSort', pvSort); pvSig = ''; renderPreview(); });
  const chip = (name, n) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: pvSite === name ? 'on' : '', textContent: name ? `${name} ${n}` : `전체 ${allCards.length}` });
    b.addEventListener('click', () => { pvSite = name; pvSig = ''; renderPreview(); });
    return b;
  };
  // 지역(전체·일본·중화권·동남아)은 검색창 아래 #regionBar 한 곳에서 고름
  const colBtn = Object.assign(document.createElement('button'), { type: 'button', className: 'pv-cols', textContent: `▦ ${pvCols}장`, title: '한 줄에 카드 몇 장 (누를 때마다 1 → 2 → 3)' });   // v25.9
  colBtn.addEventListener('click', () => { pvCols = pvCols % 3 + 1; store.set('ms.pvCols', pvCols); applyPvCols(); colBtn.textContent = `▦ ${pvCols}장`; });
  srow.append(colBtn, sortSel, chip('', 0), ...[...siteCount.entries()].sort((a, b) => b[1] - a[1]).map(([n, k]) => chip(n, k)));
  const acts = actressHitsMemo(cards);
  const arow = document.createElement('div');
  arow.className = 'pv-words pv-acts';
  if (acts.length) {
    arow.append(Object.assign(document.createElement('span'), { className: 'lbl', textContent: '배우' }));
    for (const [ko, n] of acts) {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: ko });
      b.appendChild(Object.assign(document.createElement('small'), { textContent: ' ' + n }));
      b.title = '이 배우로 검색';
      b.addEventListener('click', () => { $('keyword').value = ko; afterPick(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
      arow.appendChild(b);
    }
  }
  const words = frequentWordsMemo(cards);
  const wrow = document.createElement('div');
  wrow.className = 'pv-words';
  if (words.length) {
    wrow.append(Object.assign(document.createElement('span'), { className: 'lbl', textContent: '많이 나온 말' }));
    for (const [ko, n] of words) {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: '+' + ko });
      b.appendChild(Object.assign(document.createElement('small'), { textContent: ' ' + n }));
      b.title = '검색어에 추가';
      b.addEventListener('click', () => { $('keyword').value = ($('keyword').value.trim() + ' ' + ko).trim(); afterPick(); });
      wrow.appendChild(b);
    }
  }
  // v25.6: 결과 위를 한 줄로 (YouTube·NewPipe 칩 줄) — 배우·많이 나온 말을 사이트 줄 안, 정렬 바로 뒤에 (옆으로 밀어서 봄 · 카드가 2줄 위로)
  for (const [row, cls] of [[arow, 'act'], [wrow, 'wd']]) for (const n of row.children) if (n.tagName === 'BUTTON') n.classList.add(cls);
  sortSel.after(...arow.childNodes, ...wrow.childNodes);
  const grid = document.createElement('div');
  grid.className = 'pv-grid';
  if (codeCensored && findCodes($('keyword').value).length) { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: `🔒 모자이크판 ${codeCensored}개 숨김${codeTagWait ? ' (태그 확인 중…)' : ''} · 보기` }); b.addEventListener('click', () => { pvShowCensored = true; pvSig = ''; renderPreview(); }); setTimeout(() => { if (!$('pvBox').querySelector('.pv-cen')) { b.classList.add('pv-cen'); $('pvBox').prepend(b); } }, 0); }
  if (decensorHid) { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: `🧹 모자이크 제거판만 보는 중 · 숨긴 ${decensorHid}개 보기` }); b.addEventListener('click', () => { pvShowCensored = true; pvSig = ''; renderPreview(); }); setTimeout(() => { if (!$('pvBox').querySelector('.pv-cen')) { b.classList.add('pv-cen'); $('pvBox').prepend(b); } }, 0); }
  if (pvShowCensored && findCodes($('keyword').value).length && ($('nomo').checked || $('leakOn').checked || wantDecensor())) { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '↩ 모자이크판 다시 숨기기' }); b.addEventListener('click', () => { pvShowCensored = false; pvSig = ''; renderPreview(); }); setTimeout(() => { if (!$('pvBox').querySelector('.pv-cen')) { b.classList.add('pv-cen'); $('pvBox').prepend(b); } }, 0); }
  if (pvShowCodeMiss && findCodes($('keyword').value).length) { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '↩ 숫자만 같은 다른 품번 다시 숨기기' }); b.addEventListener('click', () => { pvShowCodeMiss = false; pvSig = ''; renderPreview(); }); setTimeout(() => { if (!$('pvBox').querySelector('.pv-cm-back')) { b.classList.add('pv-cm-back'); $('pvBox').prepend(b); } }, 0); }
  for (const c of cards.slice(0, pvLimit)) grid.appendChild(pvCard(c, c.sites.length > 1 ? `${c.label || c.site} 외 ${c.sites.length - 1}곳` : (c.label || c.site)));
  setTimeout(() => thumbDedup(cards.slice(0, pvLimit)), 400);   // v25.8: 🖼 길이 같은 카드끼리 썸네일 비교
  pvList = pvListMain = [...unc.cards.slice(0, pvLimit), ...cards];
  const jpTip = pvJp && cards.length < 12 && !unc.waiting ? Object.assign(document.createElement('p'), { className: 'hint',
    textContent: '🇯🇵 일본 작품이 적어요. "유부녀 질내사정"처럼 더 흔한 단어로 검색하거나, 일본만을 끄고 전체에서 보세요.' }) : null;
  // v25.7: 🔎 조건 하나 빼고 더 찾기 — 모든 지역 · 결과에 가장 적게 나온 말부터 (일본만은 일본식 표현으로 먼저 넓혀 본 뒤)
  const qNow = $('english').value.trim(), codeNow = findCodes($('keyword').value).length > 0;
  const dq = cards.length >= 24 || codeNow || trendActive() ? null : pvJp ? (pvJpAltKey === qNow ? jpDropQuery(pvJpDrop + 1) : null) : dropQuery((pvDrop.key === qNow ? pvDrop.qs.length : 0) + 1);
  const dropBtn = dq ? Object.assign(document.createElement('button'), { type: 'button', className: 'secondary pv-drop',
    textContent: `🔎 조건 하나 빼고 더 찾기 (빼는 말: ${dq.dropped.join(', ')})` }) : null;
  if (dropBtn) dropBtn.addEventListener('click', () => { dropBtn.disabled = true;
    if (pvJp) { pvJpDrop++; pvJpAlt = [...new Set([...pvJpAlt, dq.q])]; }
    else { if (pvDrop.key !== qNow) pvDrop = { key: qNow, qs: [] }; pvDrop.qs.push({ en: dq.en, ja: dq.ja }); }
    checkResults(); });       // 재생 창의 이전/다음 순서
  const summary = Object.assign(document.createElement('button'), { type: 'button', className: 'pv-summary', textContent: [
    pvOwnOnly ? '▶ 내 플레이어만' : '', pvMin ? `맛보기 ${pvMin}분↓ 제외` : '', +curFilter().dur ? '⏱ 길이 필터' : '', pvHideSeen ? '본 영상 숨김' : '', !pvInline ? '앱 재생 끔' : '', pvBlur ? '흐리게' : '',
    hidden ? `${hidden}개 숨김 (${hidWhy()})` : '', jpHid ? `🇯🇵 일본 모자이크 ${jpHid}개 숨김` : '', decensorHid ? `모자이크 제거 표시 없는 ${decensorHid}개 뺌` : '', codeMiss ? `다른 품번 ${codeMiss}개 뺌` : '', pvJp && notJp ? `일본 아닌 ${notJp}개 뺌` : '', pvCn && notJp ? `중화권 아닌 ${notJp}개 뺌` : '', pvSea && notJp ? `${MREG[pvSeaR].label} 아닌 ${notJp}개 뺌` : '', pvJp && pvJpAlt.length && pvJpAltKey === $('english').value.trim() ? `넓혀 찾음: ${pvJpAlt.join(' / ')}` : '', !pvJp && pvDrop.qs.length && pvDrop.key === $('english').value.trim() ? `넓혀 찾음: ${pvDrop.qs.map(q => q.en).join(' / ')}` : '', hidF ? `거른 제목 ${hidF}${hiddenKinds() ? ` (${hiddenKinds()})` : ''}` : ''].filter(Boolean).join(' · ') || '기본 설정' });
  summary.addEventListener('click', () => { pvSetOpen = true; store.set('ms.pvSetOpen', true); pvSig = ''; renderPreview(); });
  const zero = zeroPreviewSites();
  const zrow = zero.length ? Object.assign(document.createElement('div'), { className: 'pv-zero',
    textContent: `🔎 결과는 있는데 미리보기 0개: ${zero.join(', ')} — 사이트 버튼으로 들어가면 보여요. 이 이름을 알려주면 그 사이트 규칙을 맞춰 드려요.` }) : null;
  // v18.6: 📺 자비스 TV — 우리 플레이어로 트는 영상이 있을 때만
  const tvN = RES_OK ? cards.filter(c => ownPlayable(c.href)).length : 0;
  const tvBtn = tvN ? Object.assign(document.createElement('button'), { type: 'button', className: 'tv-open', textContent: '📺 자비스 TV — 볼만한 곳부터 바로 · 밀어서 다음' }) : null;
  if (tvBtn) tvBtn.addEventListener('click', () => { tvMode = ''; openTv(); });
  const momBtn = RES_OK && moments.length ? Object.assign(document.createElement('button'), { type: 'button', className: 'tv-open mom', textContent: `⭐ 명장면 ${moments.length}개 이어보기` }) : null;   // v18.8
  if (momBtn) momBtn.addEventListener('click', () => openMoments());
  // v26.8: 켜진 설정 칩이 있으면 요약 줄은 접고 칩 줄 끝의 ⓘ로 펼침 (칩과 같은 말이 두 번 나와서)
  const sumFold = !!crow && !pvSetOpen && !pvSumOpen;
  if (crow && !pvSetOpen) { const ib = Object.assign(document.createElement('button'), { type: 'button', className: 'all pv-info' + (pvSumOpen ? ' on' : ''), textContent: pvSumOpen ? 'ⓘ 접기' : 'ⓘ', title: '숨긴 개수·거른 제목 자세히' });
    ib.addEventListener('click', () => { pvSumOpen = !pvSumOpen; pvSig = ''; renderPreview(); }); crow.prepend(ib); }
  // v27.2: 👆 꾹 누르기 안내 (처음 몇 번만 · 멈춰 있는 줄 알기 쉬워서) — [저절로 움직이게]로 바로 바꿀 수 있음
  let holdTip = null;
  if (pvMotion && pvHold && grid.querySelector('.pv-th[data-pv]') && store.get('ms.holdTipN', 0) < 8) {
    holdTip = Object.assign(document.createElement('div'), { className: 'pv-hold-tip', textContent: '👆 카드를 1초 꾹 누르면 미리보기가 움직여요 ' });
    const auto = Object.assign(document.createElement('button'), { type: 'button', textContent: '저절로 움직이게' });
    auto.addEventListener('click', () => { pvHold = false; store.set('ms.pvHold', false); store.set('ms.holdTipN', 99); pvSig = ''; renderPreview(); });
    const x = Object.assign(document.createElement('button'), { type: 'button', textContent: '✕', title: '안내 그만 보기' });
    x.addEventListener('click', () => { store.set('ms.holdTipN', 99); holdTip.remove(); });
    holdTip.append(auto, x);
    if (pvTipSig !== $('english').value) { pvTipSig = $('english').value; store.set('ms.holdTipN', store.get('ms.holdTipN', 0) + 1); }
  }
  // v31.8: 결과는 받았는데 설정 때문에 전부 가려졌으면 '0개'만 보이지 않게 — 이유와 끄는 버튼을 바로 보여 줌
  let allHid = null;
  if (!allCards0.length && hidden) {
    allHid = Object.assign(document.createElement('div'), { className: 'pv-hold-tip', textContent: `🙈 결과 ${hidden}개를 받았는데 설정 때문에 전부 가려졌어요 (${hidWhy()}) ` });
    if (hidBy.dur) { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: '⏱ 길이 필터 끄기' });
      b.addEventListener('click', () => { $('fDur').value = '0'; $('fDur').dispatchEvent(new Event('change')); pvSig = ''; renderPreview(); }); allHid.append(b); }
  }
  const parts = [head, ...(crow ? [crow] : []), ...(allHid ? [allHid] : []), ...(tvBtn ? [tvBtn] : []), ...(momBtn ? [momBtn] : []), ...(pvSetOpen ? [frow] : sumFold ? [] : [summary]), ...(uncBox ? [uncBox] : []), srow, ...(zrow ? [zrow] : []), ...(jpTip ? [jpTip] : []), ...(holdTip ? [holdTip] : []), ...(dropBtn ? [dropBtn] : []), grid];
  if (cards.length > pvLimit) {
    const more = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary pv-more', textContent: `더 보기 (${cards.length - pvLimit}개 남음)` });
    more.addEventListener('click', () => { holdScroll(); pvLimit += 24; renderPreview(); });
    parts.push(more);
  } else {
    const n = pageSources().length;
    if (n) {
      const more = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary pv-more',
        textContent: pvLoading ? `🔄 ${pvPage}페이지 불러오는 중…` : `🔄 다음 페이지 불러오기 (${n}곳 · 지금 ${pvPage}페이지)` });
      more.disabled = pvLoading;
      more.addEventListener('click', () => { holdScroll(25000); loadMorePages(); });   // 불러오는 동안 계속 (손대면 그만)
      parts.push(more);
    }
  }
  const keepPv = new Set([..._mNow].map(t => t.dataset.pv).filter(Boolean));   // v27.2: 다시 그려도 움직이던 카드는 계속 움직임
  box.replaceChildren(...parts);
  if (keepPv.size) playMotion([...box.querySelectorAll('.pv-th')].filter(t => keepPv.has(t.dataset.pv)));
}

let pvTipSig = '';
// v30.1: [더 보기]·[다음 페이지] 뒤 화면이 저절로 아래(사이트 칸)로 내려가던 것 — 폰 브라우저가 다시 그린 칸 대신 아래 칸에 맞춰 움직임
//   → 누른 자리를 2초 동안 지킴 (그 사이 손으로 화면을 만지면 바로 그만)
let _holdOff = null;
function holdScroll(ms = 2000) {
  if (_holdOff) _holdOff();
  const y = window.scrollY, t0 = Date.now();
  let on = true, raf = 0;
  const stop = () => { on = false; cancelAnimationFrame(raf); ['touchstart', 'wheel', 'keydown'].forEach(k => window.removeEventListener(k, stop, true)); if (_holdOff === stop) _holdOff = null; };
  ['touchstart', 'wheel', 'keydown'].forEach(k => window.addEventListener(k, stop, { capture: true, passive: true }));
  const tick = () => { if (!on) return; if (Math.abs(window.scrollY - y) > 30) window.scrollTo(0, y); if (Date.now() - t0 < ms) raf = requestAnimationFrame(tick); else stop(); };
  _holdOff = stop; raf = requestAnimationFrame(tick);
}
// v14.8: 🏷 영상 태그 (영상 페이지에서 · 서버 4.9) — 품번+노모에서 숨긴 카드의 태그를 확인해서 무수정·유출이면 다시 보이게 · 재생 창 태그 칩
const tagCache = new Map(), tagWait = new Set();
const TAG_UNC = /^(?:uncensored|decensored|de-censored|leak(?:ed)?|uncensored leak(?:ed)?|japanese uncensored|無修正|流出|无码|無碼)$/i;
const tagsOf = href => tagCache.get(href) || [];
const tagUnc = href => tagsOf(href).some(t => TAG_UNC.test(t.replace(/[,，]$/, '').trim()));
function queueTags(hrefs, after) {
  const todo = hrefs.filter(h => !tagCache.has(h) && !tagWait.has(h)).slice(0, 12);
  if (!todo.length || !RES_OK) return;
  todo.forEach(h => tagWait.add(h));
  let i = 0;
  const w = async () => { while (i < todo.length) { const h = todo[i++];
    try { const r = await fetch('/tags?u=' + encodeURIComponent(h)).then(x => x.json()); tagCache.set(h, (r.tags || []).map(t => t.replace(/[,，]$/, '').trim()).filter(Boolean)); } catch { tagCache.set(h, []); }
    tagWait.delete(h); } };
  Promise.all([w(), w(), w()]).then(() => (after || (() => { pvSig = ''; schedulePreview(); }))());
}
const NEED_SERVER = '12.4';   // v32.4: 🆕 새로 올라온 영상 덧붙이기
const NEED_SERVER_OLD = '11.4';   // v30.0: PerfectGirls·PornHat·PornoBrasil 우리 플레이어
//   // v29.9: 우리 플레이어 사이트들이 서버 11.0~11.3 기능을 씀 (옛 서버면 TokyoMotion 등이 사이트로만 열림 → 맨 위에 안내) · v14.6: 이 화면이 기대하는 서버 버전 (낮으면 맨 위에 안내) · v18.3: Eporner 우리 플레이어 5.8 · v18.5: 우리 플레이어 사이트 넓힘 5.9 · v24.6: FC2 품번 정보 9.2 · v24.7: FC2 샘플 재생 9.3
let srvVer = '';   // v16.0: 서버 버전 (/info)
const verLt = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); } return false; };
function renderVersion() {
  const el = $('ver');
  el.textContent = `v${APP_VERSION} · ${APP_DATE}`;
  if (!RES_OK) return;
  fetch('/info').then(r => r.ok ? r.json() : null).then(i => {
    if (!i || !i.server) return;
    srvVer = i.server; SRV59 = !verLt(srvVer, '5.9'); SRV60 = !verLt(srvVer, '6.0'); SRV61 = !verLt(srvVer, '6.1'); SRV62 = !verLt(srvVer, '6.2'); SRV78 = !verLt(srvVer, '7.8'); SRV80 = !verLt(srvVer, '8.0'); SRV82 = !verLt(srvVer, '8.2'); SRV83 = !verLt(srvVer, '8.3'); SRV85 = !verLt(srvVer, '8.5'); SRV93 = !verLt(srvVer, '9.3'); SRV97 = !verLt(srvVer, '9.7'); SRV98 = !verLt(srvVer, '9.8'); SRV104 = !verLt(srvVer, '10.4'); SRV107 = !verLt(srvVer, '10.7'); SRV109 = !verLt(srvVer, '10.9'); SRV110 = !verLt(srvVer, '11.0'); SRV111 = !verLt(srvVer, '11.1'); SRV112 = !verLt(srvVer, '11.2'); SRV114 = !verLt(srvVer, '11.4'); SRV119 = !verLt(srvVer, '11.9'); SRV120 = !verLt(srvVer, '12.0'); SRV121 = !verLt(srvVer, '12.1'); SRV122 = !verLt(srvVer, '12.2'); SRV124 = !verLt(srvVer, '12.4'); $('rimgBtn').hidden = !SRV82; if (SRV59) { pvSig = ''; schedulePreview(); }
    setTimeout(() => autoBackup(), 8000);   // v16.0: 📦 자동 백업 (하루 한 번)
    el.textContent = `v${APP_VERSION} · ${APP_DATE} · 서버 ${i.server}`;
    if (verLt(i.server, NEED_SERVER) && !$('srvOld')) {
      const bar = Object.assign(document.createElement('div'), { id: 'srvOld', className: 'srv-old' });
      bar.append(`⚠️ 서버가 옛 버전(${i.server})이에요 — 이 화면은 서버 ${NEED_SERVER} 이상이 필요해요. `,
        i.update ? '아래 버전 옆 [⬆ 서버 업데이트]를 누르세요.' : '다운로드 폴더에 새 jarvis-server 파일을 받은 뒤 이 화면을 새로 열면 [⬆ 서버 업데이트] 버튼이 생겨요.');
      document.body.prepend(bar);
    }
    if (i.update) {
      // 새 서버 파일이 다운로드돼 있음 → 직접 눌러야 적용 (자동 적용 안 함: 보안)
      const b = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: `⬆ 서버 ${i.update}로 업데이트` });
      b.style.cssText = 'margin-left:8px;padding:4px 10px;font-size:12px';
      b.addEventListener('click', () => {
        if (!confirm(`다운로드 폴더의 새 서버(${i.update})로 바꿀까요?\n직접 받은 jarvis-server 파일이 맞을 때만 누르세요.`)) return;
        b.disabled = true; b.textContent = '적용 중…';
        fetch('/apply-update', { method: 'POST' }).then(r => r.json()).then(r => {
          b.textContent = r.ok ? '✅ 적용됨 · 3초 뒤 새로고침' : '적용 실패';
          if (r.ok) setTimeout(() => location.reload(), 3000);
        }).catch(() => { b.textContent = '적용 실패'; });
      });
      el.appendChild(b);
    }
  }).catch(() => {});
}
renderVersion();

/* ───────── v17.1: 🔊 소리 기반 이동 (우리 플레이어) ─────────
   ① 🔇 무음 빨리감기 (v18.5 실측으로 다시 맞춤): 1초 평균 소리가 이 영상 보통보다 12dB 넘게 작은 게 1.5초 이어지면 3배속
      → 보통보다 6dB 안쪽으로 돌아오면 1배 + 1.5초 되돌림 (빨리 가는 동안 지나친 첫 소리 안 놓치게)
   ② 🔊 소리 큰 구간: 보면서 5초 단위로 소리 크기를 기록 → 큰 곳을 버튼으로 (다음에 열어도 남음)
   ③ 🔎 훑기: 안 보이는 두 번째 플레이어가 16군데를 1.5초씩 들어 보고 지도를 미리 만듦 (보던 화면은 그대로)
   · 직접 넘기거나 로딩 중이면 1.5초 동안 기록 안 함 · 넘긴 뒤 5초는 빨리감기 안 함 · 소리 꺼짐(음소거)·멈춤 땐 안 잼
   · 사이트가 소리 분석을 허락 안 하면 자동으로 평소 재생 (소리 안 나오는 일 없게) */
const SND_BIN = 5;
const SND_QUIET = 12, SND_BACK = 6, SND_WAIT = 1.5, SND_FAST = 3;   // v18.5: 무음 빨리감기 기준 (실측 6개 영상: 10분에 평균 5번쯤 · 진짜 조용한 곳만)
// v18.4: '소리 분석 허락 안 하는 곳' 기억은 하루만 — 예전엔 오류 한 번이면 영원히 기억해서 무음 빨리감기가 계속 안 됐음 (예전 기록 ms.noCors 는 안 씀 = 비움)
const SND_NOCORS_MS = 864e5;
const sndNoCorsAt = (() => { const o = store.get('ms.noCors2', {}), now = Date.now(); for (const k in o) if (!(now - o[k] < SND_NOCORS_MS)) delete o[k]; return o; })();
const sndNoCors = {
  has: h => Date.now() - (sndNoCorsAt[h] || 0) < SND_NOCORS_MS,
  add: h => { sndNoCorsAt[h] = Date.now(); store.set('ms.noCors2', sndNoCorsAt); },
  del: h => { if (h in sndNoCorsAt) { delete sndNoCorsAt[h]; store.set('ms.noCors2', sndNoCorsAt); } },
};
if (store.get('ms.noCors', null)) store.set('ms.noCors', []);
let sndMap = store.get('ms.snd', {}), sndSkip = store.get('ms.sndSkip', false), _actx = null;
function actx() {
  try {
    if (!_actx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; _actx = new C(); }
    if (_actx.state === 'suspended') _actx.resume().catch(() => {});
  } catch { return null; }
  return _actx;
}
// 장면 버튼(그림 있는 버튼)에 🔊 — 그 장면 구간 안에 소리 큰 곳이 있으면
function sndMarkScenes(href) {
  const rec = sndMap[href]; if (!rec) return;
  const loud = sndStats(rec).loud.map(k => k * SND_BIN);
  document.querySelectorAll('#pvModal .pvm-scenes button[data-t]').forEach(b => {
    const on = loud.some(t => t >= +b.dataset.t && t < +b.dataset.t2);
    b.classList.toggle('loud-sc', on);
    let m = b.querySelector('.snd-mark');
    if (on && !m) b.append(Object.assign(document.createElement('i'), { className: 'snd-mark', textContent: '🔊' }));
    else if (!on && m) m.remove();
  });
}
function sndSave() {   // 영상 100개까지 · 5초마다 숫자 하나(정수)라 1시간 영상도 약 3KB
  const ks = Object.keys(sndMap);
  if (ks.length > 100) ks.sort((a, b) => sndMap[a].t - sndMap[b].t).slice(0, ks.length - 100).forEach(k => delete sndMap[k]);
  try { store.set('ms.snd', sndMap); } catch {}
}
function sndDb(an, buf) { an.getFloatTimeDomainData(buf); let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i]; return 10 * Math.log10(s / buf.length + 1e-12); }
function sndStats(rec) {   // 기록된 구간들의 가운데 값 · 큰 곳들
  const vals = Object.values(rec.b || {}).sort((a, b) => a - b);
  if (vals.length < 4) return { med: null, loud: [] };
  const med = vals[Math.floor(vals.length / 2)], low = vals[Math.floor(vals.length / 4)], top = vals[vals.length - 1];
  if (top - low < 8) return { med, loud: [] };   // 처음부터 끝까지 소리가 비슷하면 '큰 곳'이 없음
  const cut = Math.max(top - 6, low + 10);       // 가장 큰 곳에서 6dB 안 · 조용한 곳보다 10dB 넘게
  const cand = Object.entries(rec.b).filter(([, d]) => d >= cut).map(([k, d]) => [+k, d]).sort((a, b) => b[1] - a[1]);
  const loud = [];
  for (const [k] of cand) { if (loud.every(x => Math.abs(x - k) > 2)) loud.push(k); if (loud.length >= 5) break; }   // 붙어 있는 구간은 하나로
  return { med, loud: loud.sort((a, b) => a - b) };
}
// 소리 재는 장치: 영상 → (분석) → 스피커. 허락(CORS)이 확인된 영상만 연결 (안 그러면 소리가 끊길 수 있음)
function sndTap(v, toSpeaker) {
  const ctx = actx(); if (!ctx || ctx.state !== 'running' || !v.crossOrigin || v._corsRetry) return null;
  try {
    const src = ctx.createMediaElementSource(v), an = ctx.createAnalyser(); an.fftSize = 2048;
    src.connect(an);
    if (toSpeaker) src.connect(ctx.destination); else { const g = ctx.createGain(); g.gain.value = 0; an.connect(g); g.connect(ctx.destination); }
    return { an, buf: new Float32Array(an.fftSize) };
  } catch { return null; }
}
function setupSound(v, c, row) {
  const rec = sndMap[c.href] = sndMap[c.href] || { b: {}, d: 0, t: Date.now() };
  let tap = null, lastJump = Date.now(), silent = 0, fast = false, scanning = false, timer = 0, dirty = 0;
  const userRate = () => spdOf();
  const pwq = [], lvHist = [];   // v18.5: 최근 1초(4번) 소리 세기 · 지금까지 1초 평균들 (보통 소리 = 가운데 값)
  const jumpMark = () => { lastJump = Date.now(); silent = 0; pwq.length = 0; if (fast) { fast = false; v.playbackRate = userRate(); } };
  ['seeking', 'waiting', 'stalled'].forEach(e => v.addEventListener(e, jumpMark));   // 직접 넘김·로딩 → 잠깐 기록·빨리감기 멈춤
  // v17.4: 🔥 하이라이트 재생 — 소리 큰 구간들만 앞 8초·뒤 12초씩 붙여 이어서 (직접 넘기면 멈춤)
  let hl = null, hlIdx = 0, hlSelf = false;
  const hlGo = i => { hlIdx = i; hlSelf = true; v.currentTime = hl[i][0]; v.play().catch(() => {}); draw(); };
  const hlStop = () => { hl = null; draw(); };
  v.addEventListener('seeking', () => { if (hlSelf) hlSelf = false; else if (hl) hlStop(); });
  const draw = () => {
    const st = sndStats(rec), d = v.duration > 0 ? v.duration : rec.d, kids = [];
    const heard = d > 0 ? Math.min(100, Math.round(Object.keys(rec.b).length * SND_BIN / d * 100)) : 0;
    const sk = Object.assign(document.createElement('button'), { type: 'button', className: 'jump' + (sndSkip ? ' on' : ''), textContent: sndSkip ? '🔇 무음 빨리감기 켜짐' : '🔇 무음 빨리감기' });
    sk.addEventListener('click', () => { sndSkip = !sndSkip; store.set('ms.sndSkip', sndSkip); actx(); jumpMark(); draw(); });
    kids.push(sk);
    stEl = Object.assign(document.createElement('span'), { className: 'snd-state' }); kids.push(stEl); showState();
    stEl.addEventListener('click', () => { if (v.muted || v.volume === 0) { v.muted = false; if (!v.volume) v.volume = 1; actx(); v.play().catch(() => {}); showState(); } });
    const sc = Object.assign(document.createElement('button'), { type: 'button', className: 'jump', textContent: scanning ? '🔎 훑는 중…' : '🔎 훑기', disabled: scanning || !(d > 0) || (v._srcInfo && v._srcInfo.kind === 'hls') || !!v._corsRetry,
      title: '안 보이는 곳에서 16군데를 잠깐씩 들어 보고 소리 큰 구간을 미리 찾아요' });
    sc.addEventListener('click', () => sndScan(v, rec, d, s => { scanning = s; draw(); }));
    kids.push(sc);
    if (st.loud.length) {
      const hb = Object.assign(document.createElement('button'), { type: 'button', className: 'jump hl' + (hl ? ' on' : ''), textContent: hl ? '■ 하이라이트 멈춤' : '🔥 하이라이트' });
      hb.addEventListener('click', () => {
        if (hl) return hlStop();
        const dd = v.duration > 0 ? v.duration : rec.d, segs = [];
        for (const k of st.loud) { const a = Math.max(0, k * SND_BIN - 8), b = Math.min(dd || 1e9, k * SND_BIN + SND_BIN + 12);
          if (segs.length && a <= segs[segs.length - 1][1]) segs[segs.length - 1][1] = b; else segs.push([a, b]); }
        hl = segs; hlGo(0);
      });
      kids.push(hb);
    }
    for (const k of st.loud) { const t = k * SND_BIN, b = Object.assign(document.createElement('button'), { type: 'button', className: 'jump loud', textContent: '🔊 ' + fmtSec(t) });
      b.addEventListener('click', () => { v.currentTime = Math.max(0, t - 1); v.play().catch(() => {}); }); kids.push(b); }
    if (hl) kids.push(Object.assign(document.createElement('span'), { className: 'hint hl-now', textContent: `🔥 하이라이트 ${hlIdx + 1}/${hl.length} 재생 중 · ${fmtSec(Math.floor(hl[hlIdx][0]))}~${fmtSec(Math.floor(hl[hlIdx][1]))} · 직접 넘기면 멈춰요` }));
    kids.push(Object.assign(document.createElement('span'), { className: 'hint', textContent: v._corsRetry ? '이 사이트는 소리 분석을 허락하지 않아요 (재생은 평소대로)' : !st.loud.length ? `소리 지도 ${heard}% · 보거나 🔎 훑기를 하면 소리 큰 곳이 떠요` : `🔊 ${st.loud.length}곳 · ${heard}% 들음` }));
    row.replaceChildren(...kids);
    sndMarkScenes(c.href);
  };
  // v17.5: 지금 상태 한 줄 (왜 빨리감기가 안 되는지 바로 보이게)
  let stEl = null, lastDb = null, lastThr = null;
  const showState = () => {
    if (!stEl) return;
    // v18.4: 켜 놨는데 안 도는 상태면 빨간 표시로 크게 (음소거면 눌러서 바로 소리 켜기)
    const muted = v.muted || v.volume === 0, broken = !!v._corsRetry || (!tap && !v.paused);
    stEl.textContent = !sndSkip ? '' : v._corsRetry ? '⚠️ 무음 빨리감기 멈춤 — 이 영상은 사이트가 소리 분석을 막았어요 (내일 다시 시도해요)' : muted ? '⚠️ 무음 빨리감기 멈춤 — 음소거예요. 여기를 눌러 소리 켜기 🔊'
      : !tap ? (v.paused ? '재생하면 소리를 재요' : '⚠️ 무음 빨리감기 멈춤 — 분석 연결 안 됨 (창을 닫고 다시 열어 보세요)') : fast ? `⏩ 조용해서 ${SND_FAST}배속 중`
      : lastDb == null ? '✅ 무음 빨리감기 작동 중 · 소리 재는 중…' : `✅ 작동 중 · 🔈 지금 ${Math.round(lastDb)}dB · 기준 ${Math.round(lastThr)}dB`;
    stEl.classList.toggle('warn', sndSkip && (muted || broken));
    stEl.classList.toggle('ok', sndSkip && !muted && !broken && !!tap);
  };
  const tick = () => {
    if (sndSkip) showState();
    if (hl && !v.seeking && v.currentTime >= hl[hlIdx][1]) { if (hlIdx + 1 < hl.length) hlGo(hlIdx + 1); else { v.pause(); hlStop(); } }   // 다음 하이라이트 · 끝나면 멈춤
    if (!tap) { if (v.readyState >= 2 && !v.paused) tap = sndTap(v, true); if (!tap) return; }
    if (v.paused || v.seeking || v.muted || v.volume === 0 || v.readyState < 3 || scanning) return;
    const db = sndDb(tap.an, tap.buf), now = Date.now();
    if (now - lastJump > 1500) {   // 1.5초 넘게 이어서 재생된 소리만 기록
      const k = Math.floor(v.currentTime / SND_BIN); if (!(rec.b[k] >= db)) { rec.b[k] = Math.max(-99, Math.round(db)); dirty++; }
    }
    // v18.5: 한순간(0.05초)이 아니라 1초 평균으로 · 기준은 그 영상 '보통 소리'(1초 평균들의 가운데 값)
    //   예전(순간값 · 큰 소리 쪽 기준 -15)은 실측 6개 영상에서 10분에 50번 넘게, 보통 장면(0~5dB 작은 곳)까지 빨리 감았음
    pwq.push(Math.pow(10, db / 10)); if (pwq.length > 4) pwq.shift();
    const lv = 10 * Math.log10(pwq.reduce((a, b) => a + b, 0) / pwq.length + 1e-12);
    if (pwq.length === 4) { lvHist.push(lv); if (lvHist.length > 1200) lvHist.shift(); }
    if (sndSkip && now - lastJump > 2000 && lvHist.length >= 20) {
      const med = lvHist.slice().sort((a, b) => a - b)[lvHist.length >> 1], thr = med - SND_QUIET;
      lastDb = lv; lastThr = thr;
      if (!fast) { silent = lv < thr ? silent + 0.25 : 0; if (silent >= SND_WAIT) { fast = true; v.playbackRate = SND_FAST; } }
      else if (lv > med - SND_BACK) { fast = false; silent = 0; v.playbackRate = userRate(); v.currentTime = Math.max(0, v.currentTime - 1.5); }
    }
    if (dirty >= 12) { dirty = 0; rec.t = Date.now(); rec.d = v.duration || rec.d; sndSave(); draw(); }
  };
  timer = setInterval(() => { if (!v.isConnected) { clearInterval(timer); if (dirty) { rec.t = Date.now(); sndSave(); } return; } tick(); }, 250);
  v.addEventListener('loadedmetadata', () => { rec.d = v.duration || rec.d; draw(); });
  draw();
}
// 🔎 훑기: 같은 영상을 안 보이는 플레이어로 열어서 16군데 × 1.5초 (보던 화면·소리는 그대로)
async function sndScan(v, rec, d, setBusy) {
  if (!(d > 0) || !v._srcInfo) return;
  setBusy(true);
  const h = Object.assign(document.createElement('video'), { preload: 'auto', playsInline: true });
  h.crossOrigin = 'anonymous'; h.src = v._srcInfo.src; h.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:-9px';
  document.body.appendChild(h);
  const wait = (ev, ms) => new Promise(ok => { const t = setTimeout(ok, ms); h.addEventListener(ev, () => { clearTimeout(t); ok(); }, { once: true }); });
  try {
    await wait('loadedmetadata', 10000);
    const tap = sndTap(h, false); if (!tap) throw 0;
    const n = 16;
    for (let i = 0; i < n && v.isConnected; i++) {
      const t = d * (i + 0.5) / n, sk = wait('seeked', 8000); h.currentTime = t; await sk;   // 기다릴 준비를 먼저 하고 움직임 (이미 지나간 신호를 기다리지 않게)
      const pl = wait('playing', 4000); h.play().catch(() => {}); await pl;
      let mx = -200; const until = Date.now() + 1500;
      while (Date.now() < until) { await new Promise(r => setTimeout(r, 150)); if (h.readyState >= 3) mx = Math.max(mx, sndDb(tap.an, tap.buf)); }
      h.pause();
      if (mx > -199) { const k = Math.floor((t + 0.75) / SND_BIN); /* 들은 1.5초의 가운데 시간으로 */ if (!(rec.b[k] >= mx)) rec.b[k] = Math.max(-99, Math.round(mx)); }
    }
    rec.t = Date.now(); rec.d = d; sndSave();
  } catch {}
  h.pause(); h.removeAttribute('src'); h.load(); h.remove();
  setBusy(false);
}

/* ───────── v17.3: ⏱ 재생 시간 · 📺 작은 화면 (우리 플레이어) ─────────
   영상 바로 아래에 '▶ 12:34 / 1:07:43 · 18% 봄' + 지금 장면 버튼 표시
   📺 작은 화면: 앱을 나가도(홈 화면) 작은 창으로 계속 보기 · '앱 나가면 작은 화면' 켜면 홈 버튼만 눌러도 */
let pipAuto = store.get('ms.pipAuto', true);
function setupTime(v, c, row, pipBox = null) {   // v19.3: pipBox = 작은 화면 버튼을 둘 곳 (재생 화면은 ⋯ 더보기 안)
  const txt = document.createElement('span');
  const kids = [txt];
  if (document.pictureInPictureEnabled) {
    v.autoPictureInPicture = pipAuto; if (pipAuto) v.setAttribute('autopictureinpicture', '');
    const pb = Object.assign(document.createElement('button'), { type: 'button', className: 'jump', textContent: '📺 작은 화면' });
    pb.addEventListener('click', () => { (document.pictureInPictureElement ? document.exitPictureInPicture() : v.requestPictureInPicture()).catch(() => {}); });
    const ab = Object.assign(document.createElement('button'), { type: 'button', className: 'jump' });
    const show = () => { ab.textContent = pipAuto ? '앱 나가면 작은 화면 켜짐' : '앱 나가면 작은 화면'; ab.classList.toggle('on', pipAuto); };
    ab.addEventListener('click', () => { pipAuto = !pipAuto; store.set('ms.pipAuto', pipAuto); v.autoPictureInPicture = pipAuto; pipAuto ? v.setAttribute('autopictureinpicture', '') : v.removeAttribute('autopictureinpicture'); show(); });
    show(); if (pipBox) pipBox.replaceChildren(pb, ab); else kids.push(pb, ab);
  }
  row.replaceChildren(...kids);
  const upd = () => {
    const d = v.duration > 0 && isFinite(v.duration) ? v.duration : durSec(c.dur), t = v.currentTime || 0;
    txt.textContent = `▶ ${fmtSec(Math.floor(t))} / ${d > 0 ? fmtSec(Math.floor(d)) : '?'}` + (d > 0 ? ` · ${Math.min(100, Math.round(t / d * 100))}% 봄` : '');
    document.querySelectorAll('#pvModal .pvm-scenes button[data-t]').forEach(b => b.classList.toggle('now', t >= +b.dataset.t && t < +b.dataset.t2));
  };
  ['timeupdate', 'loadedmetadata', 'seeked'].forEach(e => v.addEventListener(e, upd));
  upd();
  // v17.6: 📺 작은 화면·알림창 버튼으로 속도 — ⏭ = 한 단계 빠르게(1→1.25→1.5→2→1) · ⏮ = 1배로 · ⏪⏩ = 10초
  //        제목 칸엔 '자비스 · ⚡1.5배'만 (잠금 화면·알림에 영상 제목이 안 보이게)
  if ('mediaSession' in navigator) {
    const RATES = SPEEDS, ms = navigator.mediaSession;
    const meta = () => { if (ownVideo !== v) return; try { ms.metadata = new MediaMetadata({ title: `자비스 · ⚡${v.playbackRate}배`, artist: '⏭ 빠르게 · ⏮ 느리게 · ⏪⏩ 10초' }); } catch {} };
    const setR = r => { v.playbackRate = v.defaultPlaybackRate = r; store.set('ms.rate', r); meta(); };
    // v19.4: ⏭ = 한 단계 빠르게(4배에서 멈춤) · ⏮ = 한 단계 느리게(1배에서 멈춤) — 예전 ⏮ = 바로 1배, ⏭ = 4배 다음 1배로 돌아감(헷갈림)
    const step = d => { const i = Math.max(0, RATES.indexOf(v.playbackRate)); return RATES[Math.min(RATES.length - 1, Math.max(0, (RATES.indexOf(v.playbackRate) < 0 ? RATES.findIndex(r => r >= v.playbackRate) : i) + d))]; };
    const acts = { nexttrack: () => setR(step(1)), previoustrack: () => setR(step(-1)),
      seekforward: () => { v.currentTime = Math.min((v.duration || 1e9) - 1, v.currentTime + 10); }, seekbackward: () => { v.currentTime = Math.max(0, v.currentTime - 10); },
      play: () => v.play().catch(() => {}), pause: () => v.pause() };
    for (const [k, f] of Object.entries(acts)) try { ms.setActionHandler(k, f); } catch {}
    ['ratechange', 'play'].forEach(e => v.addEventListener(e, meta)); meta();
  }
}
function clearMediaSession() {
  if (!('mediaSession' in navigator)) return;
  for (const k of ['nexttrack', 'previoustrack', 'seekforward', 'seekbackward', 'play', 'pause']) try { navigator.mediaSession.setActionHandler(k, null); } catch {}
  try { navigator.mediaSession.metadata = null; } catch {}
}
// 홈 버튼 등으로 앱을 나갈 때: 우리 플레이어가 재생 중이면 작은 화면으로 (브라우저가 허락하는 경우)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden || !pipAuto || !ownVideo || ownVideo.paused || document.pictureInPictureElement || !document.pictureInPictureEnabled) return;
  ownVideo.requestPictureInPicture().catch(() => {});
});


/* ───────── v19.3: ⚡ 속도 · ±10초 · ⛶ 크게 — 재생 창 · TV · 4분할 · 전체 화면에서 같이 씀 ─────────
   속도는 한 번 누르면 바로 (1 · 1.5 · 2 · 4배) · 고른 속도는 다음 영상에도 그대로 */
const SPEEDS = [1, 1.5, 2, 4];
function speedRow(getVids) {
  const box = Object.assign(document.createElement('div'), { className: 'spd-row' });
  const paint = () => { const r = spdOf(); box.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.r === r)); };
  for (const r of SPEEDS) {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: r === 1 ? '1배' : r + '배' }); b.dataset.r = r;
    b.addEventListener('click', e => { e.stopPropagation(); store.set('ms.rate', r); getVids().forEach(v => { v.playbackRate = v.defaultPlaybackRate = r; }); paint(); });
    box.appendChild(b);
  }
  paint(); box._paint = paint;
  return box;
}
const spdOf = () => { const r = +store.get('ms.rate', 1); return isFinite(r) && r > 0 ? r : 1; };   // v26.0: 이상한 값이면 1배
function applyRate(v) {   // 새 영상에도 고른 속도
  const r = spdOf();
  v.playbackRate = v.defaultPlaybackRate = r;
  v.addEventListener('loadedmetadata', () => { v.playbackRate = v.defaultPlaybackRate = spdOf(); });
}
function playerControls(vids, fsHost, sceneTimes) {
  const v = vids[0];
  vids.forEach(applyRate);
  const row = Object.assign(document.createElement('div'), { className: 'pvm-ctl' });
  const jb = (t, d) => { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'jump', textContent: t }); b.addEventListener('click', e => { e.stopPropagation(); v.currentTime = Math.max(0, Math.min((v.duration || 1e9) - 1, v.currentTime + d)); }); return b; };
  const fs = Object.assign(document.createElement('button'), { type: 'button', className: 'jump', textContent: '⛶ 크게' });
  fs.addEventListener('click', e => { e.stopPropagation(); toggleBig(fsHost, v, sceneTimes); });
  row.append(jb('⏪ 30', -30), jb('⏪ 10', -10), jb('10 ⏩', 10), jb('30 ⏩', 30), speedRow(() => vids), fs);   // v22.8: 30초 (크게 보기에만 있던 것)
  return row;
}
// ⛶ 크게: 영상만 전체 화면이 아니라 영상+버튼 칸을 통째로 (속도·±10초·장면 이동이 그대로 보임) · 가로로 돌림
// v20.1: 가로로 돌려서 들어온 경우(auto)는 화면 방향을 잠그지 않음 (세로로 돌리면 다시 작게) · 브라우저가 전체 화면을 안 해 주면 화면 꽉 채우기로 대신
var pvRotate = store.get('ms.pvRotate', true), pvStick = store.get('ms.pvStick', true), fsBright = store.get('ms.fsBright', 1);
function isBig(host) { return !!host && (document.fullscreenElement === host || host.classList.contains('fs-pseudo')); }
function exitBig() {
  if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}); return; }
  document.querySelectorAll('.player.fs-pseudo').forEach(h => { h.classList.remove('fs-pseudo'); bigOff(h); });
}
function bigOn(host, v) { v._ctl = v.controls; v.controls = false; host._fsVid = v; v.style.filter = fsBright < 1 ? `brightness(${fsBright})` : ''; }
function bigOff(h) { const v = h._fsVid; if (v) { v.controls = v._ctl !== false; v.style.filter = ''; h._fsVid = null; } h.classList.remove('fs-hide'); h._auto = false; }
function toggleBig(host, v, sceneTimes, auto = false) {
  if (document.fullscreenElement || document.querySelector('.player.fs-pseudo')) { if (!auto) exitBig(); return; }
  let ui = host.querySelector(':scope > .fs-ui');
  if (!ui) {
    ui = Object.assign(document.createElement('div'), { className: 'fs-ui' });
    const top = Object.assign(document.createElement('div'), { className: 'fs-top' });
    const jb = (t, d) => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: t }); b.addEventListener('click', e => { e.stopPropagation(); v.currentTime = Math.max(0, Math.min((v.duration || 1e9) - 1, v.currentTime + d)); }); return b; };
    const pp = Object.assign(document.createElement('button'), { type: 'button', textContent: '⏯' }); pp.addEventListener('click', e => { e.stopPropagation(); v.paused ? v.play().catch(() => {}) : v.pause(); });
    const out = Object.assign(document.createElement('button'), { type: 'button', textContent: '✕ 작게' }); out.addEventListener('click', e => { e.stopPropagation(); exitBig(); });
    const tm = Object.assign(document.createElement('span'), { className: 'fs-time' });
    v.addEventListener('timeupdate', () => { if (isBig(host)) tm.textContent = `${fmtSec(v.currentTime)} / ${fmtSec(v.duration || 0)}`; });
    top.append(jb('⏪ 30', -30), jb('⏪ 10', -10), pp, jb('10 ⏩', 10), jb('30 ⏩', 30), speedRow(() => [v]), tm, out);
    const sc = Object.assign(document.createElement('div'), { className: 'fs-scenes' });
    const seek = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: 1000, value: 0, className: 'fs-seek' });   // 진행 막대 (원래 조작 막대는 큰 화면에서 숨김)
    seek.addEventListener('input', e => { e.stopPropagation(); if (v.duration > 0) v.currentTime = v.duration * seek.value / 1000; });
    v.addEventListener('timeupdate', () => { if (isBig(host) && v.duration > 0 && document.activeElement !== seek) seek.value = Math.round(v.currentTime / v.duration * 1000); });
    ui.append(top, seek, sc); host.appendChild(ui);
    ui._sc = sc;
  }
  const ts = sceneTimes() || [];
  ui._sc.replaceChildren(...ts.map(t => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: fmtSec(t) }); b.addEventListener('click', e => { e.stopPropagation(); v.currentTime = t; v.play().catch(() => {}); }); return b; }));
  ui.querySelectorAll('.spd-row').forEach(r => r._paint && r._paint());
  host._auto = auto;
  const pseudo = () => { host.classList.add('fs-pseudo'); bigOn(host, v); };
  if (!host.requestFullscreen) return pseudo();
  host.requestFullscreen({ navigationUI: 'hide' }).then(() => { bigOn(host, v); if (!auto && v.videoWidth > v.videoHeight && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); })
    .catch(() => { if (auto) pseudo(); });
}
document.addEventListener('fullscreenchange', () => {
  if (document.fullscreenElement) return;
  document.querySelectorAll('.player').forEach(h => { if (h._fsVid && !h.classList.contains('fs-pseudo')) bigOff(h); });   // 작게 오면 원래 조작 막대 다시
  if (screen.orientation && screen.orientation.unlock) try { screen.orientation.unlock(); } catch {}
});
// v20.1: 📱 폰을 가로로 돌리면 재생 화면이 바로 크게 · 세로로 돌리면 다시 작게 (⛶로 들어간 건 화면이 가로로 잠겨서 그대로)
try {
  const land = matchMedia('(orientation: landscape)');
  const onRot = () => {
    const m = $('pvModal'); if (!pvRotate || !m) return;
    const host = m.querySelector(':scope > .player');
    if (land.matches) { const v = ownVideo; if (m._big && v && !(v.videoHeight > v.videoWidth) && !isBig(host)) m._big(); }
    else if (isBig(host)) exitBig();
  };
  land.addEventListener('change', onRot);
} catch {}

/* ───────── v19.4: 쓰기 편하게 ─────────
   ⚡ 속도 표시: 1배가 아니면 영상 왼쪽 위에 늘 (재생 화면 · TV) — 지금 몇 배인지 몰랐음
   📺 작은 화면에 들어갈 때 한 번 안내: 작은 화면 창은 브라우저가 그려서 버튼을 못 넣음 → ⏭ 빠르게 · ⏮ 느리게 · ⏪⏩ 10초 */
function speedBadge(v) {
  const host = v.parentElement; if (!host) return;
  let b = host.querySelector(':scope > .spd-badge');
  if (!b) { b = Object.assign(document.createElement('div'), { className: 'spd-badge' }); host.appendChild(b); }
  const r = v.playbackRate;
  b.textContent = `⚡${r}배`; b.hidden = !(r && r !== 1);
}
for (const ev of ['ratechange', 'playing']) document.addEventListener(ev, e => { const v = e.target; if (v && v.tagName === 'VIDEO' && v.parentElement && v.closest('#pvModal, #tvMode')) speedBadge(v); }, true);
document.addEventListener('enterpictureinpicture', () => {
  const n = store.get('ms.pipTip', 0); if (n >= 3) return; store.set('ms.pipTip', n + 1);
  const t = Object.assign(document.createElement('div'), { className: 'pip-toast', textContent: '📺 작은 화면에선: ⏭ 한 단계 빠르게 · ⏮ 한 단계 느리게 · ⏪⏩ 10초 (지금 속도는 알림창 제목에)' });
  document.body.appendChild(t); setTimeout(() => t.remove(), 7000);
}, true);

/* v19.7: 🖼 장면 사진 빨리 — 사이트가 주는 장면 사진을 먼저 씀 (서버 6.3)
   XVideos·XNXX: 영상 전체를 100장으로 나눈 묶음 사진(10×10) 한 장 · Eporner: 시간마다 장면 사진
   없는 곳만 예전처럼 영상을 받아 한 장씩 그림 (폰 서버를 거쳐서 느렸음) */
const _spriteImg = new Map();
function paintScenes(vid, shots) {
  const info = vid._srcInfo || {}, d = vid.duration;
  const draw = (img, cv, sx, sy, sw, sh) => { try { cv.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, cv.width, cv.height); cv.classList.add('on'); } catch {} };
  if (info.sprite && info.sprite.url) {
    const sp = info.sprite, n = sp.cols * sp.rows;
    let img = _spriteImg.get(sp.url);
    if (!img) { img = new Image(); img.referrerPolicy = 'no-referrer'; img.src = sp.url; _spriteImg.set(sp.url, img); if (_spriteImg.size > 20) _spriteImg.delete(_spriteImg.keys().next().value); }
    const go = () => { const w = img.naturalWidth / sp.cols, h = img.naturalHeight / sp.rows;
      for (const [t, cv] of shots) { const k = Math.min(n - 1, Math.max(0, Math.floor((t + 3) / d * n))); draw(img, cv, (k % sp.cols) * w, Math.floor(k / sp.cols) * h, w, h); } };
    if (img.complete && img.naturalWidth) go(); else { img.addEventListener('load', go, { once: true }); img.addEventListener('error', () => captureScenes(vid, shots), { once: true }); }
    return;
  }
  if (Array.isArray(info.thumbs) && info.thumbs.length) {
    const th = info.thumbs, rest = [];
    for (const [t, cv] of shots) {
      const best = th.reduce((a, x) => Math.abs(x[0] - t) < Math.abs(a[0] - t) ? x : a, th[0]);
      if (Math.abs(best[0] - t) > 5) { rest.push([t, cv]); continue; }   // v30.1: 그 시간 사진이 없으면 영상에서 직접 (다른 시간 사진을 빌리지 않음)
      const img = new Image(); img.referrerPolicy = 'no-referrer';
      img.addEventListener('load', () => draw(img, cv, 0, 0, img.naturalWidth, img.naturalHeight), { once: true });
      img.src = best[1];
    }
    if (rest.length) captureScenes(vid, rest);
    return;
  }
  captureScenes(vid, shots);
}
