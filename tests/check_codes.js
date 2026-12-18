// 품번 검색 규칙 검사 — 정확한 품번 맞추기 · 무수정 제작사 예외 · 노모·流出·모자이크 제거 표시
//   node tests/check_codes.js
const X = require('./load.js');
let bad = 0;
const ok = (cond, msg) => { if (!cond) { bad++; console.log('✗', msg); } };
const re = c => X.codeRe(X.findCodes(c)[0] || c);
// ① 정확한 품번만 (숫자만 같은 다른 품번은 아님)
for (const [code, title, want] of [
  ['BTBR-002', 'BTBR-002 full', true], ['BTBR-002', 'btbr002', true], ['BTBR-002', '726ANKK-002', false],
  ['ANKK-002', '726ANKK-002-Uncensored', true], ['SSIS-123', 'SSIS-1234', false], ['SSIS-123', 'ssis_00123', true],
  ['FC2-PPV-1234567', 'FC2PPV-1234567', true], ['FC2-PPV-1234567', 'FC2-PPV-12345678', false], ['DIDZ-002', 'XDIDZ-002', false],
]) ok(re(code).test(title) === want, `품번 ${code} ~ '${title}' → ${!want ? '안 맞아야' : '맞아야'} 함`);
// ② 원래 모자이크 작품만 노모 거르기 (무수정 제작사·FC2는 거르지 않음)
for (const [code, unc] of [['SSIS-001', false], ['IPX-516', false], ['BTBR-002', false], ['010124-001', true], ['n1234', true], ['heyzo-1234', true], ['FC2-PPV-1234567', null], ['MD-0123', null], ['PMC-456', null], ['91CM-123', null], ['TMW-012', null]]) {
  const c = X.findCodes(code)[0];
  ok(c && X.classifyCode(c, code).unc === unc, `품번 분류 ${code} → unc ${unc}`);
}
// ①-2 v25.3: 품번 알아보기 넓힘 (앞 숫자 붙은 소인물 · 자막 꼬리표 · FANZA 주소식 · 영문+숫자 제작사) · 품번 아닌 말은 그대로 안 잡음
for (const [t, want] of [['259LUXU-1567', 'luxu-1567'], ['300MIUM-123', 'mium-123'], ['ABP-123ch', 'abp-123'], ['ipx516ch', 'ipx-516'], ['STARS-804-UC', 'stars-804'], ['ssni00123', 'ssni-123'],
  ['T28-555', 't28-555'], ['3DSVR-0123', '3dsvr-0123'], ['MKBD-S123', 'mkbd-s123'], ['1080p video', undefined], ['hd-1080', undefined], ['Love-S01', undefined], ['covid-19', undefined]])
  ok(X.findCodes(t)[0] === want, `품번 알아보기 '${t}' → ${want}`);
ok(re('259LUXU-1567').test('LUXU-1567 Luxury TV') && re('LUXU-1567').test('259LUXU-1567'), '숫자 붙은 소인물: 붙은 것·뺀 것 둘 다 맞음');
// ③ 표시
ok(X.UNC_TITLE.test('SSIS-001 無修正') && X.UNC_TITLE.test('Uncensored'), '무수정 표시');
ok(X.LEAK_TITLE.test('[Uncensored Leaked]') && X.LEAK_TITLE.test('流出'), '유출 표시');
for (const [t, m] of [['SSIS-001 AI去码', '🤖 AI 제거'], ['IPX-516-DECENSORED', '🧹 모자이크 제거'], ['Mosaic Removed', '🧹 모자이크 제거'], ['MIDA-571-Reducing Mosaic', '🌫 모자이크 약함'], ['ABP-123 モザイク軽減版', '🌫 모자이크 약함'], ['SSIS-001 [Uncensored Leaked]', '']])
  ok(X.decensorMark(t) === m, `모자이크 제거 표시 '${t}' → '${m}'`);
console.log(bad ? `품번 규칙: ${bad}개 틀림` : '품번 규칙: 모두 맞음');
process.exit(bad ? 1 : 0);
