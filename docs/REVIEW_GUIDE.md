# 자비스 검색 — 외부 검토 안내 (Gemini 등 다른 AI용)

이 문서를 검토하는 AI에게 그대로 붙여 넣으면 돼요. 저장소: `flylhs83-glitch/javis` (비공개) · 기준 브랜치 `main`.
저장소를 못 여는 경우엔 `index.html`(화면)과 `server.py`(서버) 두 파일을 같이 첨부하세요.

---

## 1. 무엇을 하는 프로그램인가
- 개인용 성인 영상 **검색 도우미**. 한글 검색어를 사전으로 영어·일본어·중국어 등으로 바꿔서 여러 사이트를 한 번에 검색하고, 결과를 미리보기 카드로 모아 보여줌.
- 안드로이드 폰에서 Termux로 작은 파이썬 서버(`server.py`, 127.0.0.1 전용)를 띄우고, 브라우저로 화면(`index.html`)을 엶.
- 영상 파일을 저장·배포하지 않음. 사이트 검색 결과 페이지를 읽어 썸네일·제목·링크를 보여줌.
- 재생은 세 가지: ① **우리 플레이어**(25곳 · 서버가 영상 파일 주소를 찾아 주고, 필요하면 서버가 중계) — 장면 이동·속도·이어보기·소리 기능 ② 사이트 원래 플레이어(임베드) ③ 사이트 링크.
- 외부 라이브러리 없음: 화면은 순수 HTML/CSS/JS 한 파일, 서버는 파이썬 표준 라이브러리만.

## 2. 파일 구조
| 경로 | 내용 |
|---|---|
| `index.html` | **만들어지는 파일** (폰에 받는 화면). 직접 고치지 않음 |
| `src/` | 화면 원본 조각 22개 (`src/order.txt` 순서로 이어 붙임) — 표는 `README.md` |
| `src/words.tsv` | **사전 한 표** (한 줄 = 한국어 · 영어(`|`로 여러 개) · 일본어 · 중국어 · 태국어 · 베트남어) → `build.py`가 `WORD_ROWS`로 바꿔 넣음 |
| `build.py` | `src/` → `index.html` (`words.tsv`는 자바스크립트로 바꿔서 · `--check`: 둘이 같은지만 확인) |
| `server.py` | 서버 한 파일 (폰에서 [서버 업데이트] 버튼으로 교체하는 구조라 일부러 안 나눔) |
| `tests/` | 검사 (아래 4번) |
| `tools/` | 실제 사이트에 접속하는 실측 도구 (검사와 별개) |
| `CHANGELOG.md` | 버전별 변경 기록 |

- 화면 조각은 모두 **하나의 스크립트**로 이어 붙여 실행됨 (모듈 아님). 조각끼리 전역 함수·변수를 그대로 공유함.
- 저장: 화면 설정은 브라우저 `localStorage`(`ms.*` 키 · 본 만큼·이어보기·⭐ 명장면·취향 포함), 품번 모음은 서버 옆 `codes.json`, 자동 백업은 폰 `다운로드/jarvis-backup/`.

## 3. 바꾸면 안 되는 것 (사용자와 합의한 규칙)
검토 의견에 아래를 바꾸자는 제안은 넣지 말아 주세요.
1. **거르는 말 목록**(`server.py`의 `HIDE_TITLE`)은 추가·삭제하지 않음. `tests/filter_baseline.txt`와 한 글자라도 다르면 검사 실패.
   - 내용: 미성년 암시 · 몰래카메라 · 동물 관련 말 → 미리보기에서 숨김.
2. 사전에 미성년·비동의·몰래카메라·약물·일반인 유출 관련 새 단어를 넣지 않음. 사전 말은 `src/words.tsv`에서만 고침.
3. 품번 모음의 자동 한글 설명은 위 범주 제목(`KO_SKIP`)이면 만들지 않고 "직접 입력"으로 표시함. 미성년 범주는 표지·MissAV 링크도 안 보여줌.
4. 기능·데이터를 **빼는** 변경은 사용자 승인 후에만.
5. 버전은 보낼 때마다 0.1씩 (`src/js/03-core.js`의 `APP_VERSION`, `server.py`의 `SERVER_VERSION`, 화면이 요구하는 서버 버전 `NEED_SERVER`).
6. 파일 이름 고정 (폰에서 `multi-search.html`, `jarvis-server.html`로 받음).

