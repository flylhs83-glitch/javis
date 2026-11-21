#!/usr/bin/env python3
"""index.html 만들기: src/order.txt 순서대로 src/ 조각을 그대로 이어 붙임.

  python3 build.py          # index.html 다시 만들기
  python3 build.py --check  # index.html 이 src/ 와 똑같은지 확인만 (다르면 종료 코드 1)

고칠 때는 src/ 안의 파일을 고치고 build.py 를 돌린 뒤 index.html 까지 같이 커밋.
(폰 업데이트·배포는 계속 index.html 한 파일로 함)
"""
import os, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')


def build():
    names = [n.strip() for n in open(os.path.join(SRC, 'order.txt'), encoding='utf-8') if n.strip()]
    return b''.join(open(os.path.join(SRC, n), 'rb').read() for n in names)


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
