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