## 4. 검사 방법
```
python3 build.py --check            # index.html = src/ 그대로인지
sh tests/run_all.sh                 # 전부 (문법·거르는 말·서버·품번·번역 회귀·사전 구멍)
SMOKE=1 sh tests/run_all.sh         # + 브라우저 검사 2개 (Playwright·Chromium 필요)
```
- `tests/check_server.py`: 서버를 접속 없이 가짜 화면으로 검사 (품번 정리·허용 주소·카드 뽑기·거르는 말 적용·품번 합치기·검색 주소 고치기·백업).
- `tests/check_translate.js`: 사전 번역 1,834개 회귀. `tests/check_codes.js`: 품번 인식·노모/유출 표시.
- `tests/check_gaps.js`: 사전 구멍 (새 말에 일본어·중국어, 패널 말이면 태국어·베트남어까지) · 이름처럼 그대로 찾는 말만 `tests/gaps_ok.json`.
- `tests/smoke.js`: 화면이 오류 없이 뜨는지. `tests/check_ui.js`: **화면 기능 21가지** (가짜 영상으로 바깥 접속 없이 — 재생 화면·속도·두 번 탭·끌어 이동·큰 화면·⭐·TV·채널·4분할·내 플레이어만·패널 기본 보기·필터 모두 끄기·위장 화면).
- `.github/workflows/check.yml`이 있지만 저장소 Actions가 꺼져 있어 지금은 안 돎 → 사람이 로컬에서 `SMOKE=1 sh tests/run_all.sh`.
- 현재 결과: 전부 통과 · 브라우저 스크립트 오류 0.

## 5. 검토해 주면 좋은 것 (우선순위 순)
### ① 보안 (서버)
- `server.py` `Handler.host_ok_local()`: 다른 웹사이트가 폰의 127.0.0.1 서버를 몰래 부르는 것(DNS 리바인딩·CSRF) 막기 — `Host`/`Origin` 검사가 충분한지.
- `host_ok()` / `allowed_hosts()`: 서버가 **index.html에 적힌 사이트만** 대신 받아오는지 (열린 프록시가 되지 않는지). `stem()`으로 바뀐 주소(missav123 → missav124)를 허용하는 규칙이 너무 느슨하지 않은지.
- `/img`, `/vproxy`, `/src`, `/check`, `/find`, `/repair` 각각 주소 검증.
- 새 기능 `POST /backup`: 크기 제한(8MB)·JSON 형식·파일 이름 정규식(`jarvis-backup-YYYYMMDD.json`)·경로 조작(`../`) 방지.
- `apply_update()`: 다운로드 폴더의 새 서버 파일로 자기 자신을 바꾸는 과정이 안전한지 (버튼을 눌러야만 적용).

### ② 화면 안정성
- `innerHTML` 사용처에 사이트에서 받은 문자열(제목 등)이 들어가는 곳이 없는지 (XSS). 대부분 `textContent`/`createElement`로 만듦.
- `localStorage` 용량: 기록·캐시가 쌓여 꽉 찰 때 (`store.set` 실패 처리) — 특히 v16.0 `ms.trendCache`(최대 60곳 × 24개).
- 비동기 경쟁: 검색을 빨리 여러 번 바꿀 때 `resRun` 번호로 옛 결과를 버리는 부분 (`src/js/08-health.js`, `09-trend.js`).

