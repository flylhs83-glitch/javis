/* ───────── 주소 점검 (미러 자동 선택) ─────────
   브라우저는 CORS 때문에 다른 사이트 내용을 읽을 수 없어서, no-cors 요청이
   응답을 받는지(=서버에 닿는지)만 확인합니다. DNS 실패·접속 차단·시간 초과는 dead. */
function probe(url, ms = 7000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  return fetch(url + '/favicon.ico?_=' + Date.now(), {
    mode: 'no-cors', cache: 'no-store', referrerPolicy: 'no-referrer', signal: ctrl.signal,
  }).then(() => true, () => false).finally(() => clearTimeout(t));
}

async function firstAlive(list) {
  // 모두 동시에 확인하고, 목록 순서상 가장 앞의 살아있는 주소를 선택
  const res = await Promise.all(list.map(u => probe(u)));
  const i = res.indexOf(true);
  return i >= 0 ? list[i] : null;
}

let probing = null;   // 진행 중인 점검 Promise
function probeAll(onlyMulti = false) {
  if (!probing) probing = runProbe(onlyMulti).finally(() => { probing = null; });
  return probing;
}
async function runProbe(onlyMulti) {
  $('probeBtn').disabled = true;
  const targets = [...new Map(ALL_SITES.map(s => [s.name, s])).values()]
    .filter(s => !onlyMulti || mirrorsOf(s).length > 1);
  $('probeStatus').textContent = `점검 중… (${targets.length}개 사이트)`;
  document.querySelectorAll('.dot').forEach(d => {
    if (targets.some(s => s.name === d.dataset.site)) d.className = 'dot checking';
  });

  const found = await Promise.all(targets.map(async site => [site, await firstAlive(mirrorsOf(site))]));

  if (targets.length > 1 && found.every(([, alive]) => !alive)) {
    // 전부 실패면 사이트 문제가 아니라 이 화면(앱 미리보기 등)이 네트워크 요청을 막는 것
    targets.forEach(s => delete probeInfo.result[s.name]);
    store.set('ms.probe', probeInfo);
    $('probeStatus').textContent =
      '⚠ 이 화면에서는 주소 점검을 할 수 없어요 (앱 미리보기가 네트워크 요청을 막음). ' +
      '파일을 다운로드해서 크롬/삼성 인터넷으로 열면 정상 동작합니다.';
    $('probeBtn').disabled = false;
    render();
    return;
  }

  const changed = [];
  for (const [site, alive] of found) {
    probeInfo.result[site.name] = alive ? 'alive' : 'dead';
    if (alive && alive !== baseOf(site)) changed.push(`${site.name} → ${new URL(alive).host}`);
    if (alive) activeBase[site.name] = alive;
  }

  probeInfo.at = Date.now();
  store.set('ms.probe', probeInfo);
  store.set('ms.activeBase', activeBase);
  const dead = targets.filter(s => probeInfo.result[s.name] === 'dead').map(s => s.name);
  $('probeStatus').textContent =
    `점검 완료 ${new Date().toLocaleTimeString()}` +
    (changed.length ? ` · 주소 변경: ${changed.join(', ')}` : '') +
    (dead.length ? ` · 접속 안 됨: ${dead.join(', ')} (차단/폐쇄/주소 변경 — 아래 '주소 관리'에서 새 주소 추가)` : '');
  $('probeBtn').disabled = false;
  render();
  if (RES_OK && dead.length && !onlyMulti) {   // 직접 누른 점검일 때만 (앱 켤 때 자동 점검은 조용히)
    const tb = $('toolsBox'); if (tb) tb.open = true;
    const mb = $('findBox').closest('details'); if (mb) mb.open = true;
    for (const n of dead) { const s = ALL_SITES.find(x => x.name === n); if (s) await findMirror(s); }
  }
}

/* ───────── 임베드 플레이어 ─────────
   검색 결과 페이지는 사이트들이 X-Frame-Options로 막아서 임베드 불가.
   개별 동영상은 사이트가 제공하는 공식 embed 주소로 재생 가능. */
