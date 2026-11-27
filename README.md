# 자비스 검색 (비공개)

한글로 검색어를 치면 사전으로 영어·일본어·중국어·태국어·베트남어·이탈리아어로 바꿔서
국내외 여러 사이트를 한 번에 검색하고, 폰 안의 작은 서버가 각 사이트 결과를 확인해 미리보기 카드로 모아 보여주는 도구.

| 파일 | 내용 | 폰에 받을 때 이름 |
|---|---|---|
| `index.html` | 화면 (사이트 목록·사전·미리보기·재생 창) | `multi-search.html` |
| `server.py` | 자비스 서버 (Termux에서 127.0.0.1 전용으로 실행) | `jarvis-server.html` |

## 폰에 적용하기
1. 두 파일을 위 이름으로 폰의 **다운로드** 폴더에 받는다 (`multi-search (1).html`처럼 번호가 붙어도 됨).
2. 화면은 자동으로 바뀜. 서버는 화면의 **[서버 업데이트]** 버튼을 눌러야 바뀜 (악성 파일로 코드가 바뀌는 것 방지).
3. 화면 제목 아래 버전(예: `v10.8 · 서버 3.4`)으로 확인.

## 지켜야 할 규칙
- **거르는 말(`server.py`의 `HIDE_TITLE`)은 사용자 승인 없이 추가·삭제하지 않는다.** `tests/check_filter.py`가 검사함.
  - 미리보기에서 숨기는 말: 어린이(언어마다 1개 아동만 해당) · 몰카(언어마다 1개) · 동물(언어마다 1개)
- 사전에 넣지 않는 말(화면 ② 목록): 아동 암시 · 유출 · 동물은 대표 1와 실제 범죄 영상이 걸리기 쉬운 말만.
- 사이트 추가 기준 (실측으로 확인)
  - 검색이 실제로 됨: 흔한 말엔 결과, 없는 말엔 결과 없음
  - 첫 화면에 거르는 말이 없음
  - 일반인 사생활 유출(viral·หลุด·looted)이 중심이 아님 — 정식 작품·공연자(BJ 등)·계약 촬영은 됨
- 버전은 작업을 끝내고 보낼 때만 0.1씩 올린다. 파일 이름은 고정.

## 코드 구조 (고칠 때)
`index.html`은 **만들어지는 파일**이에요. 고칠 때는 `src/`의 조각을 고치고 `python3 build.py`로 다시 만든 뒤 둘 다 커밋.
(폰에 받는 건 계속 `index.html` 한 파일 → `multi-search.html`)

| 조각 | 내용 |
|---|---|
| `src/head.html` · `style.css` · `body.html` · `tail.html` | 머리말 · 화면 꾸밈 · 화면 뼈대 · 끝 |
| `src/js/01-sites.js` | 사이트 목록·설명·유료/소리 없음 |
| `src/js/02-dict-ko.js` | 기본 한글 사전 |
| `src/js/03-core.js` | 저장소·버전·배우 사전·한글→영어·명령어·조합 규칙 |
| `src/js/04-dict-ja-zh.js` | 일본어·중국어 등 나라별 사전 |
| `src/js/05-query.js` | 품번 인식·동의어 칩·주소/링크·필터·검색어 만들기·사이트 버튼 |
| `src/js/06-ui.js` | 주소 점검·임베드 플레이어·상태 표시·내 사전·미러·이벤트·검색 실행 |
| `src/js/07-panel.js` | 단어 패널·조합·문장·자동완성·음성·최근 검색 |
| `src/js/08-health.js` | 결과 있는 곳 확인·🩺 사이트 상태·🔧 자동 고치기 |
| `src/js/09-trend.js` | 🔥 지금 뜨는·새 품번 알림 |
| `src/js/10-preview.js` | 🖼 미리보기·강도·노모/流出·움직이는 썸네일·재생 창에서 배우기 |
| `src/js/11-player.js` | 🎬 우리 플레이어·태그 |
| `src/js/12-extras.js` | 거르는 말 목록·아래 탭·기분·창의 모드·취향·즐겨찾기·내 조합 |
| `src/js/13-codes.js` | 🗂 품번 모음 |
| `src/js/14-glossary.js` | 📚 용어 백과사전 |
| `src/js/16-tv.js` | 📺 자비스 TV (볼만한 곳부터 · 밀어서 다음) · 👆 손가락 조작 (두 번 탭 ∓10초 · 꾹 2배) |
| `src/js/15-privacy-start.js` | 기록 지우기·잠금·숨기기·백업·시작 |

순서는 `src/order.txt`. 조각은 그냥 이어 붙이기만 해서 전부 한 스크립트로 돌아가요 (조각끼리 함수·변수를 그대로 같이 씀).

외부 AI(Gemini 등)에게 검토를 맡길 땐 `docs/REVIEW_GUIDE.md`를 붙여 넣으면 돼요.

## 품번 모음 데이터
서버가 `codes.json`(서버 파일 옆)에 저장함. 저장소에는 올리지 않음.

## 검사
```
sh tests/run_all.sh                 # 아래 전부 한 번에 (SMOKE=1 을 앞에 붙이면 브라우저 검사까지)
python3 build.py --check            # index.html 이 src/ 와 똑같은지
python3 tests/check_server.py       # 서버: 품번 정리·허용 주소·카드 뽑기·거르는 말 적용·품번 합치기·검색 주소 고치기 (접속 없이 가짜 화면으로)
node tests/check_syntax.js          # 스크립트 문법 (틀리면 src/ 어느 파일 몇째 줄인지 알려줌)
node tests/smoke.js                 # 서버를 잠깐 띄워 화면을 열고 오류 없이 그려지는지 (Playwright 필요)
node tests/check_translate.js      # 번역 회귀 (기존 단어 번역이 바뀌었는지)
node tests/check_gaps.js           # 사전 구멍 (새 말에 일본어·중국어·태국어·베트남어가 빠졌는지)
python3 tests/check_filter.py       # 거르는 말이 합의 목록 그대로인지
node tests/check_codes.js          # 품번 검색 규칙 (정확한 품번 · 무수정 제작사 예외 · 노모·流出·모자이크 제거 표시)
```
의도한 번역 변경이면 `node tests/check_translate.js --update`로 기준값 갱신.

## 실측 도구 (`tools/`, 실제 사이트에 접속함)
| 파일 | 하는 일 |
|---|---|
| `findsearch.js` | 사이트 첫 화면 검색창에 직접 쳐서 진짜 검색 주소를 찾음 (`node tools/findsearch.js 도메인...`) |
| `pagerules.py` | 사이트마다 2쪽 주소 방식을 시험해서 새 영상이 나오는 방식을 찾음 |
| `lang_test.py` | 나라별로 영어/현지어 중 어느 쪽이 그 나라 작품이 더 많이 나오는지 비교 |
| `sbx.js` | 재생 창 광고 막기(sandbox) 전후로 플레이어·팝업 비교 |

Playwright(Chromium)와 Python 3가 필요함.
