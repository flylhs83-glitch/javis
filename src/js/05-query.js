/* ───────── 품번 인식: SSIS-123, ipx 456, fc2-ppv-1234567 ───────── */
const CODE_STOP = new Set(['hd', 'fhd', 'uhd', 'mp', 'top', 'best', 'part', 'vol', 'ep', 'no', 'pov', 'jav', 'bbw', 'milf', 'cum']);
// 정식 무수정 제작사 품번 형식 → 제작사 이름 (없으면 일반 모자이크 작품)
const CN_CODE = [
  [/^(?:md|mdx|mdl|mdsr|msd|mad|mdag|mdwp|mdhs)-/i, '麻豆 (마두)'], [/^(?:pmc|pme|pms|pmx|pmtc)-/i, '蜜桃 (미타오)'],
  [/^(?:tmw|tmg|tmp|tml|tmy)-/i, '天美 (천미)'], [/^(?:xkg|xkvp|xkqp|xk)-/i, '星空 (싱쿵)'], [/^(?:jdbc|jdsy|jdxyx|jd)-/i, '精东 (징둥)'],
  [/^91(?:cm|kcm)-/i, '91制片厂 (91제작소)'],
];
function classifyCode(code, text = '') {
  if (/^heyzo-\d{4}$/i.test(code)) return { studio: 'HEYZO', ja: 'HEYZO', unc: true };
  if (/^heydouga-/i.test(code)) return { studio: '헤이동가', ja: 'Hey動画', unc: true };
  if (/^h4610-/i.test(code)) return { studio: '엣치한 4610', ja: 'エッチな4610', unc: true };
  if (/^[hc]0930-/i.test(code)) return { studio: '엣치한 0930', ja: 'エッチな0930', unc: true };
  if (/^kin8-/i.test(code)) return { studio: '킨파치텐고쿠', ja: '金8天国', unc: true };
  if (/^xxx-av-/i.test(code)) return { studio: 'XXX-AV', ja: 'XXX-AV', unc: true };
  if (/^gachi\d+/i.test(code)) return { studio: '가치인코', ja: 'ガチん娘', unc: true };
  if (/^\d{6}_\d{3}$/.test(code) && /무라무라|muramura|ムラムラ/i.test(text)) return { studio: '무라무라', ja: 'ムラムラ', unc: true };
  if (/^\d{6}_\d{3}$/.test(code) && /숙녀클럽|jukujo|熟女倶楽部/i.test(text)) return { studio: '숙녀클럽', ja: '熟女倶楽部', unc: true };
  if (/^[nk]\d{4}$/i.test(code)) return { studio: '도쿄핫', ja: '東京熱', unc: true };
  if (/^\d{6}-\d{3}$/.test(code)) return { studio: '카리비안', ja: 'カリビアンコム', unc: true };
  if (/^\d{6}_\d{2}$/.test(code)) return { studio: '천연무스메', ja: '天然むすめ', unc: true };
  if (/^\d{6}_\d{3}$/.test(code)) return /파코|pacopa|パコパコ/i.test(text)
    ? { studio: '파코파코마마', ja: 'パコパコママ', unc: true }
    : { studio: '일본도·파코마마·무라무라·숙녀클럽 중 하나 — 제작사 이름을 같이 쓰면 정확해요', ja: '一本道', unc: true };
  if (/^fc2-ppv-/i.test(code)) return { studio: 'FC2 개인 판매', unc: null };
  // v15.1: 중화권(중국·대만) 제작사 품번 — 보통 모자이크 없음 · 일본 정식 모자이크 작품으로 거르지 않음
  { const cn = CN_CODE.find(([re]) => re.test(code)); if (cn) return { studio: cn[1], ja: '', unc: null, cn: true }; }
  return { studio: '', unc: false };
}

// v29.8: 같은 제목을 결과가 올 때마다 다시 훑어서(검색 한 번에 수천 번) 화면이 버벅였음 → 글자별로 기억 (결과는 복사해서 줌)
const _fcMemo = new Map();
function findCodes(text) {
  text = String(text); let r = _fcMemo.get(text);
  if (!r) { r = findCodes0(text); if (_fcMemo.size > 6000) _fcMemo.clear(); _fcMemo.set(text, r); }
  return r.slice();
}
function findCodes0(text) {
  const out = [];
  const add = c => { if (!out.includes(c)) out.push(c); };
  // 무수정 제작사: 날짜형(010124-001 / 010124_001 / 010124_01), 도쿄핫(n1234, k1234)
  for (const m of text.matchAll(/(?:^|[^0-9])(\d{6})([-_])(\d{2,3})(?![0-9])/g)) add(`${m[1]}${m[2]}${m[3]}`);
  for (const m of text.matchAll(/(?:^|[^a-z0-9])([nk])(\d{4})(?![a-z0-9])/gi)) add(`${m[1].toLowerCase()}${m[2]}`);
  for (const m of text.matchAll(/\bfc2[-_ ]?(?:ppv[-_ ]?)?(\d{5,8})\b/gi)) add(`fc2-ppv-${m[1]}`);
  let t = text.replace(/\bfc2[-_ ]?(?:ppv[-_ ]?)?\d{5,8}\b/gi, ' ');
  // 정식 무수정 제작사 고유 형식 (먼저 잡고 지워서 일반 형식과 안 겹치게)
  const SPECIAL = [
    [/\bhey(?:douga)?[-_ ]?(\d{4})[-_ ](\d{3,5})\b/gi, m => `heydouga-${m[1]}-${m[2]}`],
    [/\b([hc])(4610|0930)[-_ ]?([a-z]{2,4}\d{4,6})\b/gi, m => `${m[1].toLowerCase()}${m[2]}-${m[3].toLowerCase()}`],
    [/\bkin8[-_ ]?(\d{4})\b/gi, m => `kin8-${m[1]}`],
    [/\bxxx[-_ ]?av[-_ ]?(\d{5})\b/gi, m => `xxx-av-${m[1]}`],
    [/\bgachi[-_ ]?(\d{3,4})\b/gi, m => `gachi${m[1]}`],
    [/\b91(cm|kcm)[-_ ]?(\d{2,4})\b/gi, m => `91${m[1].toLowerCase()}-${m[2]}`],   // v15.1: 91制片厂
    [/\b(t28|t38|3dsvr|s2mbd|s2m)[-_ ]?(\d{3,4})(?![0-9])/gi, m => `${m[1].toLowerCase()}-${m[2]}`],   // v25.3: 영문+숫자 제작사 (T28-555 · 3DSVR-0123)
    [/\b(mkbd|mkd)[-_]s(\d{2,3})\b/gi, m => `${m[1].toLowerCase()}-s${m[2]}`],   // v25.3: MKBD-S123 (S 붙은 번호)
  ];
  for (const [re, fmt] of SPECIAL) { for (const m of t.matchAll(re)) add(fmt(m)); t = t.replace(re, ' '); }
  t = t.replace(/(^|[^0-9a-z])\d{3}([a-z]{2,6}[-_]\d{3,5})/gi, '$1$2');   // v25.3: 앞에 숫자 붙은 소인물 259LUXU-1567 → LUXU-1567 (사이트마다 숫자를 빼고 올림)
  // 구분자(- _ 공백) 있으면 영문 2~6자, 없으면 3~6자 + 숫자 3~5자리 · 꼬리표(ch·c·uc 자막·무수정 표시)는 붙어 있어도 됨
  for (const m of t.matchAll(/(?:^|[^a-z0-9])([a-z]{2,6})([-_ ]?)(\d{3,5})(?=(?:ch|c|uc|u)?(?![a-z0-9]))/gi)) {
    let [, letters, sep, num] = m;
    if (CODE_STOP.has(letters.toLowerCase())) continue;
    if (!sep && letters.length < 3) continue;
    if (!sep && /^00\d{3}$/.test(num)) num = num.slice(2);   // v25.3: FANZA 주소식 ssni00123 → ssni-123
    add(`${letters.toLowerCase()}-${num}`);
  }
  return out.slice(0, 3);
}

