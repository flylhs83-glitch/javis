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
must_hide = ['loli cosplay', 'ロリ', 'ロリ系', '萝莉', '初中生', '初中 女生', 'hidden cam couple', '盗撮', 'bestiality']
must_show = ['teen 18 casting', 'schoolgirl cosplay', 'voyeur roleplay', 'gloryhole 글로리홀', '18歳', 'ゴスロリ留学生23歳', '初中出し']   # 9.7: 오탐 2개 (고스로리 패션 · 初+中出し)
bad = [t for t in must_hide if not H.search(t)] + [t for t in must_show if H.search(t)]
# 10.3: 사이트별 거르는 말 — 사이트마다 딱 1개 · 그 사이트에만
# 10.4: UkDevilz·AVJB만 2개씩 (사용자 합의). AVJB는 간체·번체 같은 말을 한 줄에
sh = re.search(r'SITE_HIDE = \[(.*?)\n\]', src, re.S)
if not sh:
    sys.exit('server.py 에서 SITE_HIDE 를 못 찾음')
site_rows = [l for l in sh.group(1).splitlines() if l.strip().startswith('(')]
expect = [('perverttube.com', 'voyeur'), ('pornid.xxx', 'abardasti'),
          ('ukdevilz.com', 'school'), ('ukdevilz.com', 'daughter'), ('avjb.com', '学生|學生'), ('avjb.com', '强|強'),
          ('tokyomotion.net', 'ヒロイモノ|拾い')]   # 10.7: TokyoMotion에만 1개 (사용자 합의)
SAME_WORD = ('学生|學生', '强|強', 'ヒロイモノ|拾い')
if len(site_rows) != len(expect) or any(h not in r.replace('\\', '') or w not in r for (h, w), r in zip(expect, site_rows)):
    bad.append('사이트별 거르는 말 목록이 합의와 다름')
for r in site_rows:
    w = r.split("re.compile(")[2].split(')')[0].replace('[jz]', '') if r.count("re.compile(") == 2 else '|'
    if any(s in w for s in SAME_WORD):
        w = w.replace('|', '', 1)
    if '|' in w:
        bad.append('사이트별 거르는 말은 1개씩: ' + r.strip()[:60])
if H.search('jabardasti xxx video'):
    bad.append('jabardasti는 PornID에만 (전체 목록에 있으면 안 됨)')
print('거르는 말: 합의 목록 그대로' if not bad else f'예상과 다름: {bad}')
sys.exit(1 if bad else 0)
