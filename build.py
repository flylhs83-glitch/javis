#!/usr/bin/env python3
"""index.html 만들기: src/order.txt 순서대로 src/ 조각을 그대로 이어 붙임 (words.tsv 사전 표는 자바스크립트로 바꿔서).

  python3 build.py          # index.html 다시 만들기
  python3 build.py --check  # index.html 이 src/ 와 똑같은지 확인만 (다르면 종료 코드 1)

고칠 때는 src/ 안의 파일을 고치고 build.py 를 돌린 뒤 index.html 까지 같이 커밋.
(폰 업데이트·배포는 계속 index.html 한 파일로 함)
"""
import os, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')


def tsv_to_js(path):
    # v18.7: 📖 src/words.tsv (한 줄 = 한국어 말 하나 · 영어·일본어·중국어·태국어·베트남어) → const WORD_ROWS
    import json
    rows = []
    for no, line in enumerate(open(path, encoding='utf-8'), 1):
        line = line.rstrip('\n')
        if not line.strip() or line.startswith('#'):
            continue
        cells = line.split('\t')
        if len(cells) != 6 or not cells[0].strip():
            raise SystemExit(f'{os.path.basename(path)} {no}번째 줄: 칸이 6개여야 해요 (지금 {len(cells)}개) → {line[:60]}')
        rows.append(cells)
    body = ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in rows)
    return ('// 📖 src/words.tsv 에서 만들어짐 — 사전은 그 파일을 고치세요 (한국어 · 영어(|로 여러 개) · 일본어 · 중국어 · 태국어 · 베트남어)\n'
            'const WORD_ROWS = [\n' + body + '\n];\n').encode('utf-8')


def piece(n):
    path = os.path.join(SRC, n)
    return tsv_to_js(path) if n.endswith('.tsv') else open(path, 'rb').read()


def build():
    names = [n.strip() for n in open(os.path.join(SRC, 'order.txt'), encoding='utf-8') if n.strip()]
    return b''.join(piece(n) for n in names)


def main():
    out = build()
    path = os.path.join(ROOT, 'index.html')
    if '--check' in sys.argv:
        cur = open(path, 'rb').read() if os.path.exists(path) else b''
        if cur != out:
            print('index.html 이 src/ 와 달라요 → python3 build.py 를 돌리세요 (또는 index.html 만 고친 걸 src/ 로 옮기세요)')
            sys.exit(1)
        print('index.html = src/ 조각 그대로')
        return
    open(path, 'wb').write(out)
    print(f'index.html 만듦 ({len(out):,} 바이트)')


if __name__ == '__main__':
    main()
