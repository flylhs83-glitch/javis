#!/bin/sh
# 모든 검사 한 번에: sh tests/run_all.sh   (하나라도 실패하면 종료 코드 1)
cd "$(dirname "$0")/.." || exit 1
fail=0
run() { echo "── $*"; "$@" || fail=1; }
run python3 build.py --check
run node tests/check_syntax.js
run python3 -c "import ast,sys; ast.parse(open('server.py',encoding='utf-8').read()); print('server.py 문법: 이상 없음')"
run python3 tests/check_filter.py
run python3 tests/check_server.py
run node tests/check_codes.js
run node tests/check_translate.js
run node tests/check_gaps.js
[ "$SMOKE" = 1 ] && run node tests/smoke.js   # SMOKE=1 sh tests/run_all.sh → 브라우저 검사까지
[ "$SMOKE" = 1 ] && run node tests/check_ui.js   # 화면 기능 (재생·속도·TV·4분할·내 플레이어만·패널·필터·위장)
[ $fail = 0 ] && echo "✅ 전부 통과" || echo "❌ 실패한 검사가 있어요"
exit $fail
