# 자비스 검색 — 작업 규칙

## 승인
- 기능·데이터·사전 단어 등 무언가를 **빼거나 지우는 변경은 임의로 하지 말고 사용자 승인을 받은 뒤** 진행.
- 거르기·숨기기·남기기 같은 **규칙을 새로 넣는 것도 사용자 승인 없이는 안 됨** (요청받은 것보다 더 막는 장치를 스스로 덧붙이지 말고, 필요해 보이면 먼저 물어봄).

## 버전
- 작업을 끝내고 사용자에게 파일을 보낼 때만 **0.1씩** 올림.
  - 화면: `src/js/03-core.js`의 `APP_VERSION` (+ `APP_DATE`)
  - 서버: `server.py`의 `SERVER_VERSION`
  - 화면이 새 서버 기능을 쓰면 `src/js/11-player.js`의 `NEED_SERVER`도 같이
- 바뀐 내용은 `CHANGELOG.md` 맨 위에 버전별로 적음.

## 파일 이름 (고정)
| 저장소 | 사용자에게 보낼 때 이름 |
|---|---|
| `index.html` | `multi-search.html` |
| `server.py` | `jarvis-server.html` |
- 폰 **다운로드** 폴더에 받으면 화면은 자동으로 바뀌고, 서버는 화면의 [서버 업데이트] 버튼으로 바뀜.
- 서버가 바뀌었으면 사용자에게 [서버 업데이트]를 누르라고 안내.

## 코드 구조·검사·전달
- `index.html`은 **만들어지는 파일**. 직접 고치지 말고 `src/` 조각을 고친 뒤 `python3 build.py`로 다시 만들고, 둘 다 커밋.
  - 조각 순서는 `src/order.txt`, 조각별 내용은 `README.md`의 표.
  - **사전 단어는 `src/words.tsv` 한 표** (한 줄 = 한국어 · 영어(`|`로 여러 개) · 일본어 · 중국어 · 태국어 · 베트남어, 탭으로 나눔). `build.py`가 `WORD_ROWS`로 바꿔 넣음. 말을 넣거나 고칠 땐 이 파일만.
  - 모든 조각이 한 스크립트로 이어 붙어 실행됨 (전역 함수·변수 공유, 모듈 아님).
- `server.py`는 한 파일 유지 (폰 서버 업데이트 방식 때문). 파이썬 표준 라이브러리만.
- 검사: `sh tests/run_all.sh` (브라우저까지는 `SMOKE=1 sh tests/run_all.sh` — 화면 기능 28가지 `tests/check_ui.js` 포함). 보내기 전에 전부 통과해야 함.
  - 번역을 일부러 바꿨으면 `node tests/check_translate.js --update`로 기준값 갱신.
  - 사전에 말을 넣으면 일본어·중국어도 같이 (패널 말이면 태국어·베트남어까지). `tests/check_gaps.js`가 지킴 · 이름처럼 그대로 찾는 말만 `tests/gaps_ok.json`.
- 실측: 서버를 띄워 Playwright로 확인 (스크립트는 scratchpad에 작성, 바깥 사이트는 서버가 받음).
  - `SSL_CERT_FILE=/root/.ccr/ca-bundle.crt JARVIS_PORT=8782 HOME=$PWD python3 -I server.py`
  - 시험 중 바뀐 `codes.json`은 원래대로 되돌림 (`codes.json`·`backups/`는 저장소에 안 올림).
- GitHub: `.github/workflows/check.yml`이 있지만 저장소 Actions가 꺼져 있어 안 돎 → 로컬 검사가 기준. PR은 초안으로 만들고, 머지는 사용자가 말할 때.
- 전달: 위 표의 이름으로 복사해서 파일로 보냄. 무엇이 바뀌었는지, 폰에서 할 일을 짧게 같이 알려 줌.
- 외부 AI 검토용 안내는 `docs/REVIEW_GUIDE.md`.