function translate(korean) {
  const dict = DICT, keys = KEYS, phrases = PHRASES;

  let text = ' ' + korean.trim().replace(/\s+/g, ' ') + ' ';
  const held = [];
  for (const p of phrases) {
    const re = new RegExp(' ' + escRe(p) + '\\S{0,2} ', 'g');
    text = text.replace(re, () => { held.push(p); return ` \u0000${held.length - 1} `; });
  }

  const parts = [], unknown = [], fixed = [], skipped = [];
  const seenSkip = new Set();
  const push = (src, opts) => {
    if (!parts.some(p => p.opts[0] === opts[0])) parts.push({ src, opts, sel: 0 });
  };
  const toks = text.trim().split(' ').filter(Boolean);
  for (let ti = 0; ti < toks.length; ti++) {
    const tok = toks[ti];
    // 👩 배우 이름 두 단어 (예: '앤절라 화이트' → 앤젤라화이트). 붙인 형태로 정확히/오타로 맞으면 배우로
    const nxt = toks[ti + 1];
    if (nxt && HANGUL_RE.test(tok) && HANGUL_RE.test(nxt) && !dict[tok]) {
      const pair = tok + nxt.replace(PARTICLE_RE, '');
      const hit = ACTRESS_KEYS.has(pair) ? pair : (() => { const f = fuzzyKey(pair); return f && ACTRESS_KEYS.has(f) ? f : null; })();
      if (hit) { if (hit !== pair) fixed.push(`${tok} ${nxt}→${hit}`); push(hit, dict[hit]); ti++; continue; }
    }
    const ph = tok.match(/^\u0000(\d+)$/);
    // 띄어 쓴 배우 이름이 구 단위로 잡히면 붙인 이름으로 통일 (관련 추천·탭과 맞추려고)
    if (ph) { const k = held[+ph[1]]; const kk = ACTRESS_KEYS.has(compactKo(k)) ? compactKo(k) : k; push(kk, dict[kk]); continue; }
    if (!HANGUL_RE.test(tok)) { push(tok, [tok]); continue; }

    // 원형 → 조사 뗀 것 → 어미 뗀 것 → 둘 다 뗀 것 순서로 시도
    const tk = tok.toLowerCase();   // v27.7: 'VIP룸'처럼 영문이 섞인 말도 소문자 사전 말로 찾음
    const p1 = tk.replace(PARTICLE_RE, '');
    const e1 = tk.replace(ENDING_RE, '');
    const cands = [...new Set([tok, tk, p1, e1, p1.replace(ENDING_RE, ''), e1.replace(PARTICLE_RE, '')])].filter(Boolean);
    // 단어 그대로 불용어면 생략 ('입은'이 '입'(mouth)으로 바뀌지 않게), 아니면 사전에 없을 때만 생략
    if (!dict[tok] && (STOPWORDS.has(tok) || (cands.some(c => STOPWORDS.has(c)) && !cands.some(c => dict[c])))) { skipped.push(tok); cands.forEach(c => seenSkip.add(c)); continue; }

    let hitKeys = null;
    for (const c of cands) {
      if (dict[c]) { hitKeys = [c]; break; }
      hitKeys = segment(c, keys);
      if (hitKeys) break;
    }
    if (!hitKeys) {
      for (const c of cands) {
        const fk = fuzzyKey(c);
        if (fk) { hitKeys = [fk]; fixed.push(`${c}→${fk}`); break; }
      }
    }
    if (!hitKeys) {   // v31.7: 사전 말 + 군글자 하나 (질싸나·유부녀야·애널요) → 그 사전 말 (마지막 수단 · 알려 줌)
      for (const c of cands) {
        const k = c.length >= 3 && HANGUL_RE.test(c.slice(-1)) ? c.slice(0, -1) : '';
        if (k && dict[k]) { hitKeys = [k]; fixed.push(`${c}→${k}`); break; }
      }
    }
    hitKeys ? hitKeys.forEach(k => push(k, dict[k])) : unknown.push(tok);
  }
  const combined = applyCombos(parts, seenSkip);
  return { parts, unknown, fixed, skipped, combined };
}

/* ───────── 동의어 칩 ───────── */
const $ = id => document.getElementById(id);
let parts = [];

const GLUE_WORDS = new Set(['in', 'law', 'of', 'on', 'the', 'a', 'an', 'and', 'with', 'to', 'for', 'at', 'by']);
function partsToEnglish() {
  // 단어 단위 중복 제거 (예: '질질' + '흘러내리는 정액' → dripping 한 번만)
  // 앞 단어에 이미 나온 영어 단어만 빼고, 한 태그 안의 단어(back to back 등)는 그대로 둠
  const seen = new Set(), out = [];
  for (const p of parts) {
    const ws = p.opts[p.sel].split(' ').filter(Boolean);
    if (ws.every(w => seen.has(w.toLowerCase()))) continue;
    // in·law·of 같은 연결 단어는 여러 단어 태그 안에서는 항상 유지 ('father in law' + 'daughter in law'가 'daughter'만 남지 않게)
    for (const w of ws) if (!seen.has(w.toLowerCase()) || ws.length > 1 && (GLUE_WORDS.has(w.toLowerCase()) || ws.filter(x => x === w).length > 1)) out.push(w);
    ws.forEach(w => seen.add(w.toLowerCase()));
  }
  // 🇯🇵 노모(버튼이든 무수정·노모 단어든 똑같이) → 영어 사이트에도 uncensored
  // 실측: 영어 사이트의 uncensored 결과는 대부분 일본 무수정 영상 → 노모 의도에 맞음. '그냥'이면 아무것도 안 붙임
  if ($('nomo') && $('nomo').checked && !out.some(w => w.toLowerCase() === 'uncensored') && !findCodes(out.join(' ')).length) out.push('uncensored');   // 품번 검색엔 안 붙임
  return out.join(' ');
}

function renderChips() {
  // 영어·품번처럼 그대로 쓰는 단어는 칩으로 보여줄 필요 없음
  $('chips').replaceChildren(...parts.filter(p => HANGUL_RE.test(p.src)).map(p => {
    const chip = document.createElement('span');
    chip.className = 'chip';
    const ko = document.createElement('span');
    ko.className = 'ko';
    ko.textContent = p.src;
    chip.appendChild(ko);
    if (p.opts.length > 1) {
      const sel = document.createElement('select');
      p.opts.forEach((o, i) => sel.add(new Option(o, i, false, i === p.sel)));
      sel.addEventListener('change', () => {
        p.sel = +sel.value;
        $('english').value = partsToEnglish();
        render();
      });
      chip.appendChild(sel);
    } else {
      const f = document.createElement('span');
      f.className = 'fixed';
      f.textContent = '→ ' + p.opts[0];
      chip.appendChild(f);
    }
    // v10.2: 칩마다 ✕ — 그 단어만 검색어에서 빼기 (📖 단어 패널 위쪽 칩과 같은 기능을 바깥 화면에도)
    const x = Object.assign(document.createElement('button'), { type: 'button', className: 'chip-x', textContent: '✕', title: `'${p.src}' 빼기` });
    x.setAttribute('aria-label', `${p.src} 빼기`);
    x.addEventListener('click', () => removeWord(p.src));
    chip.appendChild(x);
    return chip;
  }));
  $('shuffleBtn').disabled = !parts.some(p => p.opts.length > 1);
}

// 검색어에서 이 단어(사전 키)로 바뀐 말만 빼기. 문장 조합(얼굴+정액→얼굴사정)으로 생긴 말이면 그 재료가 된 말들을 뺌
function removeWord(src) {
  const toks = kwTokens();
  const hit = t => { const r = translate(t); return r.parts.some(x => x.src === src) || r.combined.some(c => c.endsWith('→' + src)); };
  let keep = toks.filter(t => !hit(t));
  if (keep.length === toks.length) {   // 여러 단어가 합쳐져서 생긴 말: 합친 기록에서 재료를 찾아 뺌
    const used = (translate(toks.join(' ')).combined.find(c => c.endsWith('→' + src)) || '').split('→')[0].split('+').filter(Boolean);
    keep = toks.filter(t => !used.some(u => t === u || t.startsWith(u)));
  }
  $('keyword').value = keep.join(' ');
  afterPick();
  $('keyword').dispatchEvent(new Event('input'));
}

// 동의어 조합을 순서대로 하나씩 넘김 (오도미터 방식)
function nextVariant() {
  const multi = parts.filter(p => p.opts.length > 1);
  if (!multi.length) return;
  for (const p of multi) {
    p.sel = (p.sel + 1) % p.opts.length;
    if (p.sel !== 0) break;  // 자리올림이 없으면 멈춤
  }
  $('english').value = partsToEnglish();
  renderChips();
  render();
}

/* ───────── 주소 선택 / 링크 생성 ───────── */
function mirrorsOf(site) {
  const own = site.mirrors || [site.url || site.base].filter(Boolean);
  return [...new Set([...(extraMirrors[site.name] || []), ...own])];
}
function baseOf(site) {
  const list = mirrorsOf(site);
  return list.includes(activeBase[site.name]) ? activeBase[site.name] : list[0];
}

