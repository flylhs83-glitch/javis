// 문법 검사: index.html 안 스크립트 전체를 한 번에 문법 확인 (실행은 안 함) · 조각마다 어디가 깨졌는지 알려줌
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const all = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const src = all.slice(all.indexOf('<script>') + 8, all.lastIndexOf('</script>'));
try { new vm.Script(src, { filename: 'index.html<script>' }); }
catch (e) {
  // 몇 번째 줄인지 → 어느 src/js 조각인지
  const m = /:(\d+)/.exec(e.stack || ''); let where = '';
  if (m) {
    let line = +m[1] + all.slice(0, all.indexOf('<script>')).split('\n').length - 1;
    for (const n of fs.readFileSync(path.join(ROOT, 'src', 'order.txt'), 'utf8').split('\n').filter(Boolean)) {
      const k = fs.readFileSync(path.join(ROOT, 'src', n), 'utf8').split('\n').length - 1;
      if (line <= k) { where = ` (src/${n} ${line}째 줄 근처)`; break; } line -= k;
    }
  }
  console.log('스크립트 문법 오류' + where + ': ' + e.message); process.exit(1);
}
console.log('스크립트 문법: 이상 없음');
// v19.8: 같은 이름의 함수가 두 조각에 있으면 나중 것이 앞의 것을 조용히 덮음 (18.9에 '즐겨찾기 새 영상'이 이렇게 사라졌음)
{ const seen = new Map(), dup = [];
  for (const n of fs.readFileSync(path.join(ROOT, 'src', 'order.txt'), 'utf8').split('\n').filter(x => x.endsWith('.js'))) {
    fs.readFileSync(path.join(ROOT, 'src', n), 'utf8').split('\n').forEach((l, i) => {
      const m = /^(?:async\s+)?function\s+([\w$]+)\s*\(/.exec(l); if (!m) return;
      if (seen.has(m[1])) dup.push(`${m[1]} (${seen.get(m[1])} · src/${n}:${i + 1})`); else seen.set(m[1], `src/${n}:${i + 1}`);
    });
  }
  if (dup.length) { console.log('같은 이름 함수 (나중 것이 앞의 것을 덮음): ' + dup.join(', ')); process.exit(1); }
  console.log(`같은 이름 함수: 없음 (${seen.size}개)`); }
