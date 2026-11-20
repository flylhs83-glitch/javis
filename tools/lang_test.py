import sys, json, re; import importlib.util, os; _sp = importlib.util.spec_from_file_location('S', os.path.join(os.path.dirname(__file__), '..', 'server.py')); S = importlib.util.module_from_spec(_sp); _sp.loader.exec_module(S)
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import quote
TERMS = ['massage', 'creampie', 'wife', 'blowjob']
LOC = {'ko': ['마사지', '질내사정', '유부녀', '펠라'], 'ja': ['マッサージ', '中出し', '人妻', 'フェラ'], 'zh': ['按摩', '内射', '人妻', '口交'],
 'th': ['นวด', 'แตกใน', 'เมีย', 'อมควย'], 'vi': ['mát xa', 'xuất tinh trong', 'vợ', 'bú cu'], 'pt': ['massagem', 'gozada dentro', 'esposa', 'boquete'],
 'es': ['masaje', 'corrida dentro', 'esposa', 'mamada'], 'cs': ['masáž', 'výstřik dovnitř', 'manželka', 'kouření'], 'ru': ['массаж', 'кончил внутрь', 'жена', 'минет'],
 'uk': ['масаж', 'кінчив всередину', 'дружина', 'мінет']}
CC = {  # 나라: (영어 나라말, 현지 나라말, 현지어, 그 나라 작품 판별)
 'kr': ('korean', '한국', 'ko', r'korean|korea|한국|[가-힣]|\bkbj\b'),
 'jp': ('japanese', '日本', 'ja', r'[぀-ヿ]|japan|\bjav\b'),
 'cn': ('chinese', '国产', 'zh', r'国产|國產|麻豆|chinese|china|taiwan|台湾|台灣|hong ?kong|香港|[一-鿿](?!.*[぀-ヿ])'),
 'th': ('thai', 'ไทย', 'th', r'[฀-๿]|\bthai'),
 'vi': ('vietnamese', 'việt nam', 'vi', r'[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]|vietnam|\bviet\b'),
 'br': ('brazilian', 'brasileira', 'pt', r'bra[sz]il|brasileir|[ãõ]|gostos|safad|caseir|corno|putinha'),
 'co': ('colombian', 'colombiana', 'es', r'colombi|paisa|culioner|caleñ|medell'),
 'mx': ('mexican', 'mexicana', 'es', r'mexic|chilang|culona|casera|pendej'),
 'cz': ('czech', 'česká', 'cs', r'czech|česk|prague|praha|[ěščřžýůň]'),
 'ru': ('russian', 'русская', 'ru', r'russian|russia|[а-яё]{3}'),
 'ua': ('ukrainian', 'українка', 'uk', r'ukrain|україн|kyiv|kiev|[іїєґ]')}
SITES = {'XVideos': 'https://www.xvideos.com/?k={q}', 'XNXX': 'https://www.xnxx.com/search/{q}', 'Eporner': 'https://www.eporner.com/search/{q}/',
         'Pornhub': 'https://www.pornhub.com/video/search?search={q}', 'XHamster': 'https://xhamster.com/search/{q}'}
jobs = []
for cc, (en_c, loc_c, lg, rx) in CC.items():
    for i, t in enumerate(TERMS):
        l = LOC[lg][i]
        for site, tpl in SITES.items():
            for var, q in (('영어+나라', f'{en_c} {t}'), ('현지어만', l), ('현지어+나라', f'{l} {loc_c}'), ('영어나라+현지어', f'{en_c} {l}')):
                jobs.append((cc, t, site, var, tpl.replace('{q}', quote(q, safe='')), rx))
def run(j):
    cc, t, site, var, url, rx = j
    try:
        r = S.judge(url, '*'); its = r.get('items', [])
    except Exception as e:
        return dict(cc=cc, t=t, site=site, var=var, st='ERR', n=0, hit=0)
    hit = sum(1 for it in its if re.search(rx, it.get('title', ''), re.I))
    return dict(cc=cc, t=t, site=site, var=var, st=r['st'], n=len(its), hit=hit)
with ThreadPoolExecutor(12) as ex:
    res = list(ex.map(run, jobs))
json.dump(res, open('lang.json', 'w'), ensure_ascii=False)
print('done', len(res))
