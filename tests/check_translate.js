// 번역 회귀 검사: 사전·버튼·조합·문장 예시를 지금 화면(index.html)으로 번역해서 기준값과 비교
//   node tests/check_translate.js            → 바뀐 것만 보여줌 (새로 생긴 단어는 '추가'로 따로 셈)
//   node tests/check_translate.js --update   → 지금 결과를 새 기준값으로 저장 (의도한 변경일 때만)
const fs = require('fs');
const path = require('path');
const X = require('./load.js');
const basePath = path.join(__dirname, 'translate_baseline.json');
const base = JSON.parse(fs.readFileSync(basePath, 'utf8'));
const words = [...new Set([...X.CATEGORIES.flatMap(c => c.words || []).filter(w => typeof w === 'string'),
  ...X.COMBOS, ...X.SENTENCES, ...Object.keys(X.BASE_DICT)])].sort();
const now = {};
for (const w of words) {
  const r = X.translate(w);
  now[w] = r.parts.map(p => p.src + ':' + p.opts.join('/')).join(' + ') + (r.unknown.length ? ' ?' + r.unknown : '');
}
if (process.argv.includes('--update')) {
  fs.writeFileSync(basePath, JSON.stringify(now, null, 0).replace(/","/g, '",\n"'));
  console.log('기준값 저장:', words.length, '단어');
  process.exit(0);
}
let changed = 0, added = 0, removed = 0;
for (const w of Object.keys(base)) {
  if (!(w in now)) { removed++; console.log('없어짐', w); continue; }
  if (base[w] !== now[w]) { changed++; console.log('바뀜', w, '\n   전', base[w], '\n   후', now[w]); }
}
for (const w of Object.keys(now)) if (!(w in base)) added++;
console.log(`검사 ${Object.keys(base).length} · 바뀜 ${changed} · 없어짐 ${removed} · 새 단어 ${added}`);
process.exit(changed || removed ? 1 : 0);