const EMBED_RULES = [
  { re: /pornhub\.[a-z]+\/view_video\.php\?.*viewkey=([\w-]+)/i, to: id => `https://www.pornhub.com/embed/${id}` },
  { re: /pornhub\.[a-z]+\/embed\/([\w-]+)/i,                     to: id => `https://www.pornhub.com/embed/${id}` },
  { re: /xvideos\.[a-z]+\/video\.?([a-z0-9]+)\//i,              to: id => `https://www.xvideos.com/embedframe/${id}` },
  { re: /xnxx\.[a-z]+\/video-([a-z0-9]+)\//i,                   to: id => `https://www.xnxx.com/embedframe/${id}` },
  { re: /xhamster\.[a-z]+\/videos\/[^?#]*-(\w+)(?:[?#]|$)/i,    to: id => `https://xhamster.com/xembed.php?video=${id}` },
  { re: /eporner\.[a-z]+\/(?:video-|hd-porn\/)([\w]+)/i,        to: id => `https://www.eporner.com/embed/${id}/` },
  { re: /spankbang\.[a-z]+\/(\w+)\/(?:video|play)\//i,          to: id => `https://spankbang.com/${id}/embed/` },
  { re: /youporn\.[a-z]+\/watch\/(\d+)/i,                       to: id => `https://www.youporn.com/embed/${id}/` },
  { re: /redtube\.[a-z]+\/(\d{5,})(?:[/?#]|$)/i,                 to: id => `https://embed.redtube.com/?id=${id}` },
  { re: /tube8\.[a-z]+\/porn-video\/(\d+)/i,                     to: id => `https://www.tube8.com/embed/${id}/` },
  // v5.9: 미리보기에 많이 나오는데 사이트로 넘어가던 곳들 (임베드 주소 실제 확인함)
  { re: /pornhub\.[a-z]+\/shorties\/([\w-]+)/i,                  to: id => `https://www.pornhub.com/embed/${id}` },
  { re: /porntrex\.[a-z]+\/video\/(\d+)/i,                       to: id => `https://www.porntrex.com/embed/${id}` },
  { re: /tnaflix\.[a-z]+\/[^?#]*\/video(\d+)/i,                  to: id => `https://player.tnaflix.com/video/${id}` },
  { re: /drtuber\.[a-z]+\/video\/(\d+)/i,                        to: id => `https://www.drtuber.com/embed/${id}` },
  { re: /thumbzilla\.[a-z]+\/watch\/(\d+)/i,                     to: id => `https://www.thumbzilla.com/embed/${id}` },
  { re: /xxxbunker\.[a-z]+\/(\d{5,})(?:[/?#]|$)/i,               to: id => `https://xxxbunker.com/embed/${id}` },
  { re: /pornone\.[a-z]+\/[^?#]*\/(\d{5,})\/?(?:[?#]|$)/i,        to: id => `https://pornone.com/embed/${id}` },
  { re: /youjizz\.[a-z]+\/videos\/[^?#]*-(\d{5,})\.html/i,         to: id => `https://www.youjizz.com/videos/embed/${id}` },
  // v31.4: 우리 플레이어가 안 되면 쓰는 사이트 플레이어 (주소·액자 허용 실측)
  { re: /xozilla\.[a-z]+\/videos\/(\d+)/i,                       to: id => `https://www.xozilla.com/embed/${id}` },
  { re: /fpo\.xxx\/video\/(\d+)/i,                                 to: id => `https://www.fpo.xxx/embed/${id}` },
];

function toEmbed(url) {
  for (const r of EMBED_RULES) {
    const m = url.match(r.re);
    if (m) return r.to(m[1]);
  }
  return null;
}

function buildPlayer() {
  const box = $('playerBox');
  box.innerHTML = `
    <p class="hint">검색 결과 페이지는 사이트 정책상 임베드가 막혀 있어요. 동영상 페이지 주소를 붙여넣으면 여기서 재생합니다.<br>
    지원: Pornhub, XVideos, XNXX, XHamster, Eporner, SpankBang, YouPorn, RedTube, Tube8, PornTrex, TNAFlix, DrTuber, Thumbzilla, XXXBunker, PornOne, YouJizz<br>
    🔊 휴대폰은 자동재생 시 음소거로 시작해요 — 플레이어의 스피커 아이콘을 눌러 소리를 켜세요.</p>
    <div class="row">
      <input type="text" id="vUrl" placeholder="동영상 페이지 주소 붙여넣기">
      <button id="vPlay">재생</button>
      <button id="vClose" class="secondary">닫기</button>
    </div>
    <div id="vMsg" class="hint"></div>
    <div class="player" id="player"></div>
    <div class="row" style="margin-top:8px">
      <button id="wSave" type="button" class="secondary">📼 나중에 볼 목록에 저장</button>
      <button id="wNext" type="button" class="secondary">⏭ 다음 영상</button>
    </div>
    <div id="watchFolders" class="watch-folders"></div>
    <ul id="watchList" class="watch-list"></ul>`;
  const play = () => {
    const url = $('vUrl').value.trim();
    const emb = url && toEmbed(url);
    const player = $('player');
    player.replaceChildren();
    if (!emb) {
      player.classList.remove('on');
      $('vMsg').innerHTML = '';
      if (url) {
        $('vMsg').append('지원하지 않는 주소예요. ');
        const a = Object.assign(document.createElement('a'), { href: url, target: '_blank', rel: 'noopener noreferrer', textContent: '새 탭으로 열기' });
        $('vMsg').append(a);
      }
      return;
    }
    const f = document.createElement('iframe');
    if (adBlockOn) f.setAttribute('sandbox', AD_SANDBOX);
    f.src = emb;
    f.allow = 'autoplay; fullscreen; picture-in-picture';
    f.allowFullscreen = true;
    f.referrerPolicy = 'no-referrer';
    player.appendChild(f);
    player.classList.add('on');
    $('vMsg').replaceChildren('재생이 안 되면 ');
    $('vMsg').append(Object.assign(document.createElement('a'), { href: url, target: '_blank', rel: 'noopener noreferrer', textContent: '원본 페이지 열기' }));
  };
  // 📼 나중에 볼 목록: 주소만 저장 (이 브라우저에만), 임베드 되는 영상은 여기서 바로 이어서 재생
  let watch = store.get('ms.watch', []);
  let nowIdx = -1;
  // v16.0: 📁 폴더 (영상마다 w.f = 폴더 이름 · 없으면 미분류) · 지금 보는 폴더에서 ♥ 누르면 그 폴더로
  let folders = store.get('ms.watchFolders', ['나중에 볼 것', '최애']), curFolder = store.get('ms.watchFolder', '');
  if (curFolder && curFolder !== '\u0000' && !folders.includes(curFolder)) curFolder = '';
  const inView = w => !curFolder || (curFolder === '\u0000' ? !w.f || !folders.includes(w.f) : w.f === curFolder);
  const saveFolders = () => { store.set('ms.watchFolders', folders); store.set('ms.watchFolder', curFolder); };
  const renderFolders = () => {
    const bar = $('watchFolders'); if (!bar) return;
    const chip = (txt, key, n) => { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'wf' + (curFolder === key ? ' on' : ''), textContent: `${txt} ${n}` });
      b.addEventListener('click', () => { curFolder = key; saveFolders(); renderWatch(); }); return b; };
    const unf = watch.filter(w => !w.f || !folders.includes(w.f)).length;
    const kids = [chip('전체', '', watch.length), ...folders.map(f => chip('📁 ' + f, f, watch.filter(w => w.f === f).length))];
    if (unf && folders.length) kids.push(chip('미분류', '\u0000', unf));
    const add = Object.assign(document.createElement('button'), { type: 'button', className: 'wf secondary', textContent: '＋ 폴더' });
    add.addEventListener('click', () => { const n = (prompt('새 폴더 이름') || '').trim().slice(0, 16); if (n && !folders.includes(n) && n !== '전체') { folders.push(n); curFolder = n; saveFolders(); renderWatch(); } });
    kids.push(add);
    if (curFolder && curFolder !== '\u0000') {
      const ren = Object.assign(document.createElement('button'), { type: 'button', className: 'wf secondary', textContent: '✏ 이름' });
      ren.addEventListener('click', () => { const n = (prompt('폴더 이름 바꾸기', curFolder) || '').trim().slice(0, 16); if (!n || n === curFolder || folders.includes(n)) return;
        watch.forEach(w => { if (w.f === curFolder) w.f = n; }); folders = folders.map(f => f === curFolder ? n : f); curFolder = n; store.set('ms.watch', watch); saveFolders(); renderWatch(); });
      const del = Object.assign(document.createElement('button'), { type: 'button', className: 'wf secondary', textContent: '🗑 폴더 지우기' });
      del.addEventListener('click', () => { if (!confirm(`'${curFolder}' 폴더를 지울까요? (안의 영상은 지우지 않고 미분류로 옮겨요)`)) return;
        watch.forEach(w => { if (w.f === curFolder) delete w.f; }); folders = folders.filter(f => f !== curFolder); curFolder = ''; store.set('ms.watch', watch); saveFolders(); renderWatch(); });
      kids.push(ren, del);
    }
    bar.replaceChildren(...kids);
  };
  const label = (u, title) => { if (title) return title.slice(0, 70); try { const x = new URL(u); return x.hostname.replace(/^www\./, '') + decodeURIComponent(x.pathname).slice(0, 60); } catch { return u; } };
  const renderWatch = () => {
    renderFolders();
    $('watchList').replaceChildren(...watch.map((w, i) => [w, i]).filter(([w]) => inView(w)).map(([w, i]) => {
      const li = document.createElement('li');
      if (i === nowIdx) li.className = 'now';
      const t = Object.assign(document.createElement('span'), { className: 'wt', textContent: (toEmbed(w.url) ? '▶ ' : '🔗 ') + label(w.url, w.title) });
      const pb = Object.assign(document.createElement('button'), { type: 'button', textContent: '재생' });
      pb.addEventListener('click', () => playAt(i));
      const db = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '🗑' });
      db.addEventListener('click', () => { watch.splice(i, 1); if (nowIdx >= i) nowIdx--; store.set('ms.watch', watch); renderWatch(); });
      const fs = Object.assign(document.createElement('select'), { className: 'wf-sel', title: '폴더 옮기기' });
      fs.append(new Option('📁 미분류', ''), ...folders.map(f => new Option('📁 ' + f, f)));
      fs.value = folders.includes(w.f) ? w.f : '';
      fs.addEventListener('change', () => { if (fs.value) w.f = fs.value; else delete w.f; store.set('ms.watch', watch); renderWatch(); });
      li.append(t, fs, pb, db);
      return li;
    }));
    $('wNext').disabled = !watch.some(inView);
  };
  const playAt = i => {
    if (!watch.length) return;
    nowIdx = (i + watch.length) % watch.length;
    $('vUrl').value = watch[nowIdx].url;
    if (toEmbed(watch[nowIdx].url)) play();
    else { const w = window.open(watch[nowIdx].url, '_blank'); if (w) try { w.opener = null; } catch {} }
    renderWatch();
  };
  $('wSave').addEventListener('click', () => {
    const url = $('vUrl').value.trim();
    if (!/^https?:\/\//i.test(url)) { $('vMsg').textContent = '저장할 동영상 주소를 위 칸에 붙여넣어 주세요.'; return; }
    watch = [{ url, at: Date.now(), ...(folders.includes(curFolder) ? { f: curFolder } : {}) }, ...watch.filter(w => w.url !== url)].slice(0, 200);
    store.set('ms.watch', watch);
    nowIdx = 0;
    $('vMsg').textContent = '📼 저장했어요.';
    renderWatch();
  });
  $('wNext').addEventListener('click', () => {   // 지금 보는 폴더 안에서 다음
    const idx = watch.map((w, i) => inView(w) ? i : -1).filter(i => i >= 0); if (!idx.length) return;
    playAt(idx.find(i => i > nowIdx) ?? idx[0]);
  });
  renderWatch();
  window.__watchExport = () => watch;
  window.__watchHas = url => watch.some(w => w.url === url);
  window.__watchToggle = item => {   // 🖼 미리보기 ♥ 버튼에서 사용. 있으면 빼고, 없으면 맨 앞에 추가
    if (watch.some(w => w.url === item.url)) watch = watch.filter(w => w.url !== item.url);
    else watch = [{ url: item.url, title: item.title || '', thumb: item.thumb || '', at: Date.now(), ...(folders.includes(curFolder) ? { f: curFolder } : {}) }, ...watch].slice(0, 200);
    store.set('ms.watch', watch); renderWatch(); if (typeof updateNavFav === 'function') updateNavFav();
    return watch.some(w => w.url === item.url);
  };
  window.__watchImport = list => { watch = [...watch, ...list.filter(w => w && typeof w.url === 'string' && /^https?:\/\//i.test(w.url) && !watch.some(x => x.url === w.url))].slice(0, 200);
    for (const w of watch) if (typeof w.f === 'string' && w.f && !folders.includes(w.f)) folders.push(w.f.slice(0, 16));   // 백업에 있던 폴더도 되살림
    saveFolders(); store.set('ms.watch', watch); renderWatch(); };

  $('vPlay').addEventListener('click', play);
  $('vUrl').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) play(); });
  $('vUrl').addEventListener('paste', () => setTimeout(play, 0));
  $('vClose').addEventListener('click', () => {
    $('player').replaceChildren(); $('player').classList.remove('on'); $('vUrl').value = ''; $('vMsg').textContent = '';
  });
}

/* ───────── 상태 표시 / 변환 ───────── */
function showStatus(unknown, fixed = [], skipped = [], combined = []) {
  const span = document.createElement('span');
  if (unknown.length) {
    span.className = 'unknown';
    span.textContent = '⚠ 변환 안 됨 — 눌러서 바로 사전에 추가: ';
    const wrap = document.createElement('div');
    for (const u of unknown) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'unknown-btn';
      b.textContent = `+ ${u}`;
      b.addEventListener('click', () => openQuickAdd(u));
      wrap.appendChild(b);
    }
    span.appendChild(wrap);
  } else {
    span.className = 'ok';
    span.textContent = parts.some(p => p.opts.length > 1)
      ? '✓ 변환 완료 · ✏️ 눌러 동의어 바꾸기'
      : '✓ 모두 변환됨';
  }
  const nodes = [span];
  if (fixed.length) {
    const f = document.createElement('div');
    f.className = 'ok';
    f.textContent = `✎ 오타 자동 교정: ${fixed.join(', ')}`;
    nodes.push(f);
  }
  const typos = enTypos(partsToEnglish());
  if (typos.length) {
    const t = document.createElement('div');
    t.className = 'hint en-typo';
    t.append('🔤 사전에 없는 영어예요. 혹시: ');
    for (const [w, k] of typos) {
      const b = Object.assign(document.createElement('button'), { type: 'button', className: 'unknown-btn', textContent: `${w} → ${k}`, title: '눌러서 바꾸기 (닉네임이면 그대로 두세요)' });
      b.addEventListener('click', () => { const el = $('keyword'); el.value = el.value.replace(new RegExp('(^|[^a-z])' + escRe(w) + '(?![a-z])', 'i'), (m, a) => a + k); convert(); });
      t.append(b);
    }
    nodes.push(t);
  }
  if (unknown.some(u => HANGUL_RE.test(u))) {
    const h = document.createElement('div');
    h.className = 'hint';
    h.textContent = '💡 사전에 없는 한글 말은 한글 사이트(Eporner 한글·XHamster 🇰🇷)에서 그대로 넣어 찾아요. 다른 사이트에서도 찾으려면 + 눌러 사전에 넣어 주세요.';
    nodes.push(h);
  }
  if (combined.length) {
    const c = document.createElement('div');
    c.className = 'ok';
    c.textContent = `🔗 태그로 합침: ${combined.join(', ')}`;
    nodes.push(c);
  }
  const nWords = partsToEnglish().split(' ').filter(Boolean).length;
  if (parts.length >= 4 || nWords >= 6) {
    const w = document.createElement('div');
    w.className = 'hint';
    w.textContent = '💡 단어가 많으면 모든 단어가 들어간 영상만 나와서 결과가 줄어요. 핵심 2~3개가 가장 잘 나와요.';
    nodes.push(w);
  }
  if (skipped.length) {
    const k = document.createElement('div');
    k.className = 'hint';
    k.textContent = `생략한 말: ${skipped.join(', ')}`;
    nodes.push(k);
  }
  $('status').replaceChildren(...nodes);
}

/* ───────── 🎤 하드 명령 ─────────
   "더 세게" → 🎚 강도 한 단계 위 / "극한으로" → 극한 단어 2개 + 길이순·20분+ /
   "목구멍까지" → 딥스로트 / "한 번 더" → 📂 다음 사이트 열기. 명령 글자는 검색어에서 빠짐 */
function parseHardCmds(raw) {
  let t = raw;
  const has = re => { const m = re.test(t); t = t.replace(re, ' '); return m; };
  const r = {
    harder: has(/(?<![가-힣])(?:더\s*세게|세게\s*더)(?![가-힣])/g),
    extreme: has(/(?<![가-힣])(?:극한으로|극한\s*모드)(?![가-힣])/g),
    throat: has(/(?<![가-힣])목구멍까지(?![가-힣])/g),
    again: has(/(?<![가-힣])(?:한\s*번\s*더|한번더|다음\s*거)(?![가-힣])/g),
  };
  r.text = t.replace(/\s+/g, ' ').trim();
  r.any = r.harder || r.extreme || r.throat || r.again;
  return r;
}
function applyHardCmds(hc) {
  let words = hc.text.split(' ').filter(Boolean);
  if (hc.throat && !words.includes('딥스로트')) words.push('딥스로트');
  if (hc.extreme) {
    const pool = (CATEGORIES.find(c => c.name === '🔥 극한')?.words || []).filter(w => DICT[w] && !words.includes(w));
    for (let i = 0; i < 2 && pool.length; i++) words.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    $('fSort').value = 'long'; $('fDur').value = '20'; store.set('ms.filter', curFilter());
  }
  $('keyword').value = words.join(' ');
  if (hc.harder || hc.extreme) {   // v11.0: '더 세게' → 🎚 강도 한 단계 올림 ('극한으로'는 💥 극한)
    hardSet = new Set([hc.extreme ? 2 : Math.min(2, Math.max(...hardSet) + 1)]); store.set('ms.hardSet', [...hardSet]); renderHardBar();
  }
  convert();
  if (hc.again) {
    const a = document.querySelector('#seqBar a.seq-go');
    if (a) { const w = window.open(a.href, '_blank'); if (w) try { w.opener = null; } catch {} seqIdx++; renderSeqBar(); }
  }
}

// live=true: 타이핑 중 자동 변환. 아직 치고 있는 마지막 단어는 '변환 안 됨' 경고에서 뺌
// v25.5: ➖ 빼고 찾기 (SearXNG 등 검색엔진 공통 문법) — 검색창에 '-말'을 쓰면 이번 검색에서만 그 말이 든 카드를 뺌
//   저장 안 함 · 고정 거르기 목록과 무관 · '-말'을 지우면 바로 다시 보임 · 사전으로 영어·일본어·중국어 제목까지
const MINUS_RE = /(^|\s)[-－](?=[^\s\d])(\S+)/g;
const minusWords = () => [...$('keyword').value.matchAll(MINUS_RE)].map(m => m[2]);
const stripMinus = t => t.replace(MINUS_RE, ' ').replace(/\s+/g, ' ').trim();
let _minusKey = null, _minusRe = null;
function minusRe() {
  const ws = minusWords(), key = ws.join('|');
  if (key === _minusKey) return _minusRe;
  _minusKey = key; _minusRe = null;
  if (!ws.length) return null;
  const terms = new Set();
  for (const w of ws) {
    terms.add(w.toLowerCase());
    for (const p of translate(w).parts) for (const ph of [...(p.opts || []), JA_DICT[p.src], ZH_DICT[p.src]]) if (ph) terms.add(String(ph).toLowerCase().trim());
  }
  const esc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const alts = [...terms].filter(t => t.length >= 2).map(t => /^[a-z0-9 '-]+$/.test(t) ? '\\b' + esc(t).replace(/ +/g, '\\s+') + '\\b' : esc(t));
  return (_minusRe = alts.length ? new RegExp(alts.join('|'), 'i') : null);
}
function convert(live = false) {
  const val = $('keyword').value;
  const raw = val.trim();
  if (!raw) { parts = []; cmdTarget = null; cmdGo = false; cmdOnly = null; renderChips(); $('english').value = ''; $('status').replaceChildren(); render(); renderRelated(); updateFavBtn(); return; }
  syncNomoFromWords();
  // 🎤 하드 명령 (Enter·음성일 때만 실행, 타이핑 중엔 글자만 빼고 넘어감)
  const hc = parseHardCmds(raw);
  if (hc.any && !live) { applyHardCmds(hc); return; }
  const cmd = extractCommand(stripMinus(hc.text || raw));
  lastCmdText = cmd.text;
  cmdTarget = cmd.target; cmdGo = cmd.go; cmdOnly = cmd.only || null;
  const r = translate(cmd.text || '');
  lastUnkKo = r.unknown.filter(u => HANGUL_RE.test(u));
  if (live && !/\s$/.test(val)) {
    const last = raw.split(/\s+/).pop();
    r.unknown = r.unknown.filter(u => u !== last);
  }
  parts = $('sortOn').checked ? sortParts(r.parts) : r.parts;
  $('english').value = partsToEnglish();
  renderChips();
  showStatus(r.unknown, r.fixed, r.skipped, r.combined);
  lastUnknown = live ? [] : r.unknown;
  render();
  renderRelated();
  updateFavBtn();
  // 직접 변환할 때만 펼침. 타이핑 중에는 링크 섹션이 하나도 안 열려 있을 때만
  if (!live || !document.querySelector('#intlLinks.open, #undergroundLinks.open')) openSection('intlLinks', true);
}

/* ───────── 섹션 접기/펼치기 ───────── */
let openSet = new Set(store.get('ms.open', []));
function openSection(id, open) {
  const h = document.querySelector(`h2[data-target="${id}"]`);
  const el = $(id);
  const was = el.classList.contains('open');
  h.classList.toggle('open', open);
  el.classList.toggle('open', open);
  if (id === 'playerBox') el.style.display = open ? 'flex' : 'none';
  if (was === open) return;                       // ⚡ 상태가 그대로면 저장·다시 그리기 생략
  open ? openSet.add(id) : openSet.delete(id);
  store.set('ms.open', [...openSet]);
  if (open && dirtySections.has(id)) render();    // 접혀 있는 동안 바뀐 내용 반영
}

/* ───────── 내 사전 UI ───────── */
// v25.2: 📝 자주 빠진 말 — 검색할 때 사전에 없어서 빠진 말을 모아 둠 (누르면 바로 사전에 추가 · 이 폰에만 저장)
let lastUnknown = [];
let unkLog = store.get('ms.unkLog', {});
function logUnknown(ws) {
  if (!ws || !ws.length) return;
  for (const w of ws) unkLog[w] = (unkLog[w] || 0) + 1;
  const keys = Object.keys(unkLog); if (keys.length > 60) for (const k of keys.sort((a, b) => unkLog[a] - unkLog[b]).slice(0, keys.length - 60)) delete unkLog[k];
  store.set('ms.unkLog', unkLog);
  const box = $('unkLog'); if (box && box.offsetParent) renderUnkLog();   // 닫혀 있으면 안 그림 (내 사전 열 때 그림)
}
function renderUnkLog() {
  const box = $('unkLog'); if (!box) return;
  for (const w of Object.keys(unkLog)) if (!translate(w).unknown.length) delete unkLog[w];   // 이미 사전에 들어간 말은 뺌
  const ws = Object.entries(unkLog).sort((a, b) => b[1] - a[1]).slice(0, 30);
  if (!ws.length) { box.replaceChildren(); return; }
  const btns = ws.map(([w, n]) => { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'unknown-btn', textContent: `+ ${w}${n > 1 ? ` (${n})` : ''}`, title: '눌러서 사전에 추가' }); b.addEventListener('click', () => openQuickAdd(w)); return b; });
  const clr = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '목록 비우기' });
  clr.addEventListener('click', () => { unkLog = {}; store.set('ms.unkLog', unkLog); renderUnkLog(); });
  box.replaceChildren(Object.assign(document.createElement('p'), { className: 'hint', textContent: '📝 자주 빠진 말 — 검색할 때 사전에 없어서 빠진 말이에요. 누르면 바로 추가할 수 있어요.' }), ...btns, clr);
}

{ const d = $('unkLog') && $('unkLog').closest('details'); if (d) d.addEventListener('toggle', () => { if (d.open) renderUnkLog(); }); }
function renderUserDict() {
  renderUnkLog();
  $('userDictList').replaceChildren(...Object.entries(userDict).map(([ko, en]) => {
    const li = document.createElement('li');
    const span = document.createElement('span');
    span.textContent = `${ko} → ${asArr(en).join(', ')}`;
    const del = Object.assign(document.createElement('button'), { className: 'secondary', textContent: '삭제' });
    del.addEventListener('click', () => {
      delete userDict[ko];
      store.set('ms.userDict', userDict);
      rebuildDict();
      renderUserDict();
      renderPanel();
    });
    li.append(span, del);
    return li;
  }));
}

$('udAdd').addEventListener('click', () => {
  const ko = $('udKo').value.trim().replace(/\s+/g, ' ');
  const en = $('udEn').value.split(',').map(s => s.trim().replace(/\s+/g, ' ')).filter(Boolean);
  if (!ko || !en.length) return;
  userDict[ko] = en;
  store.set('ms.userDict', userDict);
  rebuildDict();
  $('udKo').value = $('udEn').value = '';
  renderUserDict();
  renderPanel();
  if ($('keyword').value.trim()) convert();
});

/* ───────── 미러 관리 UI ───────── */
function renderMirrorUI() {
  const names = [...new Set(ALL_SITES.map(s => s.name))];
  $('mSite').replaceChildren(...names.map(n => new Option(n, n)));
  const rows = [];
  for (const [name, urls] of Object.entries(extraMirrors)) {
    for (const u of urls) {
      const li = document.createElement('li');
      const span = document.createElement('span');
      span.textContent = `${name}: ${u}`;
      const del = Object.assign(document.createElement('button'), { className: 'secondary', textContent: '삭제' });
      del.addEventListener('click', () => {
        extraMirrors[name] = extraMirrors[name].filter(x => x !== u);
        if (!extraMirrors[name].length) delete extraMirrors[name];
        if (activeBase[name] === u) delete activeBase[name];
        store.set('ms.extraMirrors', extraMirrors);
        store.set('ms.activeBase', activeBase);
        renderMirrorUI(); render();
      });
      li.append(span, del);
      rows.push(li);
    }
  }
  $('mirrorList').replaceChildren(...rows);
}

$('mAdd').addEventListener('click', async () => {
  const name = $('mSite').value;
  let url = $('mUrl').value.trim();
  if (!url) return;
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  try { url = new URL(url).origin; } catch { alert('주소 형식이 올바르지 않아요'); return; }
  (extraMirrors[name] ||= []).includes(url) || extraMirrors[name].unshift(url);
  store.set('ms.extraMirrors', extraMirrors);
  $('mUrl').value = '';
  renderMirrorUI();
  if (probing) await probing;   // 자동 점검과 겹쳐 덮어쓰지 않도록 끝날 때까지 대기
  // 추가한 주소를 바로 확인해서 살아있으면 사용
  const ok = await probe(url);
  probeInfo.result[name] = ok ? 'alive' : (probeInfo.result[name] || '');
  if (ok) activeBase[name] = url;
  store.set('ms.activeBase', activeBase);
  store.set('ms.probe', probeInfo);
  $('probeStatus').textContent = ok ? `${name}: ${new URL(url).host} 접속 확인 → 사용합니다` : `${name}: ${new URL(url).host} 접속 안 됨 (목록엔 남겨둠)`;
  render();
});

/* ───────── 🔁 바뀐 주소 찾기 ─────────
   서버가 뒤 숫자 올리기(missav123→124)·도메인 끝 바꾸기(.ws→.ai)·옛 주소의 넘겨주기를 확인.
   옛 주소가 직접 넘겨준 새 주소만 자동으로 바꾸고, 나머지는 '후보'로 보여줌 — 이름만 베낀 가짜 사이트가 많아서 직접 보고 고르게 */
const findRuns = {};
function useMirror(name, url) {
  extraMirrors[name] = [url, ...(extraMirrors[name] || []).filter(x => x !== url)];
  store.set('ms.extraMirrors', extraMirrors);
  activeBase[name] = url; store.set('ms.activeBase', activeBase);
  probeInfo.result[name] = 'alive'; store.set('ms.probe', probeInfo);
  renderMirrorUI(); render();
}
async function findMirror(site) {
  const box = $('findBox');
  if (!RES_OK) { box.textContent = '주소 찾기는 자비스 서버(홈 화면 자비스)로 열었을 때만 돼요.'; return; }
  if (findRuns[site.name]) return;
  const wrap = Object.assign(document.createElement('div'), { className: 'find-res' });
  wrap.textContent = `🔁 ${site.name} 새 주소 찾는 중… (후보 수십 개를 열어 봐서 10~30초 걸려요)`;
  box.prepend(wrap);
  findRuns[site.name] = true;
  let r;
  try { r = await (await fetch('/find?u=' + encodeURIComponent(baseOf(site)))).json(); }
  catch { wrap.textContent = `${site.name}: 주소 찾기 실패 (서버 연결 확인)`; return; }
  finally { delete findRuns[site.name]; }
  const head = document.createElement('b');
  const items = [];
  if (r.moved) {
    useMirror(site.name, r.moved);
    head.textContent = `✅ ${site.name}: 옛 주소가 ${new URL(r.moved).host}로 넘겨줘서 바꿨어요`;
  } else if (r.alive) head.textContent = `✅ ${site.name}: 지금 주소(${new URL(baseOf(site)).host})는 살아 있어요. 404가 뜨면 그 작품·페이지가 없는 거예요.` + ((r.ok || []).length + (r.cf || []).length ? ' 그래도 안 열리면 아래 후보를 보세요.' : '');
  else head.textContent = (r.ok || []).length + (r.cf || []).length ? `🔁 ${site.name} 새 주소 후보` : `${site.name}: 새 주소를 못 찾았어요. 커뮤니티에서 새 주소를 확인해 '추가'로 넣어 주세요.`;
  const row = (c, note) => {
    const li = Object.assign(document.createElement('div'), { className: 'find-item' });
    const t = Object.assign(document.createElement('div'), { className: 'find-t' });
    t.append(new URL(c.url).host);
    t.appendChild(Object.assign(document.createElement('small'), { textContent: ' ' + (c.title || note) }));
    const open = Object.assign(document.createElement('a'), { href: c.url, target: '_blank', rel: 'noopener noreferrer', className: 'find-open', textContent: '열어보기' });
    const use = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: '이 주소 쓰기' });
    use.addEventListener('click', () => { useMirror(site.name, c.url); use.textContent = '✓ 사용 중'; use.disabled = true; });
    li.append(t, open, use);
    return li;
  };
  for (const c of r.ok || []) items.push(row(c, ''));
  for (const c of r.cf || []) items.push(row(c, '(Cloudflare라 확인 못 함)'));
  const warn = items.length && !r.moved ? [Object.assign(document.createElement('div'), { className: 'hint',
    textContent: '⚠ 이름만 베낀 가짜 사이트도 많아요. 열어보기로 원래 쓰던 사이트와 같은 화면인지 확인한 뒤 "이 주소 쓰기"를 누르세요.' })] : [];
  wrap.replaceChildren(head, ...warn, ...items);
}
$('mFind').addEventListener('click', () => { const s = ALL_SITES.find(x => x.name === $('mSite').value); if (s) findMirror(s); });

/* ───────── 이벤트 ───────── */
$('keyword').addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.isComposing) {
    e.preventDefault(); clearTimeout(liveTimer); convert();   // 변환이 먼저 (명령어 대상 cmdTarget이 여기서 정해짐)
    if (cmdTarget && goHref) { $('keyword').blur(); recordHistory(); recordTaste(cmdTarget.name); const w = window.open(goHref, '_blank'); if (w) try { w.opener = null; } catch {} }
    else doSearch();
  }
});
// v22.2: 🔍 버튼 — 키보드 Enter와 똑같이 (처음 쓰는 사람이 Enter를 모를 때)
$('goBtn').addEventListener('pointerdown', e => e.preventDefault());   // 키보드가 먼저 닫혀 화면이 튀지 않게
$('goBtn').addEventListener('click', () => $('keyword').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
// v23.3: 📷 캡처로 찾기 — 사진을 줄여서 서버로 → 서버가 Yandex 이미지 검색 → 품번 버튼(누르면 검색) · 같은 사진이 있는 페이지
var SRV82 = false, SRV83 = false;
$('rimgBtn').addEventListener('click', () => { $('rimgFile').value = ''; $('rimgFile').click(); });
$('rimgFile').addEventListener('change', async () => {
  const f = $('rimgFile').files[0], box = $('rimgBox');
  if (!f) return;
  box.hidden = false; box.replaceChildren(Object.assign(document.createElement('div'), { className: 'hint', textContent: '📷 사진으로 찾는 중… (사진은 Yandex 이미지 검색·AVScan으로 보내져요)' }));
  let r;
  try {
    const bmp = await createImageBitmap(f), k = Math.min(1, 1000 / Math.max(bmp.width, bmp.height));
    const cv = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    const blob = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', 0.85));
    r = await (await fetch('/rimg', { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob })).json();
  } catch { r = { ok: false, why: 'err' }; }
  renderRimg(r);
});
function renderRimg(r) {
  const box = $('rimgBox'), el = (t, c, x) => Object.assign(document.createElement(t), { className: c || '', textContent: x || '' });
  const close = Object.assign(el('button', 'rimg-x', '✕'), { type: 'button', title: '닫기' });
  close.addEventListener('click', () => { box.hidden = true; box.replaceChildren(); });
  const head = el('div', 'rimg-head'); head.append(el('b', '', '📷 사진으로 찾은 것'), close);
  const out = [head];
  if (!r || !r.ok) out.push(el('div', 'hint', r && r.why === 'captcha' ? '이미지 검색이 잠시 막혔어요. 조금 뒤에 다시 해 보세요.' : '찾지 못했어요. 영상 화면이 크게 나온 캡처일수록 잘 찾아요.'));
  else {
    if (r.av && r.av.length) {   // v28.9: AVScan 장면 일치 — 품번 + 몇 분 몇 초 (90% 이상이면 거의 확실)
      out.push(el('div', 'hint', r.av[0].sim >= 90 ? '🎯 장면이 일치하는 작품' : '🎯 장면이 비슷한 후보 (확실하지 않음)'));
      const row = el('div', 'rimg-codes');
      r.av.forEach((a, i) => { const b = Object.assign(el('button', i ? 'secondary' : '', '🗂 ' + a.code + (a.t ? ' · ' + a.t : '') + ' · ' + a.sim + '%'), { type: 'button', title: a.t ? `영상 ${a.t} 장면` : '' });
        b.addEventListener('click', () => { $('keyword').value = a.code; box.hidden = true; $('keyword').dispatchEvent(new Event('input')); doSearch(); });
        row.append(b); });
      out.push(row);
      if (r.codes.length || r.hits.length) out.push(el('div', 'hint', '같은 사진이 있는 페이지 (Yandex)'));
    }
    if (r.codes.length) {
      const row = el('div', 'rimg-codes');
      r.codes.forEach((c, i) => { const b = Object.assign(el('button', i || (r.av && r.av.length) ? 'secondary' : '', '🗂 ' + c + ' 검색'), { type: 'button' });
        b.addEventListener('click', () => { $('keyword').value = c; box.hidden = true; $('keyword').dispatchEvent(new Event('input')); doSearch(); });
        row.append(b); });
      out.push(row);
    } else if (!(r.av && r.av.length)) out.push(el('div', 'hint', '품번은 못 찾았어요. 아래 페이지 제목을 참고하세요.'));
    if (r.hits.length) {
      const ul = el('div', 'rimg-hits');
      r.hits.slice(0, 8).forEach(h => { const a = Object.assign(el('a', 'rimg-hit'), { href: h.href, target: '_blank', rel: 'noopener noreferrer' });
        a.append(el('span', 'rimg-t', h.title), el('small', '', h.host)); ul.append(a); });
      out.push(ul);
    }
  }
  box.replaceChildren(...out); box.hidden = false;
}
// 🔍 검색 실행: 변환 → 키보드 닫기 → 결과 확인 바로 시작 → 결과(미리보기) 자리로 이동
/* v25.8: ↩ 이전 검색 — 검색할 때마다 검색어·노모·지역을 기억 (이 화면을 여는 동안만 · 20개까지) */
let searchSteps = [];
const searchStep = () => ({ kw: $('keyword').value.trim(), nomo: $('nomo').checked, reg: curRegionKey() });
function pushSearchStep() {
  const s = searchStep(), l = searchSteps[searchSteps.length - 1];
  if (!s.kw || (l && l.kw === s.kw && l.nomo === s.nomo && l.reg === s.reg)) return updateUndoBtn();
  searchSteps = [...searchSteps, s].slice(-20); updateUndoBtn();
}
function updateUndoBtn() {
  const p = searchSteps[searchSteps.length - 2];
  $('undoBtn').hidden = !p; if (p) $('undoBtn').title = `이전 검색으로: ${p.kw}`;
}
function undoSearch() {
  if (searchSteps.length < 2) return;
  searchSteps.pop(); const p = searchSteps[searchSteps.length - 1];
  if (p.reg !== curRegionKey()) setRegion(p.reg);
  if (p.nomo !== $('nomo').checked) setNomo(p.nomo);
  $('keyword').value = p.kw; doSearch();
}
$('undoBtn').addEventListener('click', undoSearch);
function doSearch() {
  clearTimeout(liveTimer); convert();
  logUnknown(lastUnknown);
  $('keyword').blur(); document.body.classList.remove('kw-focus');
  if (!$('english').value.trim() && !koOnly()) return;
  recordHistory(); pushSearchStep();
  { const n = store.get('ms.nSearch', 0); if (n < 3) store.set('ms.nSearch', n + 1); }   // v26.8: 처음 안내 문장은 검색 3번까지만
  if (RES_OK) { clearTimeout(resTimer); pvLimitKey = ''; checkResults(); }   // v27.8: [찾기]를 새로 누르면 처음 24개부터
  setTimeout(() => { const t = $('resBar').childElementCount ? $('resBar') : $('pvBox'), r = t.getBoundingClientRect(); if (window.scrollY < 200 || r.top < 0 || r.top > innerHeight * 0.6) goTo(t); }, 350);   // 키보드 닫힌 뒤 · v15.6: 아래(품번 모음 등)에서 검색해도 결과로 올라감
}
// 타이핑하면 0.4초 뒤 자동 변환 (Enter 안 눌러도 됨)
let liveTimer;
$('keyword').addEventListener('input', () => {
  clearTimeout(liveTimer);
  liveTimer = setTimeout(() => convert(true), 400);
});
let engTimer;
$('english').addEventListener('input', () => {
  clearTimeout(liveTimer);                 // 한글 자동 변환이 대기 중이면 취소 (직접 고친 영어를 덮어쓰지 않게)
  clearTimeout(engTimer); engTimer = setTimeout(render, 150);
});
/* 🇯🇵 노모 스위치: 노모 체크박스·사전 '무수정/노모' 단어·분위기 버튼·직접 쓴 무수정이 모두 이 값 하나를 바꿈 */
const NOMO_WORDS = ['무수정', '노모'];
const kwWords = () => $('keyword').value.trim().split(/\s+/).filter(w => w && !/^[-－]./.test(w));   // v25.5: '-말'(빼고 찾기)은 검색어가 아님   // (kwTokens보다 먼저 쓰여서 따로 둠)
function setNomo(on, save = true) {
  $('nomo').checked = !!on;
  if (save) store.set('ms.nomo', !!on);
  document.querySelectorAll('#modeBar button[data-nomo]').forEach(b => { const v = b.dataset.nomo === (on ? '1' : '0'); b.classList.toggle('on', v); b.setAttribute('aria-checked', v); });
  if ($('uncJump')) $('uncJump').hidden = !on;   // v11.0: 노모일 때 '무수정 제작사 칸 ↓' 바로가기
}
function syncNomoFromWords() {   // 검색어에 무수정·노모가 있으면 자동으로 🇯🇵 노모
  if (!$('nomo').checked && kwWords().some(w => NOMO_WORDS.includes(w))) { setNomo(true); return true; }
  return false;
}
setNomo(store.get('ms.nomo', false), false);   // 기본: 그냥 (아무것도 거르지 않음)
document.querySelectorAll('#modeBar button[data-nomo]').forEach(b => b.addEventListener('click', () => {
  const on = b.dataset.nomo === '1';
  // '그냥'을 고르면 검색창의 무수정·노모 단어도 같이 뺌 (안 빼면 영어 사이트엔 uncensored가 남아 헷갈림)
  if (!on && kwWords().some(w => NOMO_WORDS.includes(w))) { $('keyword').value = kwWords().filter(w => !NOMO_WORDS.includes(w)).join(' '); afterPick(); }
  setNomo(on); convert();
}));
$('nomo').addEventListener('change', render);
// v11.0: ＋流出 (예전 옵션 칸 '유출본' 체크) — 노모와 따로 켜고 끔 · 상태 기억
function setLeak(on) {
  $('leakOn').checked = !!on; store.set('ms.leakOn', !!on);
  $('leakBtn').classList.toggle('on', !!on); $('leakBtn').setAttribute('aria-checked', !!on);
}
setLeak(store.get('ms.leakOn', false));
$('leakBtn').addEventListener('click', () => { setLeak(!$('leakOn').checked); render(); scheduleCheck(); });
// v11.0: 예전 분위기 '🇯🇵 무수정·유출' 버튼이 하던 '제작사 칸으로 내리기'
$('uncJump').addEventListener('click', () => {
  if (!$('javLinks').classList.contains('open')) openSection('javLinks', true);
  setTimeout(() => $('uncBar').scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
});
$('uncJump').hidden = !$('nomo').checked;
$('jaOn').checked = store.get('ms.jaOn', true);
$('jaOn').addEventListener('change', () => { store.set('ms.jaOn', $('jaOn').checked); render(); });
{ const m0 = store.get('ms.mood', '');   // v11.1: 없앤 분위기 버튼이 남긴 설정 정리 (🔥 하드하게 → 조회순·10분+ 였음) — 한 번만
  if (m0 === 'hard') { store.set('ms.filter', { sort: 'rel', dur: 0, hd: false }); store.set('ms.moodAdded', []); }
  if (m0 === 'hard' || m0 === 'unc') store.set('ms.mood', ''); }
const savedF = store.get('ms.filter', { sort: 'rel', dur: 0, hd: false });
$('fSort').value = savedF.sort; $('fDur').value = String(savedF.dur); $('fHd').checked = !!savedF.hd;
for (const id of ['fSort', 'fDur', 'fHd']) $(id).addEventListener('change', () => {
  store.set('ms.filter', curFilter());
  // 필터를 직접 바꾸면 프리셋 표시는 해제 (넣은 단어는 그대로 둠)
  if (moodOn) { moodOn = ''; moodAdded = []; store.set('ms.mood', ''); store.set('ms.moodAdded', []); renderMoodBar(); }
  render();
});
$('soundOnly').checked = store.get('ms.soundOnly', true);
$('soundOnly').addEventListener('change', () => { store.set('ms.soundOnly', $('soundOnly').checked); render(); });
$('hidePaid').checked = store.get('ms.hidePaid', false);
$('hidePaid').addEventListener('change', () => { store.set('ms.hidePaid', $('hidePaid').checked); render(); });
$('descOn').checked = store.get('ms.descOn', true);
document.body.classList.toggle('no-desc', !$('descOn').checked);
$('descOn').addEventListener('change', () => {
  store.set('ms.descOn', $('descOn').checked);
  document.body.classList.toggle('no-desc', !$('descOn').checked);
});
$('sortOn').checked = store.get('ms.sortOn', true);
$('sortOn').addEventListener('change', () => { store.set('ms.sortOn', $('sortOn').checked); convert(); });
$('shuffleBtn').addEventListener('click', nextVariant);
$('probeBtn').addEventListener('click', () => probeAll(false));
$('clearBtn').addEventListener('click', () => {
  $('keyword').value = $('english').value = '';
  parts = [];
  renderChips();
  $('status').replaceChildren();
  render();
  renderSuggest();
  renderPanel();
  $('keyword').dispatchEvent(new Event('input'));   // 📌·💾 버튼 상태도 같이 비우기
  $('keyword').focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

document.querySelectorAll('h2[data-target]').forEach(h => {
  h.addEventListener('click', () => openSection(h.dataset.target, !h.classList.contains('open')));
});


// v25.6: ⚙ 검색 옵션 접기 — 처음엔 접힘 · 열고 닫은 상태 기억
{ const ob = $('optBox'); if (ob) { ob.open = store.get('ms.optOpen', false); ob.addEventListener('toggle', () => store.set('ms.optOpen', ob.open)); } }
