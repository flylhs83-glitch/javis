import sys, json, re; sys.path.insert(0, '.'); import importlib.util
spec = importlib.util.spec_from_file_location('S', __import__('os').path.join(__import__('os').path.dirname(__file__), '..', 'server.py')); S = importlib.util.module_from_spec(spec); spec.loader.exec_module(S)
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode, quote
from concurrent.futures import ThreadPoolExecutor
def setq(u, k, v):
    x = urlsplit(u); q = [(a, b) for a, b in parse_qsl(x.query, keep_blank_values=True) if a != k] + [(k, str(v))]
    return urlunsplit((x.scheme, x.netloc, x.path, urlencode(q, quote_via=quote), ''))
def addpath(u, seg):
    x = urlsplit(u); return urlunsplit((x.scheme, x.netloc, x.path.rstrip('/') + '/' + seg, x.query, ''))
RULES = {'qpage': lambda u, n: setq(u, 'page', n), 'qp': lambda u, n: setq(u, 'p', n), 'qfrom': lambda u, n: setq(u, 'from', n),
         'path': lambda u, n: addpath(u, f'{n}/'), 'wp': lambda u, n: addpath(u, f'page/{n}/'), 'qpg': lambda u, n: setq(u, 'pg', n)}
SITES = json.load(open(sys.argv[1]))
def items(u):
    try: return [i['href'] for i in S.judge(u).get('items', [])]
    except Exception: return []
def one(kv):
    name, u1 = kv
    a = set(items(u1))
    if len(a) < 5: return name, None, len(a), 0
    best = None
    for k, f in RULES.items():
        b = items(f(u1, 2)); new = len(set(b) - a)
        if new >= 5 and (not best or new > best[1]): best = (k, new)
        if best and best[1] >= len(a) * 0.8: break
    return name, best and best[0], len(a), best and best[1]
with ThreadPoolExecutor(8) as ex:
    res = list(ex.map(one, SITES.items()))
for r in res: print(f'{r[0]:22s} 규칙={r[1]}  1쪽 {r[2]} · 2쪽 새 영상 {r[3]}')
json.dump({r[0]: r[1] for r in res if r[1]}, open('pagerules.json', 'w'), ensure_ascii=False)