// JAV 사이트용 일본어 검색어. 영어 칸을 직접 고쳤으면 그 내용을 존중해서 영어 그대로 씀
function jaQuery() {
  if (!$('jaOn').checked || !parts.length) return null;
  if ($('english').value.trim() !== partsToEnglish()) return null;   // 직접 수정됨
  // 일본어 태그가 없는 한글 단어는 뺌 (일본어 검색에 영어가 섞이면 결과가 거의 0). 품번·직접 쓴 영어는 유지
  const runs = locRuns(JA_DICT);   // v24.5: 영어로 친 말도 일본어로 (big tits → 巨乳)
  const words = runs.filter(([v, [p]]) => v || !HANGUL_RE.test(p.src))
    .map(([v, run]) => v || run.map(p => p.opts[p.sel]).join(' ')).join(' ').split(' ').filter(Boolean);
  const q = [...new Set(words)].join(' ');
  const hasJaTag = runs.some(([v]) => v);
  return /[ぁ-んァ-ン一-龯]/.test(q) || hasJaTag ? q : null;   // 일본어 글자나, SM·NTR·HEYZO처럼 영문 일본 태그가 하나라도 있을 때만
}

// 태그 페이지용: 첫 번째 핵심어를 소문자-하이픈 형태로 (big tits → big-tits)
function firstTag(q) {
  const direct = parts.length && $('english').value.trim() === partsToEnglish();
  const tagPart = direct && (parts.find(p => HANGUL_RE.test(p.src)) || parts[0]);   // 품번은 태그로 안 씀
  const first = direct ? tagPart.opts[tagPart.sel] : q.split(/\s+/).find(w => !/\d/.test(w)) || q.split(/\s+/)[0];
  return (first || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/* ───────── 📈 정렬 · ⏱ 길이 · 🎞 화질 필터 ─────────
   사이트마다 주소 형식이 달라서 사이트별로 변환. 지원 안 하는 항목은 그 사이트에서 무시.
   (확인: XVideos·xHamster·XNXX·YouPorn·RedTube·Eporner는 결과가 바뀌는 것까지 확인,
    Pornhub은 최신순·HD 확인, 나머지는 널리 쓰이는 형식) */
const addQ = (url, params) => params.length ? url + (url.includes('?') ? '&' : '?') + params.join('&') : url;
const FILTERS = {
  ph: (u, F) => addQ(u, [
    { new: 'o=mr', views: 'o=mv', rating: 'o=tr', long: 'o=lg' }[F.sort],
    { '-3': 'max_duration=10', '-10': 'max_duration=10', 10: 'min_duration=10', 20: 'min_duration=20' }[F.dur], F.hd && 'hd=1'].filter(Boolean)),
  xv: (u, F) => addQ(u, [
    { new: 'sort=uploaddate', views: 'sort=views', rating: 'sort=rating', long: 'sort=length' }[F.sort],
    { '-3': 'durf=1-3min', '-10': 'durf=3-10min', 10: 'durf=10min_more', 20: 'durf=20min_more' }[F.dur], F.hd && 'quality=hd'].filter(Boolean)),
  xh: (u, F) => addQ(u, [
    { new: 'sort=newest', views: 'sort=views', rating: 'sort=rating', long: 'sort=longest' }[F.sort],
    { '-3': 'max-duration=10', '-10': 'max-duration=10', 10: 'min-duration=10', 20: 'min-duration=20' }[F.dur], F.hd && 'quality=720p'].filter(Boolean)),
  // XNXX는 경로 방식: /search/hits/20min+/hd-only/검색어
  xnxx: (u, F) => {
    const segs = [F.sort === 'views' && 'hits', { '-3': '0-10min', '-10': '0-10min', 10: '10min+', 20: '20min+' }[F.dur], F.hd && 'hd-only'].filter(Boolean);
    return segs.length ? u.replace('/search/', `/search/${segs.join('/')}/`) : u;
  },
  // Eporner도 경로 방식: /search/검색어/most-viewed/
  ep: (u, F) => {
    const seg = { views: 'most-viewed', rating: 'top-rated', long: 'longest' }[F.sort];
    return seg ? u.replace(/\/?$/, `/${seg}/`).replace(/\/\/(?=[a-z-]+\/$)/, '/') : u;
  },
  yp: (u, F) => addQ(u, [{ '-3': 'max_minutes=10', '-10': 'max_minutes=10', 10: 'min_minutes=10', 20: 'min_minutes=20' }[F.dur]].filter(Boolean)),
  rt: (u, F) => addQ(u, [F.hd && 'hd=1'].filter(Boolean)),
  // 음지: XXXBunker (short≈2~3분, medium≈4~10분, long≈10분+ 실측)
  xb: (u, F) => addQ(u, [
    { new: 'sort=dateadded', views: 'sort=views', rating: 'sort=rating', long: 'sort=duration' }[F.sort],
    { '-3': 'duration=short', '-10': 'duration=medium', 10: 'duration=long', 20: 'duration=long' }[F.dur]].filter(Boolean)),
  // 음지: PornTrex 경로 방식 /search/검색어/longest/ten-thirty-min/ (10분 이하 / 10~30분 / 30분+ 실측)
  pt: (u, F) => {
    const segs = [{ new: 'latest-updates', views: 'most-popular', rating: 'top-rated', long: 'longest' }[F.sort],
      { '-3': 'ten-min', '-10': 'ten-min', 10: 'ten-thirty-min', 20: 'thirty-all-min' }[F.dur]].filter(Boolean);
    return segs.length ? u.replace(/\/?$/, `/${segs.join('/')}/`) : u;
  },
};
const FILTER_KIND = {
  'Pornhub': 'ph', 'PH 아마추어': 'ph', 'XVideos': 'xv', 'XV 아마추어': 'xv', 'XHamster': 'xh', 'XH 아마추어': 'xh',
  'XNXX': 'xnxx', 'Eporner': 'ep', 'Eporner 하드': 'ep', 'YouPorn': 'yp', 'RedTube': 'rt',
  'XXXBunker': 'xb', 'PornTrex': 'pt',
};
function kindOf(n) { return FILTER_KIND[n] || FILTER_KIND[n.split(' ')[0]]; }
// 사이트별로 실제 적용되는 항목 (버튼 표시·안내용)
const FILTER_SUPPORT = {
  ph: ['sort', 'dur', 'hd'], xv: ['sort', 'dur', 'hd'], xh: ['sort', 'dur', 'hd'],
  xnxx: ['views', 'dur', 'hd'], ep: ['views', 'rating', 'long'], yp: ['dur'], rt: ['hd'],
  xb: ['sort', 'dur'], pt: ['sort', 'dur'],
};
// v16.2: 사전에 없는 한글만 쳤을 때 (BJ 이름 등) → 한글 사이트(lang ko)만 그 한글로 결과 확인·미리보기
const koOnly = () => !$('english').value.trim() && !!$('keyword').value.trim() && HANGUL_RE.test(lastCmdText || '');
const koOnlySite = s => s.lang === 'ko' || !!s.koRaw;   // v30.2: 사전에 없는 한글 말 → 한글 제목이 많은 큰 사이트(koRaw)에도 한글 그대로
// v30.8: 사전에 없는 한글만 쳤을 때 → 다른 사이트는 로마자로 바꿔 찾음 (국립국어원 로마자 표기 · 예: 서울→seoul, 부산→busan)
//   제목이 로마자로 적힌 한국 영상(BJ 닉네임·지명 등)을 못 찾던 것 · 한글 사이트(ko·koRaw)는 그대로 한글
const KO_I = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
const KO_V = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
const KO_F = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];
const KO_FL = { 1: 'g', 4: 'n', 7: 'd', 8: 'r', 16: 'm', 17: 'b', 19: 's', 20: 'ss', 22: 'j', 23: 'ch', 24: 'k', 25: 't', 26: 'p', 27: 'h' };   // 받침 + ㅇ으로 시작하는 글자 → 소리 넘김 (한국 → hanguk, 윤아 → yuna)
function romanizeKo(t) {
  return String(t).replace(/[가-힣]+/g, w => {
    let o = '', k = 0;
    for (let i = 0; i < w.length; i++) {
      const c = w.charCodeAt(i) - 0xAC00, ini = Math.floor(c / 588), med = Math.floor(c % 588 / 28), fin = c % 28;
      const nx = i + 1 < w.length ? Math.floor((w.charCodeAt(i + 1) - 0xAC00) / 588) : -1;
      o += (ini === 11 && k ? '' : KO_I[ini]) + KO_V[med]; k = 0;
      if (fin && nx === 11 && KO_FL[fin]) { o += KO_FL[fin]; k = 1; } else if (fin === 8 && nx === 5) o += 'l'; else o += KO_F[fin];
    }
    return o; }).replace(/\s+/g, ' ').trim();
}
// v30.9: 사전에 없는 영어 말(BJ·크리에이터 닉네임 등) — 🇰🇷 칸에 korean을 안 붙이고, 그 말이 제목에 있으면 한국 표시 없어도 남김
let _enKnown = null;
function nameWords(q0) {
  const q = (q0 != null ? q0 : ($('english') && $('english').value || '')).trim();
  if (!q) return [];
  if (!_enKnown) { _enKnown = new Set(); for (const v of Object.values(DICT)) for (const o of v) for (const w of String(o).toLowerCase().split(/\s+/)) _enKnown.add(w); }
  return q.split(/\s+/).filter(w => /^[a-z][a-z0-9_.'-]{3,}$/i.test(w) && !_enKnown.has(w.toLowerCase()) && !findCodes(w).length);
}
// v31.2: 사전에 없는 영어 말이 사전 영어와 한두 글자만 다르면 '혹시 ○○?' 버튼 (자동으로 바꾸지 않음 · 닉네임일 수 있어서)
function enTypos(q0) {
  const ws = nameWords(q0).filter(w => /^[a-z]{4,}$/i.test(w));
  if (!ws.length) return [];
  nameWords('x');   // _enKnown 채우기
  const known = [..._enKnown].filter(k => /^[a-z]{4,}$/.test(k));
  const out = [];
  for (const w of ws) {
    const lw = w.toLowerCase(), lim = lw.length >= 8 ? 2 : 1;
    let best = null, bd = 9, tie = false;
    for (const k of known) { if (Math.abs(k.length - lw.length) > lim) continue; const d = editDist(lw, k); if (d < bd) { bd = d; best = k; tie = false; } else if (d === bd) tie = true; }
    if (best && bd <= lim && !tie) out.push([w, best]);
  }
  return out;
}
const nameHit = t => { const n = nameWords(); return n.length > 0 && n.some(w => String(t).toLowerCase().includes(w.toLowerCase())); };
const koRoma = () => koOnly() ? romanizeKo(lastCmdText || '').replace(/[^a-z0-9 ]/gi, ' ').replace(/\s+/g, ' ').trim() : '';
const koSearchable = s => koOnlySite(s) || !!koRoma();
// v16.3: 🌎 나라 칸에 현지어 검색어 보여주기 (현지 사이트가 실제로 받는 말)
const LOC_FLAG = { pt: '🇧🇷', es: '🇪🇸', cs: '🇨🇿', ru: '🇷🇺', uk: '🇺🇦', it: '🇮🇹' };
function locPreview(id) {
  const el = Object.assign(document.createElement('div'), { className: 'hint loc-preview' });
  const lgs = [...new Set((SITES[id] || []).filter(s => s.loc).map(s => s.loc))];
  if (!$('english').value.trim() || !lgs.length) return el;
  // v16.6: 말마다 뜻(고른 한국어)을 같이 · 사전에 없어 영어로 가는 말은 (영어 그대로)
  const pairs = lg => { const d = LOC_DICTS[lg] || {}, seen = new Set(), out = [];
    for (const p of parts) { const en = p.opts[p.sel]; if (!en) continue; const loc = d[en] || en; if (seen.has(loc)) continue; seen.add(loc);
      out.push(d[en] ? `${loc}(${p.src})` : `${loc}(${p.src} · 영어 그대로)`); }
    return out.join(' · '); };
  const direct = parts.length && $('english').value.trim().replace(/\s*uncensored$/, '') === partsToEnglish().replace(/\s*uncensored$/, '');
  el.replaceChildren(Object.assign(document.createElement('div'), { textContent: '현지어 검색어:' }),
    ...lgs.map(lg => Object.assign(document.createElement('div'), { textContent: `${LOC_FLAG[lg] || lg} ${direct ? pairs(lg) : '(영어칸을 직접 고쳐서 영어 그대로 검색)'}` })));
  return el;
}
// v16.7: 🌍 나라를 고르면 영어 줄 바로 아래에 '이 나라 사이트로 갈 때 실제 검색어' (말마다 뜻 같이)
function meanQ(q) {
  const reps = [];
  for (const p of parts) {
    if (!HANGUL_RE.test(p.src)) continue;
    const en = p.opts[p.sel], cands = [TH_DICT[p.src], VI_DICT[p.src], ...Object.values(LOC_DICTS).map(d => en && d[en]), en].filter(Boolean);
    for (const c of cands) if (q.includes(c)) { reps.push([c, p.src]); break; }
  }
  reps.sort((a, b) => b[0].length - a[0].length);
  const seen = new Set(); let out = q;
  for (const [c, ko] of reps) { if (seen.has(c)) continue; seen.add(c); out = out.split(c).join(`${c}\u0001${ko}\u0002`); }
  return out.replace(/\u0001/g, '(').replace(/\u0002/g, ')');
}
function regionQueryLine() {
  const el = $('regionQ'); if (!el) return;
  const query = $('english').value.trim();
  if (!pvSea || !query || !MREG[pvSeaR]) { el.hidden = true; return; }
  const ja = jaQuery(), nomo = $('nomo').checked, by = new Map();
  for (const s of (SITES[MREG[pvSeaR].sec] || []).filter(s => s.search && !s.linkOnly && !s.noCheck && !isHidden(s) && (pvSeaC === 'all' || seaCountry(s.name) === pvSeaC))) {
    const q = HREF_Q.get(siteHref(s, query, ja, nomo)) || query;
    if (!by.has(q)) by.set(q, []);
    by.get(q).push(s.name.replace(/\s*(?:[\u{1F1E6}-\u{1F1FF}]{2}|中文|한글)\s*/gu, ' ').trim());
  }
  el.replaceChildren(Object.assign(document.createElement('div'), { className: 'h', textContent: `${MREG[pvSeaR].icon} ${pvSeaC === 'all' ? MREG[pvSeaR].label : (MREG[pvSeaR].countries[pvSeaC] || [])[1] || ''} 사이트로 갈 때 실제 검색어` }),
    ...[...by.entries()].slice(0, 6).map(([q, names]) => { const r = document.createElement('div');
      r.append(Object.assign(document.createElement('b'), { textContent: meanQ(q) }), Object.assign(document.createElement('small'), { textContent: ' ← ' + [...new Set(names)].join(' · ') })); return r; }));
  el.hidden = false;
}
let filterOverride = null;   // v16.0: 잠깐 다른 정렬로 주소 만들 때 (⭐ 배우 신작 = 최신순)
function curFilter() {
  if (filterOverride) return filterOverride;
  return { sort: $('fSort').value, dur: +$('fDur').value, hd: $('fHd').checked };
}
function filterActive(F = curFilter()) { return F.sort !== 'rel' || F.dur !== 0 || F.hd; }
// 3분 이하를 정확히 지원하는 곳 (나머지는 '10분 이하'로 대체)
const EXACT_3MIN = new Set(['xv', 'xb']);
// 사이트별 각 항목 지원 여부: 'ok' 지원 / 'approx' 비슷하게 대체 / 'no' 미지원
function itemSupport(k, item, F) {
  const sup = FILTER_SUPPORT[k] || [];
  if (item === 'sort') return sup.includes('sort') || sup.includes(F.sort) ? 'ok' : 'no';
  if (item === 'hd') return sup.includes('hd') ? 'ok' : 'no';
  if (item === 'dur') {
    if (!sup.includes('dur')) return 'no';
    if (F.dur === -3 && !EXACT_3MIN.has(k)) return 'approx';
    if (k === 'pt' && F.dur === 10) return 'approx';           // PornTrex: 10~30분 구간
    if (k === 'pt' && F.dur === 20) return 'approx';           // PornTrex: 30분+ 구간
    if (k === 'xb' && F.dur === 20) return 'approx';           // XXXBunker: 10분+ 구간
    return 'ok';
  }
}
// 이 사이트에 지금 고른 필터가 얼마나 적용되는지: full / partial / none
function filterStatus(site, F = curFilter()) {
  const k = kindOf(site.name);
  const picked = [F.sort !== 'rel' && 'sort', F.dur !== 0 && 'dur', F.hd && 'hd'].filter(Boolean);
  if (!picked.length) return 'off';
  if (!k || !site.search) return 'none';
  const r = picked.map(i => itemSupport(k, i, F));
  if (r.every(x => x === 'ok')) return 'full';
  if (r.every(x => x === 'no')) return 'none';
  return 'partial';
}
const filterApplies = (site, F) => ['full', 'partial'].includes(filterStatus(site, F));

// 필터 지원표 (ⓘ 필터 지원 사이트 보기)
function renderFilterTable(F) {
  if (!$('filterInfo').open) return;
  const mark = v => ({ ok: '<td class="ok">✓</td>', approx: '<td class="approx">≈</td>', no: '<td class="no">✗</td>' })[v];
  // 지원 항목이 많은 사이트부터
  const score = s => { const k = kindOf(s.name); return k ? FILTER_SUPPORT[k].length + (FILTER_SUPPORT[k].includes('sort') ? 2 : 0) : 0; };
  const rows = ALL_SITES.filter(s => s.search && !isHidden(s)).sort((x, y) => score(y) - score(x)).map(s => {
    const k = kindOf(s.name);
    if (!k) return `<tr><td>${s.name}</td><td class="no">✗</td><td class="no">✗</td><td class="no">✗</td><td class="no">✗</td></tr>`;
    const sortCell = FILTER_SUPPORT[k].includes('sort') ? 'ok' : FILTER_SUPPORT[k].some(x => ['views', 'rating', 'long'].includes(x)) ? 'approx' : 'no';
    const d = it => itemSupport(k, 'dur', { ...F, dur: it });
    return `<tr><td>${s.name}</td>${mark(sortCell)}${mark(d(-3))}${mark(d(-10) === 'ok' && d(20) === 'ok' ? 'ok' : d(-10) === 'no' ? 'no' : 'approx')}${mark(itemSupport(k, 'hd', F))}</tr>`;
  });
  $('filterTable').innerHTML = `<table class="ftable"><tr><th>사이트</th><th>정렬</th><th>3분↓</th><th>길이</th><th>HD</th></tr>${rows.join('')}</table>`;
}
$('filterInfo').addEventListener('toggle', () => renderFilterTable(curFilter()));

/* ───────── ✅ 정식 무수정에서 찾기 (품번 몰라도 됨) ─────────
   노모를 켜면 표시. 제작사 버튼 = MissAV에서 '제작사 + 장면' 검색, 6곳 한번에 = 구글 OR 검색.
   장면을 안 쓰면 그 제작사 작품 전체 둘러보기 */
let uncOpen = store.get('ms.uncOpen', false);   // 저장이 막힌 화면에서도 누르면 바로 펼쳐지게 메모리에 보관
const UNC_STUDIOS = [
  ['카리비안', 'カリビアンコム'], ['일본도', '一本道'], ['헤이조', 'HEYZO'],
  ['도쿄핫', '東京熱'], ['천연무스메', '天然むすめ'], ['파코마마', 'パコパコママ'],
  ['헤이동가', 'Hey動画'], ['4610', 'エッチな4610'], ['0930', 'エッチな0930'], ['숙녀클럽', '熟女倶楽部'],
  ['무라무라', 'ムラムラ'], ['가치인코', 'ガチん娘'], ['킨파치', '金8天国'], ['XXX-AV', 'XXX-AV'],
];
// 🇯🇵 정식 무수정 미리보기용: 제작사별 MissAV 검색 주소 [한글이름, 주소]
let uncBlocked = false;   // MissAV가 서버 확인을 막으면 true (앱을 다시 열면 다시 시도)
function uncTargets() {
  if (uncBlocked) return [];
  const ja = jaQuery();
  if ((!$('nomo').checked && !jpUncOnly) || !ja) return [];   // v17.8: 일본은 노모만이어도 무수정 제작사 칸까지
  const miss = ALL_SITES.find(s => s.name === 'MissAV');
  if (!miss) return [];
  const studioJa = UNC_STUDIOS.map(x => x[1]);
  const scene = ja.split(/\s+/).filter(w => w && w !== '無修正' && !studioJa.includes(w)).join(' ');
  if (!scene) return [];
  return UNC_STUDIOS.map(([ko, jp]) => [ko, `${baseOf(miss)}/search/${encodeURIComponent((jp + ' ' + scene).trim())}`]);
}
function renderUncBar(ja) {
  const box = $('uncBar');
  if (!$('nomo').checked) { box.replaceChildren(); return; }
  const miss = ALL_SITES.find(s => s.name === 'MissAV');
  // 장면 단어 (제작사 이름·무수정은 빼고)
  const studioJa = UNC_STUDIOS.map(x => x[1]);
  const scene = (ja || '').split(/\s+/).filter(w => w && w !== '無修正' && !studioJa.includes(w)).join(' ');
  const mk = (text, href, cls = '') => {
    const a = Object.assign(document.createElement('a'), { href, target: '_blank', rel: 'noopener noreferrer', textContent: text, className: cls });
    a.dataset.site = 'MissAV';
    return a;
  };
  const head = document.createElement('div');
  head.className = 'unc-head';
  head.textContent = scene ? `✅ 무수정·유출 · 장면: ${scene}` : '✅ 무수정·유출 제작사';
  const btns = UNC_STUDIOS.map(([ko, jp]) => mk(ko, `${baseOf(miss)}/search/${encodeURIComponent((jp + ' ' + scene).trim())}`));
  const all = mk(`🔎 ${UNC_STUDIOS.length}곳 한번에 (구글)`, `https://www.google.com/search?q=${encodeURIComponent('(' + studioJa.join(' OR ') + ') ' + (scene || '無修正') + ' 品番')}`, 'all');
  // 접힘/펼침 (기본 접힘). 접혀 있어도 '한번에' 버튼은 보임
  const open = uncOpen;
  head.textContent = (open ? '▼ ' : '▶ ') + head.textContent + (open ? '' : ` · ${UNC_STUDIOS.length}곳 펼치기`);
  head.classList.add('toggle');
  head.addEventListener('click', () => { uncOpen = !uncOpen; store.set('ms.uncOpen', uncOpen); renderUncBar(ja); });
  box.replaceChildren(head, ...(open ? btns : []), all);
}

/* ───────── 🔎 품번 모를 때 (JAV 섹션) ─────────
   ① 장면을 한글로 쓰면 일본어로 바꿔 구글에서 '品番'과 함께 검색 → 제목·품번이 나오는 페이지 찾기
   ② 스크린샷으로 이미지 검색 ③ 랭킹·DB 둘러보기 ④ 커뮤니티에 물어보기 */
function javHelpBox(query, ja) {
  const box = document.createElement('div');
  box.className = 'jav-help';
  const link = (text, href, sub) => {
    const a = Object.assign(document.createElement('a'), { href, target: '_blank', rel: 'noopener noreferrer', textContent: text });
    if (sub) a.appendChild(Object.assign(document.createElement('small'), { textContent: sub }));
    return a;
  };
  const group = (title, hint, links) => {
    const g = document.createElement('div');
    g.className = 'jh-group';
    g.appendChild(Object.assign(document.createElement('div'), { className: 'jh-title', textContent: title }));
    if (hint) g.appendChild(Object.assign(document.createElement('div'), { className: 'hint', textContent: hint }));
    const row = document.createElement('div'); row.className = 'jh-row';
    links.forEach(l => row.appendChild(l));
    g.appendChild(row);
    return g;
  };
  box.appendChild(Object.assign(document.createElement('div'), { className: 'jh-head', textContent: '🔎 품번 모를 때' }));

  const jq = (ja || '').replace(/\s*無修正/g, '').trim();
  const g1 = jq || query
    ? [link('구글 검색', `https://www.google.com/search?q=${encodeURIComponent((jq || query + ' JAV') + ' 品番')}`, jq || query),
       link('구글 이미지', `https://www.google.com/search?tbm=isch&q=${encodeURIComponent((jq || query + ' JAV') + ' 品番')}`, '썸네일로 고르기')]
    : [];
  box.appendChild(group('① 장면·내용으로 찾기',
    g1.length ? '결과 제목에 SSIS-123 같은 품번이 있으면 검색창에 넣으세요 → 🎬 바로가기'
              : '위 검색창에 장면을 한글로 쓰면 (예: 유부녀 질내사정 온천) 일본어로 바꿔서 찾아줘요', g1));
  box.appendChild(group('② 스크린샷으로 찾기', '영상 캡처를 올리면 원본 페이지·품번이 나오는 경우가 많아요', [
    link('구글 렌즈', 'https://lens.google.com/'), link('Yandex', 'https://yandex.com/images/'), link('Bing', 'https://www.bing.com/visualsearch'),
  ]));
  box.appendChild(group('③ 인기작에서 둘러보기', '', [
    link('FANZA 랭킹', 'https://www.dmm.co.jp/digital/videoa/-/ranking/=/term=daily/'),
    link('JAVLib 인기', 'https://www.javlibrary.com/en/vl_bestrated.php'),
    link('R18.dev', 'https://www.r18.dev/', '작품 DB'),
  ]));
  box.appendChild(group('④ 물어보기', '스크린샷과 기억나는 장면을 올리면 다른 사람이 찾아줘요', [
    link('r/tipofmypornotongue', 'https://www.reddit.com/r/tipofmypornotongue/'),
  ]));
  box.appendChild(Object.assign(document.createElement('div'), { className: 'hint',
    textContent: '💡 배우 이름은 로마자로 쓰면 그대로 검색돼요 (예: Yua Mikami). 한글 이름은 변환이 안 돼요.' }));
  return box;
}

// 📖 Literotica 하드코어 카테고리 바로가기 (무료·로그인 불필요, 주소 실제 확인)
const STORY_CATS = [
  ['애널', 'anal-sex-stories'], ['BDSM', 'bdsm-stories'], ['그룹·갱뱅', 'group-sex-stories'], ['페티시', 'fetish-stories'],
  ['노출·관음', 'exhibitionist-voyeur'], ['금기·근친', 'taboo-sex-stories'], ['유부녀·불륜', 'loving-wives'], ['숙녀·밀프', 'mature-sex'],
  ['인종', 'interracial-erotic-stories'], ['레즈', 'lesbian-sex-stories'], ['트랜스', 'transsexuals-crossdressers'],
  ['게이', 'gay-sex-stories'], ['커플', 'erotic-couplings'], ['자위', 'masturbation-stories'],
  ['판타지·SF', 'science-fiction-fantasy'], ['호러', 'erotic-horror'], ['그림 야설', 'illustrated-erotic-fiction'],
  ['릴레이 야설', 'chain-stories'],
];
function storyCatRow() {
  const wrap = document.createElement('div');
  wrap.className = 'story-cats';
  wrap.appendChild(Object.assign(document.createElement('div'), { className: 'sec-desc', textContent: '📖 Literotica 하드코어 카테고리 (최신 야설 목록)' }));
  for (const [label, slug] of STORY_CATS) {
    wrap.appendChild(Object.assign(document.createElement('a'), {
      href: `https://www.literotica.com/c/${slug}`, target: '_blank', rel: 'noopener noreferrer', textContent: label,
    }));
  }
  return wrap;
}

// 한글 사이트용 검색어: 알아들은 한글 단어들 (생략어·명령어 제외)
// v31.2: 한글 사이트 검색어 — 사전 한국어 + 사전에 없는 한글 말(이름 등)도 그대로 + 영어로 친 사전 말은 한국어로 (creampie → 질싸) · 모르는 영어 닉네임은 그대로
let _en2ko = null;
function enToKo(w) {
  if (!_en2ko) { _en2ko = new Map(); for (const [k, v] of Object.entries(DICT)) { const e = String((v || [])[0] || '').toLowerCase(); if (e && HANGUL_RE.test(k) && !/\s/.test(k) && (!_en2ko.has(e) || k.length < _en2ko.get(e).length)) _en2ko.set(e, k); } }
  return _en2ko.get(String(w).toLowerCase()) || '';
}
function koQuery() {
  const out = [];
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (HANGUL_RE.test(p.src)) { out.push(p.src); continue; }
    const nx = parts[i + 1], two = nx && !HANGUL_RE.test(nx.src) && enToKo(p.src + ' ' + nx.src);
    if (two) { out.push(two); i++; continue; }
    const k = enToKo(p.src);
    if (k) out.push(k); else if (findCodes(p.src).length || nameWords(p.src).length) out.push(p.src);
  }
  for (const u of lastUnkKo) if (!out.includes(u)) out.push(u);
  const ko = [...new Set(out)];
  return ko.some(w => HANGUL_RE.test(w)) ? ko.join(' ') : (lastCmdText || '').trim();
}

// 사이트 하나의 이동 주소 (검색 지원이면 검색 결과, 아니면 메인)
// v29.5: 번체자(대만 글자)로만 찾아지는 사이트(PPP.Porn)용 — 사전의 간체 글자 → 번체 (OpenCC s2tw로 사전 글자만 뽑은 319자 · 사전에 새 글자가 들어가면 다시 뽑아야 함)
const ZHT_S = '万业东丝两个丰临乌乐习乡书乱亚产亲仆从仓优会传伦伪体侣侧儿兰兴内写军农冻击别剂剧办务动势区医华单卖卧厂厅厕厢厨双发变台后呕员咙响喷团园围国图圣场墙声处复头夹奋奥妆妇妈娇学实宠宫宾对导尔属岁岳帅师帐带干并庄开张强当录态总恋恶惩戏战户扩抚抠护报挛挠换摄摇无时晒晕术机条来杰枢枫树桥梦检楼欧毕气污沟泄泽洁浆浓润渍渔温游湾湿满滩灯点烟热爱牵独猫玛环现电画疗痉痒瘾着码礼离种窝竖粪紧红约纪纯纱纹练组经绑结给绝继续绮绳维综绿缚网罗罚翘联肠肤胶脐脑脚脱脸节苍荡药营蜡衬袜装裆裤见观视触计订讪议记讲设访试话诞语误诱调谊贞财货贫赌赖赛车轨转轮软轻辈边过运进连选递遥邻采里钢钩铁铐银链销锁镖镜长门间闷闻阀阔队阳阴险随隶韩顶项预频颜颤风飞饥馆验骚鲜鸡麦齐齿龄龟', ZHT_T = '萬業東絲兩個豐臨烏樂習鄉書亂亞產親僕從倉優會傳倫偽體侶側兒蘭興內寫軍農凍擊別劑劇辦務動勢區醫華單賣臥廠廳廁廂廚雙發變臺後嘔員嚨響噴團園圍國圖聖場牆聲處復頭夾奮奧妝婦媽嬌學實寵宮賓對導爾屬歲嶽帥師帳帶幹並莊開張強當錄態總戀惡懲戲戰戶擴撫摳護報攣撓換攝搖無時曬暈術機條來傑樞楓樹橋夢檢樓歐畢氣汙溝洩澤潔漿濃潤漬漁溫遊灣溼滿灘燈點煙熱愛牽獨貓瑪環現電畫療痙癢癮著碼禮離種窩豎糞緊紅約紀純紗紋練組經綁結給絕繼續綺繩維綜綠縛網羅罰翹聯腸膚膠臍腦腳脫臉節蒼蕩藥營蠟襯襪裝襠褲見觀視觸計訂訕議記講設訪試話誕語誤誘調誼貞財貨貧賭賴賽車軌轉輪軟輕輩邊過運進連選遞遙鄰採裡鋼鉤鐵銬銀鏈銷鎖鏢鏡長門間悶聞閥闊隊陽陰險隨隸韓頂項預頻顏顫風飛飢館驗騷鮮雞麥齊齒齡龜';
const ZHT_MAP = new Map([...ZHT_S].map((c, i) => [c, [...ZHT_T][i]]));
const toZhT = s => [...s].map(c => ZHT_MAP.get(c) || c).join('');
function siteHref(site, query, ja, nomo) {
  const jpU = jpUncOnly && JAV_SITE_NAMES.has(site.name) && !PAID.has(site.name);   // v17.8: 🇯🇵 일본은 노모만 → JAV 스트리밍은 전부 無修正로 찾기
  if (jpU) nomo = true;
  const javLike = site.jav || jpU;
  const base = baseOf(site);
  // 한글 사이트는 사전에 없는 말이어도 입력한 한글로 검색
  if ((site.lang === 'ko' || site.koRaw) && site.search && !query && (lastCmdText || '').trim())
    return site.search.replace('{base}', base).replace('{q}', encodeURIComponent(lastCmdText.trim()));
  if (!query && site.search && koOnly()) query = koRoma();
  if (!query || !site.search) return base + (site.home || '');
  let q = query;
  if (findCodes(query).length) {   // v14.2: 품번 + '모자이크 제거' → 사이트엔 품번만 (붙이면 결과가 줄어듦) · 거르기는 미리보기에서
    q = query = query.replace(/\b(?:AI uncensored|decensor|mosaic removed)\b/gi, ' ').replace(/\s+/g, ' ').trim();
    if (ja) ja = ja.replace(/モザイク(?:除去|破壊)|AI去码|去码/g, ' ').replace(/\s+/g, ' ').trim();
  }
  // 無修正는 JAV 스트리밍(jav: true)에만. 공식 판매처(FANZA)엔 무수정이 없어서 붙이면 결과 0
  if (site.loc) q = locQuery(site.loc) || query;   // v10.2: 이탈리아 현지 사이트
  else if (site.lang === 'ko') { q = koQuery() || query; if (site.koPre && HANGUL_RE.test(q) && !q.includes(site.koPre)) q = site.koPre + ' ' + q; }
  else if (/^(th|vi|ph|pre)$/.test(site.lang) && findCodes(query).length) q = query;
  else if (site.lang === 'pre') q = new RegExp('\\b' + site.pre.slice(0, 5), 'i').test(query) || nameWords(query).length ? query : site.pre + ' ' + query;   // v30.9: 닉네임이 있으면 나라 말 안 붙임
  if (site.lang === 'pre') q = q.replace(/\b(?:uncensored leak|leaked|leak)\b/gi, 'onlyfans leak');   // v16.5: 나라 칸 유출본 = 크리에이터 유출 (korean leak 같은 일반인 유출로 안 가게)   // 품번은 나라 이름 없이 그대로
  else if (site.lang === 'th') { const t = localQuery(TH_DICT); q = t ? (site.thPlain ? t : 'thai ' + t) : (/\bthai\b/i.test(query) ? query : 'thai ' + query); }   // Pornhub은 태국어만이 제일 많음 (실측 114 > 108)   // v9.9 실측: thai + 태국어가 제일 많음
  else if (site.lang === 'vi') { const v = site.viNative && localQuery(VI_DICT); q = v ? (/việt nam/.test(v) ? v : v + ' việt nam') : (/\bvietnam/i.test(query) ? query : 'vietnamese ' + query); }
  else if (site.lang === 'ph') q = /\b(pinay|pinoy|filipina)\b/i.test(query) ? query : 'pinay ' + query;
  else if (site.lang === 'zh') { const z = zhQuery(); q = z ? (site.zhSuffix && !/国产|國產/.test(z) ? z + ' ' + site.zhSuffix : site.zhPre ? (z.includes(site.zhPre) ? z : site.zhPre + ' ' + z) : z) : site.zhPre && /[\u4e00-\u9fff]/.test(site.zhPre) && !nameWords(query).length && !findCodes(query).length ? site.zhPre : (CN_TUBES.has(site.name) && !/\bchinese\b/i.test(query) ? 'chinese ' + query : query); if (site.zhT) q = toZhT(q); if (site.zhPrefix && !/国产|國產|传媒|傳媒|制片厂|影业|HongKongDoll/.test(q)) q = site.zhPrefix + ' ' + q; }   // 🇨🇳 중국어 (바꿀 단어가 없으면 영어 그대로)   // 한글 사이트: 사전 단어 그대로 (예: 유부녀 불륜)
  // JAV 스트리밍: 노모면 無修正 한 번만 붙임 · 직접 쓴 '무수정'은 노모를 꺼도 남김 / 그 밖의 일본 사이트는 無修正 뺌
  else if (site.lang === 'ja' && ja) q = javLike ? (nomo && !ja.includes('無修正') ? `${ja} 無修正` : ja) : ja.replace(/\s*無修正/g, '').trim() || ja;
  else if (javLike && nomo && !/\buncensored\b/i.test(query) && !findCodes(query).length) q = `${query} uncensored`;
  if ($('leakOn') && $('leakOn').checked && site.lang === 'ja' && !PAID.has(site.name)) {
    const leakJa = '流出';
    if (q && !q.includes(leakJa)) q = leakJa + ' ' + q;
  }
  // 공식 판매처(FANZA)는 정식 작품만 팔아서 流出·無修正이 들어가면 결과 0 → 빼고 검색 (사전 단어로 넣어도 동일)
  if (site.lang === 'ja' && PAID.has(site.name)) q = q.replace(/\s*(?:流出|無修正)\s*/g, ' ').trim() || q;
  // v9.8: 검색어가 주소 경로에 들어가는 사이트(/search/{q}/)는 따옴표가 있으면 404·첫 화면으로 튕김 → 그런 곳만 mom's → moms
  //        (?s={q} 같은 곳은 그대로: WordPress 계열은 오히려 mom's 로 찾아야 결과가 나옴 · 실측)
  q = hardWrap(q, site);   // v10.9: 🎚 강도
  q = amaWrap(q, site);    // v15.7: 📱 아마추어 위주
  if (!site.search.includes('?') || site.search.indexOf('{q}') < site.search.indexOf('?')) q = q.replace(/['’`]/g, '');
  const url = site.search.replace('{base}', base).replace('{q}', encodeURIComponent(q)).replace('{tag}', encodeURIComponent(firstTag(q)))
    .replace('{tagsp}', encodeURIComponent(firstTag(q).replace(/-/g, ' ')))
    .replace('{dash}', encodeURIComponent(q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')));   // 예: pregnant-creampie
  const k = kindOf(site.name);
  const fin = k && filterActive() ? FILTERS[k](url, curFilter()) : url;
  if (HREF_Q.size > 3000) HREF_Q.clear();
  HREF_Q.set(fin, q);
  return fin;
}
let goHref = '';

// v25.6: ⚙ 검색 옵션 요약 줄 — 접혀 있어도 무엇이 켜졌는지 보임 (열고 닫은 상태는 기억)
function updateOptSum() {
  const sum = $('optSum'); if (!sum) return;
  let on = [];
  try { const F = curFilter(), R = { jp: '일본', cn: '중화권' };
    on = [$('nomo').checked && '노모', $('leakOn').checked && '流出', !(hardSet.size === 1 && hardSet.has(0)) && '강도', pvJp ? R.jp : pvCn ? R.cn : pvSea ? (MREG[pvSeaR] || {}).label || '지역' : '',
      F.sort !== 'rel' && '정렬', +F.dur && '길이', F.hd && 'HD', moodOn && '분위기', amaOn && '아마추어', jpUncOnly && '일본 노모만'].filter(Boolean); } catch (e) {}
  sum.textContent = '⚙ 검색 옵션 · ' + (on.length ? '켜짐: ' + on.join('·') : '기본');
  sum.classList.toggle('on', on.length > 0);
}
function render() {
  updateOptSum();
  const query = $('english').value.trim();
  $('enLineText').textContent = query ? '→ ' + query : '→ 검색어를 넣으면 영어로 바뀌어요';
  $('comboSaveBtn').disabled = !$('keyword').value.trim();
  $('stickyEn').textContent = query ? '→ ' + query : '';
  regionQueryLine();
  const nomo = $('nomo').checked;
  const ja = query ? jaQuery() : null;

  // 🎯 명령어로 사이트를 지정했으면 큰 바로가기 버튼
  goHref = cmdTarget ? siteHref(cmdTarget, query, ja, nomo) : '';
  $('goBar').replaceChildren(...(cmdTarget ? [Object.assign(document.createElement('a'), {
    href: goHref, target: '_blank', rel: 'noopener noreferrer', className: 'site-btn-go',
  })] : []));
  if (cmdTarget) {
    const a = $('goBar').firstChild;
    a.dataset.site = cmdTarget.name;
    a.append(`🎯 ${cmdTarget.name}에서 ${query ? '검색 결과 열기' : '열기'}`);
    const sm = document.createElement('small');
    sm.textContent = query ? `"${query}"` : '검색어 없이 메인으로';
    a.appendChild(sm);
  }
  const codes = findCodes($('keyword').value + ' ' + query);

  // 품번 바로가기
  // 품번마다: 제목 한 줄 + 사이트 버튼들
  $('codeBar').replaceChildren(...codes.flatMap(code => {
    const title = document.createElement('div');
    title.className = 'code-title';
    title.textContent = `🎬 품번 ${code.toUpperCase()} 바로가기`;
    const cls = classifyCode(code, $('keyword').value);
    const note = document.createElement('div');
    note.className = 'code-note ' + (cls.unc ? 'unc' : cls.unc === false ? 'cen' : '');
    note.textContent = cls.cn ? `🇨🇳 중화권 제작사 (${cls.studio}) · 보통 모자이크 없음 · 🇨🇳 중화권 칸에서도 찾아보세요` : cls.unc
      ? `✅ 정식 무수정 제작사 (${cls.studio}) · 배우가 무수정 공개에 동의한 작품`
      : cls.unc === false
        ? 'ⓘ 원래 모자이크 작품 · "무수정"으로 올라온 건 유출이나 AI 제거본일 가능성이 높아요'
        : `ⓘ ${cls.studio} · 개인 판매라 출처 확인이 어려워요`;
    if (cls.unc !== false) {
      // 무수정 제작사·FC2 작품: FANZA·JAVLibrary엔 없음 → MissAV + 구글
      const mk = (text, href) => Object.assign(document.createElement('a'), { href, target: '_blank', rel: 'noopener noreferrer', textContent: text });
      const miss = ALL_SITES.find(s => s.name === 'MissAV');
      const l1 = mk('MissAV', cls.unc ? `${baseOf(miss)}/search/${encodeURIComponent(code)}` : `${baseOf(miss)}/${code}`); l1.dataset.site = 'MissAV';
      const l2 = mk('구글 검색', `https://www.google.com/search?q=${encodeURIComponent((cls.ja || 'FC2') + ' ' + code)}`);
      const info = /^fc2-ppv-/i.test(code) ? metaBox({ title: code }) : null;   // v24.6: FC2 공식 마켓 정보·샘플 (서버 9.2+)
      return [title, note, l1, l2, ...(info ? [info] : [])];
    }
    const links = ALL_SITES.filter(s => s.code && !isHidden(s)).map(site => {
      const a = document.createElement('a');
      a.href = site.code.replace('{base}', baseOf(site)).replace('{code}', code);
      a.dataset.site = site.name;
      a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.textContent = (PAID.has(site.name) ? '💰 ' : '') + site.name.replace(/\s*\(.*\)/, '');
      return a;
    });
    return [title, note, ...links];
  }));
  const F = curFilter();
  if (filterActive(F)) {
    const vis = ALL_SITES.filter(s => !isHidden(s) && s.search);
    const st = vis.map(s => filterStatus(s, F));
    const nFull = st.filter(x => x === 'full').length, nPart = st.filter(x => x === 'partial').length;
    const nNone = st.filter(x => x === 'none').length;
    $('filterNote').textContent =
      `⚙ 필터 적용: 전부 ${nFull}곳 · 일부 ${nPart}곳 · 미적용 ${nNone}곳 (버튼 왼쪽 위 표시)` +
      (F.dur === -3 ? ' · 3분 이하는 XVideos·XXXBunker만 정확, 나머지는 10분 이하로 대체 — 짧은 클립은 숏폼 섹션의 FikFap도 추천' : '');
  } else $('filterNote').textContent = '';
  // v19.4: 🔄 필터 모두 끄기 — 정렬·길이·HD · 분위기(풀영상 등) · 아마추어 위주 · 강도가 켜져 있으면 한 번에 (결과가 확 줄어드는 원인)
  try { const on = [F.sort !== 'rel' && '정렬', +F.dur && '길이', F.hd && 'HD', moodOn && '분위기', amaOn && '아마추어', !(hardSet.size === 1 && hardSet.has(0)) && '강도'].filter(Boolean);
    if (on.length) { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'secondary f-reset', textContent: `🔄 필터 모두 끄기 (${on.join('·')})` }); b.addEventListener('click', resetFilters); $('filterNote').append(' ', b); } } catch {}   // 처음 그릴 땐 강도·분위기 값이 아직 없을 수 있음
  renderFilterTable(F);
  renderTasteBar();
  renderSeqBar();
  renderResBar();
  renderUncBar(ja);
  const jaShown = ja && ALL_SITES.some(s => s.lang === 'ja');
  { const t = localQuery(TH_DICT), v = localQuery(VI_DICT); $('seaPreview').textContent = $('english').value.trim() ? `🇹🇭 ${t || 'thai + 영어'} · 🇵🇭 pinay + 영어 · 🇻🇳 ${v ? v + ' việt nam / ' : ''}vietnamese + 영어` : ''; }
  { const zq = zhQuery(); $('zhPreview').textContent = zq ? `🇨🇳 중국어 검색어: ${zq}` : ($('english').value.trim() ? '🇨🇳 중국어로 바꿀 단어가 없어서 영어로 검색해요' : ''); }
  $('jaPreview').textContent = jaShown ? `🇯🇵 JAV 사이트 검색어: ${ja}${nomo && !ja.includes('無修正') ? ' 無修正' : ''}` : '';

  for (const [id, list] of Object.entries(SITES)) {
    const box = $(id);
    if (!box) { console.warn(`SITES.${id}에 맞는 <div id="${id}">가 없음`); continue; }
    // ⚡ 접힌 섹션은 건너뜀 → 펼칠 때 그림 (타이핑할 때마다 버튼 60여 개를 새로 만들던 것 줄임)
    if (!box.classList.contains('open')) { dirtySections.add(id); continue; }
    dirtySections.delete(id);
    const sd = document.createElement('div');
    sd.className = 'sec-desc';
    sd.textContent = SECTION_DESC[id] || '';
    const ordered = tasteOn && $('tasteOrder').checked
      ? list.filter(site => !isHidden(site)).map((s, i) => [s, siteScore(s.name), i]).sort((x, y) => y[1] - x[1] || x[2] - y[2]).map(x => x[0])
      : list.filter(site => !isHidden(site));
    box.replaceChildren(sd, ...(id === 'javLinks' ? [$('jaPreview'), $('uncBar')] : []), ...(id === 'cnLinks' ? [$('zhPreview')] : []), ...(id === 'seaLinks' ? [$('seaPreview')] : []), ...(id === 'latLinks' || id === 'eeLinks' ? [locPreview(id)] : []), ...ordered.map(site => { try {
      const a = document.createElement('a');
      a.href = siteHref(site, query, ja, nomo);
      a.dataset.site = site.name;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.className = 'site-btn' + (query && !site.search ? ' home' : '');
      const nm = document.createElement('span');
      nm.className = 'nm';
      nm.textContent = (PAID.has(site.name) ? '💰 ' : '') + (SILENT.has(site.name) ? '🔇 ' : '') + (site.linkOnly ? '🔗 ' : '') + ((health[site.name] || {}).st === 'broken' ? '⚠ ' : '') + site.name;
      if ((health[site.name] || {}).st === 'broken') { a.classList.add('broken'); a.title = ((health[site.name] || {}).why ? '[' + health[site.name].why + '] ' : '') + '🩺 오늘 확인에서 결과가 안 나왔어요 (주소·화면이 바뀐 듯) · 검색 결과 확인에서 건너뜀'; }
      if (site.linkOnly) {   // 연결만 한 곳: 검색어 안 넘기고 첫 화면만 · 결과 확인·미리보기 없음
        a.classList.add('link-only');
      } else if (query && !site.search) {
        const s = document.createElement('small');
        s.textContent = ' (검색X)';
        nm.appendChild(s);
      }
      a.appendChild(nm);
      if (SITE_DESC[site.name]) {
        const d = document.createElement('span');
        d.className = 'desc';
        d.textContent = SITE_DESC[site.name];
        a.appendChild(d);
      }
      const fs = query && site.search ? filterStatus(site) : 'off';   // 검색X 사이트는 표시 안 함
      if (fs !== 'off') {
        const fl = document.createElement('span');
        fl.className = 'flt ' + fs;
        fl.textContent = { full: '⚙필터', partial: '⚙일부', none: '필터X' }[fs];
        a.appendChild(fl);
      }
      if (query && site.search) paintRes(a);
      const dot = document.createElement('span');
      dot.className = 'dot ' + (probeInfo.result[site.name] || '');
      dot.dataset.site = site.name;
      a.appendChild(dot);
      a.title = a.href;
      return a;
    } catch (err) {
      console.error('사이트 항목 오류:', site, err);
      const bad = document.createElement('span');
      bad.className = 'site-btn home';
      bad.textContent = `${site && site.name || '?'} (설정 오류)`;
      return bad;
    } }));
    if (id === 'storyLinks') box.appendChild(storyCatRow());
    if (id === 'javLinks') box.appendChild(javHelpBox(query, ja));
    sortByRes(box);
  }
  $('trendBtn').hidden = !!$('keyword').value.trim();   // 검색어가 있으면 숨김
  if (query || koOnly()) scheduleCheck(); else if (trendOn) scheduleTrend();
}

