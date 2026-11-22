# 자비스 검색 — 외부 검토 안내 (Gemini 등 다른 AI용)

이 문서를 검토하는 AI에게 그대로 붙여 넣으면 돼요. 저장소: `flylhs83-glitch/javis` (비공개) · 기준 브랜치 `main`.
저장소를 못 여는 경우엔 `index.html`(화면)과 `server.py`(서버) 두 파일을 같이 첨부하세요.

---

## 1. 무엇을 하는 프로그램인가
- 개인용 성인 영상 **검색 도우미**. 한글 검색어를 사전으로 영어·일본어·중국어 등으로 바꿔서 여러 사이트를 한 번에 검색하고, 결과를 미리보기 카드로 모아 보여줌.
- 안드로이드 폰에서 Termux로 작은 파이썬 서버(`server.py`, 127.0.0.1 전용)를 띄우고, 브라우저로 화면(`index.html`)을 엶.
- 영상 파일을 저장·배포하지 않음. 사이트 검색 결과 페이지를 읽어 썸네일·제목·링크를 보여주고, 재생은 각 사이트 플레이어(임베드) 또는 사이트 링크로.
- 외부 라이브러리 없음: 화면은 순수 HTML/CSS/JS 한 파일, 서버는 파이썬 표준 라이브러리만.

## 2. 파일 구조
| 경로 | 내용 |
|---|---|
| `index.html` | **만들어지는 파일** (폰에 받는 화면). 직접 고치지 않음 |
| `src/` | 화면 원본 조각 19개 (`src/order.txt` 순서로 이어 붙임) — 표는 `README.md` |
| `build.py` | `src/` → `index.html` (`--check`: 둘이 같은지만 확인) |
| `server.py` | 서버 한 파일 (폰에서 [서버 업데이트] 버튼으로 교체하는 구조라 일부러 안 나눔) |
| `tests/` | 검사 (아래 4번) |
| `tools/` | 실제 사이트에 접속하는 실측 도구 (검사와 별개) |
| `CHANGELOG.md` | 버전별 변경 기록 |

- 화면 조각은 모두 **하나의 스크립트**로 이어 붙여 실행됨 (모듈 아님). 조각끼리 전역 함수·변수를 그대로 공유함.
- 저장: 화면 설정은 브라우저 `localStorage`(`ms.*` 키), 품번 모음은 서버 옆 `codes.json`, 자동 백업은 폰 `다운로드/jarvis-backup/`.

## 3. 바꾸면 안 되는 것 (사용자와 합의한 규칙)
검토 의견에 아래를 바꾸자는 제안은 넣지 말아 주세요.
1. **거르는 말 목록**(`server.py`의 `HIDE_TITLE`)은 추가·삭제하지 않음. `tests/filter_baseline.txt`와 한 글자라도 다르면 검사 실패.
   - 내용: 미성년 암시 · 몰래카메라 · 동물 관련 말 → 미리보기에서 숨김.
2. 사전에 미성년·비동의·가족(근친) 관련 새 단어를 넣지 않음.
3. 품번 모음의 자동 한글 설명은 위 범주 제목(`KO_SKIP`)이면 만들지 않고 "직접 입력"으로 표시함. 미성년 범주는 표지·MissAV 링크도 안 보여줌.
4. 기능·데이터를 **빼는** 변경은 사용자 승인 후에만.
5. 버전은 보낼 때마다 0.1씩 (`src/js/03-core.js`의 `APP_VERSION`, `server.py`의 `SERVER_VERSION`, 화면이 요구하는 서버 버전 `NEED_SERVER`).
6. 파일 이름 고정 (폰에서 `multi-search.html`, `jarvis-server.html`로 받음).

## 4. 검사 방법
```
python3 build.py --check            # index.html = src/ 그대로인지
sh tests/run_all.sh                 # 전부 (문법·거르는 말·서버·품번·번역 회귀)
SMOKE=1 sh tests/run_all.sh         # + 브라우저 검사 (Playwright·Chromium 필요)
```
- `tests/check_server.py`: 서버를 접속 없이 가짜 화면으로 검사 (품번 정리·허용 주소·카드 뽑기·거르는 말 적용·품번 합치기·검색 주소 고치기·백업).
- `tests/check_translate.js`: 사전 번역 1,823개 회귀. `tests/check_codes.js`: 품번 인식·노모/유출 표시.
- GitHub Actions(`.github/workflows/check.yml`)가 push·PR마다 `run_all.sh`를 돌림.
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

### ③ v16.0 새 기능 (이번 변경)
| 기능 | 위치 |
|---|---|
| 📦 자동 백업·되살리기 | `src/js/15-privacy-start.js` (`makeBackup`·`applyBackup`·`autoBackup`) · `server.py` `backup_*` |
| ⚡ 바로 뜨는 첫 화면 | `src/js/09-trend.js` (`saveTrendCache`·`restoreTrendCache`, `trendRun`의 `o.re`) |
| 🔁 같은 영상 묶기 | `src/js/10-preview.js` (`sameWorkKey`, 카드의 `alts`, `📎 N곳 ▾`) |
| ⭐ 배우 신작 | `src/js/09-trend.js` (`trendActs`) · `src/js/05-query.js` (`filterOverride`) |
| 📁 찜 폴더 | `src/js/06-ui.js` (`buildPlayer` 안 `folders`·`renderFolders`) |
| 🔧 깨진 사이트 자동 고치기 (v15.9) | `src/js/08-health.js` (`repairBroken`) · `server.py` `repair_search` |

### ④ 코드 품질
- 중복 코드·죽은 코드 후보 (지우자는 제안은 목록으로만 — 실제 삭제는 사용자 승인 후).
- 함수가 너무 긴 곳: `previewData()`, `renderPreview()`, `doSearch()` 주변.

## 6. 이미 알고 있는 한계
- 사이트 화면 구조가 바뀌면 결과를 못 읽음 → 하루 한 번 🩺 사이트 상태 확인 + 🔧 자동 고치기로 대응.
- 일부 사이트는 화면을 스크립트로 그려서(📱 앱 방식) 서버가 결과를 못 읽음 — 사이트 버튼으로만 이용.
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
