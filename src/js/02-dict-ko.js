/* ───────── 기본 사전 (값이 배열이면 동의어, 첫 번째가 기본) ─────────
   v18.7: 사전은 src/words.tsv 한 표에 있음 (한 줄 = 한국어 · 영어 · 일본어 · 중국어 · 태국어 · 베트남어)
   build.py 가 그 표를 WORD_ROWS 로 바꿔 넣고, 여기서 영어 칸이 있는 말만 기본 사전으로 */
const BASE_DICT = {};
for (const [ko, en] of WORD_ROWS) if (en) BASE_DICT[ko] = en.split('|');

