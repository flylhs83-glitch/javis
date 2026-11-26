// 사전 구멍 검사: 새 말이 다른 나라 말 없이 들어오면 실패
//   node tests/check_gaps.js
//   · 일본어·중국어: 사전의 모든 한국어 말 (없으면 그 나라 사이트 검색어에서 그 말이 빠짐)
//   · 태국어·베트남어: 단어 패널에 있는 말 (없으면 영어로 대신 찾음)
//   이름처럼 원래 그대로 찾는 게 맞는 말은 tests/gaps_ok.json 에 적음
const X = require('./load.js');
const ok = require('./gaps_ok.json');
const ko = Object.keys(X.DICT);
const panel = [...new Set(X.PANEL_GROUPS.flatMap(g => g.subs.flatMap(s => s[1])))];
const checks = [['ja', '일본어', X.JA_DICT, ko], ['zh', '중국어', X.ZH_DICT, ko], ['th', '태국어', X.TH_DICT, panel], ['vi', '베트남어', X.VI_DICT, panel]];
let bad = 0;
const notIn = new Set(ko);
for (const w of panel) if (!notIn.has(w)) { bad++; console.log('패널에 있는데 사전에 없음:', w); }
for (const [k, name, dict, words] of checks) {
  const allow = new Set(ok[k] || []);
  const miss = words.filter(w => !(w in dict) && !allow.has(w));
  const stale = [...allow].filter(w => w in dict || !notIn.has(w));
  if (miss.length) { bad += miss.length; console.log(`${name} 빠짐 ${miss.length}:`, miss.join(', ')); }
  if (stale.length) console.log(`(참고) gaps_ok.json ${k} 에서 지워도 되는 말:`, stale.join(', '));
}
console.log(bad ? `사전 구멍 ${bad}개 — 채우거나 이름이면 tests/gaps_ok.json 에 적기` : `사전 구멍: 없음 (한국어 ${ko.length} · 패널 ${panel.length})`);
process.exit(bad ? 1 : 0);