### ③ 새로 생긴 위험한 곳 (v16.9 ~ v19.7 · 서버 5.6 ~ 6.3)
| 기능 | 위치 | 봐 줄 것 |
|---|---|---|
| ▶ 우리 플레이어 (25곳) | `server.py` `SRC_RULES`·`video_src`·`kvs_src`·`txxx_src`·`kvs_resolve` | 페이지에서 파일 주소를 뽑는 정규식이 엉뚱한 주소를 잡을 수 있는지 |
| 영상 중계 `/vproxy` | `server.py` `vproxy`·`vproxy_ok`·`_vproxy_dyn`·`vproxy_cookie` | **서버가 직접 푼 영상 서버만 3시간 허락**하는 방식이 열린 프록시가 되지 않는지 · `k=` 세션(쿠키 보관 60개) |
| 결과 적은 나라 사이트 영어 보충 · 한국어 사이트 같은 뜻 말 | `src/js/08-health.js` `fewVariants`·`koSynVariants` | 요청이 너무 늘지 않는지 |
| 📺 자비스 TV · 채널 · 🔲 4분할 | `src/js/16-tv.js` | 동시에 여러 영상(`makeOwnVideo(..., multi)`) · 뒤로가기 기록(`ovPush`/`replaceState`) |
| 👆 손가락 조작 · ⛶ 크게 · ⚡ 속도 | `16-tv.js` `attachGestures` · `11-player.js` `playerControls`·`toggleBig`·`speedRow` | 전체 화면 들어가고 나올 때 원래 조작 막대 되돌리기 |
| 🧠 본 만큼 취향 · 🔔 즐겨찾기 새 영상 · 😴 타이머 · 📊 리포트 · 🔌 서버 꺼짐 알림 · 🕶 위장 화면 | `src/js/17-gifts.js` · `16-tv.js` | 뒤에서 도는 요청(`checkFavNew` 20초 뒤 · `srvPing` 20초마다)이 배터리·데이터에 부담인지 |
| 📖 사전 한 표 · 🧩 같은 뜻 묶음 | `src/words.tsv` · `build.py` `tsv_to_js` · `04-dict-ja-zh.js` `SYN_GROUPS`·`synAugment` | 표 한 줄 형식이 깨질 때 빌드가 알려 주는지 |
| 🖼 장면 사진 | `11-player.js` `paintScenes` · `server.py` `_XV_SPRITE`·`_EPO_THUMBS` | 사진을 못 받을 때 예전 방식으로 돌아가는지 |

### ④ 코드 품질
- 중복 코드·죽은 코드 후보 (지우자는 제안은 목록으로만 — 실제 삭제는 사용자 승인 후).
- 함수가 너무 긴 곳: `previewData()`, `renderPreview()`, `doSearch()` 주변.

## 6. 이미 알고 있는 한계
- 사이트 화면 구조가 바뀌면 결과를 못 읽음 → 하루 한 번 🩺 사이트 상태 확인 + 🔧 자동 고치기로 대응.
- 일부 사이트는 화면을 스크립트로 그려서(📱 앱 방식) 서버가 결과를 못 읽음 — 사이트 버튼으로만 이용.
- 우리 플레이어가 안 되는 곳 (실측): Pornhub(조각이 받는 쪽 IP에 묶임) · DrTuber(재생기 코드 난독화) · HQPorner(404) · AV01(조각 막힘) · JAV 사이트 대부분(외부 재생기).
- 작은 화면(PiP) 창엔 앱 버튼을 못 넣음 → ⏭ 빠르게 · ⏮ 느리게로 속도.
- 지문 잠금(WebAuthn)은 localhost에서만 동작.
- 화면 전체가 하나의 전역 스크립트 (모듈화는 일부러 안 함: 폰에서 파일 하나로 열리게).

## 7. 답변 형식 부탁
문제마다 아래처럼 적어 주세요.
```
[심각도: 높음/보통/낮음] 파일:줄 또는 함수 이름
- 문제: 무엇이 어떻게 잘못되는지 (재현 방법)
- 제안: 어떻게 고치면 되는지
```
- 3번 "바꾸면 안 되는 것"에 걸리는 제안은 빼 주세요.
- 확실하지 않은 건 "추측"이라고 표시해 주세요.
