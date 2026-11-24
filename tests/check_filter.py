#!/usr/bin/env python3
"""거르는 말(HIDE_TITLE) 검사 — 사용자와 합의한 목록에서 바뀌지 않았는지 확인.

규칙: 거르는 말은 사용자 승인 없이 추가·삭제하지 않음.
목록을 바꾸기로 합의했으면 tests/filter_baseline.txt 도 같이 고쳐서 올림.
    python3 tests/check_filter.py
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(ROOT, 'server.py'), encoding='utf-8').read()
m = re.search(r'HIDE_TITLE = re\.compile\(.*?re\.I\)', src, re.S)
if not m:
    sys.exit('server.py 에서 HIDE_TITLE 을 못 찾음')
now = m.group(0).strip()
base = open(os.path.join(ROOT, 'tests', 'filter_baseline.txt'), encoding='utf-8').read().strip()
if now != base:
    print('거르는 말이 합의한 목록과 다름! 사용자 승인 없이 바꾸면 안 됨')
    sys.exit(1)

# 숨겨야 할 제목 / 숨기면 안 되는 제목 (예전에 문제 됐던 것 포함)
ns = {}
exec(compile('import re\n' + now.replace('HIDE_TITLE =', 'H ='), 'filter', 'exec'), ns)
H = ns['H']


must_hide = []  # 필터 해제됨
must_show = ['loli cosplay', 'ロリ', '萝莉', 'hidden cam couple', '盗撮', 'bestiality', 'teen 18 casting']

"""
must_hide = ['loli cosplay', 'ロリ', '萝莉', 'hidden cam couple', '盗撮', 'bestiality']
must_show = ['teen 18 casting', 'schoolgirl cosplay', 'voyeur roleplay', 'gloryhole 글로리홀', '18歳']
"""
bad = [t for t in must_hide if not H.search(t)] + [t for t in must_show if H.search(t)]
print('거르는 말: 합의 목록 그대로' if not bad else f'예상과 다름: {bad}')
sys.exit(1 if bad else 0)
