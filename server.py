#!/usr/bin/env python3
"""자비스 서버 — 도구 화면을 열고, 사이트 검색 결과가 있는지 대신 확인해 줌.

- 127.0.0.1(이 폰 자신)에서만 열림 → 같은 와이파이의 다른 기기는 접속 불가
- /check?u=<검색 주소> : 그 검색 페이지를 받아서 결과 있음/없음/확인불가를 JSON으로 돌려줌
- 도구(index.html)에 적힌 사이트 주소로만 요청함 (아무 주소나 대신 받아주는 프록시가 되지 않게)
"""
import concurrent.futures, datetime, gzip, html as H, json, os, re, sys, time, zlib
from html.parser import HTMLParser
import urllib.parse, urllib.request, urllib.error
from urllib.parse import urljoin, urlsplit
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

SERVER_VERSION = '12.4'
CHECKS_PAR = 32   # 12.1: /checks 한 번에 같이 확인하는 수 (실측 16 → 95% 6초 · 32 → 3~4초)
ROOT = os.path.dirname(os.path.abspath(__file__))
SHARED = os.path.expanduser('~/storage/shared')
PORT = int(os.environ.get('JARVIS_PORT', '8765'))
TEST = os.environ.get('JARVIS_TEST') == '1'   # 개발용: http://127.0.0.1 사이트도 허용

UA = ('Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 '
      '(KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36')

NO_RESULT = re.compile(
    r'no (?:videos?|results?|matches|movies|clips|posts|stories|galleries) (?:were )?found'
    r'|(?<!\d)0 (?:results|matches)\b|(?<!\d)0 videos? (?:found|for|match)|found 0 videos|nothing (?:was )?found|did not match any'
    r'|no video match|\(no results?\)|no results for|sorry,? (?:we )?(?:could ?n.t|did ?n.t) find|we couldn.t find'
    r'|there (?:are|were) no (?:videos|results)|your search .{0,40}? returned no'
    r'|검색\s*결과가\s*없|결과가\s*없습니다|見つかりませんでした|該当する.{0,20}?ありません'
    r'|一致する.{0,20}?ありません|検索結果はありません|(?<!\d)0件')   # 8.7: 소문자로 바꾼 글에 씀 (re.I보다 2배 빠름)
# VPN 출구 국가에서 막힌 화면 (Pornhub 계열 등: 지역 법 때문에 접속 차단 · 연령 인증 강제)
GEO_BLOCK = re.compile(r'(?:has been|is) disabled in your (?:state|country|region)|not available in your (?:country|region|state|area)'
                       r'|access to (?:this site|pornhub|our site) (?:has been|is) (?:disabled|restricted|blocked)'
                       r'|restricted in your (?:state|country)|unavailable in your (?:country|region)|warning\.or\.kr', re.I)
BLOCKED = re.compile(r'<title>\s*(?:just a moment|attention required|access denied|ddos-guard)'
                     r'|cf-chl-|enable javascript and cookies to continue', re.I)
# 영상·글 상세 페이지로 보이는 링크
ITEM = re.compile(
    r'href=["\']([^"\'#]*(?:/video[s]?[/\.-]|view_video|/watch[/?]|/v/\w|/embed/|/movies?/'
    r'|/clips?/|/gallery/|/s/\w|/comments/|/story/|/novel/|/viewer/|/[a-z]{2,6}-\d{2,6}\b)[^"\']*)["\']',
    re.I)

# ── 홈 화면 앱 설치용 (manifest + 아이콘) ──
# ── 🖼 결과 미리보기: 검색 결과 페이지에서 영상 카드(썸네일·제목·길이) 뽑기 ──
# 사이트마다 화면 구조가 달라서 '링크 안에 썸네일 이미지가 있는 영상 주소'를 공통 규칙으로 찾음
DUR = re.compile(r'\b(?:\d{1,2}:)?\d{1,2}:\d{2}\b')
VIDEO_HREF = re.compile(
    r'/video[s]?[/\.-]|view_video|/watch[/?]|/v/\w|/movies?/|/clips?/|/hdporn/|/porn-video/|/post/|/out/\?l=|/bjvideos/\d+'
    r'|/[a-z]{2,6}-\d{2,6}\b|/\d{6}[-_]\d{2,3}|/[a-z]\d{4}(?:[-/?]|$)|/\d{5,}(?:/|$)|-\d{5,}(?:/|\.html|$)|/[a-z0-9]{6,}/?$|/s/\w|/story/|/novel/\d', re.I)
SKIP_HREF = re.compile(
    r'/(?:categor|tags?/|pornstar|model|channel|users?/|members?/|profile|login|signup|register|premium'
    r'|upload|search|playlist|gallery|photo|album|live|cams?/|dmca|terms|privacy|faq|contact|lang|cat/|c/|genres?/|makers?/|actress|series/|labels?/|directors?/|information/|porno/)', re.I)   # 3.0: porno/ = Yaeby 분류 페이지
THUMB_ATTRS = ('data-rd-src', 'data-src', 'data-thumb_url', 'data-thumb', 'data-original', 'data-mediumthumb', 'data-poster',
               'data-lazy-src', 'data-preview', 'poster', 'data-srcset', 'srcset', 'src')
# 3.0: 썸네일 전용 이름표 — 주소에 .jpg 같은 확장자가 없어도 썸네일로 인정 (YouPorn·RedTube 계열은 확장자 없는 주소)
THUMB_SURE = ('data-thumb_url', 'data-thumb', 'data-mediumthumb', 'data-poster', 'poster', 'data-srcset', 'srcset')


_THUMB_URL = re.compile(r'(?:https?:)?//|/')
_THUMB_LOOK = re.compile(r'\.(?:jpe?g|webp|png|gif)|thumb|/t/|img', re.I)
_THUMB_SET = frozenset(THUMB_ATTRS)


_SRCSET_NEXT = re.compile(r',(?=https?:|//|/)')   # 띄어쓰기 없이 붙은 다음 주소


def thumb_of(a, keys=THUMB_ATTRS):
    if _THUMB_SET.isdisjoint(a):   # 5.5: 썸네일 이름표가 하나도 없는 칸은 바로 넘김 (폰에서 페이지 읽기가 빨라짐)
        return ''
    for k in keys:
        v = (a.get(k) or '').strip()
        if not v or v.startswith('data:'):
            continue
        v = v.split()[0].rstrip(',')          # srcset: '주소 1x, 주소 2x' → 첫 주소 (7.5: 주소 안의 쉼표는 살림 — XHamster s(w:526,h:298))
        v = _SRCSET_NEXT.split(v, 1)[0]
        if k in THUMB_SURE and _THUMB_URL.match(v) or _THUMB_LOOK.search(v):
            return v
    return ''


# 3.9: 움직이는 미리보기 (사이트가 주는 짧은 mp4) — XVideos data-pvv · XHamster data-previewvideo · Pornhub data-mediabook 등
PV_KEYS = ('data-previewvideo-fallback', 'data-pvv', 'data-webm', 'data-mediabook', 'data-previewvideo', 'data-preview', 'data-trailer', 'data-video-preview', 'data-preview-url',
           'data-clip', 'data-front-video-preview-src', 'data-trailer_url', 'data-preview-custom', 'vthumb')   # 6.5: YouJizz data-clip · 9.8: Noodlemagazine data-trailer_url · 9.9: PornHat data-preview-custom · Xozilla vthumb


_PV_SET = frozenset(PV_KEYS)
_EPO_PV = re.compile(r'^(https://static-[a-z-]+\.eporner\.com/thumbs/[^?#]*/(\d+))/[^/]+\.jpg', re.I)


_VID_MP4 = re.compile(r'\.(?:mp4|webm)(?:\?|$)', re.I)


def pv_of(a, tag=''):
    # 7.0: 카드 안 <video>·<source>에 바로 들어 있는 짧은 영상 (nJAV preview.mp4 · TwistedAsian trailer.mp4 · AsianSexDiary _preview.mp4)
    #      주소가 .mp4로 끝나는 것만 (LuxureTV·PornDroids의 '…mp4-6.jpg' 표지 그림은 아님)
    if tag in ('video', 'source'):
        for k in ('data-src', 'data-video-url', 'src'):
            v = (a.get(k) or '').strip()
            if v and _VID_MP4.search(v) and not v.startswith('blob:'):
                return v
    if _PV_SET.isdisjoint(a):   # 5.5: 대부분의 칸엔 미리보기 이름표가 없음 → 바로 넘김
        return ''
    for k in PV_KEYS:
        v = (a.get(k) or '').strip()
        if '.mp4' in v and '.av1.' not in v:
            return v
    return ''


_BG_RE = re.compile(r'background-image\s*:\s*url\([\'"]?([^\'")]+)', re.I)
_BG_IMG = re.compile(r'\.(?:jpe?g|webp|png)', re.I)


_HL_TAGS = ('span', 'b', 'strong', 'em', 'mark')
_HL_CLS = re.compile(r'marker|highlight|\bhl\b|\bmatch', re.I)


class P(HTMLParser):
    def __init__(self, base):
        super().__init__(convert_charrefs=True)
        self.base = base
        self.items = {}          # href -> dict
        self.order = []
        self.stack = []          # open <a> hrefs
        self.bg = ''             # 2.9: 바로 앞 칸의 background-image (썸네일이 링크 밖 배경으로 깔린 사이트용)
        self.lab = ''            # 3.0: 바로 앞 칸(article 등)의 aria-label · data-title (제목이 링크 밖에 있는 사이트용)
        self.pvp = ''            # 3.9: 링크 앞 칸에 붙은 움직이는 미리보기

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        st = a.get('style')
        m = st and 'url(' in st.lower() and _BG_RE.search(st)
        if m and _BG_IMG.search(m.group(1)):
            self.bg = urljoin(self.base, m.group(1))
        if tag != 'a' and (a.get('aria-label') or a.get('data-title')) and tag in ('article', 'div', 'li', 'section'):
            self.lab = a.get('data-title') or a.get('aria-label')
        pv = pv_of(a, tag)
        if pv and tag != 'a':
            if self.stack and self.stack[-1]:
                it0 = self.get(self.stack[-1])
                it0['pv'] = it0['pv'] or urljoin(self.base, pv)
            else:
                self.pvp = urljoin(self.base, pv)
        if tag == 'a':
            href = a.get('href') or ''
            full = urljoin(self.base, href) if href and not href.startswith(('javascript', '#', 'mailto')) else ''
            self.stack.append(full)
            bg, self.bg = self.bg, ''
            lab, self.lab = self.lab, ''
            if full:
                it = self.get(full)
                if bg and not it['bg']:
                    it['bg'] = bg
                if not it['pv'] and (pv or self.pvp):
                    it['pv'] = urljoin(self.base, pv) if pv else self.pvp
                self.pvp = ''
                if not it['thumb']:                      # 3.0: 링크 자체에 붙은 썸네일 (data-poster 등)
                    v = thumb_of(a, THUMB_SURE)
                    if v:
                        it['thumb'] = urljoin(self.base, v)
                t = a.get('title') or a.get('aria-label') or (lab if len(lab) > 8 else '')
                if t and len(t) > len(it['title']):
                    it['title'] = t
        elif tag in ('img', 'video', 'source') and self.stack and self.stack[-1]:
            it = self.get(self.stack[-1])
            if not it['thumb']:
                v = thumb_of(a)
                if v:
                    it['thumb'] = urljoin(self.base, v)
            alt = a.get('alt') or a.get('title') or ''
            icon = (a.get('src') or '').lower().split('?')[0].endswith('.svg') or any(str(a.get(k) or '').isdigit() and int(a[k]) <= 40 for k in ('width', 'height'))
            if alt and not icon and len(alt) > len(it['title']):   # 7.3: HD·담기 같은 작은 아이콘 그림 설명은 제목 아님 (PornOne)
                it['title'] = alt
        elif self.stack and self.stack[-1] and tag in _HL_TAGS and _HL_CLS.search(a.get('class') or ''):
            self.items[self.stack[-1]]['hl'] = True   # 10.0: 검색어 강조 칸 (VivaTube <span class='marker'>) — 짧은 조각도 제목에 이어 붙임
        elif self.stack and self.stack[-1]:
            for k in ('data-duration', 'data-time'):
                if a.get(k) and not self.items[self.stack[-1]]['dur']:
                    self.items[self.stack[-1]]['dur'] = a[k]

    def handle_endtag(self, tag):
        if tag == 'a' and self.stack:
            top = self.stack.pop()
            it = self.items.get(top)
            if it and it.get('pend'):   # 10.0: 강조 칸이 있던 링크면 끝에 남은 짧은 말도 붙임
                if it.get('hl') and it['text']:
                    it['text'] = (it['text'] + ' ' + ' '.join(it['pend']))[:200]
                it['pend'] = []

    def handle_data(self, data):
        if not self.stack or not self.stack[-1]:
            return
        it = self.items[self.stack[-1]]
        d = data.strip()
        if not d:
            return
        m = DUR.fullmatch(d) or (len(d) < 12 and DUR.search(d))
        if m and not it['dur']:
            it['dur'] = m.group(0)
        elif len(d) > 8 and not DUR.fullmatch(d):
            pend = it.get('pend') or []
            it['text'] = (it['text'] + ' ' + ' '.join((pend if it.get('hl') else []) + [d])).strip()[:200]
            it['pend'] = []
        elif not m:
            it.setdefault('pend', []).append(d)   # 10.0: 짧은 조각은 잠깐 모아 둠 (강조 칸이 있는 링크에서만 씀)

    def get(self, href):
        if href not in self.items:
            self.items[href] = {'href': href, 'title': '', 'thumb': '', 'dur': '', 'text': '', 'bg': '', 'pv': ''}
            self.order.append(href)
        return self.items[href]


JSON_SEG = re.compile(r'"pageURL"\s*:\s*"([^"]+)"')


def json_items(html_text, base):
    # 3.0: 화면을 자바스크립트로 그리면서 영상 목록을 페이지 안 JSON에 넣어 두는 사이트 (XHamster 등)
    out = []
    for m in JSON_SEG.finditer(html_text):
        a, b = max(0, m.start() - 1500), m.end() + 1500
        seg = html_text[a:b]
        # 같은 영상 묶음 안에서만 찾음: pageURL 앞쪽은 가장 가까운 '"id":' 부터
        k = seg.rfind('{"id"', 0, m.start() - a)
        seg = seg[k if k >= 0 else 0:]
        get = lambda key: (re.search(r'"%s"\s*:\s*"((?:[^"\\]|\\.)*)"' % key, seg) or [None, ''])[1]
        try:
            dec = lambda v: json.loads('"' + v + '"') if v else ''
            href, thumb, title = dec(m.group(1)), dec(get('thumbURL') or get('imageURL')), dec(get('title'))
        except Exception:
            continue
        dm = re.search(r'"duration"\s*:\s*(\d+)', seg)
        if href and thumb and len(title) >= 4:
            s_ = int(dm.group(1)) if dm else 0
            o = {'href': urljoin(base, href), 'title': H.unescape(title)[:140], 'thumb': urljoin(base, thumb),
                 'dur': (f'{s_ // 3600}:{s_ % 3600 // 60:02d}:{s_ % 60:02d}' if s_ >= 3600 else f'{s_ // 60}:{s_ % 60:02d}') if s_ else ''}
            try:
                pv = next((dec(v) for v in (get('trailerFallbackUrl'), get('trailerURL'), get('previewFallbackUrl')) if v and '.mp4' in v and '.av1.' not in v), '')
            except Exception:
                pv = ''
            if pv:
                o['pv'] = urljoin(base, pv)
            out.append(o)
    return out


_BARE_CODE = re.compile(r'[A-Za-z]{2,6}-?\d{2,5}(?:-[A-Za-z-]+)?')


def extract(html_text, base, limit=24, loose=False, skip=()):
    p = P(base)
    try:
        p.feed(html_text)
    except Exception:
        pass
    host = urlsplit(base).hostname or ''
    root = '.'.join(host.split('.')[-2:])
    out = []
    for href in p.order:
        it = p.items[href]
        u = urlsplit(href)
        hn = (u.hostname or '').lower()
        if not (hn == root or hn.endswith('.' + root)):
            continue
        path = u.path + ('?' + u.query if u.query else '')
        if SKIP_HREF.search(u.path) or href in skip:
            continue
        # 3.0 예비 규칙(loose): 링크 모양은 안 따짐. 대신 나중에 재생 길이가 있는 것만 남김 (preview_items)
        if loose:
            if u.path.strip('/') in ('', urlsplit(base).path.strip('/')):   # 첫 화면·검색 화면 자기 자신은 빼고
                continue
        elif not VIDEO_HREF.search(path):
            continue
        if not it['thumb']:
            it['thumb'] = it['bg']   # 2.9: 링크 안에 이미지가 없으면 바로 앞 배경 이미지
        if not it['thumb']:
            continue
        title = H.unescape(it['title'] or it['text']).strip()
        tx = H.unescape(it['text']).strip()
        if _BARE_CODE.fullmatch(title) and len(tx) > 12:   # 7.4: 제목이 품번뿐이면 링크 안의 설명 글을 붙임 (Javmost)
            title = tx if title.split('-')[0].lower() in tx.lower()[:20] else title + ' ' + tx
        title = re.sub(r'\s+', ' ', title)[:140]
        if len(title) < 4:
            continue
        d = it['dur']
        if d and d.isdigit():
            s = int(d); d = f'{s // 60}:{s % 60:02d}'
        https = lambda x: 'https://' + x[7:] if x.startswith('http://') else x   # 섞인 http 링크도 https로
        o = {'href': https(href), 'title': title, 'thumb': https(it['thumb']), 'dur': d}
        if it['pv']:
            o['pv'] = https(it['pv'])
        else:   # 6.5: Eporner는 썸네일 폴더에 '<번호>-preview.mp4'가 있음 (사이트가 마우스 올릴 때 쓰는 주소)
            m = _EPO_PV.search(o['thumb'])
            if m:
                o['pv'] = m.group(1).replace('static-key-cdn', 'static-ca-cdn') + '/' + m.group(2) + '-preview.mp4'
        out.append(o)
        if len(out) >= limit:
            break
    return out

# 길이 표시가 링크 밖(카드 아래쪽)에 있는 사이트용: 영상 링크가 처음 나온 위치부터 다음 영상 링크 전까지에서 길이를 찾음
# 3.2: '30m 32s'(HQPorner) · '&nbsp;21:42'(YouJizz) · '8분'(XGroovy 한국어 화면) · 分/時間/秒 도 읽음
_SP = r'(?:\s|&nbsp;|&#160;)*'
DUR_TXT = re.compile(r'>' + _SP + r'(?:((?:\d{1,2}:)?\d{1,2}:\d{2})'
                     r'|(?:(\d{1,2})\s*(?:h|hrs?|hours?|시간|時間|小时)\s*)?(\d{1,3})\s*(?:m|mins?|minutes?|분|分钟|分)(?:\s*(\d{1,2})\s*(?:s|secs?|초|秒))?'
                     r'|(\d{1,2})\s*(?:secs?|초|秒))' + _SP + r'<', re.I)


def fill_durations(html_text, items):
    pos = []
    for it in items:
        u = urlsplit(it['href'])
        keys = [u.path + ('?' + u.query if u.query else '')]
        keys += [keys[0].replace('&', '&amp;'), u.path] if u.query else []
        i = -1
        for k in keys:
            if len(k) > 6:
                i = html_text.find(k)
                if i >= 0:
                    break
        pos.append(i)
    order = sorted((p, n) for n, p in enumerate(pos) if p >= 0)
    for j, (p, n) in enumerate(order):
        if items[n]['dur']:
            continue
        end = order[j + 1][0] if j + 1 < len(order) else p + 4000
        m = DUR_TXT.search(html_text, p, min(end, p + 6000))
        if not m:
            continue
        if m.group(1):
            items[n]['dur'] = m.group(1)
        elif m.group(3):
            h, mi, sec = int(m.group(2) or 0), int(m.group(3)), int(m.group(4) or 0)
            h, mi = h + mi // 60, mi % 60
            items[n]['dur'] = f'{h}:{mi:02d}:{sec:02d}' if h else f'{mi}:{sec:02d}'
        else:
            items[n]['dur'] = f'0:{int(m.group(5)):02d}'


# 미리보기에 보여주지 않을 제목 — 영상 자체가 범죄일 수 있는 것만
# 2.7 (사용자와 합의): 몰카·동물은 언어마다 대표 용어 1개 · 미성년은 나이·학년을 콕 집는 말 그대로
HIDE_TITLE = re.compile(
    # 미성년 (영어·일본어·중국어·태국어·베트남어)
    r'\b(?:underage|preteens?|child|children|kids?|loli|lolita|jailbait)\b'
    r'|(?<!ゴス)ロリ|児童|未成年|幼女|萝莉|蘿莉|初中(?!出)|國中|高中生|小学|小學'
    r'|มัธยม|ม\.ต้น|ม\.ปลาย|ประถม|เด็กนักเรียน|นักเรียนหญิง'
    r'|học sinh|cấp 2|cấp 3|trẻ em|ấu dâm'
    # 몰카: 언어마다 1개
    r'|\bhidden ?cams?\b|盗撮|偷拍|แอบถ่าย|quay lén'
    # 2.8 라틴·동유럽 말 (언어마다 1개씩만): 미성년 · 몰카
    r'|menor de (?:idade|edad)|несовершеннолетн|neplnolet|неповнолітн'
    r'|c[aâá]mera escondida|c[aá]mara oculta|скрытая камера|skrytá kamera|прихована камера'
    # 동물: 언어마다 1개
    r'|\bbestiality\b|獣姦|兽交', re.I)
LIMIT = int(os.environ.get('JARVIS_LIMIT', '60'))   # 3.0: 사이트마다 미리보기 카드 최대 수 (예전 24)
_thumbs = {}   # 미리보기로 내보낸 썸네일 주소 → 원래 사이트 (이 목록에 있는 것만 /img 로 대신 받아줌)


_last_hidden = {}   # 검색 주소 → 제목 필터로 숨긴 카드 수 (화면에 'n개 숨김'으로 보여줌)


def durs(d):
    n = 0
    for x in d.split(':'):
        n = n * 60 + int(x)
    return n


def preview_items(html_text, base):
    out, hidden = [], 0
    items = extract(html_text, base, LIMIT)
    if len(items) < LIMIT:   # 3.0: 페이지 안 JSON에 영상 목록이 더 있으면 보탬
        have = {it['href'] for it in items}
        root = '.'.join((urlsplit(base).hostname or '').split('.')[-2:])
        for it in json_items(html_text, base):
            hn = urlsplit(it['href']).hostname or ''
            if it['href'] not in have and (hn == root or hn.endswith('.' + root)) and not SKIP_HREF.search(urlsplit(it['href']).path):
                have.add(it['href']); items.append(it)
        items = items[:LIMIT]
    try:
        fill_durations(html_text, items)
    except Exception:
        pass
    # 3.0: 링크 모양 규칙으로 3개도 못 찾은 사이트 → 썸네일 + 제목 + 재생 길이가 같이 있는 링크를 영상으로 봄
    if len(items) < 3:
        try:
            extra = extract(html_text, base, 60, loose=True, skip={it['href'] for it in items})
            fill_durations(html_text, extra)
            have = {it['href'] for it in items}
            items += [it for it in extra if it['href'] not in have and it['dur'] and DUR.fullmatch(it['dur'])
                      and durs(it['dur']) >= 10][:LIMIT - len(items)]
        except Exception:
            pass
    return screen(items, base)


# 5.6: 🔎 숨김 이유 — 걸린 말이 어느 종류인지만 셈 (제목·링크는 화면에 안 보냄 · 거르는 말 목록은 그대로)
_HID_CAM = re.compile(r'hidden ?cams?|盗撮|偷拍|แอบถ่าย|quay lén|c[aâá]mera escondida|c[aá]mara oculta|скрытая камера|skrytá kamera|прихована камера', re.I)
_HID_ANIMAL = re.compile(r'bestiality|獣姦|兽交', re.I)
_last_hidkind = {}   # 검색 주소 → {'minor': n, 'cam': n, 'animal': n, 'force': n}


def hid_kind(m):
    w = m.group(0)
    return 'cam' if _HID_CAM.search(w) else 'animal' if _HID_ANIMAL.search(w) else 'minor'


# 7.3: 사이트가 제목 앞뒤에 붙이는 군더더기 (그림 설명 · 올린 사람 표시)
_TITLE_JUNK = re.compile(r'^(?:Thumbnail for|Anteprima del video:|Preview (?:of|for)|Watch)\s+|\s+-\s+Owner LuxureTV$', re.I)


# 8.5: 사용자 업로드 익스트림 3곳 — 이 사이트들 미리보기에만 몰카(voyeur) 한 단어 (8.6: 사용자 결정으로 sleep 뺌 · 다른 사이트는 그대로)
# 10.3: 사이트마다 따로 거르는 말 (사이트별로 딱 1개 · 사용자 규칙) — (사이트 주소, 거르는 말, 숨김 이유 종류)
SITE_HIDE = [
    (re.compile(r'(?:^|\.)(?:perverttube\.com|heavy-r\.com|efukt\.com)$'), re.compile(r'voyeur', re.I), 'cam'),
    (re.compile(r'(?:^|\.)pornid\.xxx$'), re.compile(r'\b[jz]abardasti\b', re.I), 'force'),   # 10.2→10.3: PornID에만 · 힌디어 '강제로' (철자 2가지)
    # 10.4: ukdevilz·avjb에만 — 사용자 결정으로 이 두 사이트는 거르는 말 2개씩
    (re.compile(r'(?:^|\.)ukdevilz\.com$'), re.compile(r'school', re.I), 'minor'),
    (re.compile(r'(?:^|\.)ukdevilz\.com$'), re.compile(r'daughter', re.I), 'minor'),
    (re.compile(r'(?:^|\.)avjb\.com$'), re.compile(r'学生|學生'), 'minor'),   # 간체·번체 같은 말
    (re.compile(r'(?:^|\.)avjb\.com$'), re.compile(r'强|強'), 'force'),
    (re.compile(r'(?:^|\.)tokyomotion\.net$'), re.compile(r'ヒロイモノ|拾い'), 'cam'),   # 10.7: TokyoMotion에만 1개 · '拾い物'(남의 폰에서 빼낸 영상) — 가타카나·한자 같은 말
]


_TM_PAGE = re.compile(r'https://(?:www\.)?tokyomotion\.net/video/\d+/')
# 11.0: 목록에 미리보기가 없는 곳 → 서버가 영상 페이지에서 파일을 찾아 줌 (/vproxy?tp=) — TokyoMotion · Serviporno · Porn300 · JavBangers
_TP_PAGE = re.compile(r'https://(?:(?:www\.)?tokyomotion\.net/video/\d+/|www\.(?:serviporno|porn300)\.com/video/[^/?#]+/|www\.javbangers\.com/video/\d+/)')
_P91_PAGE = re.compile(r'https://(?:www\.)?91porny\.com/video/view/[0-9a-f]+$')


def screen(items, base):
    # 거르는 말(HIDE_TITLE) 적용 + 썸네일 대신 받기 목록에 올림 — 모든 미리보기가 여기를 거침
    out, hidden, kinds = [], 0, {}
    host = (urlsplit(base).hostname or '').lower() if '://' in base else ''
    site_hide = [(w, k) for h, w, k in SITE_HIDE if host and h.search(host)]
    for it in items:
        t = _TITLE_JUNK.sub('', it['title']).strip()
        if len(t) >= 4:
            it['title'] = t
        if host.endswith('javbangers.com') and ' ' not in it['title'] and '+' in it['title']:   # 11.0: JavBangers 일부 제목이 검색 주소처럼 + 로 이어져 있음
            it['title'] = it['title'].replace('+', ' ')
        m = HIDE_TITLE.search(it['title'])
        if m:
            hidden += 1
            k = hid_kind(m); kinds[k] = kinds.get(k, 0) + 1
            continue
        sk = next((k for w, k in site_hide if w.search(it['title'])), None)
        if sk:
            hidden += 1; kinds[sk] = kinds.get(sk, 0) + 1
            continue
        m_pl = host.endswith('pornolandia.xxx') and not it.get('pv') and re.match(r'https://(?:www\.)?pornolandia\.xxx/video/(\d+)/', it.get('href') or '')
        if m_pl:   # 10.9: Pornolandia — 목록에 미리보기가 없지만 영상 파일 주소가 번호로 정해져 있음 (실측 36/36 · Referer 없이 열림)
            it['pv'] = f'https://videos.pornolandia.xxx/media/videos/flv/{m_pl.group(1)}.mp4'
        if host.endswith('91porny.com') and not it.get('pv') and _P91_PAGE.match(it.get('href') or ''):   # 10.8: 91porny도 목록에 미리보기가 없음 → 화면이 /src로 HLS 주소를 받아 틀음
            it['pv'] = it['href'] + '#pv'
        if not it.get('pv') and _TP_PAGE.match(it.get('href') or ''):   # 10.7(TokyoMotion) · 11.0(Serviporno·Porn300·JavBangers): 목록에 미리보기가 없음 → 서버가 영상 페이지에서 찾아 줌 (/vproxy?tp=)
            it['pv'] = it['href'] + '#pv'
        _thumbs[it['thumb']] = base
        out.append(it)
    if len(_thumbs) > 30000:
        _thumbs.clear()
    _last_hidden[base] = hidden
    _last_hidkind[base] = kinds
    if len(_last_hidden) > 2000:
        _last_hidden.clear(); _last_hidkind.clear()
    return out[:LIMIT]


MANIFEST = json.dumps({
    'name': '자비스 검색', 'short_name': '자비스', 'start_url': '/', 'scope': '/',
    'display': 'standalone', 'background_color': '#111111', 'theme_color': '#111111',
    'icons': [{'src': '/icon-192.png', 'sizes': '192x192', 'type': 'image/png'},
              {'src': '/icon-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'any maskable'}],
}, ensure_ascii=False).encode()


def make_icon(n):
    # 라이브러리 없이 PNG 생성: 빨간 바탕 + 흰 돋보기
    import struct
    cx = cy = n * 0.44; r_out, r_in = n * 0.22, n * 0.15
    rows = []
    for y in range(n):
        row = bytearray([0])
        for x in range(n):
            d = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5
            # 손잡이: 원 오른쪽 아래 45도 방향 굵은 선
            t = ((x - cx) + (y - cy)) / 2 ** 0.5
            off = abs((x - cx) - (y - cy)) / 2 ** 0.5
            handle = r_out * 0.85 < t < n * 0.42 and off < n * 0.055
            white = (r_in < d < r_out) or handle
            row += bytes((255, 255, 255) if white else (224, 0, 0))
        rows.append(bytes(row))
    def chunk(t, d):
        return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', n, n, 8, 2, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(b''.join(rows), 9)) + chunk(b'IEND', b''))


STATIC = {'/manifest.webmanifest': ('application/manifest+json', MANIFEST)}
_icons = {}

# ── 자동 업데이트 ──
# 다운로드·문서 폴더에 새로 받은 파일이 있으면 알아서 바꿈 (서버 재시작·재부팅 필요 없음)
#   multi-search*.html  → 도구 화면 (index.html)
#   jarvis-server*.html → 이 서버 자신: 자동 교체하지 않고 '대기'만 함.
#                         화면의 [서버 업데이트] 버튼을 눌러야 적용 (악성 다운로드로 코드가 바뀌는 것 방지)
def newest(pattern):
    best = None
    for top in ('Download', 'Documents'):
        base = os.path.join(SHARED, top)
        for dirpath, dirs, files in os.walk(base):
            if dirpath[len(base):].count(os.sep) >= 3:
                dirs[:] = []
            for f in files:
                if re.fullmatch(pattern, f, re.I):
                    fp = os.path.join(dirpath, f)
                    try:
                        m = os.path.getmtime(fp)
                    except OSError:
                        continue
                    if not best or m > best[0]:
                        best = (m, fp)
    return best


def copy_if_newer(src, dst):
    import shutil
    try:
        if os.path.getmtime(dst) >= src[0]:
            return False
    except OSError:
        pass
    shutil.copyfile(src[1], dst + '.tmp')
    os.utime(dst + '.tmp', (src[0], src[0]))
    os.replace(dst + '.tmp', dst)
    return True


_sync = {'at': 0}
_pending = {'path': None, 'mtime': 0, 'version': None}


def sync_files():
    if time.time() - _sync['at'] < 2:
        return
    _sync['at'] = time.time()
    try:
        html = newest(r'multi-search.*\.html')
        if html:
            copy_if_newer(html, os.path.join(ROOT, 'index.html'))
        srv = newest(r'jarvis-server.*\.html')
        me = os.path.abspath(__file__)
        _pending.update(path=None, version=None)
        if srv and srv[0] > os.path.getmtime(me):
            code = open(srv[1], encoding='utf-8').read()
            compile(code, 'server.py', 'exec')          # 깨진 파일이면 여기서 멈춤 (대기 목록에도 안 올림)
            m = re.search(r"SERVER_VERSION = '([0-9.]+)'", code)
            if m and m.group(1) != SERVER_VERSION:
                _pending.update(path=srv[1], mtime=srv[0], version=m.group(1))
    except Exception:
        pass


def apply_update():
    if not _pending['path']:
        return False
    me = os.path.abspath(__file__)
    if not copy_if_newer((_pending['mtime'], _pending['path']), me):
        return False
    import threading
    def restart():
        time.sleep(1)
        try:
            cache_save()   # 12.3: 업데이트로 다시 켜져도 방금 찾은 결과는 그대로
        except Exception:
            pass
        os.execv(sys.executable, [sys.executable, me])
    threading.Thread(target=restart, daemon=True).start()
    return True


_hosts = {'mtime': 0, 'set': set()}
# 3.3: 검색 결과 기억 — 꽉 차면(2000개) 오래 안 쓴 것부터 하나씩 지움 (전에는 한꺼번에 다 지워서 그 직후 검색이 처음부터 다시 받았음)
from collections import OrderedDict
import threading
_cache = OrderedDict()
_cache_lock = threading.Lock()
CACHE_MAX = 2000


def allowed_hosts():
    path = os.path.join(ROOT, 'index.html')
    try:
        m = os.path.getmtime(path)
    except OSError:
        return set()
    if m != _hosts['mtime']:
        txt = open(path, encoding='utf-8', errors='ignore').read()
        _hosts['set'] = {h.lower() for h in re.findall(r'https://([a-z0-9.-]+\.[a-z]{2,})', txt, re.I)}
        _hosts['mtime'] = m
    return _hosts['set']


def host_ok(url):
    u = urllib.parse.urlsplit(url)
    if u.scheme == 'http' and TEST and u.hostname == '127.0.0.1':
        return True
    if u.scheme != 'https' or not u.hostname:
        return False
    h = u.hostname.lower()
    if h.endswith('google.com'):
        return False
    hosts = allowed_hosts()
    if '.' not in h:
        return False
    # 3.0: 위쪽 주소(www.x.com → x.com)는 같은 사이트 이름일 때만 (예전엔 'com' 같은 끝부분만 와도 통과)
    if any(h == a or h.endswith('.' + a) or (a.endswith('.' + h) and stem(a) == stem(h)) for a in hosts):
        return True
    # 12.0: 폰 주소(m.x.com)는 www.x.com과 같은 사이트 (Nuvid·DrTuber 검색 결과가 m. 주소로 옴)
    if h.startswith('m.') and h.count('.') == 2 and ('www.' + h[2:] in hosts or h[2:] in hosts):
        return True
    st = stem(h)   # 바뀐 주소(missav123 → missav124, .ws → .ai)도 같은 사이트로 인정
    bare = h[4:] if h.startswith('www.') else h
    # 3.0: '이름.끝' 모양만 (xvideos.남의도메인.com 처럼 앞에 이름만 붙인 주소는 안 됨)
    return len(st) >= 5 and bare.count('.') == 1 and any(stem(a) == st for a in hosts)


def stem(h):
    h = h.lower()
    h = h[4:] if h.startswith('www.') else h
    return re.sub(r'\d+$', '', h.split('.')[0])


# ───────── 🔁 바뀐 주소 찾기 ─────────
# 일본 사이트는 주소를 자주 바꿈: 뒤 숫자 올리기(missav123→124), 도메인 끝 바꾸기(.ws→.ai→.live), 옛 주소가 새 주소로 넘겨주기.
# 후보를 만들어 실제로 열어 보고, 사이트 이름이 페이지에 있으면 '확인됨', Cloudflare에 막히면 '직접 확인 필요'.
FIND_TLDS = ('com', 'net', 'org', 'tv', 'ws', 'ai', 'live', 'cx', 'to', 'cc', 'me', 'xyz', 'la', 'so', 'sh',
             'top', 'vip', 'one', 'app', 'io', 'co', 'guru', 'info', 'pro', 'club', 'fun', 'site', 'online', 'red', 'li')
PARKED = re.compile(r'domain (?:is )?for sale|buy this domain|parked (?:free|domain)|this domain may be for sale|sedo|dan\.com|afternic|hugedomains', re.I)
CF = re.compile(r'just a moment|cf-chl|challenge-platform|attention required', re.I)
# 이름만 베낀 가짜 사이트에 흔한 말 (도박·준비 중·빈 화면)
FAKE = re.compile(r'coming soon|launching soon|under construction|loading\.\.\.|casino|slot|\bbet\b|jojobet|betting|akademi|haber|cá cược|nhà cái|ကာစီနို|စလော့|สล็อต|บาคาร่า|แทงบอล|คาสิโน|judi|togel|gacor|博彩|娱乐城', re.I)


def find_candidates(host):
    host = host.lower()
    www = 'www.' if host.startswith('www.') else ''
    bare = host[len(www):]
    label, _, tld = bare.partition('.')
    m = re.match(r'^(.*?)(\d+)$', label)
    out = []
    if m:   # 뒤 숫자 먼저: 올려 보기 + 하나 내려 보기 + 숫자 없는 이름
        base, n = m.group(1), int(m.group(2))
        for lb in [f'{base}{k}' for k in range(n + 1, n + 9)] + [f'{base}{n - 1}', base]:
            out += [f'{www}{lb}.{tld}', f'{www}{lb}.com']
    out += [f'{www}{label}.{t}' for t in FIND_TLDS]          # 도메인 끝 바꾸기
    if www:
        out.append(bare)
    seen = []
    for h in out:
        if h != host and h not in seen:
            seen.append(h)
    return seen[:60]


def probe_host(h, brand):
    req = urllib.request.Request('https://' + h + '/', headers={'User-Agent': UA, 'Accept': 'text/html'})
    try:   # 후보가 많아서 짧게 한 번만 (없는 주소는 바로 실패)
        try:
            r = urllib.request.urlopen(req, timeout=8); code = r.status
        except urllib.error.HTTPError as e:
            r, code = e, e.code
        raw = r.read(300000)
        if (r.headers.get('Content-Encoding') or '').lower() == 'gzip':
            raw = gzip.decompress(raw)
        html, final = raw.decode('utf-8', errors='ignore'), r.geturl()
    except Exception:
        return None
    fh = (urlsplit(final).hostname or '').lower()
    low = html[:200000].lower()
    if PARKED.search(low[:30000]):
        return None
    if code in (403, 503) and CF.search(low[:20000]):
        return {'host': fh or h, 'st': 'cf', 'title': ''}
    m = re.search(r'<title[^>]*>(.*?)</title>', html[:60000], re.S | re.I)
    title = H.unescape(re.sub(r'\s+', ' ', m.group(1))).strip()[:80] if m else ''
    # 제목에 사이트 이름이 있어야 하고, 가짜 사이트 티가 나면 뺌
    if code < 400 and brand.split('.')[0] in title.lower().replace(' ', '') and not FAKE.search(title):
        return {'host': fh or h, 'st': 'ok', 'title': title}
    return None


def find_mirror(url):
    from concurrent.futures import ThreadPoolExecutor
    host = (urlsplit(url).hostname or '').lower()
    brand = stem(host)
    if len(brand) < 4:                                  # jav.guru처럼 이름이 짧으면 도메인 통째로
        brand = host[4:] if host.startswith('www.') else host
    res = {'ok': [], 'cf': [], 'moved': '', 'alive': bool(probe_host(host, brand))}   # 지금 주소가 살아 있는지
    # ① 옛 주소가 새 주소로 넘겨주는지
    try:
        _, _, final = fetch(url)
        fh = (urlsplit(final).hostname or '').lower()
        if fh and fh != host and stem(fh) == stem(host):
            res['moved'] = 'https://' + fh
    except Exception:
        pass
    # ② 후보 주소들 동시에 열어 보기
    with ThreadPoolExecutor(16) as ex:
        for r in ex.map(lambda h: probe_host(h, brand), find_candidates(host)):
            if r and r['host'] != host and not any(x['url'] == 'https://' + r['host'] for x in res[r['st']]):
                res[r['st']].append({'url': 'https://' + r['host'], 'title': r['title']})
    return res


# 5.2: 🔧 검색 주소 고치기 — 사이트는 살아 있는데 검색이 안 될 때, 같은 주소에서 흔히 쓰는 검색 주소 모양을 시험
SEARCH_SHAPES = ['/search/{q}/', '/search/{q}', '/?s={q}', '/search?q={q}', '/search?query={q}', '/search?search={q}', '/search?k={q}',
                 '/?k={q}', '/videos/{q}', '/search/video/?s={q}', '/search/videos/{q}', '/tags/{q}/', '/en/search/{q}', '/search?keyword={q}', '/?search={q}', '/video/search?search={q}', '/ja/search/{q}']


def repair_search(base, word='sex'):
    from concurrent.futures import ThreadPoolExecutor
    sp = urlsplit(base)
    if sp.scheme != 'https' or not sp.hostname or not host_ok(base):
        return {'ok': []}
    root = f'https://{sp.hostname}'
    def one(shape):
        u = root + shape.replace('{q}', urllib.parse.quote(word))
        try:
            r = judge(u)
        except Exception:
            return None
        n = len(r.get('items') or [])
        if r.get('st') != 'yes' or n < 6:
            return None
        # 아무 말이나 넣어도 첫 화면을 보여주는 모양은 가짜 → 없는 말로 한 번 더: 결과가 없거나 거의 다르면 진짜 검색
        try:
            r2 = judge(root + shape.replace('{q}', 'qzxvkjwplm'))
        except Exception:
            return None
        a = {i['href'] for i in r.get('items') or []}; b = {i['href'] for i in r2.get('items') or []}
        if r2.get('st') == 'yes' and len(b) >= 6 and len(a & b) / max(1, len(b)) > 0.3:
            return None
        return (shape, n)
    with ThreadPoolExecutor(6) as ex:
        got = [x for x in ex.map(one, SEARCH_SHAPES) if x]
    got.sort(key=lambda x: -x[1])
    return {'ok': [{'search': '{base}' + sh, 'n': n} for sh, n in got[:3]]}


# ── 5.3: 📦 자동 백업 ──
# 화면이 하루 한 번 보낸 백업을 폰 '다운로드/jarvis-backup' 폴더에 날짜별로 저장 (최근 7일치) — 폰 저장소가 없으면 서버 옆 backups/
BACKUP_KEEP = 7
BACKUP_NAME = re.compile(r'^jarvis-backup-\d{8}\.json$')
BACKUP_MAX = 8_000_000


def backup_dir():
    d = os.path.join(SHARED, 'Download', 'jarvis-backup') if os.path.isdir(os.path.join(SHARED, 'Download')) else os.path.join(ROOT, 'backups')
    os.makedirs(d, exist_ok=True)
    return d


# 11.7: 🩺 진단 저장 — 폰에서 정상으로 받은 검색 화면을 '다운로드/jarvis-diag'에 파일로 (채팅에 첨부해서 고칠 때 씀 · 차단 우회 없음)
DIAG_KEEP = 20
DIAG_MAX = 1_500_000


def diag_dir():
    d = os.path.join(SHARED, 'Download', 'jarvis-diag') if os.path.isdir(os.path.join(SHARED, 'Download')) else os.path.join(ROOT, 'diag')
    os.makedirs(d, exist_ok=True)
    return d


def diag_save(url, site='', play=False):
    host = (urllib.parse.urlsplit(url).hostname or '').lower()
    err = ''
    try:
        code, html_, final = fetch(url)
    except Exception as e:
        code, html_, final, err = 0, '', '', str(e)[:200]
    try:
        r = {} if play else judge(url)
        res = {k: r.get(k) for k in ('st', 'why', 'code', 'n') if k in r}
        res['items'] = len(r.get('items') or [])
    except Exception as e:
        res = {'st': 'err', 'why': str(e)[:100]}
    if play:   # 11.8: 재생이 안 되는 영상 페이지 — 영상 파일 찾기 결과도 같이
        try:
            v = video_src(url)
            res = {'play': {k: (str(v.get(k))[:300] if k == 'src' else v.get(k)) for k in ('st', 'why', 'kind', 'src') if k in v}}
        except Exception as e:
            res = {'play': {'st': 'err', 'why': str(e)[:100]}}
    slim = re.sub(r'<style\b[^>]*>.*?</style>', '', html_ or '', flags=re.S | re.I)
    slim = re.sub(r'<svg\b[^>]*>.*?</svg>', '<svg/>', slim, flags=re.S | re.I)
    slim = re.sub(r'data:[a-z/+.-]+;base64,[A-Za-z0-9+/=]{200,}', 'data:,', slim)[:DIAG_MAX]
    tm = re.search(r'<title[^>]*>([^<]{0,120})', html_ or '', re.I)
    info = {'jarvis_diag': 1, 'server': SERVER_VERSION, 'site': site[:60], 'url': url, 'final': str(final or '')[:300], 'code': code,
            'len': len(html_ or ''), 'title': (tm.group(1).strip() if tm else ''), 'check': res, 'err': err, 't': time.strftime('%Y-%m-%d %H:%M:%S')}
    name = 'jarvis-diag-' + re.sub(r'[^a-z0-9.-]', '', host)[:50] + time.strftime('-%Y%m%d-%H%M%S') + '.html'
    d = diag_dir()
    with open(os.path.join(d, name), 'w', encoding='utf-8') as f:
        f.write('<!-- ' + json.dumps(info, ensure_ascii=False).replace('--', '- -') + ' -->\n' + slim)
    old = sorted((x for x in os.listdir(d) if x.startswith('jarvis-diag-')), reverse=True)
    for x in old[DIAG_KEEP:]:
        try:
            os.remove(os.path.join(d, x))
        except Exception:
            pass
    return {'ok': 1, 'name': name, 'dir': d, 'size': os.path.getsize(os.path.join(d, name)), 'sum': info}


def backup_list():
    d = backup_dir()
    out = []
    for f in sorted(os.listdir(d), reverse=True):
        if BACKUP_NAME.match(f):
            st = os.stat(os.path.join(d, f))
            out.append({'name': f, 'size': st.st_size, 't': int(st.st_mtime)})
    return {'dir': d, 'items': out}


def backup_save(raw):
    d = json.loads(raw.decode('utf-8'))
    if not isinstance(d, dict) or d.get('app') != 'multi-search':
        raise ValueError('형식이 다름')
    folder = backup_dir()
    name = time.strftime('jarvis-backup-%Y%m%d.json')
    tmp = os.path.join(folder, name + '.tmp')
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(d, f, ensure_ascii=False)
    os.replace(tmp, os.path.join(folder, name))
    for old in [x['name'] for x in backup_list()['items']][BACKUP_KEEP:]:
        try:
            os.remove(os.path.join(folder, old))
        except OSError:
            pass
    return {'ok': True, 'name': name, 'dir': folder}


def backup_get(name):
    if not BACKUP_NAME.match(name or ''):
        return None
    path = os.path.join(backup_dir(), name)
    return open(path, 'rb').read() if os.path.exists(path) else None


# ── 3.4: 연결 재사용 ──
# 검색 한 번에 같은 사이트(XVideos·Eporner 등)를 여러 번 부름 → 매번 새로 연결(암호화 인사)하던 것을 사이트마다 열린 연결을 다시 씀
# 실측: 같은 사이트 6번 4.03초 → 1.43초. 문제가 생기면 예전 방식(urllib)으로 받음
import http.client, ssl
_pool, _pool_lock = {}, threading.Lock()
_ssl = ssl.create_default_context()
_proxy = urllib.parse.urlsplit(os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy') or '')
BODY_MAX = 2_500_000


# 7.4: 응답이 15초 넘게 걸리는 사이트 — 30초 기다림 (처음부터 아는 곳 + 한 번 시간 초과 난 곳을 기억)
_slow_hosts = {'www.porndroids.com', 'porndroids.com'}


def _tmo(host):
    return 30 if host in _slow_hosts else 15


def _conn(scheme, host, port):
    key = (scheme, host, port)
    with _pool_lock:
        lst = _pool.get(key)
        if lst:
            return key, lst.pop()
    if scheme == 'http':
        return key, http.client.HTTPConnection(host, port or 80, timeout=_tmo(host))
    if _proxy.hostname:
        c = http.client.HTTPSConnection(_proxy.hostname, _proxy.port or 443, context=_ssl, timeout=_tmo(host))
        c.set_tunnel(host, port or 443)
        return key, c
    return key, http.client.HTTPSConnection(host, port or 443, context=_ssl, timeout=_tmo(host))


def _release(key, c):
    with _pool_lock:
        lst = _pool.setdefault(key, [])
        if len(lst) < 4:
            lst.append(c)
            return
    c.close()


def _get(url, headers):
    # 한 번 요청 (연결 재사용) → (상태, 본문, 응답 머리글). 끊긴 연결이면 새 연결로 한 번 더
    u = urllib.parse.urlsplit(url)
    path = (u.path or '/') + ('?' + u.query if u.query else '')
    for attempt in (1, 2):
        key, c = _conn(u.scheme, u.hostname, u.port)
        try:
            c.request('GET', path, headers={**headers, 'Host': u.netloc, 'Connection': 'keep-alive'})
            r = c.getresponse()
            body = r.read(BODY_MAX + 1)
            if len(body) > BODY_MAX or r.will_close:
                c.close()
                body = body[:BODY_MAX]
            else:
                _release(key, c)
            return r.status, body, r.headers
        except (http.client.RemoteDisconnected, http.client.BadStatusLine, ConnectionError, BrokenPipeError) as e:
            c.close()
            if attempt == 2:
                raise
        except Exception:
            c.close()
            raise


def fetch_pooled(url, headers):
    for _ in range(6):   # 넘겨주기(301·302 등) 따라가기
        code, body, hd = _get(url, headers)
        if code in (301, 302, 303, 307, 308) and hd.get('Location'):
            url = urljoin(url, hd['Location'])
            continue
        return code, body, hd, url
    return code, body, hd, url


_old_hosts = set()   # 연결 재사용을 거절(403 등)하는 사이트 → 이후 계속 예전 방식


_IRI_SAFE = ":/?&=%#+,;@!$()*~-._[]'"


def _iri(u):   # 7.8: 주소에 일본어·한글이 그대로 있으면 %로 (전에는 ascii 오류로 그 사이트 실패)
    return u if u.isascii() else urllib.parse.quote(u, safe=_IRI_SAFE)


# 8.8: 버튼 하나짜리 성인 확인 — 사람이 [18세 이상] 누를 때 사이트가 남기는 표시를 같이 보냄 (나이 인증·신분증 요구는 해당 없음)
AGE_COOKIES = {'javbus.com': 'age=verified; dv=1'}   # 8.9: PornTube는 유료(Bang!)라 뺌 · 9.0: JavBus(품번 정보 대신 채우기)


def age_cookie(host):
    h = (host or '').lower()
    return next((v for k, v in AGE_COOKIES.items() if h == k or h.endswith('.' + k)), '')


HOST_PAR = 4   # 12.4: 한 사이트에 동시에 4개까지만 (여러 칸이 한꺼번에 같은 사이트를 두드려 차단당하지 않게)
_host_sem = {}
_host_sem_lock = threading.Lock()


def _sem_for(host):
    with _host_sem_lock:
        sem = _host_sem.get(host)
        if sem is None:
            sem = _host_sem[host] = threading.BoundedSemaphore(HOST_PAR)
        return sem


def fetch(url, lang='ko-KR,ko;q=0.9,en;q=0.8,ja;q=0.7'):
    host = (urllib.parse.urlsplit(_iri(url)).hostname or '').lower()
    sem = _sem_for(host)
    if not sem.acquire(timeout=20):   # 20초 넘게 밀리면 그냥 감 (멈추지 않게)
        return _fetch(url, lang)
    try:
        return _fetch(url, lang)
    finally:
        sem.release()


def _fetch(url, lang='ko-KR,ko;q=0.9,en;q=0.8,ja;q=0.7'):
    url = _iri(url)
    host = urllib.parse.urlsplit(url).hostname or ''
    if host in _old_hosts:
        return fetch_old(url, lang)
    headers = {'User-Agent': UA, 'Accept': 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
               'Accept-Language': lang, 'Accept-Encoding': 'gzip, deflate'}
    if age_cookie(host):
        headers['Cookie'] = age_cookie(host)
    if KVS_PV.search(host.lower()):   # 10.4: AVJB — 미리보기 주소가 이 쿠키에 묶여 나와서, 목록도 같은 쿠키로 받음
        try:
            headers['Cookie'] = '; '.join(f'{c.name}={c.value}' for c in kvs_cookies(host.lower()))
        except Exception:
            pass
    try:
        code, raw, hd, final = fetch_pooled(url, headers)
        enc = (hd.get('Content-Encoding') or '').lower()
        try:
            if enc == 'gzip':
                raw = gzip.decompress(raw)
            elif enc == 'deflate':
                raw = zlib.decompress(raw, -zlib.MAX_WBITS)
        except Exception:
            pass
        if code in (401, 403, 429, 503):   # 거절이면 예전 방식으로 한 번 더 → 그쪽이 되면 이 사이트는 앞으로 예전 방식
            old = fetch_old(url, lang)
            if old[0] < 400:
                _old_hosts.add(host)
            return old
        return code, raw.decode('utf-8', errors='ignore'), final
    except Exception as e:
        if isinstance(e, TimeoutError):   # 7.4: 느린 사이트로 기억 → 예전 방식은 30초로 한 번만
            _slow_hosts.add(host)
        return fetch_old(url, lang)   # 연결 재사용이 안 되면 예전 방식


def fetch_old(url, lang='ko-KR,ko;q=0.9,en;q=0.8,ja;q=0.7'):
    url = _iri(url)
    req = urllib.request.Request(url, headers={
        'User-Agent': UA, 'Accept': 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
        'Accept-Language': lang, 'Accept-Encoding': 'gzip, deflate'})
    host = urllib.parse.urlsplit(url).hostname or ''
    if age_cookie(host):
        req.add_header('Cookie', age_cookie(host))
    for attempt in (1, 2):                 # VPN은 가끔 연결이 끊김 → 한 번 더
        try:
            r = urllib.request.urlopen(req, timeout=_tmo(host))
            code = r.status
            break
        except urllib.error.HTTPError as e:
            r, code = e, e.code
            break
        except Exception as e:
            if isinstance(e, TimeoutError) or 'timed out' in str(e):   # 7.4: 시간 초과는 다시 해도 똑같이 오래 걸림 → 느린 곳으로 기억만 하고 그만
                _slow_hosts.add(host)
                raise
            if attempt == 2:
                raise
            time.sleep(0.8)
    raw = r.read(2_500_000)
    enc = (r.headers.get('Content-Encoding') or '').lower()
    try:
        if enc == 'gzip':
            raw = gzip.decompress(raw)
        elif enc == 'deflate':
            raw = zlib.decompress(raw, -zlib.MAX_WBITS)
    except Exception:
        pass
    return code, raw.decode('utf-8', errors='ignore'), r.geturl()


def judge_reddit(url):
    # 레딧 검색 화면은 자바스크립트로 그려짐 → 같은 검색을 .json으로 받아 글 개수를 셈
    u = urllib.parse.urlsplit(url)
    path = u.path.rstrip('/') + '.json'
    qs = urllib.parse.parse_qs(u.query)
    qs['limit'] = ['25']
    code, body, _ = fetch(urllib.parse.urlunsplit((u.scheme, u.netloc, path, urllib.parse.urlencode(qs, doseq=True), '')))
    if code != 200:
        return {'st': 'unk', 'why': 'reddit', 'code': code}
    n = len(json.loads(body).get('data', {}).get('children', []))
    return {'st': 'yes', 'n': n} if n else {'st': 'no', 'why': 'reddit'}


# 3.0: TXXX·HClips·HotMovs — 화면을 자바스크립트로 그려서 HTML엔 영상이 없음. 사이트가 쓰는 목록 주소(JSON)로 받음
TXXX_NET = ('txxx.com', 'hclips.com', 'hotmovs.com', 'upornia.com', 'vjav.com')   # 7.8: Upornia·VJAV (같은 API)


def txxx_query(u):
    qs = urllib.parse.parse_qs(u.query)
    q = (qs.get('s') or qs.get('q') or [''])[0]
    if not q:
        m = re.match(r'/search/([^/?]+)', u.path)
        q = urllib.parse.unquote_plus(m.group(1)) if m else ''
    return q.strip()


def _txxx_items(base, vids):
    items = []
    for v in vids:
        if not isinstance(v, dict) or not (v.get('video_id') and v.get('dir') and v.get('scr') and v.get('title')):
            continue
        items.append({'href': f"{base}/videos/{v['video_id']}/{v['dir']}/", 'title': H.unescape(v['title'])[:140],
                      'thumb': v['scr'] if v['scr'].startswith('http') else urljoin(base, v['scr']), 'dur': v.get('duration') or ''})
        pv = (v.get('pv') or '').strip()   # 7.1: 목록이 주는 짧은 미리보기 (…_tr.mp4)
        if pv and _VID_MP4.search(pv) and ' ' not in pv:
            items[-1]['pv'] = pv if pv.startswith('https://') else 'https://' + pv.lstrip('/')
    return items


# 9.1: 🔁 관련 영상 — 같은 사이트 API의 관련 영상 목록 (영상 번호를 백만·천 단위로 나눈 주소)
def txxx_related(url):
    sp = urlsplit(url)
    host = (sp.hostname or '').lower().removeprefix('www.')
    m = re.match(r'/videos/(\d+)/', sp.path)
    if host not in TXXX_NET or not m:
        return None
    vid = int(m.group(1))
    base = 'https://' + host
    code, body, _ = fetch(f'{base}/api/json/videos_related2/432000/40/{vid // 1000000 * 1000000}/{vid // 1000 * 1000}/{vid}.all.1.json')
    if code != 200:
        return None
    try:
        vids = json.loads(body).get('videos') or []
    except (ValueError, AttributeError):
        return None
    return [it for it in _txxx_items(base, vids) if f'/videos/{vid}/' not in it['href']] or None


def judge_txxx(url):
    u = urllib.parse.urlsplit(url)
    host, q = u.hostname.lower(), txxx_query(u)
    if not q:
        return {'st': 'unk', 'why': 'no-query'}
    base = 'https://' + (host[4:] if host.startswith('www.') else host)   # www. 주소는 검색어가 두 번 붙는 넘겨주기가 있어서 뺌
    pg = (urllib.parse.parse_qs(u.query).get('page') or ['1'])[0]   # 3.3: 더 보기 (2페이지~)
    pg = pg if pg.isdigit() else '1'
    api = base + '/api/videos2.php?params=259200/str/relevance/%d/search..%s.all..&s=%s' % (LIMIT, pg, urllib.parse.quote(q))
    code, body, _ = fetch(api)
    if code != 200:
        return {'st': 'unk', 'why': 'blocked' if code in (401, 403, 429, 503) else 'api', 'code': code}
    d = json.loads(body)
    vids = d.get('videos') or []
    if not vids:
        return {'st': 'no', 'why': 'api'}
    items = screen(_txxx_items(base, vids), url)
    return {'st': 'yes', 'n': int(d.get('total_count') or len(items)), 'items': items, 'hid': _last_hidden.get(url, 0), 'hidk': _last_hidkind.get(url, {})}


# 6.7: RedGIFs — 화면은 자바스크립트로 그림. 사이트가 공식 문서로 공개한 방법(임시 열쇠 → 검색)으로 받음
#      https://github.com/Redgifs/api/wiki/Temporary-tokens · 열쇠는 기기(주소·브라우저)마다 하나 · 하루 동안 씀
_rg = {'tok': '', 'at': 0}


def _rg_get(url, tok=''):
    h = {'User-Agent': UA, 'Accept': 'application/json'}
    if tok:
        h['Authorization'] = 'Bearer ' + tok
    code, raw, hd, _ = fetch_pooled(url, h)
    if (hd.get('Content-Encoding') or '').lower() == 'gzip':
        raw = gzip.decompress(raw)
    return code, raw.decode('utf-8', errors='ignore')


def rg_items(d):
    items = []
    for g in d.get('gifs') or []:
        u = g.get('urls') or {}
        th = u.get('poster') or u.get('thumbnail') or ''
        if not (g.get('id') and th):
            continue
        t = (g.get('description') or '').strip() or ' · '.join((g.get('tags') or [])[:6]) or g.get('userName') or ''
        sec = int(g.get('duration') or 0)
        o = {'href': f"https://www.redgifs.com/watch/{g['id']}", 'title': re.sub(r'\s+', ' ', t)[:140], 'thumb': th,
             'dur': f'{sec // 60}:{sec % 60:02d}' if sec else ''}
        if u.get('sd'):
            o['pv'] = u['sd']
        if len(o['title']) >= 4:
            items.append(o)
    return items


def judge_redgifs(url):
    m = re.match(r'/(?:gifs|browse)/([^/?#]+)', urllib.parse.urlsplit(url).path)
    q = urllib.parse.unquote_plus(m.group(1)) if m else ''
    if not q:
        return None
    api = 'https://api.redgifs.com/v2/gifs/search?order=trending&count=%d&search_text=%s' % (min(LIMIT, 80), urllib.parse.quote(q))
    for _ in range(2):
        if not _rg['tok'] or time.time() - _rg['at'] > 20 * 3600:
            code, body = _rg_get('https://api.redgifs.com/v2/auth/temporary')
            if code != 200:
                return {'st': 'unk', 'why': 'api', 'code': code}
            _rg.update(tok=json.loads(body).get('token') or '', at=time.time())
        code, body = _rg_get(api, _rg['tok'])
        if code == 401:   # 열쇠가 다른 기기 것(폰 주소가 바뀜) · 만료 → 새로 받아 한 번 더
            _rg['tok'] = ''
            continue
        if code != 200:
            return {'st': 'unk', 'why': 'blocked' if code in (403, 429) else 'api', 'code': code}
        items = screen(rg_items(json.loads(body)), url)
        if not items:
            return {'st': 'no', 'why': 'api'}
        return {'st': 'yes', 'n': len(items), 'items': items, 'hid': _last_hidden.get(url, 0), 'hidk': _last_hidkind.get(url, {})}
    return {'st': 'unk', 'why': 'api', 'code': 401}


# 6.8: 마두사(madou.club) — 링크 주소가 영상 모양이 아니라 일반 규칙으로는 못 읽음 → 이 사이트만 따로 읽음
#      사용자 승인(1번): 학교 설정 시리즈(麻豆高校 등)는 이 사이트 카드로 만들지 않음 · 거르는 말 목록(HIDE_TITLE)과 별개
MADOU_SKIP = re.compile(r'高校|校园|校園|学园|學園|学生|學生|女高|班主任|课堂|教室', re.I)


_FS_ITEM = re.compile(r'<div class="item"([^>]*)>\s*<a class="th" href="([^"]+)" title="([^"]*)"[^>]*>\s*<img src="([^"]+)"', re.S)


def judge_fanssoku(url):   # 7.8: myfans 속보 — 크리에이터 본인이 X에 올린 홍보 영상 · 카드마다 mp4가 있음 (미리보기 = 그 영상)
    code, page, final = fetch(url, 'ja,en;q=0.8')
    if code != 200:
        return None
    items = []
    for attrs, href, title, thumb in _FS_ITEM.findall(page):
        mp4 = re.search(r'data-mp4="(https://video\.twimg\.com/[^"]+)"', attrs)
        tags = (re.search(r'data-tags="([^"]*)"', attrs) or [None, ''])[1]
        t = H.unescape(title).strip()
        if not re.search(r'[\w\u3040-\u9fff]', t):   # 제목이 ――― 같은 줄뿐이면 태그로
            t = ' · '.join(tags.split('|')[:5])
        it = {'href': urljoin(final, href), 'title': t or 'myfans', 'thumb': H.unescape(thumb)}
        if mp4:
            it['pv'] = H.unescape(mp4.group(1))
        items.append(it)
    if not items:
        return None
    items = screen(items, url)
    return {'st': 'yes', 'n': len(items), 'items': items, 'hid': _last_hidden.get(url, 0), 'hidk': _last_hidkind.get(url, {})}


# 8.2: 📷 캡처로 찾기 — 사진을 Yandex 이미지 검색에 올려 같은 사진이 있는 페이지를 받음 → 품번(가장 많이 나온 것)·페이지 제목
RIMG_MAX = 3_000_000
_RIMG_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'
_RIMG_ITEM = re.compile(r'<div class="CbirSites-ItemTitle"><a href="([^"]+)"[^>]*?aria-label="([^"]*)"[^>]*>(.*?)</a>', re.S)
_RIMG_CODE = re.compile(r'\b(FC2-?PPV-?\d{5,8}|[A-Z]{2,6}-\d{2,5})\b')
_CJK_SP = re.compile(r'(?<=[　-鿿＀-￯]) (?=[　-鿿＀-￯])')


_AVSCAN_T = re.compile(r'_(\d\d)-(\d\d)-(\d\d)\.')


def avscan_search(img):   # 10.6: AVScan — 장면 캡처 → 품번 + 몇 분 몇 초 (영상 장면을 모아 둔 곳 · 품번 있는 작품만)
    b = '----jarvis' + os.urandom(8).hex()
    body = (f'--{b}\r\nContent-Disposition: form-data; name="file"; filename="a.jpg"\r\nContent-Type: image/jpeg\r\n\r\n').encode() + img + f'\r\n--{b}--\r\n'.encode()
    req = urllib.request.Request('https://avscan.cc/search', data=body, headers={'User-Agent': _RIMG_UA, 'Referer': 'https://avscan.cc/', 'Origin': 'https://avscan.cc', 'Content-Type': 'multipart/form-data; boundary=' + b})
    d = json.loads(urllib.request.urlopen(req, timeout=25).read(BODY_MAX))
    res = [r for r in (d.get('results') or []) if isinstance(r, dict) and _RIMG_CODE.fullmatch(str(r.get('video_code') or '').upper())]
    if not res:
        return []
    best = float(res[0].get('best_similarity') or 0)
    out = []
    for r in res[:3]:
        s = float(r.get('best_similarity') or 0)
        if s < 60 or s < best - 12:   # 1등과 많이 차이 나는 후보는 뺌
            continue
        m = _AVSCAN_T.search(str(((r.get('frames') or [{}])[0] or {}).get('image_name') or ''))
        tm = (str(int(m.group(1))) + ':' if m and m.group(1) != '00' else '') + (f'{int(m.group(2))}:{m.group(3)}' if m and m.group(1) == '00' else f'{m.group(2)}:{m.group(3)}' if m else '')
        out.append({'code': str(r['video_code']).upper(), 'sim': round(s), 't': tm})
    return out


def rimg_both(img):   # 10.6: Yandex(같은 사진이 있는 페이지)와 AVScan(장면 일치)을 같이 · 하나가 안 돼도 나머지로
    import concurrent.futures as cf
    with cf.ThreadPoolExecutor(2) as ex:
        fy, fa = ex.submit(rimg_search, img), ex.submit(avscan_search, img)
        try:
            y = fy.result()
        except Exception as e:
            y = {'ok': False, 'why': 'err', 'err': str(e)[:100]}
        try:
            av = fa.result()
        except Exception:
            av = []
    if av:
        y = y if y.get('ok') else {'ok': True, 'codes': [], 'hits': []}
        y['av'] = av
    return y


def rimg_search(img):
    b = '----jarvis' + os.urandom(8).hex()
    body = (f'--{b}\r\nContent-Disposition: form-data; name="upfile"; filename="a.jpg"\r\nContent-Type: image/jpeg\r\n\r\n').encode() + img + f'\r\n--{b}--\r\n'.encode()
    req = urllib.request.Request('https://yandex.com/images/search?rpt=imageview&format=json&request=' + urllib.parse.quote('{"blocks":[{"block":"b-page_type_search-by-image__link"}]}'),
                                 data=body, headers={'User-Agent': _RIMG_UA, 'Content-Type': 'multipart/form-data; boundary=' + b})
    d = json.loads(urllib.request.urlopen(req, timeout=25).read())
    cid = (((d.get('blocks') or [{}])[0] or {}).get('params') or {}).get('cbirId')
    if not cid:
        return {'ok': False, 'why': 'upload'}
    req = urllib.request.Request('https://yandex.com/images/search?rpt=imageview&cbir_page=sites&cbir_id=' + urllib.parse.quote(cid, safe=''), headers={'User-Agent': _RIMG_UA, 'Accept-Language': 'en,ko;q=0.8'})
    page = urllib.request.urlopen(req, timeout=25).read(BODY_MAX).decode('utf-8', 'replace')
    if 'captcha' in page[:5000].lower() and 'CbirSites' not in page:
        return {'ok': False, 'why': 'captcha'}
    hits, count = [], {}
    for href, label, title in _RIMG_ITEM.findall(page):
        t = _CJK_SP.sub('', re.sub(r'\s+', ' ', H.unescape(re.sub(r'<[^>]+>', '', title)))).strip()
        lab = _CJK_SP.sub('', H.unescape(label))
        if HIDE_TITLE.search(t) or KO_SKIP_MINOR.search(t):
            continue
        u = re.sub(r'[?&]utm_[^&]*', '', H.unescape(href)).rstrip('?&')
        for i, c in enumerate(dict.fromkeys(m.upper().replace('FC2PPV', 'FC2-PPV') for m in _RIMG_CODE.findall(t + ' ' + lab.upper()))):
            count[c] = count.get(c, 0) + (2 if i == 0 else 1)   # 제목 맨 앞 품번에 무게
        hits.append({'title': t[:140], 'href': u, 'host': (urlsplit(u).hostname or '').removeprefix('www.')})
    top = max(count.values(), default=0)
    codes = [c for c, n in sorted(count.items(), key=lambda x: -x[1]) if n >= max(2, top / 3)][:5]   # 가장 많이 나온 품번과 비슷하게 나온 것만
    if codes:   # 1순위 품번이 들어 있는 페이지를 먼저
        hits.sort(key=lambda h: codes[0] not in h['title'].upper())
    return {'ok': True, 'codes': codes, 'hits': hits[:20]}


# 8.2: 🎞 품번 정보 — r18.dev(FANZA 공식 정보를 모아 둔 곳)의 공개 JSON: 배우·출시일·길이·제작사·레이블·시리즈·감독·장르
_R18 = 'https://r18.dev/videos/vod/movies/detail/-/'
_meta_cache = OrderedDict()


def _r18(path):
    code, body, _ = fetch(_R18 + path, 'en-US,en;q=0.9')
    return json.loads(body) if code == 200 and body.lstrip().startswith('{') else None


def meta_of(code):
    code = (code or '').strip().lower()
    f2 = re.fullmatch(r'fc2[-_ ]?(?:ppv[-_ ]?)?(\d{5,8})', code)
    if f2:   # 9.2: FC2 개인 판매 — 공식 마켓 작품 페이지
        code = 'fc2-ppv-' + f2.group(1)
    elif not re.fullmatch(r'[a-z0-9]{2,8}-\d{2,6}', code):
        return {'ok': False, 'why': 'code'}
    hit = _meta_cache.get(code)
    if hit and time.time() - hit[0] < 86400:
        return hit[1]
    try:   # 9.1: FANZA 사이트 자체 정보(원래 출처)를 먼저 · 없으면 r18.dev → JavBus
        out = meta_fc2(f2.group(1)) if f2 else meta_fanza(code)
    except Exception:
        out = {'ok': False, 'why': 'none'} if f2 else None
    if out:
        d = None
    else:
        try:
            a = _r18('dvd_id=' + code + '/json')
            d = a and a.get('content_id') and _r18('combined=' + a['content_id'] + '/json')
        except Exception:
            d = None
    if out:
        pass
    elif not d:   # 9.0: r18.dev가 막히거나 없으면 JavBus로 대신
        try:
            out = meta_javbus(code)
        except Exception:
            out = {'ok': False, 'why': 'none'}
    else:
        cats = [c.get('name_ja') or c.get('name_en') or '' for c in d.get('categories') or []]
        if any(HIDE_TITLE.search(x) or KO_SKIP_MINOR.search(x) for x in ((y or '').replace('美少女', '') for y in [d.get('title_ja'), d.get('title_en')] + cats)):   # 美少女 = '예쁜 여자' 장르 이름 (성인 배우)
            out = {'ok': False, 'why': 'hidden'}
        else:
            out = {'ok': True, 'code': (d.get('dvd_id') or code).upper(), 'title': d.get('title_ja') or d.get('title_en') or '',
                   'date': d.get('release_date') or '', 'mins': d.get('runtime_mins') or 0,
                   'maker': d.get('maker_name_ja') or d.get('maker_name_en') or '', 'label': d.get('label_name_ja') or d.get('label_name_en') or '',
                   'series': d.get('series_name_ja') or d.get('series_name_en') or '',
                   'director': ' · '.join(x.get('name_kanji') or x.get('name_romaji') or '' for x in d.get('directors') or []),
                   'acts': [{'ja': x.get('name_kanji') or '', 'en': x.get('name_romaji') or ''} for x in d.get('actresses') or []][:8],
                   'tags': [x for x in cats if x][:12], 'cover': d.get('jacket_thumb_url') or ''}
    _meta_cache[code] = (time.time(), out)
    while len(_meta_cache) > 2000:
        _meta_cache.popitem(last=False)
    return out


# 9.1: 🎞 품번 정보 — FANZA 홈페이지가 쓰는 정보 주소(키 없음 · 일본 밖에서도 열림). 공개 설명서가 없어 바뀌면 r18.dev·JavBus가 대신
_FZ = 'https://api.video.dmm.co.jp/graphql'
_FZ_SKIP = ('ハイビジョン', '単体作品', '独占配信', 'デジモ', '4K', 'サンプル動画', '期間限定セール', 'セール中')


def _fz(query, var):
    req = urllib.request.Request(_FZ, data=json.dumps({'query': query, 'variables': var}).encode(), method='POST',
                                 headers={'User-Agent': UA, 'Content-Type': 'application/json', 'Accept': 'application/json'})
    return (json.loads(urllib.request.urlopen(req, timeout=15).read(BODY_MAX)) or {}).get('data') or {}


def meta_fanza(code):
    pre, num = code.split('-', 1)
    one = lambda cid: _fz('query($id:ID!){ppvContent(id:$id){title makerReleasedAt deliveryStartDate duration makerContentId actresses{name} directors{name} series{name} maker{name} label{name} genres{name} packageImage{largeUrl}}}', {'id': cid}).get('ppvContent')
    guess = pre + num.zfill(5)   # 보통 midv-402 → midv00402
    d = one(guess)
    for q in ([] if d else [guess, f'{pre.upper()} {num}']):   # 앞에 숫자가 붙은 것(1stars00100·h_086…)은 검색으로
        r = _fz('query($q:String){legacySearchPPV(limit:8,offset:0,sort:RELEASE_DATE,queryWord:$q){result{contents{id}}}}', {'q': q})
        cid = None
        for c in ((r.get('legacySearchPPV') or {}).get('result') or {}).get('contents') or []:
            m = re.fullmatch(r'(?:h_\d+|\d+)?([a-z]+)(\d+)', str(c.get('id') or '').lower())
            if m and m.group(1) == pre and int(m.group(2)) == int(num):   # ERK-116이 gerk116에 붙지 않게 · 숫자 앞 0은 상관없이
                cid = c['id']
                break
        if cid:
            d = one(cid)
            break
    if not d or not d.get('title'):
        return None
    acts = [a.get('name') or '' for a in d.get('actresses') or [] if a.get('name')][:8]
    tags = [g['name'] for g in d.get('genres') or [] if g.get('name') and g['name'] not in _FZ_SKIP][:12]
    title = d['title'].strip()
    tail = re.compile(r'\s*(?:' + '|'.join(map(re.escape, acts)) + r')\s*$') if acts else None
    while tail and tail.search(title) and len(tail.sub('', title)) >= 4:   # 끝에 붙은 배우 이름
        title = tail.sub('', title)
    if any(HIDE_TITLE.search(x) or KO_SKIP_MINOR.search(x) for x in (y.replace('美少女', '') for y in [title] + tags)):
        return {'ok': False, 'why': 'hidden'}
    date = ''
    try:   # 세계 시각 → 일본 날짜
        date = (datetime.datetime.fromisoformat((d.get('makerReleasedAt') or d['deliveryStartDate']).replace('Z', '+00:00')) + datetime.timedelta(hours=9)).strftime('%Y-%m-%d')
    except Exception:
        pass
    nm = lambda k: (d.get(k) or {}).get('name') or ''
    return {'ok': True, 'code': (d.get('makerContentId') or code).upper(), 'title': title, 'date': date, 'mins': int(d.get('duration') or 0) // 60,
            'maker': nm('maker'), 'label': nm('label'), 'series': nm('series'), 'director': ' · '.join(x.get('name') or '' for x in d.get('directors') or []),
            'acts': [{'ja': a, 'en': ''} for a in acts], 'tags': tags, 'cover': (d.get('packageImage') or {}).get('largeUrl') or '', 'src': 'fanza'}


# 9.2: 🎞 FC2 품번 정보 — FC2 공식 마켓 작품 페이지 + 공식 샘플 영상 주소 (검색은 로그인이 필요해 안 함 · 번호로만)
#      거르기는 원래 시스템(HIDE_TITLE·KO_SKIP_MINOR)만 — 9.6: FC2 전용 流出 거르기 뺌 (사용자 요청)
_FC2 = 'https://adult.contents.fc2.com'
_fc2_open = None
_FC2_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'   # PC 화면에만 작품 정보(JSON)가 있음


def _fc2_get(url):
    # 처음 열면 방문 쿠키만 주고 로그인 화면으로 넘김 → 그 쿠키를 들고 다시 열면 작품 페이지 (로그인은 필요 없음)
    global _fc2_open
    if _fc2_open is None:
        import http.cookiejar
        _fc2_open = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    req = urllib.request.Request(url, headers={'User-Agent': _FC2_UA, 'Accept-Language': 'ja,en;q=0.9', 'Accept': 'text/html,application/json;q=0.9,*/*;q=0.8'})
    with _fc2_open.open(req, timeout=20) as r:
        return r.status, r.read(BODY_MAX).decode('utf-8', 'replace'), r.geturl()


def meta_fc2(num):
    page = ''
    for _ in range(3):
        st, page, final = _fc2_get(f'{_FC2}/article/{num}/?lang=ja')
        if st == 200 and f'/article/{num}/' in final:
            break
        page = ''
    ld = None
    for m in re.finditer(r'<script type="application/ld\+json">(.*?)</script>', page, re.S):
        try:
            d = json.loads(m.group(1))
        except ValueError:
            continue
        if isinstance(d, dict) and d.get('@type') == 'Product' and str(d.get('sku') or '') == num:
            ld = d
    if not ld or not ld.get('name'):
        return {'ok': False, 'why': 'none'}
    title = H.unescape(ld['name']).strip()
    tags = [H.unescape(x) for x in re.findall(r'data-tag="([^"]+)"', page)][:12]
    if any(HIDE_TITLE.search(x) or KO_SKIP_MINOR.search(x) for x in [title] + tags):
        return {'ok': False, 'why': 'hidden'}
    date = re.search(r'販売日\s*:\s*(\d{4})/(\d{2})/(\d{2})', page)
    dur = re.search(r'class="items_article_info">(\d+):(\d{2})(?::(\d{2}))?<', page)
    mins = 0
    if dur:
        a, b, c = int(dur.group(1)), int(dur.group(2)), dur.group(3)
        mins = a * 60 + b if c else a + (1 if b >= 30 else 0)
    seller = re.search(r'data-pdp-seller-profile-link[^>]*>.*?<h4><a [^>]*>([^<]+)</a>', page, re.S)
    seller_u = re.search(r'<h4><a href="(https://adult\.contents\.fc2\.com/users/[\w.-]+/)"[^>]*data-pdp-seller-profile-link', page)
    cover = re.search(r'<meta property="og:image" content="(https://[^"]+)"', page)
    out = {'ok': True, 'code': 'FC2-PPV-' + num, 'title': title, 'date': '-'.join(date.groups()) if date else '', 'mins': mins,
           'maker': H.unescape(seller.group(1)).strip() if seller else '', 'label': '', 'series': '', 'director': '', 'acts': [], 'tags': tags,
           'cover': cover.group(1) if cover else '', 'src': 'fc2', 'seller': seller_u.group(1) if seller_u else ''}
    try:   # 공식 샘플 영상 (사이트 재생기가 쓰는 주소)
        st, body, _ = _fc2_get(f'{_FC2}/api/v2/videos/{num}/sample')
        sp = json.loads(body).get('path') if st == 200 else ''
        if sp and re.match(r'https://video\d*\.fc2\.com/[^\s"]+\.mp4', sp):
            out['sample'] = sp
    except (ValueError, AttributeError):
        pass
    return out



# 9.7: 👤 FC2 판매자 따라가기 — 판매자의 새 작품 목록 (공식 마켓 · 로그인 없이 열림) · 거르기는 품번 정보와 같음 (원래 거르는 말)
_FC2_SELLER = re.compile(r'^https://adult\.contents\.fc2\.com/users/[\w.-]+/$')
_FC2_CARD = re.compile(r'<a href="/article_search\.php\?id=(\d{5,8})"[^>]*?title="([^"]*)"[^>]*>\s*<img src="([^"]+)"')
_FC2_DUR = re.compile(r'_thumb_num">([\d:]+)<')
_seller_cache = {}


def fc2_seller(u):
    if not _FC2_SELLER.match(u or ''):
        return {'ok': False, 'why': 'bad'}
    c = _seller_cache.get(u)
    if c and time.time() - c[0] < 3600:
        return c[1]
    items, seen = [], set()
    try:
        for _ in range(3):   # 첫 접속은 로그인 화면으로 돌릴 때가 있음 (품번 정보와 같음)
            st, page, fu = _fc2_get(u + 'articles?sort=date&order=desc')
            if '/users/' in fu:
                break
        for m in _FC2_CARD.finditer(page):
            num, title = m.group(1), H.unescape(m.group(2)).strip()
            if num in seen or HIDE_TITLE.search(title) or KO_SKIP_MINOR.search(title):
                continue
            seen.add(num)
            th = m.group(3); th = ('https:' + th) if th.startswith('//') else th
            nx = page.find('/article_search.php?id=', m.end())   # 다음 카드 앞까지만 (길이 없는 카드에 옆 카드 길이가 붙지 않게)
            d = _FC2_DUR.search(page, m.end(), min(nx if nx > 0 else len(page), m.end() + 4000))
            _thumbs[th] = u
            items.append({'code': 'FC2-PPV-' + num, 'title': title, 'thumb': th, 'dur': d.group(1) if d else ''})
            if len(items) >= 30:
                break
    except (OSError, ValueError):
        return {'ok': False, 'why': 'err'}
    out = {'ok': bool(items), 'items': items}
    _seller_cache[u] = (time.time(), out)
    if len(_seller_cache) > 200:
        _seller_cache.clear()
    return out


# 9.0: 🎞 품번 정보 대신 채우기 — JavBus 작품 페이지 (버튼 하나짜리 성인 확인은 AGE_COOKIES가 넘김)
_JB_P = re.compile(r'<span class="header">([^<:]+):</span>\s*(?:<(?:a|span)\b[^>]*>)?([^<]*)')
_JB_G = re.compile(r'<span class="genre"><label><input[^>]*><a [^>]*>([^<]+)</a>')
_JB_S = re.compile(r'<div class="star-name"><a [^>]*title="([^"]+)"')


def meta_javbus(code):
    st, page, _ = fetch('https://www.javbus.com/' + code.upper(), 'ja,en;q=0.8')
    m = re.search(r'<h3>([^<]+)</h3>', page or '') if st == 200 else None
    if not m:
        return {'ok': False, 'why': 'none'}
    info = {k.strip(): H.unescape(v).strip() for k, v in _JB_P.findall(page)}
    acts = [H.unescape(x) for x in _JB_S.findall(page)][:8]
    tags = [H.unescape(x) for x in _JB_G.findall(page) if x not in ('高畫質', '數位馬賽克', '單體作品', 'DMM獨家')][:12]
    title = H.unescape(m.group(1)).strip()
    title = re.sub(r'^' + re.escape(info.get('識別碼') or code.upper()) + r'\s*', '', title, flags=re.I)
    tail = re.compile(r'\s*(?:' + '|'.join(map(re.escape, acts)) + r')\s*$') if acts else None
    while tail and tail.search(title) and len(tail.sub('', title)) >= 4:   # 끝에 붙은 배우 이름들 (순서 상관없이)
        title = tail.sub('', title)
    if any(HIDE_TITLE.search(x) or KO_SKIP_MINOR.search(x) for x in (y.replace('美少女', '') for y in [title] + tags)):
        return {'ok': False, 'why': 'hidden'}
    cv = re.search(r'<a class="bigImage" href="([^"]+)"', page)
    mins = re.match(r'\d+', info.get('長度', ''))
    return {'ok': True, 'code': info.get('識別碼') or code.upper(), 'title': title, 'date': info.get('發行日期', ''), 'mins': int(mins.group(0)) if mins else 0,
            'maker': info.get('製作商', ''), 'label': info.get('發行商', ''), 'series': info.get('系列', ''), 'director': info.get('導演', ''),
            'acts': [{'ja': a, 'en': ''} for a in acts], 'tags': tags, 'cover': urljoin('https://www.javbus.com/', cv.group(1)) if cv else '', 'src': 'javbus'}


# 8.2: 📺 업로더·채널 구독 — 영상 페이지에서 올린 사람(채널) 찾기 → 그 사람의 최신 영상 목록 주소 (미리보기는 /check가 읽음)
CHAN_RULES = [
    (re.compile(r'(?:^|\.)xvideos\.com$'), re.compile(r'<li class="main-uploader"><a href="/([A-Za-z0-9_-]+)"[^>]*>.*?<span class="name">(?:<span[^>]*></span>)?\s*([^<]+)</span>', re.S),
     lambda b, slug: f'{b}/profiles/{slug}/videos/new/0'),
    (re.compile(r'(?:^|\.)pornhub\.com$'), re.compile(r'<span class="usernameWrapper">\s*<a href="(/(?:channels|model|users|pornstar)/[^"]+)"[^>]*>([^<]+)</a>'),
     lambda b, path: b + path + ('/videos?o=da' if path.startswith('/channels/') else '/videos?o=mr')),
    (re.compile(r'(?:^|\.)eporner\.com$'), re.compile(r'<li class="vit-uploader"><a href="(/profile/[^"/]+)/?"[^>]*>([^<]+)</a>'),
     lambda b, path: b + path + '/uploaded-videos/'),
    (re.compile(r'(?:^|\.)youporn\.com$'), re.compile(r'<div class="submitByLink">\s*<a href="(/(?:amateur|channel|pornstar|uservids)/[^"]+)">([^<]+)</a>'),
     lambda b, path: b + path),
    (re.compile(r'(?:^|\.)redtube\.com$'), re.compile(r'<div class="video_uploader_name">\s*<a href="(/(?:channels|amateur|users)/[^"]+)"()|<a class="author-title-text\s*" href="(/(?:amateur|channels)/[^"]+)">([^<]+)</a>'),
     lambda b, path: b + path),
    (re.compile(r'(?:^|\.)xhamster\.com$'), re.compile(r'href="https://xhamster\.com(/(?:channels|creators)/[^"/?#]+)"()'),
     lambda b, path: b + path + '/newest'),
]


def chan_of(url):
    sp = urlsplit(url)
    host = (sp.hostname or '').lower()
    rule = next((r for r in CHAN_RULES if r[0].search(host)), None)
    if not rule or not host_ok(url):
        return {'ok': False, 'why': 'site'}
    code, page, final = fetch(url)
    if code != 200:
        return {'ok': False, 'why': str(code)}
    m = rule[1].search(page)
    if not m:
        return {'ok': False, 'why': 'none'}
    g = [x for x in m.groups() if x is not None]
    path, name = (g + ['', ''])[:2]
    if not path and len(g) > 2:
        path, name = g[2], g[3]
    name = H.unescape(name or '').strip() or path.rstrip('/').rsplit('/', 1)[-1].replace('-', ' ')
    base = f'{sp.scheme}://{sp.netloc}'
    return {'ok': True, 'name': name[:40], 'page': rule[2](base, path), 'site': host.removeprefix('www.')}


def judge_xvchan(url):   # XVideos 업로더 최신 영상 — 목록이 POST로만 나옴 (JSON)
    req = urllib.request.Request(url, data=b'', headers={'User-Agent': UA, 'X-Requested-With': 'XMLHttpRequest'})
    d = json.loads(urllib.request.urlopen(req, timeout=20).read(BODY_MAX))
    items = []
    for v in d.get('videos') or []:
        eid, slug = v.get('eid'), (v.get('u') or '').rstrip('/').rsplit('/', 1)[-1]
        if not eid:
            continue
        items.append({'href': f'https://www.xvideos.com/video.{eid}/{slug}', 'title': H.unescape(v.get('tf') or v.get('t') or ''), 'thumb': v.get('i') or '', 'dur': (v.get('d') or '').replace(' min', ':00') if re.fullmatch(r'\d+ min', v.get('d') or '') else ''})
    if not items:
        return {'st': 'no', 'why': 'text'}
    items = screen(items, url)
    return {'st': 'yes', 'n': len(items), 'items': items, 'hid': _last_hidden.get(url, 0), 'hidk': _last_hidkind.get(url, {})}


# 8.4: 공식 API로 검색 — Eporner(v2 API) · Pornhub·RedTube(웹마스터 API)
#   화면(HTML)이 막히거나(지역·연령 인증·접속 검사) 결과를 못 읽을 때만 대신 씀 · 한글 검색은 API가 못 찾아서 화면이 먼저
def _api_json(u):
    req = urllib.request.Request(u, headers={'User-Agent': UA, 'Accept': 'application/json'})
    return json.loads(urllib.request.urlopen(req, timeout=20).read(BODY_MAX))


def _hms(sec):
    try:
        s = int(sec)
    except (TypeError, ValueError):
        return ''
    return f'{s // 3600}:{s % 3600 // 60:02d}:{s % 60:02d}' if s >= 3600 else f'{s // 60}:{s % 60:02d}'


def api_search(url):
    sp = urlsplit(url)
    host = (sp.hostname or '').lower().removeprefix('www.')
    qs = urllib.parse.parse_qs(sp.query)
    items = []
    if host == 'eporner.com':
        m = re.match(r'/search/([^/]+)/(?:(\d+)/)?$', sp.path)
        if not m:
            return None
        d = _api_json('https://www.eporner.com/api/v2/video/search/?' + urllib.parse.urlencode(
            {'query': urllib.parse.unquote_plus(m.group(1)), 'per_page': 60, 'page': m.group(2) or 1, 'thumbsize': 'big', 'order': 'most-popular', 'gay': 0, 'lq': 1, 'format': 'json'}))
        for v in d.get('videos') or []:
            th = (v.get('default_thumb') or {}).get('src') or ''
            it = {'href': v.get('url') or '', 'title': H.unescape(v.get('title') or ''), 'thumb': th, 'dur': _hms(v.get('length_sec'))}
            m2 = _EPO_PV.search(th)
            if m2:
                it['pv'] = m2.group(1).replace('static-key-cdn', 'static-ca-cdn') + '/' + m2.group(2) + '-preview.mp4'
            items.append(it)
    elif host == 'pornhub.com' and sp.path == '/video/search' and qs.get('search'):
        a = {'search': qs['search'][0], 'page': (qs.get('page') or ['1'])[0], 'thumbsize': 'large'}   # 분류(아마추어)까지 넘기면 검색어와 상관없는 게 섞여서 검색어만
        d = _api_json('https://www.pornhub.com/webmasters/search?' + urllib.parse.urlencode(a))
        for v in d.get('videos') or []:
            if v.get('segment') not in (None, '', 'straight'):
                continue
            items.append({'href': v.get('url') or '', 'title': H.unescape(v.get('title') or ''), 'thumb': v.get('default_thumb') or v.get('thumb') or '', 'dur': v.get('duration') or ''})
    elif host == 'redtube.com' and qs.get('search'):
        d = _api_json('https://api.redtube.com/?' + urllib.parse.urlencode(
            {'data': 'redtube.Videos.searchVideos', 'output': 'json', 'search': qs['search'][0], 'page': (qs.get('page') or ['1'])[0], 'thumbsize': 'big'}))
        for w in d.get('videos') or []:
            v = w.get('video') or {}
            items.append({'href': v.get('url') or '', 'title': H.unescape(v.get('title') or ''), 'thumb': v.get('default_thumb') or v.get('thumb') or '', 'dur': v.get('duration') or ''})
    else:
        return None
    items = [i for i in items if i['href'].startswith('https://') and len(i['title']) >= 4]
    if not items:
        return {'st': 'no', 'why': 'text', 'api': 1}
    items = screen(items, url)
    return {'st': 'yes', 'n': len(items), 'items': items, 'hid': _last_hidden.get(url, 0), 'hidk': _last_hidkind.get(url, {}), 'api': 1}


# 8.3: 🌐 사이트 추천 관련 영상 — 영상 페이지에 사이트가 넣어 둔 '관련 영상' (XVideos·XNXX는 페이지 안 JSON · 나머지는 페이지의 영상 카드)
_rel_cache = OrderedDict()
_XV_REL = re.compile(r'video_related=(\[.*?\]);')


def related_of(url):
    sp = urlsplit(url)
    if sp.scheme not in ('http', 'https') or not host_ok(url):
        return {'ok': False, 'why': 'site'}
    hit = _rel_cache.get(url)
    if hit and time.time() - hit[0] < 1800:
        return hit[1]
    try:
        tx = txxx_related(url)
    except Exception:
        tx = None
    if tx:
        out = {'ok': True, 'items': screen(tx, url)[:40]}
        out['ok'] = bool(out['items'])
        _rel_cache[url] = (time.time(), out)
        return out
    code, page, final = fetch(url)
    if code != 200:
        return {'ok': False, 'why': str(code)}
    base, me = f'{sp.scheme}://{sp.netloc}', url.split('#')[0].rstrip('/')
    items = []
    m = _XV_REL.search(page)
    if m:
        try:
            for v in json.loads(m.group(1)):
                if isinstance(v, dict) and v.get('u'):
                    it = {'href': urljoin(base, v['u']), 'title': H.unescape(v.get('tf') or v.get('t') or ''), 'thumb': v.get('i') or '', 'dur': v.get('d') or ''}
                    if v.get('ipu'):
                        it['pv'] = v['ipu']
                    items.append(it)
        except (ValueError, TypeError, AttributeError):
            items = []
    if not items:
        host = (sp.hostname or '').lower().removeprefix('www.')
        seen = set()
        for it in preview_items(page, final or url):
            h2 = it['href'].split('#')[0].rstrip('/')
            t = (it.get('title') or '').strip().lower()
            if h2 == me or not t or t in seen or re.search(r'\.(?:jpe?g|png|webp|gif)$', h2, re.I):
                continue
            if (urlsplit(h2).hostname or '').lower().removeprefix('www.') != host or not VIDEO_HREF.search(urlsplit(h2).path + ('?' + urlsplit(h2).query if urlsplit(h2).query else '')):
                continue
            seen.add(t)
            items.append(it)
    items = screen([it for it in items if it['href'].split('#')[0].rstrip('/') != me], url)[:40] if items else []
    out = {'ok': bool(items), 'items': items}
    _rel_cache[url] = (time.time(), out)
    while len(_rel_cache) > 500:
        _rel_cache.popitem(last=False)
    return out


def judge_madou(url):
    code, html, final = fetch(url)
    if code != 200:
        return None
    items = [it for it in extract(html, final or url, limit=LIMIT, loose=True)
             if urlsplit(it['href']).path.endswith('.html') and not MADOU_SKIP.search(it['title']) and not KO_SKIP_MINOR.search(it['title'])]
    if not items:
        return {'st': 'no', 'why': 'text'}
    items = screen(items, url)
    return {'st': 'yes', 'n': len(items), 'items': items, 'hid': _last_hidden.get(url, 0), 'hidk': _last_hidkind.get(url, {})}


# 6.9: 사이트가 공개로 내놓은 새 영상 알림(RSS) — 검색 화면은 접속 검사로 막혀도 이건 열려 있는 곳 (Jable)
def judge_rss(url):
    code, body, final = fetch(url)
    if code != 200 or '<rss' not in body[:2000]:
        return None
    items = []
    for it in re.findall(r'<item>(.*?)</item>', body, re.S)[:LIMIT]:
        g = lambda tag: (re.search(r'<%s>\s*(?:<!\[CDATA\[)?\s*(.*?)\s*(?:\]\]>)?\s*</%s>' % (tag, tag), it, re.S) or [None, ''])[1]
        t = re.sub(r'\s+', ' ', H.unescape(re.sub(r'<[^>]+>', ' ', g('title')))).strip()
        img = re.search(r'<img[^>]+src="([^"]+)"', g('description'))
        link = g('link').strip()
        if link.startswith('https://') and img and len(t) >= 4:
            items.append({'href': link, 'title': t[:140], 'thumb': H.unescape(img.group(1)), 'dur': ''})
    if not items:
        return {'st': 'no', 'why': 'rss'}
    items = screen(items, url)
    return {'st': 'yes', 'n': len(items), 'items': items, 'hid': _last_hidden.get(url, 0), 'hidk': _last_hidkind.get(url, {})}


# 6.7: WordPress 사이트 — 화면에서 카드를 못 읽으면 WordPress가 공개로 여는 글 목록(/wp-json)으로 받음
def judge_wp(url):
    u = urllib.parse.urlsplit(url)
    q = (urllib.parse.parse_qs(u.query).get('s') or [''])[0].strip()
    if not q:
        return None
    api = f'{u.scheme}://{u.netloc}/wp-json/wp/v2/posts?search={urllib.parse.quote(q)}&per_page={LIMIT}&_embed=wp:featuredmedia'
    code, body, _ = fetch(api)
    if code != 200 or not body.lstrip().startswith('['):
        return None
    items = []
    for x in json.loads(body):
        t = re.sub(r'<[^>]+>', '', H.unescape((x.get('title') or {}).get('rendered') or '')).strip()
        med = ((x.get('_embedded') or {}).get('wp:featuredmedia') or [{}])[0] or {}
        sz = (med.get('media_details') or {}).get('sizes') or {}
        th = (sz.get('medium') or sz.get('medium_large') or {}).get('source_url') or med.get('source_url') or ''
        if x.get('link') and len(t) >= 4 and th:
            items.append({'href': x['link'], 'title': t[:140], 'thumb': th, 'dur': ''})
    if not items:
        return {'st': 'no', 'why': 'wp'}
    items = screen(items, url)
    return {'st': 'yes', 'n': len(items), 'items': items, 'hid': _last_hidden.get(url, 0), 'hidk': _last_hidkind.get(url, {})}


def judge(url, lang=None):
    if (urllib.parse.urlsplit(url).hostname or '').lower().endswith('redgifs.com'):
        try:
            r = judge_redgifs(url)
        except Exception:
            r = None
        if r:
            return r
    if (urllib.parse.urlsplit(url).hostname or '').lower().removeprefix('www.') == 'madou.club':
        try:
            r = judge_madou(url)
        except Exception:
            r = None
        if r:
            return r
    if (urllib.parse.urlsplit(url).hostname or '').lower().removeprefix('www.') == 'fans-sokuhou.com':
        try:
            r = judge_fanssoku(url)
        except Exception:
            r = None
        if r:
            return r
    if re.match(r'https://www\.xvideos\.com/profiles/[A-Za-z0-9_-]+/videos/new/\d+$', url):   # 8.2: 📺 구독한 XVideos 업로더
        try:
            return judge_xvchan(url)
        except Exception:
            return {'st': 'unk', 'why': 'err'}
    if re.search(r'/rss/?$', urllib.parse.urlsplit(url).path):
        try:
            r = judge_rss(url)
        except Exception:
            r = None
        if r:
            return r
    r = judge_html(url, lang)
    if r.get('st') != 'yes' and r.get('why') != '404':   # 8.4: 화면이 막히거나 못 읽으면 공식 API로
        try:
            a = api_search(url)
        except Exception:
            a = None
        if a and a['st'] == 'yes':   # API도 못 찾으면 원래 결과(막힘 등) 그대로
            return a
    # 6.10: SunPorno — 검색 주소(/s/)는 접속 검사로 막혀도 태그 주소(/tags/…/)는 열려 있음 → 전체 말 태그 → 첫 단어 태그
    sp = urllib.parse.urlsplit(url)
    if r.get('st') != 'yes' and (sp.hostname or '').lower().endswith('sunporno.com') and sp.path.startswith('/s/'):
        q = urllib.parse.unquote_plus(sp.path[3:].strip('/')).lower()
        dash = lambda x: re.sub(r'[^a-z0-9]+', '-', x).strip('-')
        for slug in dict.fromkeys([dash(q), dash(q.split()[0] if q.split() else '')]):
            if slug:
                t = judge_html(f'{sp.scheme}://{sp.netloc}/tags/{slug}/', lang)
                if t.get('st') == 'yes':
                    for it in t.get('items') or []:
                        it['title'] = re.sub(r'^Porn Videos\s*', '', it['title'])
                    return t
    if r.get('st') != 'yes' and r.get('why') in ('few', 'js-or-empty') and '?s=' in url:
        try:
            w = judge_wp(url)
        except Exception:
            w = None
        if w:
            return w
    if r.get('st') == 'yes' and (sp.hostname or '').lower().removeprefix('www.') == '91porn.com':
        try:
            add_91pv(r.get('items') or [], f'{sp.scheme}://{sp.netloc}')
        except Exception:
            pass
    return r


# 7.2: 91Porn — 사이트 스크립트(/js/rotator.js)에 적힌 미리보기 주소 규칙 ('…/thumb/'+번호+'.mp4')을 읽어 씀 · 하루 한 번 새로 읽음
_91pv = {'pre': '', 'at': 0}
_91RE = re.compile(r'''src=["'](https://[a-z0-9.-]+/thumb/)'\s*\+\s*video_id\s*\+\s*'\.mp4''')


def add_91pv(items, base):
    if time.time() - _91pv['at'] > 86400:
        _91pv['at'] = time.time()
        code, body, _ = fetch(base + '/js/rotator.js')
        m = _91RE.search(body or '') if code == 200 else None
        if m:
            _91pv['pre'] = m.group(1)
    if not _91pv['pre']:
        return
    for it in items:
        m = re.search(r'/thumb/(\d+)\.jpg', it.get('thumb') or '')
        if m and not it.get('pv'):
            it['pv'] = _91pv['pre'] + m.group(1) + '.mp4'


def judge_html(url, lang=None):
    q = urllib.parse.urlsplit(url)
    if (q.hostname or '').endswith('reddit.com') and '/search' in q.path:
        return judge_reddit(url)
    if (q.hostname or '').lower().removeprefix('www.') in TXXX_NET:
        return judge_txxx(url)
    code, html, final = fetch(url, lang) if lang else fetch(url)
    if 'warning.or.kr' in final or GEO_BLOCK.search(html[:80000]):
        return {'st': 'unk', 'why': 'geo'}          # 한국 통신사 차단(VPN 꺼짐) 또는 VPN 위치에서 막힘
    if code == 404:
        return {'st': 'no', 'why': '404'}
    if BLOCKED.search(html[:60000]) or code in (401, 403, 429, 503):
        return {'st': 'unk', 'why': 'blocked', 'code': code}
    # 검색어 없이 첫 화면으로 튕기면 결과 없음
    if urllib.parse.urlsplit(final).path in ('', '/') and q.path not in ('', '/') and not urllib.parse.urlsplit(final).query:
        return {'st': 'no', 'why': 'redirect-home'}
    if code >= 400:
        return {'st': 'unk', 'code': code}
    body = re.sub(r'<script\b.*?</script>|<style\b.*?</style>', ' ', html, flags=re.S | re.I)
    text = re.sub(r'<[^>]+>', ' ', body)
    if NO_RESULT.search(text[:400_000].lower()):          # 휴대폰 CPU 절약: 앞부분만 확인 (안내 문구는 위쪽에 있음)
        return {'st': 'no', 'why': 'text'}
    items = preview_items(html, final or url)
    hid = _last_hidden.get(final or url, 0)
    hidk = _last_hidkind.get(final or url, {})
    if len(items) >= 3:
        return {'st': 'yes', 'n': len(items), 'items': items, 'hid': hid, 'hidk': hidk}
    links = {m for m in ITEM.findall(body) if m.split('?')[0] != q.path}
    n = max(len(links), len(items))
    # 앱처럼 화면을 자바스크립트로 그리는 사이트는 HTML에 링크가 없음
    if n >= 4:
        return {'st': 'yes', 'n': n, 'items': items, 'hid': hid, 'hidk': hidk}   # 10.4: 숨긴 수도 같이 (정식 작품만 남기는 사이트는 2~3개만 남을 수 있음)
    if len(text.strip()) < 3000 or n == 0:
        return {'st': 'unk', 'why': 'js-or-empty', 'n': n}
    return {'st': 'unk', 'why': 'few', 'n': n}


# 10.1: 🔌 사이트별 차단기 (Netflix Hystrix·pybreaker 방식) — 연결 오류가 3번 이어진 사이트는 2분 쉼 (또 그러면 4·8·16분)
#       → 죽은 사이트 때문에 검색마다 30초씩 기다리지 않음. 여러 사이트가 한꺼번에 끊기면(VPN 꺼짐 등) 사이트 탓이 아니라서 안 쉼
_brk, _brk_lock, _err_hosts = {}, threading.Lock(), OrderedDict()
BRK_FAILS, BRK_BASE, BRK_MAXLV, NET_DOWN = 3, 120, 4, 8


def _brk_host(url):
    return (urllib.parse.urlsplit(url).hostname or '').lower()


def brk_open(host):
    with _brk_lock:
        b = _brk.get(host)
        return bool(b and b[1] > time.time())


def brk_note(host, err):
    now = time.time()
    with _brk_lock:
        b = _brk.setdefault(host, [0, 0, 0])   # [이어진 실패 수, 쉬는 끝 시각, 단계]
        if not err:
            _brk[host] = [0, 0, 0] if b[1] < now else b
            return
        _err_hosts[host] = now
        for h in [h for h, t in _err_hosts.items() if now - t > 30]:
            del _err_hosts[h]
        if len(_err_hosts) >= NET_DOWN:   # 30초 안에 8곳 넘게 끊김 = 내 쪽 연결 문제 → 아무도 안 쉬게
            for x in _brk.values():
                x[0], x[1] = 0, 0
            return
        b[0] += 1
        if b[0] >= BRK_FAILS:
            b[2] = min(b[2] + 1, BRK_MAXLV)
            b[1] = now + BRK_BASE * 2 ** (b[2] - 1)
            b[0] = 0


def brk_reset():
    with _brk_lock:
        _brk.clear(); _err_hosts.clear()


# 10.1: ⚡ 지난 결과 먼저 (stale-while-revalidate · HTTP 캐시·SWR 방식) — 10분~1시간 된 결과는 바로 돌려주고 뒤에서 새로 받음
SWR_MAX = 3600
_refreshing = set()


def _judge_store(key, url, lang):
    host = _brk_host(url)
    if brk_open(host):
        return {'st': 'unk', 'why': 'resting', 'err': 1}
    try:
        res = judge(url, lang)
    except Exception as e:
        res = {'st': 'unk', 'why': type(e).__name__, 'err': 1}
    brk_note(host, bool(res.get('err')))
    with _cache_lock:
        _cache[key] = (time.time(), res)
        _cache.move_to_end(key)
        if res.get('st') == 'yes':
            _cache_dirty[0] = True
        while len(_cache) > CACHE_MAX:
            _cache.popitem(last=False)
    return res


def _refresh_bg(key, url, lang):
    try:
        _judge_store(key, url, lang)
    finally:
        with _cache_lock:
            _refreshing.discard(key)


def wait_fresh(url, lang=None, limit=25):
    # 12.4: 뒤에서 새로 받는 중이면 끝날 때까지 기다림 → 이어서 부르는 check()는 새 결과를 받음
    key = url + ('|' + lang if lang else '')
    end = time.time() + limit
    while time.time() < end:
        with _cache_lock:
            busy = key in _refreshing
        if not busy:
            return
        time.sleep(0.2)


_inflight = {}   # 12.3: 같은 주소를 동시에 두 번 받지 않음 (먼저 받는 쪽 결과를 같이 씀)
STATS = {'start': time.time(), 'judge': 0, 'hit': 0, 'stale': 0, 'shared': 0, 'disk': 0}


def cached_judge(url, lang=None):
    key = url + ('|' + lang if lang else '')
    with _cache_lock:
        hit = _cache.get(key)
        if hit:
            _cache.move_to_end(key)
    age = time.time() - hit[0] if hit else 1e9
    if hit and age < (20 if hit[1].get('err') else 600):   # 3.0: 연결 오류는 20초만 기억
        STATS['hit'] += 1
        return hit[1]
    if hit and not hit[1].get('err') and hit[1].get('st') == 'yes' and age < SWR_MAX:
        with _cache_lock:
            go = key not in _refreshing
            _refreshing.add(key)
        if go:
            threading.Thread(target=_refresh_bg, args=(key, url, lang), daemon=True).start()
        STATS['stale'] += 1
        return {**hit[1], 'stale': 1}   # 12.4: 화면이 알고 뒤에서 새로 받은 걸 다시 물어봄 (새 영상 놓치지 않게)
    with _cache_lock:
        ev = _inflight.get(key)
        mine = ev is None
        if mine:
            ev = _inflight[key] = threading.Event()
    if not mine:   # 12.3: 다른 요청이 지금 받는 중 → 기다렸다가 그 결과
        ev.wait(CHECK_WAIT)
        with _cache_lock:
            hit = _cache.get(key)
        if hit:
            STATS['shared'] += 1
            return hit[1]
        return _judge_store(key, url, lang)
    try:
        STATS['judge'] += 1
        return _judge_store(key, url, lang)
    finally:
        with _cache_lock:
            _inflight.pop(key, None)
        ev.set()


# 12.3: 💾 찾은 결과를 파일로도 기억 — 폰이 서버를 껐다 켜거나 [서버 업데이트] 뒤에도 1시간 안에 같은 검색은 바로 (뒤에서 새로 받아 바꿈)
CHECK_WAIT = 40
CACHE_FILE = os.path.join(ROOT, 'cache', 'judge.json.gz')
_cache_dirty = [False]


def cache_save():
    now = time.time()
    with _cache_lock:
        keep = [(k, t, r) for k, (t, r) in _cache.items() if r.get('st') == 'yes' and not r.get('err') and now - t < SWR_MAX][-600:]
        _cache_dirty[0] = False
    os.makedirs(os.path.dirname(CACHE_FILE), exist_ok=True)
    tmp = CACHE_FILE + '.tmp'
    with gzip.open(tmp, 'wt', encoding='utf-8') as f:
        json.dump({'v': 1, 'items': keep}, f, ensure_ascii=False)
    os.replace(tmp, CACHE_FILE)
    return len(keep)


def cache_load():
    try:
        with gzip.open(CACHE_FILE, 'rt', encoding='utf-8') as f:
            d = json.load(f)
    except (OSError, ValueError, EOFError):
        return 0
    now, n = time.time(), 0
    with _cache_lock:
        for k, t, r in d.get('items', []):
            if isinstance(k, str) and isinstance(r, dict) and now - float(t) < SWR_MAX and k not in _cache:
                _cache[k] = (float(t), r)
                n += 1
    STATS['disk'] = n
    return n


def cache_loop():
    while True:
        time.sleep(30)
        if _cache_dirty[0]:
            try:
                cache_save()
            except Exception:
                pass


# XVideos·XNXX는 요청 언어에 맞춰 제목을 번역해서 보여줌 (한국어로 바뀌면 일본 작품인지 알 수 없음)
# → 🇯🇵 일본만(o=1)일 때는 언어를 정하지 않고 받아서 '원래 제목'(일본 작품은 일본어)을 그대로 씀
#   (언어마다 검색 결과 순서까지 달라서, 한국어 결과에 원래 제목을 짝지어 붙이는 방식은 안 됨)
ORIG_HOSTS = ('xvideos.com', 'xnxx.com')


JS_SAFE = "-_.!~*'()"   # 화면(encodeURIComponent)과 같은 방식으로 인코딩


# 나라 표시 말은 빼지 않음 (빼면 그 나라 칸의 뜻이 없어짐)
KEEP_WORDS = {'brazilian', 'colombian', 'mexican', 'czech', 'russian', 'ukrainian', 'thai', 'vietnamese', 'pinay', 'japanese', 'chinese', 'korean',
              '国产', '日本', 'ไทย', 'việt', 'nam', 'uncensored', '無修正', '流出'}   # 3.7: 노모·流出은 필터라 절대 안 뺌
# 3.6: 강도 꾸밈말 — ✂ 때 이것부터 뺌 (주제 말은 지킴)
DROP_FIRST = {'hardcore', 'rough', 'ハード', '激しい', '激烈', '重口', 'sex', 'fuck', 'fucking', 'porn', 'セックス', '做爱'}   # 강도 말 · 어디에나 붙는 말


def shorter(url, w, keep=None):
    # 3.1: 모든 단어가 맞아야 찾아 주는 사이트용 — 끝 단어부터 하나씩 뺀 주소 (최대 2개)
    words = w.split()
    if len(words) < 2:
        return []
    forms = [(lambda ws: urllib.parse.quote(' '.join(ws), safe=JS_SAFE)),
             (lambda ws: re.sub(r'[^a-z0-9]+', '-', ' '.join(ws).lower()).strip('-'))]   # {dash} 주소 (SxyPrn 등)
    for f in forms:
        enc = f(words)
        if enc and enc in url:
            mods = [x for x in words if x.lower() in DROP_FIRST]
            if mods and keep is None and len(words) > len(mods):   # 0단계: 꾸밈말만 다 빼기 (주제 말은 그대로)
                core = [x for x in words if x.lower() not in DROP_FIRST]
                first = url.replace(enc, f(core), 1)
                return [first] + [url.replace(enc, f(words[:i] + words[i + 1:]), 1) for i, x in enumerate(words) if x.lower() not in KEEP_WORDS and x.lower() not in DROP_FIRST][:3]
            fixed = [x for x in words if x.lower() in KEEP_WORDS]
            free = [i for i, x in enumerate(words) if x.lower() not in KEEP_WORDS]
            if len(free) < 2:
                return []
            if keep == 1:   # 2단계: (나라 말 +) 단어 하나씩만
                return [url.replace(enc, f([x for j, x in enumerate(words) if j == i or x.lower() in KEEP_WORDS]), 1) for i in free][:4]
            # 1단계: 단어를 하나씩 뺀 주소들 (최대 4개) — 어느 단어가 걸림돌인지 몰라서 다 해 보고 결과가 가장 많은 것
            return [url.replace(enc, f(words[:i] + words[i + 1:]), 1) for i in free][:4]
    return []


def check(url, ctl, orig=False, w=''):
    host = (urllib.parse.urlsplit(url).hostname or '').lower()
    if orig and host.endswith(ORIG_HOSTS):
        res = cached_judge(url, '*')
        res = {**res, 'items': [{**it, 'orig': it['title']} for it in res.get('items', [])]} if res.get('items') else res
    else:
        res = cached_judge(url)
    # 3.1: 결과가 없으면 검색어를 줄여서 다시 (버튼도 그 주소로 열리게 alt를 돌려줌)
    if res['st'] != 'yes' and res.get('why') in ('text', '404', 'js-or-empty', 'few', 'redirect-home', 'api'):
        from concurrent.futures import ThreadPoolExecutor
        for keep in (None, 1):   # 단어 하나 빼기 → 그래도 없으면 단어 하나씩 (단어가 3개 이상일 때만)
            if keep == 1 and len([x for x in w.split() if x.lower() not in KEEP_WORDS]) < 3:
                break
            alts = [a for a in shorter(url, w, keep) if host_ok(a)]
            if not alts:
                break
            with ThreadPoolExecutor(len(alts)) as ex:
                got = [(a, r2) for a, r2 in zip(alts, ex.map(cached_judge, alts)) if r2['st'] == 'yes']
            if got:
                # 꾸밈말이 있었으면 '꾸밈말만 뺀 검색'(맨 앞 후보)이 5개 이상일 때 그걸 씀 — 주제 말을 지키려고
                first_ok = keep is None and any(x.lower() in DROP_FIRST for x in w.split()) and got[0][0] == alts[0] and len(got[0][1].get('items', [])) >= 5
                a, r2 = got[0] if first_ok else max(got, key=lambda x: len(x[1].get('items', [])))
                return {**r2, 'alt': a}
    # '없음' 판정은 대조 검색(흔한 단어)이 '있음'으로 나올 때만 믿음
    # → 사이트 주소 형식이 바뀌었거나 봇 차단으로 404가 나는 경우를 '없음'으로 잘못 숨기지 않게
    if res['st'] == 'no' and ctl and ctl != url and host_ok(ctl):
        if cached_judge(ctl)['st'] != 'yes':
            return {'st': 'unk', 'why': 'control-failed'}
    return res


# ── 3.5: 🗂 품번 모음 — X(트위터) 제작사 계정 글에서 품번·제목·발매일을 모음 ──
# 로그인 없이 계정 첫 화면에서 최근 글 번호(약 5개)를 읽고, 글마다 공개 임베드용 주소로 내용을 받음.
# 한 시간마다 자동 (서버가 켜져 있는 동안) + 화면에서 '지금 새로고침'. 가져오는 곳은 x.com · cdn.syndication.twimg.com 고정
CODES_FILE = os.path.join(ROOT, 'codes.json')
CODES_EVERY = 3600
_codes_lock = threading.Lock()
ACC_RE = re.compile(r'^[A-Za-z0-9_]{1,15}$')
CODE_TXT = re.compile(r'\b([A-Z]{2,6})-?(\d{3,5})\b')


def codes_load():
    try:
        d = json.load(open(CODES_FILE, encoding='utf-8'))
    except Exception:
        d = {}
    d.setdefault('accounts', ['toyohikofficial'])
    d.setdefault('items', [])
    d.setdefault('at', 0)
    d.setdefault('kinds', {})   # 4.0: 계정 성격 — 'new' 신규 위주 · 'pop' 인기·리뷰
    return d


def codes_save(d):
    tmp = CODES_FILE + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(d, f, ensure_ascii=False)
    os.replace(tmp, CODES_FILE)


def cid_to_code(cid):
    # FANZA 상품 번호 → 품번: h_1293pqj004 → PQJ-004 · btbr00002 → BTBR-002
    c = re.sub(r'^(?:h_\d+|\d+)', '', cid.lower())
    m = re.match(r'([a-z]{2,8})(\d{2,6})', c)
    return f'{m.group(1).upper()}-{int(m.group(2)):03d}' if m else ''


def parse_post(acc, pid, d):
    text = d.get('text') or ''
    urls = [u.get('expanded_url') or '' for u in (d.get('entities') or {}).get('urls', [])]
    codes, link = [], ''
    for u in urls:
        m = re.search(r'(?:cid=|[?&]id=)([a-z0-9_]+)', u)
        if m and ('dmm.co.jp' in u or 'fanza' in u):
            c = cid_to_code(m.group(1))
            if c and c not in codes:
                codes.append(c); link = link or u
    for a, n in CODE_TXT.findall(text):
        c = f'{a}-{int(n):03d}'
        if c not in codes:
            codes.append(c)
    brackets = re.findall(r'【([^】]+)】', text)
    label = ''
    if brackets and re.search(r'最新作|発売|情報|配信', brackets[0]):
        label = brackets.pop(0).split('・')[0]
    title = brackets[0] if brackets else re.sub(r'https?://\S+', '', text).strip().split('\n')[0][:80]
    dates = re.findall(r'(\d{1,2}/\d{1,2})\s*([^\s/]*(?:発売|配信)[^\s/]*)', text)
    return {'id': pid, 'acc': acc, 'at': d.get('created_at', ''), 'label': label, 'title': title, 'codes': codes,
            'link': link, 'dates': [' '.join(x) for x in dates][:3], 'text': text[:400]}


def codes_refresh(force=False):
    with _codes_lock:
        d = codes_load()
        if not force and time.time() - d['at'] < CODES_EVERY:
            if any(not (it.get('ko') or it.get('ko_skip') or it.get('ko_try', 0) >= 3) for it in d['items'][:50]) and codes_fill_ko(d, 5):
                codes_save(d)   # 예전에 모은 글도 설명 채우기 (조금씩)
            return d, 0
        seen = {it['id'] for it in d['items']}
        added = 0
        for acc in d['accounts']:
            if not ACC_RE.match(acc):
                continue
            try:
                code, h, _ = fetch('https://x.com/' + acc)
            except Exception:
                continue
            ids = sorted(set(re.findall(r'/%s/status/(\d{10,25})' % re.escape(acc), h, re.I)), reverse=True)[:10]
            for pid in ids:
                if pid in seen:
                    continue
                try:
                    c2, body, _ = fetch(f'https://cdn.syndication.twimg.com/tweet-result?id={pid}&token=a&lang=ja')
                    post = json.loads(body) if c2 == 200 else None
                except Exception:
                    post = None
                if not post or not post.get('text'):
                    continue
                d['items'].insert(0, parse_post(acc, pid, post)); seen.add(pid); added += 1
        d['items'] = sorted(d['items'], key=lambda x: x.get('at', ''), reverse=True)[:3000]
        d['at'] = time.time()
        codes_fill_ko(d)
        codes_save(d)
        return d, added


# 작품 한 줄 한글 설명 (제목 번역) — 구글 번역 → 안 되면 MyMemory · 한 번 번역하면 codes.json에 저장
# 학교·교복·어린 여자를 떠올리게 하는 제목은 설명을 만들지 않음 (보이는 건 거르는 말 기준 그대로)
KO_SKIP_MINOR = re.compile(r'J系|ＪＫ|\bJK\b|女子校生|女子高生|女子学生|学生|生徒|制服|メスガキ|ロリ|少女|幼|児童|園児|ランドセル|小[○●〇◯]?生|中[○●〇◯]?生|女子[○●〇◯]生|J[○●〇◯]|女子校|学園|教室|放課後|部活|修学旅行|保健室|担任|教え子|teacher and student|classroom|school ?girl|student|high ?school|\bloli|little girl|\bchild|\bminor\b', re.I)
# 4.6: 비동의·가족(의붓 포함) 설정 제목도 한글 설명을 만들지 않음 → 화면에 '✏ 직접 입력 필요'
KO_SKIP_NONCON = re.compile(r'レイプ|レ[●○〇◯]プ|強姦|輪姦|輪[●○〇◯]|凌辱|陵辱|鬼畜|監禁|拉致|痴漢|痴[●○〇◯]|睡眠|昏睡|泥酔|催眠|洗脳|脅迫|弱みを握|\brap(?:e|ed|ing)\b|forced(?! orgasm)|non ?consent|molest|abduct|kidnap|hypno|drugged|unconscious|asleep|blackmail', re.I)
KO_SKIP_FAMILY = re.compile(r'近親|義母|義父|義姉|義妹|義兄|義弟|継母|継父|実母|実父|実姉|実妹|実兄|実弟|母親|お母さん|息子|娘|姉妹|姉弟|兄妹|叔母|伯母|叔父|伯父|甥|姪|連れ子|\bstep ?(?:mom|mother|dad|father|sister|sis|brother|bro|daughter|son|family)|\bincest\b|\bmother\b|\bdaughter\b|\bsister\b|\bfather\b|\bbrother\b|\baunt\b|\buncle\b|\bcousin\b|\bniece\b|\bnephew\b|in[- ]law', re.I)


class _Skip:
    @staticmethod
    def search(t):
        return KO_SKIP_MINOR.search(t) or KO_SKIP_NONCON.search(t) or KO_SKIP_FAMILY.search(t)


KO_SKIP = _Skip()


# 번역기가 어색하게 옮기는 업계 말 바로잡기 (일본어 → 미리 바꿈 · 한국어 → 뒤에서 바꿈)
JA_FIX = {'ボテ腹': '大きなお腹の', '肉便器': '精液便所', '膣出し': '中出し', '種付け': '中出し', 'ハメ撮り': 'POV撮影', '寝取られ': 'NTR', 'イラマ': 'ディープスロート'}
KO_FIX = {'고기 변기': '육변기', '고기변기': '육변기', '정액 변소': '육변기', '질 내 사정': '질내사정', '질내 사정': '질내사정', '내사정': '질내사정', '질질내사정': '질내사정'}


def ko_fix(out):
    for a, b in KO_FIX.items():
        out = out.replace(a, b)
    return out


def ko_line(text):
    for a, b in JA_FIX.items():
        text = text.replace(a, b)
    text = re.sub(r'\s+', ' ', text).strip()[:200]
    if not text:
        return ''
    q = urllib.parse.quote(text)
    try:
        c, body, _ = fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=ko&dt=t&q=' + q)
        if c == 200 and body.lstrip().startswith('['):
            out = ''.join(seg[0] for seg in json.loads(body)[0] if seg and seg[0]).strip()
            if out:
                return ko_fix(out)[:120]
    except Exception:
        pass
    try:
        src_l = 'ja' if re.search(r'[\u3040-\u30ff\u4e00-\u9fff]', text) else 'en'
        c, body, _ = fetch(f'https://api.mymemory.translated.net/get?langpair={src_l}|ko&q=' + q)
        if c == 200:
            out = (json.loads(body).get('responseData') or {}).get('translatedText') or ''
            if out and 'MYMEMORY WARNING' not in out and 'QUERY LENGTH' not in out:
                return ko_fix(H.unescape(out).strip())[:120]
    except Exception:
        pass
    return ''



# 11.1: 🇰🇷 검색 결과 카드 제목 한 줄 번역 — 여러 제목을 줄바꿈으로 묶어 한 번에 (같은 번역기 · 기억해 두고 다시 안 물음)
_kot_cache = OrderedDict()
KOT_MAX = 60   # 한 번에 받는 제목 수


def ko_titles(titles, sl='auto'):
    sl = sl if re.fullmatch(r'[a-z]{2}(?:-[A-Z]{2})?', sl or '') else 'auto'
    titles = [re.sub(r'\s+', ' ', str(t or '')).strip()[:160] for t in titles][:KOT_MAX]
    out = {t: _kot_cache[(sl, t)] for t in titles if (sl, t) in _kot_cache}
    todo = [t for t in dict.fromkeys(titles) if t and t not in out and not re.search(r'[가-힣]', t)]
    chunk, chunks = [], []
    for t in todo:
        if chunk and (len(chunk) >= 25 or sum(len(x) + 1 for x in chunk) + len(t) > 1500):
            chunks.append(chunk); chunk = []
        chunk.append(t)
    if chunk:
        chunks.append(chunk)
    def run(ch):
        src = '\n'.join(ch)
        for a_, b_ in JA_FIX.items():
            src = src.replace(a_, b_)
        try:
            c, body, _ = fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=' + sl + '&tl=ko&dt=t&q=' + urllib.parse.quote(src))
            if c != 200 or not body.lstrip().startswith('['):
                return
            lines = ''.join(seg[0] for seg in json.loads(body)[0] if seg and seg[0]).split('\n')
        except Exception:
            return
        if len(lines) != len(ch):   # 줄이 안 맞으면 잘못 짝지을 수 있어서 → 반씩 나눠 다시 (하나면 버림)
            if len(ch) > 1:
                run(ch[:len(ch) // 2]); run(ch[len(ch) // 2:])
            return
        for t, k in zip(ch, lines):
            k = ko_fix(k.strip())[:140]
            if k and k != t:
                out[t] = k
                _kot_cache[(sl, t)] = k
    for ch in chunks:
        run(ch)
    while len(_kot_cache) > 20000:
        _kot_cache.popitem(last=False)
    return {t: out[t] for t in titles if t in out}

AUTO_KO = True    # 4.6: 자동 한글 설명 다시 켬 (사용자 선택) · 아래 KO_SKIP 제목은 설명 안 만들고 사용자가 ✏ 직접 씀


def codes_fill_ko(d, limit=15):
    if not AUTO_KO:
        return 0
    # 설명이 없는 글만 · 한 번에 limit개까지 (서버가 켜져 있으면 다음 번에 이어서)
    n = 0
    for it in d['items']:
        if n >= limit:
            break
        if it.get('ko') or it.get('ko_skip') or it.get('ko_try', 0) >= 3 or not it.get('title'):
            continue
        if KO_SKIP.search(it.get('title', '')):
            it['ko_skip'] = 1
            continue
        it['ko'] = ko_line(it.get('title', ''))
        if not it['ko']:
            it['ko_try'] = it.get('ko_try', 0) + 1
        n += 1
    return n


# 4.2: ✍ 품번 직접 추가 — 제목은 JAV 사이트에서 찾아서(영어 BestJavPorn → 일본어 AV01) 한글로 번역
TITLE_SRC = ('https://www.bestjavporn.com/?s={c}', 'https://www.av01.media/jp/search?q={c}')
TITLE_JUNK = re.compile(r'\[[^\]]*\]|【[^】]*】|uncensored|leaked|english sub\w*|chinese sub\w*|\bsub(?:bed|title)?\b', re.I)


def norm_code(c):
    c = c.strip().upper().replace('_', '-')
    m = re.match(r'^FC2[- ]?(?:PPV[- ]?)?(\d{5,8})$', c)
    if m:
        return 'FC2-PPV-' + m.group(1)
    m = re.match(r'^(91K?CM|[A-Z]{2,8})-?(\d{2,6})$', c)   # 5.1: 91CM-123 (91制片厂)
    return f'{m.group(1)}-{m.group(2)}' if m else ''


# 5.1: 중화권 제작사 품번 — 제목을 찾을 곳이 마땅치 않아서, 못 찾아도 지우지 않음 (✏ 직접 쓰기)
CN_CODE = re.compile(r'^(?:MD|MDX|MDL|MDSR|MSD|MAD|MDAG|MDWP|MDHS|PMC|PME|PMS|PMX|PMTC|TMW|TMG|TMP|TML|TMY|XKG|XKVP|XKQP|XK|JDBC|JDSY|JDXYX|JD|91CM|91KCM)-', re.I)


_javdb_lock = threading.Lock()
_javdb_last = [0.0]
JAVDB_ITEM = re.compile(r'<div class="video-title">\s*<strong>([^<]+)</strong>\s*([^<]+)</div>')


def javdb_title(code):
    # 4.4: JavDB — 품번·일본어 제목이 따로 있어서 정확함 · 빨리 여러 번 부르면 잠깐 막아서 4초 간격
    with _javdb_lock:
        wait = 4 - (time.time() - _javdb_last[0])
        if wait > 0:
            time.sleep(wait)
        _javdb_last[0] = time.time()
        try:
            c, h, _ = fetch('https://javdb.com/search?q=' + urllib.parse.quote(code) + '&f=all')
        except Exception:
            return None
    if c != 200:
        return None
    key = re.sub(r'[-_ ]', '', code).lower()
    for m in JAVDB_ITEM.finditer(h):
        if re.sub(r'[-_ ]', '', m.group(1)).lower() == key:
            t = re.sub(r'\s+', ' ', H.unescape(m.group(2))).strip()
            cv = re.findall(r'<img[^>]+src="(https?://[^"]+)"', h[max(0, m.start() - 900):m.start()])   # 4.8: 바로 앞 표지
            return (re.sub(r'\s*(?:（ブルーレイディスク）|生写真\d+枚付き|\(Blu-ray\))', '', t).strip() or '', cv[-1] if cv else '')
    return ('', '')


def code_lookup(code):
    # 4.7: (제목, 표지, 막힌 이유) — BestJavPorn·AV01을 같이 물어보고 없으면 JavDB
    from concurrent.futures import ThreadPoolExecutor
    key = re.sub(r'[-_ ]', '', code).lower()
    q = urllib.parse.quote(code)
    def one(tpl):
        try:
            return cached_judge(tpl.format(c=q))
        except Exception:
            return {'st': 'unk'}
    with ThreadPoolExecutor(len(TITLE_SRC)) as ex:
        res = list(ex.map(one, TITLE_SRC))
    for r in res:
        for it in r.get('items') or []:
            if key in re.sub(r'[-_ ]', '', it['title'] + it['href']).lower():
                t = re.sub(re.escape(code), ' ', it['title'], flags=re.I)
                t = re.sub(r'\s+', ' ', TITLE_JUNK.sub(' ', t)).strip(' -—|:')
                if len(t) >= 4:
                    return t, it.get('thumb', ''), ''
    jt = javdb_title(code)
    if jt and jt[0]:
        return jt[0], jt[1], ''
    why = 'geo' if any(r.get('why') in ('geo', 'blocked') for r in res) and jt is None else ''
    return '', '', why


def code_title(code):
    return code_lookup(code)[0]


def codes_add_manual(codes, grp):
    with _codes_lock:
        d = codes_load()
        have = {c for it in d['items'] for c in it.get('codes', [])}
        n = 0
        for raw in codes:
            c = norm_code(raw)
            if not c or c in have:
                continue
            d['items'].insert(0, {'id': 'm:' + c, 'acc': grp, 'manual': 1, 'at': time.strftime('%Y-%m-%dT%H:%M:%S'), 'label': '', 'title': '',
                                  'codes': [c], 'link': '', 'dates': [], 'text': ''})
            have.add(c); n += 1
        codes_save(d)
    threading.Thread(target=codes_fill_manual, daemon=True).start()
    return n


_fill_busy = [False]


def codes_fill_manual():
    if _fill_busy[0]:
        return
    _fill_busy[0] = True
    try:
        _codes_fill_manual()
    finally:
        _fill_busy[0] = False


def _codes_fill_manual():
    # 제목 찾기 → 번역 (조금씩 저장해서 화면에서 바로 보이게)
    for _ in range(60):
        with _codes_lock:
            d = codes_load()
            now = time.time()
            # 4.7: 한 번도 안 찾아본 것부터 · 못 찾은 건 30분 뒤에 다시 (전에는 같은 4개만 계속 다시 찾아서 아래 것들이 안 됐음)
            todo = sorted([it for it in d['items'] if (it.get('manual') and not it.get('title') and it.get('t_try', 0) < 2
                           and now - it.get('t_at', 0) > (0 if not it.get('t_try') else 600))
                           or (it.get('title') and not it.get('thumb') and not it.get('th_try') and it.get('codes'))],
                          key=lambda x: (bool(x.get('title')), x.get('t_try', 0)))[:6]
        if not todo:
            break
        from concurrent.futures import ThreadPoolExecutor
        with ThreadPoolExecutor(3) as ex:
            got = dict(zip([it['id'] for it in todo], ex.map(lambda it: code_lookup(it['codes'][0]), todo)))
        with _codes_lock:
            d = codes_load()
            for it in d['items']:
                if it['id'] in got:
                    t, th, why = got[it['id']]
                    if it.get('title'):        # 표지만 찾던 것
                        it['th_try'] = 1
                    else:
                        it['title'] = t
                    if th and not it.get('thumb'):
                        it['thumb'] = th
                    if not it.get('title'):
                        it['t_try'] = it.get('t_try', 0) + 1
                        it['t_at'] = time.time()
                        it['t_why'] = why
            # 4.8: 직접 추가했는데 두 번 찾아도 없는 품번은 지움 (사이트가 막혀서 못 찾은 건 남김 → VPN 켜면 다시)
            d['items'] = [it for it in d['items'] if not (it.get('manual') and not it.get('title') and it.get('t_try', 0) >= 2 and it.get('t_why') != 'geo' and not CN_CODE.match((it.get('codes') or [''])[0]))]
            codes_fill_ko(d, 8)
            codes_save(d)
    with _codes_lock:
        d = codes_load()
        if codes_fill_ko(d, 40):
            codes_save(d)


def codes_view(d):
    # 거르는 말(HIDE_TITLE)에 걸리는 글은 화면에 안 보냄 — 미리보기와 같은 기준
    items = [it for it in d['items'] if not HIDE_TITLE.search(it.get('title', '') + ' ' + it.get('text', ''))]
    # 4.0: 같은 품번은 하나로 (여러 계정이 올렸으면 계정을 모두 적고, 설명·링크·발매일은 있는 것으로 채움)
    merged, by = [], {}
    for it in items:
        key = it['codes'][0] if it.get('codes') else 'id:' + it['id']
        if key in by:
            m = by[key]
            if it['acc'] not in m['accs']:
                m['accs'].append(it['acc'])
            for k in ('ko', 'link', 'label', 'memo'):
                if not m.get(k) and it.get(k):
                    m[k] = it[k]
            m['dates'] = m.get('dates') or it.get('dates') or []
            continue
        m = {**it, 'accs': [it['acc']]}
        by[key] = m; merged.append(m)
    return {'accounts': d['accounts'], 'kinds': d.get('kinds', {}), 'at': d['at'], 'items': merged, 'hid': len(d['items']) - len(items), 'dup': len(items) - len(merged)}


def codes_loop():
    while True:
        try:
            codes_refresh()
        except Exception:
            pass
        time.sleep(600)   # 10분마다 깨어나서 한 시간 지났으면 새로 읽음


# 4.1: 🎬 영상 파일 주소 — 우리 플레이어로 재생해서 장면 이동·±10초·이어보기·끝나면 다음
#   실측: XVideos·XNXX(mp4), XHamster(HLS)는 재생·이동 됨 / Pornhub HLS는 조각을 막아서 안 됨 → 그 외 사이트는 지금처럼 임베드
SRC_RULES = [
    (re.compile(r'(?:^|\.)(?:xvideos|xnxx)\.[a-z]+$'), [('mp4', re.compile(r"setVideoUrlHigh\('([^']+)'")), ('mp4', re.compile(r"setVideoUrlLow\('([^']+)'")), ('hls', re.compile(r"setVideoHLS\('([^']+)'"))]),
    (re.compile(r'(?:^|\.)xhamster\.[a-z]+$'), [('hls', re.compile(r'"(https?:[^"]+\.m3u8[^"]*)"'))]),
    (re.compile(r'(?:^|\.)(?:redtube|youporn|tube8|thumbzilla)\.[a-z]+$'), [('phmp4', re.compile(r'"videoUrl"\s*:\s*"([^"]*/media/mp4[^"]*)"'))]),
    (re.compile(r'(?:^|\.)eporner\.[a-z]+$'), [('epo', re.compile(r'(/dload/[A-Za-z0-9]+/(\d+)/[^"\'\s<>]+?-\d+p\.mp4)'))]),   # 5.7: 다운로드 주소(→ 영상 서버로 넘겨줌) · av1은 폰에서 안 될 수 있어서 뺌
    (re.compile(r'(?:^|\.)tnaflix\.[a-z]+$'), [('tna', re.compile(r'(https?://[^"\'\s]+-(?:720|480|360)p\.mp4[^"\'\s]*)'))]),
    # 5.9: YouJizz(화질 목록) · PornOne(<source>) · KVS 계열(get_file → 쿠키가 있어야 진짜 파일 주소로 넘겨줌 → 서버가 풀어 줌)
    (re.compile(r'(?:^|\.)youjizz\.com$'), [('yj', re.compile(r'"filename"\s*:\s*"(//(?![^"]*/_hls/)[^"]+?-\d+-(\d+)-\d+-h264\.mp4[^"]*)"'))]),   # _hls(조각 방식)는 빼고 mp4만
    (re.compile(r'(?:^|\.)pornone\.com$'), [('src', re.compile(r'<source[^>]+src="(https://[^"]+\.mp4[^"]*)"[^>]*res="(\d+)"'))]),
    (re.compile(r'(?:^|\.)(?:txxx\.com|txxx\.me|hclips\.com|hotmovs\.com|upornia\.com|vjav\.com)$'), [('txxx', None)]),
    # 6.1: 페이지에 파일 주소가 그대로 있는 곳 (pg = 서버 중계 · hls = 바로) · 실측으로 뺀 곳: JavDock(10초 맛보기만) · AV01(조각 막힘)
    (re.compile(r'(?:^|\.)(?:serviporno|porn300)\.com$'), [('pg', re.compile(r'<source src="(https://cdnst\d*\.(?:serviporno|porn300)\.com/videos/[^"]+?\.mp4[^"]*)"'))]),   # 11.0: PornDroids와 같은 회사 (Referer 없이도 206)
    (re.compile(r'(?:^|\.)porndroids\.com$'), [('pg', re.compile(r'<source src="(https://cdnst\d*\.porndroids\.com/[^"]+?\.mp4[^"]*)"'))]),   # 6.2
    (re.compile(r'(?:^|\.)luxuretv\.com$'), [('pg', re.compile(r'<source[^>]+src="(https://luxuretv\.com/cf-stream/[^"]+)"'))]),
    (re.compile(r'(?:^|\.)twistedasian\.com$'), [('pg', re.compile(r'<source[^>]+src="(https://[^"]+?\.mp4[^"]*)"'))]),
    (re.compile(r'(?:^|\.)fans-sokuhou\.com$'), [('pg', re.compile(r'<source src="(https://video\.twimg\.com/[^"]+?\.mp4[^"]*)"'))]),   # 7.8
    (re.compile(r'(?:^|\.)anyporn\.com$'), [('pg', re.compile(r'"contentUrl":\s*"(https://anyporn\.com/get_file/[^"]+?\.mp4/?[^"]*)"'))]),   # 12.2: 페이지 정보(contentUrl)의 파일 · 실측 됨
    (re.compile(r'(?:^|\.)xxxbunker\.com$'), [('frame', (re.compile(r'<iframe[^>]+data-src="(https://xxxbunker\.com/player/\d+)"'), re.compile(r'(https://relay\d*\.xxxbunker\.com/videos/[^"\'\s<>]+?\.mp4[^"\'\s<>]*)')))]),   # 12.2: 영상 창(/player/번호) 안의 mp4
    (re.compile(r'(?:^|\.)fyptt\.to$'), [('frame', (re.compile(r'<iframe[^>]+src="(https://fyptt\.to/fypttstr\.php\?[^"]+)"|data-src-no-ap="(https://fyptt\.to/fypttjwstr(?:hls)?\.php\?[^"]+)"'), re.compile(r'(https://stream\.fyptt\.to/[^"\'\s<>]+?\.(?:mp4|m3u8)[^"\'\s<>]*)')))]),   # 8.0: 영상 창(iframe) 안에 mp4 · 12.2: 새 창(HLS · 서버가 모든 곳 허용이라 화면이 바로 틀음)
    (re.compile(r'(?:^|\.)pornobrasil\.com$'), [('via', re.compile(r'<iframe[^>]+src="(https://(?:www\.xvideos\.com/embedframe/[a-z0-9]+|(?:www\.)?[a-z0-9.-]+/embed/\d+/?))"'))]),   # 11.4: 영상 창만 넣어 둔 곳
    (re.compile(r'(?:^|\.)amateurporn\.me$'), [('pg', re.compile(r'<source src="(/contents/videos/\d+/\d+/\d+\.mp4)"'))]),   # 11.2
    (re.compile(r'(?:^|\.)pornolandia\.xxx$'), [('mp4', re.compile(r'(https://videos\.pornolandia\.xxx/media/videos/[a-z0-9]+/\d+\.mp4)'))]),   # 10.9
    (re.compile(r'(?:^|\.)91porny\.com$'), [('hls', re.compile(r'data-src="(https://[^"]+?/index\.m3u8)"'))]),   # 10.8: 영상 서버가 CORS 허용 · Referer 없이 열림 → 화면이 바로 틀음
    (re.compile(r'(?:^|\.)tokyomotion\.net$'), [('pg', re.compile(r'<source src="(https://www\.tokyomotion\.net/vsrc/(?:hd|sd)/[a-z0-9]+)"'))]),   # 10.7: vsrc → 영상 서버로 넘겨줌 (Referer 필요)
    (re.compile(r'(?:^|\.)heavy-r\.com$'), [('pg', re.compile(r'<source[^>]+src="(https://[a-z0-9-]+\.heavy-r\.com/[^"]+?\.mp4[^"]*)"|(https:\\?/\\?/b-cdn\.heavy-r\.com\\?/vid\\?/[^"\'\s<>]+?\.mp4)'))]),   # 8.5 · 12.2: 페이지 정보에 \/로 적힌 주소 (H.264판 /vid/ · AV1판은 폰에 따라 안 나와서 안 씀)
    (re.compile(r'(?:^|\.)koreanpornmovie\.com$'), [('pg', re.compile(r'(https://koreanporn\.stream/[^"\'<>]+?\.mp4)'))]),
    (re.compile(r'(?:^|\.)tubeorigin\.com$'), [('hls', re.compile(r'(https://b-cdn\.tubeorigin\.com/[^"\'\s<>]+?\.m3u8)'))]),
    # 9.8: Nuvid(화질 목록 JSON) · Noodlemagazine(페이지의 window.playlist) — yt-dlp 방식 참고
    (re.compile(r'(?:^|\.)(?:nuvid\.(?:com|club)|drtuber\.com|vivatube\.com)$'), [('nuvid', None)]),   # 12.0: DrTuber·VivaTube도 같은 플레이어
    (re.compile(r'(?:^|\.)noodlemagazine\.com$'), [('src', re.compile(r'"file":"(https://[^"]+?\.mp4[^"]*)","label":"(\d+)"'))]),
    (re.compile(r'(?:^|\.)(?:porntrex\.com|zbporn\.tv|sexvid\.xxx|xgroovy\.com|amaporn\.com|rule34video\.com|xasiat\.com|perverttube\.com|javbangers\.com|pornditt\.com|analdin\.com|crocotube\.com|ah-me\.com|inxxx\.com|sunporno\.com|anysex\.com|mylust\.com|porngem\.com|pornid\.xxx|shooshtime\.com|3movs\.com|amateur8\.com|yaeby\.pro|cnnamador\.com|perfectgirls\.xxx|pornhat\.com|xozilla\.com|watchmygf\.me)$'), [('kvs', None)]),   # 11.9: Xozilla(넘겨주는 곳이 http → https로)·WatchMyGF (실측 8/8) · FPO는 또 4개 중 3개 403이라 사이트 플레이어로   # 11.2: 실측으로 받아지는 KVS 14곳 · FPO는 다시 재도 들쑥날쑥이라 뺌   # 11.0: JavBangers(PornTrex 계열)·Pornditt   # 실측: FPO(403)·XAsiat(못 풂)은 안 돼서 뺌
]
def _nv_json(u, page):
    req = urllib.request.Request(u, headers={'User-Agent': UA, 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'Referer': page})
    return json.loads(urllib.request.urlopen(req, timeout=20).read(BODY_MAX))


def nuvid_src(url):
    """9.8: Nuvid — 영상 번호로 화질 목록(JSON)을 받아 720p(hq) → 360p(lq) · 서버 중계
    12.0: 옛 창구(player_config_json)가 빈 값만 줘서 → 폰 페이지(m.)의 video_hash·hash_time으로 /player_config (사이트 플레이어와 같은 방법)
          DrTuber·VivaTube도 같은 회사 플레이어라 같이 (실측 3곳 다 됨)"""
    sp = urlsplit(url)
    m = re.search(r'/video/(\d+)', sp.path)
    if not m:
        return {'st': 'no'}
    host = (sp.hostname or '').lower()
    base = re.sub(r'^(?:www|m)\.', '', host)
    page = f'https://m.{base}{sp.path}'
    code, h, _ = fetch(page)
    hv = re.search(r'data-video_hash="([0-9a-f]+)"', h or '')
    ht = re.search(r'data-hash_time="(\d+)"', h or '')
    if code != 200 or not hv or not ht:
        return {'st': 'no'}
    d = _nv_json(f'https://m.{base}/player_config?video_hash={hv.group(1)}&hash_time={ht.group(1)}&video_id={m.group(1)}', page)
    files = d.get('files') if isinstance(d, dict) else None
    u2 = isinstance(files, dict) and (files.get('hq') or files.get('lq'))
    if not u2 or not u2.startswith('https://'):
        return {'st': 'no'}
    _vproxy_dyn[(urlsplit(u2).hostname or '').lower()] = time.time()
    return {'st': 'ok', 'kind': 'mp4', 'src': vp(u2, page)}


_vproxy_dyn = {}   # 5.9: 서버가 직접 풀어 준 영상 서버(KVS 등) → 3시간 동안만 중계 허락


_PRIVATE_HOST = re.compile(r'^(?:localhost|[\d.]+|\[[0-9a-f:.]+\]|.*\.(?:local|lan|home|internal|localdomain))$', re.I)


def epo_api(page, html_):
    """11.5: Eporner 원래 플레이어가 쓰는 /xhr/video 창구 → 720p 이하 중 가장 큰 mp4 (주소는 받은 쪽 IP에 묶여서 서버가 중계)"""
    h = re.search(r"EP\.video\.player\.hash\s*=\s*'([0-9a-f]{32})'", html_)
    v = re.search(r"EP\.video\.player\.vid\s*=\s*'([A-Za-z0-9]+)'", html_)
    if not h or not v:
        return None
    def b36(n):
        a, o = '0123456789abcdefghijklmnopqrstuvwxyz', ''
        while n:
            n, r = divmod(n, 36)
            o = a[r] + o
        return o or '0'
    hh = ''.join(b36(int(h.group(1)[i:i + 8], 16)) for i in range(0, 32, 8))
    api = f'https://www.eporner.com/xhr/video/{v.group(1)}?hash={hh}&domain=www.eporner.com&fallback=false&embed=true&supportedFormats=mp4'
    try:
        r = urllib.request.urlopen(urllib.request.Request(api, headers={'User-Agent': UA, 'Referer': page}), timeout=15)
        d = json.loads(r.read(500_000).decode('utf-8', 'ignore'))
    except Exception:
        return None
    c = {}
    for k, x in ((d.get('sources') or {}).get('mp4') or {}).items():
        m = re.match(r'(\d+)p', k)
        if m and isinstance(x, dict) and str(x.get('src', '')).startswith('https://'):
            c[int(m.group(1))] = x['src']
    if not c:
        return None
    return c[max([q for q in c if q <= 720] or [min(c)])]


def epo_dload_ok(u):
    """6.6: Eporner 다운로드 주소가 영상을 주는지 (로그인 화면으로 넘기면 False) — 1바이트만 받아 봄"""
    try:
        r = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA, 'Referer': 'https://www.eporner.com/', 'Range': 'bytes=0-0'}), timeout=12)
        try:
            ct = (r.headers.get('Content-Type') or '').lower()
            return '/login' not in urlsplit(r.geturl()).path and 'text/html' not in ct
        finally:
            r.close()
    except urllib.error.HTTPError as e:
        return e.code not in (401, 403)
    except Exception:
        return True   # 잠깐 안 되는 건 예전처럼 (재생하면서 다시 시도)


def vproxy_ok(host):
    # 6.4: IP 숫자 주소·localhost·내부망 이름은 절대 중계 안 함 (사이트 페이지가 집 공유기 같은 내부 주소를 적어 두는 경우 막기)
    if not host or _PRIVATE_HOST.match(host):
        return False
    t = _vproxy_dyn.get(host)
    if len(_vproxy_dyn) > 300:   # 오래된 허락은 정리 (끝없이 쌓이지 않게)
        now = time.time()
        for k in [k for k, v in _vproxy_dyn.items() if now - v > 10800]:
            _vproxy_dyn.pop(k, None)
    return bool(VPROXY_HOSTS.search(host)) or (t is not None and time.time() - t < 10800)


def vp(u, page):   # 우리 서버를 거치는 주소 (같은 곳이라 소리 분석도 됨)
    sp = urlsplit(page)
    return '/vproxy?u=' + urllib.parse.quote(u, safe='') + '&r=' + urllib.parse.quote(f'{sp.scheme}://{sp.hostname}/', safe='')


_KVS_Q = re.compile(r"video_(?:alt_)?url\d?\s*:\s*'([^']+)'\s*,\s*video_(?:alt_)?url\d?_text\s*:\s*'(\d+)p")
_KVS_SRC = re.compile(r'<source[^>]+src="([^"]*/get_file/[^"]+)"[^>]*(?:title|label)="(\d+)p')
_KVS_ANY = re.compile(r"video_url\s*:\s*'(https?://[^']*/get_file/[^']+)'")


def kvs_src(url):
    # 페이지를 쿠키와 함께 받고 → 720p 이하 중 가장 큰 get_file → 쿠키+Referer로 물어서 넘겨주는 진짜 주소(영상 서버)를 받음
    import http.cookiejar
    cj = http.cookiejar.CookieJar()
    op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    r = op.open(urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.8'}), timeout=20)
    h = r.read(3_000_000).decode('utf-8', 'ignore')
    cands = [(int(q), u) for u, q in _KVS_Q.findall(h) + _KVS_SRC.findall(h) if '/get_file/' in u]
    if not cands:
        cands = [(480, u) for u in _KVS_ANY.findall(h)]
    if not cands:
        return {'st': 'no'}
    q = max([x for x, _ in cands if x <= 720] or [min(x for x, _ in cands)])
    gf = urljoin(url, next(u for x, u in cands if x == q).replace('&amp;', '&'))
    loc = kvs_resolve(gf, cj, url)
    if not loc:
        return {'st': 'no'}
    if isinstance(loc, str) and '/hls/' in loc:   # 11.4: PerfectGirls·PornHat — 넘겨준 곳이 HLS 목록 (CORS 허용 · Referer 없이 열림) → 화면이 바로 틀음
        try:
            r3 = urllib.request.urlopen(urllib.request.Request(loc, headers={'User-Agent': UA}), timeout=20)
            if r3.read(64).lstrip().startswith(b'#EXTM3U') and r3.headers.get('Access-Control-Allow-Origin') == '*':
                return {'st': 'ok', 'kind': 'hls', 'src': loc}
        except Exception:
            pass   # 안 되면 예전처럼 서버 중계
    # 영상 서버 주소는 몇 번만 쓸 수 있는 곳이 있어서(XGroovy limit=2) → 재생·이동 요청마다 서버가 새로 받아 옴
    kid = format(abs(hash((url, time.time()))) % (1 << 48), 'x')
    _kvs_sess[kid] = (gf, cj, url, time.time())
    while len(_kvs_sess) > 60:
        _kvs_sess.popitem(last=False)
    return {'st': 'ok', 'kind': 'mp4', 'src': '/vproxy?k=' + kid}


_TXXX_ALPHA = 'АВСDЕFGHIJKLМNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,~'   # 앞 몇 글자는 러시아 글자(А·В·С·Е·М)
_B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/='


def txxx_dec(s):
    import base64
    s = ''.join(_B64[_TXXX_ALPHA.index(c)] if c in _TXXX_ALPHA else c for c in s)
    return base64.b64decode(s + '=' * (-len(s) % 4)).decode('utf-8', 'ignore')


def txxx_src(url):
    import http.cookiejar
    sp = urlsplit(url)
    m = re.search(r'/videos/(\d+)/', sp.path)
    if not m:
        return {'st': 'no'}
    api = f'https://{sp.hostname}/api/videofile.php?video_id={m.group(1)}&lifetime=8640000'
    r = urllib.request.urlopen(urllib.request.Request(api, headers={'User-Agent': UA, 'Referer': url}), timeout=20)
    lst = json.loads(r.read(200_000).decode('utf-8', 'ignore'))
    if not isinstance(lst, list) or not lst:
        return {'st': 'no'}
    pick = next((x for x in lst if 'hq' in str(x.get('format'))), lst[0])   # _hq.mp4 = 720p 쪽 (없으면 첫 것)
    path = txxx_dec(pick.get('video_url', ''))
    gf = urljoin(url, path)
    cj = http.cookiejar.CookieJar()
    if not gf.startswith('https://') or not kvs_resolve(gf, cj, url):
        return {'st': 'no'}
    kid = format(abs(hash((url, time.time()))) % (1 << 48), 'x')
    _kvs_sess[kid] = (gf, cj, url, time.time())
    while len(_kvs_sess) > 60:
        _kvs_sess.popitem(last=False)
    return {'st': 'ok', 'kind': 'mp4', 'src': '/vproxy?k=' + kid}


_kvs_sess = OrderedDict()   # 5.9: 재생 중인 KVS 영상 → (get_file 주소, 쿠키, 페이지, 시각)


class _KvsNoRedir(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


KVS_PV = re.compile(r'(?:^|\.)avjb\.com$')   # 10.4: 미리보기도 쿠키가 있어야 주는 KVS 사이트
_kvs_cj = {}


def kvs_cookies(host):   # 10.4: 그 사이트 첫 화면을 한 번 받아서 쿠키를 20분 기억 (브라우저가 처음 들어갈 때와 같음)
    hit = _kvs_cj.get(host)
    if hit and time.time() - hit[0] < 1200:
        return hit[1]
    import http.cookiejar
    cj = http.cookiejar.CookieJar()
    op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    op.open(urllib.request.Request(f'https://{host}/', headers={'User-Agent': UA, 'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8'}), timeout=20).read(200_000)
    _kvs_cj[host] = (time.time(), cj)
    return cj


def kvs_resolve(gf, cj, page):   # get_file → 진짜 영상 서버 주소 (쿠키+Referer가 있어야 넘겨줌)
    op2 = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj), _KvsNoRedir)
    try:
        r2 = op2.open(urllib.request.Request(gf, headers={'User-Agent': UA, 'Referer': page, 'Range': 'bytes=0-0'}), timeout=20)
        ok = r2.status in (200, 206) and 'video' in (r2.headers.get('Content-Type') or '') + 'video/mp4' * gf.split('?')[0].rstrip('/').endswith('.mp4')
        r2.close()
        # 6.2: 넘겨주지 않고 바로 주는 곳(XAsiat)은 쿠키가 있어야 받음 → 서버가 그 쿠키로 직접 받아 중계
        return ('cookie', gf) if ok else None
    except urllib.error.HTTPError as e:
        loc = e.headers.get('Location')
        if e.code not in (301, 302, 303, 307) or not loc:
            return None
    loc = urljoin(gf, loc)
    if loc.startswith('http://'):   # 11.9: Xozilla — 넘겨주는 주소가 http (https로 바꿔도 같은 곳으로 감 · 실측)
        loc = 'https://' + loc[7:]
    return loc if loc.startswith('https://') else None
_EPO_THUMBS = re.compile(r"seek\((\d+)\);[^\"]*\"><img[^>]+data-src=\"(https://[^\"]+?\.jpg)\"")
_XV_SPRITE = re.compile(r"setThumbSlideBig\('(https://[^']+?mozaique_full\.jpg)'\)")
VPROXY_HOSTS = re.compile(r'(?:^|\.)(?:rdtcdn|ypncdn|t8cdn|eporner|phncdn|xgroovy|analdin|pornditt)\.com$')   # 11.0: Pornditt 미리보기   # 7.9: Pornhub 미리보기(ew.phncdn)·XGroovy 미리보기도   # 5.0: Referer가 있어야 주는 곳만 서버가 중계   # 10.2: Analdin 미리보기
_src_cache = OrderedDict()


def via_src(fr):
    m = re.match(r'https://www\.xvideos\.com/embedframe/([a-z0-9]+)', fr)
    if m:
        return video_src(f'https://www.xvideos.com/video.{m.group(1)}/_')
    m = re.match(r'https://flashservice\.xvideos\.com/embedframe/(\d+)', fr)   # 11.6: 옛 숫자 번호
    if m:
        return video_src(f'https://www.xvideos.com/video{m.group(1)}/_')
    m = re.match(r'https://www\.eporner\.com/embed/([A-Za-z0-9]+)', fr)   # 11.6
    if m:
        return video_src(f'https://www.eporner.com/video-{m.group(1)}/')
    m = re.match(r'https://www\.youporn\.com/embed/(\d+)', fr)   # 11.6
    if m:
        return video_src(f'https://www.youporn.com/watch/{m.group(1)}/')
    if re.match(r'https://(?:www\.)?[a-z0-9.-]+/embed/\d+/?$', fr):
        try:
            return kvs_src(fr)
        except Exception:
            return {'st': 'err'}
    return {'st': 'no'}


_EMB_RE = re.compile(r'https://(?:www\.)?(?:pornhub\.com/embed/[a-z0-9]+|youporn\.com/embed/\d+|xvideos\.com/embedframe/[a-z0-9]+|redtube\.com/\?id=\d+)')


def video_src(url):
    out = _video_src(url)
    # 11.6: KoreanPornMovie — 자체 파일이 없는 글은 다른 사이트 영상 창(YouPorn·XVideos)을 넣어 둠 → 그 창의 영상으로
    if out.get('st') != 'ok' and re.match(r'https://(?:www\.)?koreanpornmovie\.com/', url):
        try:
            code, html_, _ = fetch(url)
            m = code == 200 and re.search(r'<iframe[^>]+src="(https://(?:www\.youporn\.com/embed/\d+|(?:www|flashservice)\.xvideos\.com/embedframe/[a-z0-9]+|www\.eporner\.com/embed/[A-Za-z0-9]+)[^"]*)"', H.unescape(html_))
            if m:
                o2 = via_src(m.group(1))
                if o2.get('st') == 'ok':
                    return o2
        except Exception:
            pass
    # 12.2: 파일을 못 찾았는데 페이지가 다른 큰 사이트 영상 창(Pornhub·YouPorn 등)을 넣어 둔 글이면 → 그 영상 창 주소를 같이 알려 줌 (화면이 그 창으로 틀음)
    if out.get('st') != 'ok' and not out.get('embed') and next((r for hre, r in SRC_RULES if hre.search((urlsplit(url).hostname or '').lower())), None) and host_ok(url):
        try:
            code, html_, _ = fetch(url)
            m = code == 200 and _EMB_RE.search(H.unescape(H.unescape(html_)))
            if m:
                out = {**out, 'embed': m.group(0)}
        except Exception:
            pass
    return out


def _video_src(url):
    host = (urlsplit(url).hostname or '').lower()
    f2 = re.fullmatch(r'https://adult\.contents\.fc2\.com/article/(\d{5,8})/?', url.split('?')[0])
    if f2:   # 9.3: FC2 — 공식 샘플 영상 (품번 정보와 같은 거르기를 거친 것만)
        m = meta_of('fc2-ppv-' + f2.group(1))
        return {'st': 'ok', 'kind': 'mp4', 'src': m['sample']} if m.get('ok') and m.get('sample') else {'st': 'no'}
    rules = next((r for hre, r in SRC_RULES if hre.search(host)), None)
    if not rules or not host_ok(url):
        return {'st': 'no'}
    hit = _src_cache.get(url)
    if hit and time.time() - hit[0] < 900:   # 주소에 기한이 있어서 15분만 기억
        return hit[1]
    if rules[0][0] == 'via':   # 11.4: 다른 사이트 영상 창(iframe)만 넣어 둔 곳 → 그 창의 영상으로 (XVideos 창 · KVS 창)
        try:
            code, html_, _ = fetch(url)
            m = code == 200 and rules[0][1].search(html_)
            out = via_src(H.unescape(m.group(1))) if m else {'st': 'no'}
        except Exception:
            out = {'st': 'err'}
        if out.get('st') == 'ok':
            _src_cache[url] = (time.time(), out)
        return out
    if rules[0][0] in ('kvs', 'txxx', 'nuvid'):
        try:
            out = kvs_src(url) if rules[0][0] == 'kvs' else txxx_src(url) if rules[0][0] == 'txxx' else nuvid_src(url)
        except Exception:
            out = {'st': 'err'}
        if out.get('st') == 'ok':
            _src_cache[url] = (time.time(), out)
        return out
    try:
        code, html_, _ = fetch(url)
    except Exception:
        return {'st': 'err'}
    out = {'st': 'no'}
    for kind, rx in rules:
        if kind in ('yj', 'src'):   # 5.9: (주소, 화질) 목록 → 720 이하 중 가장 큰 것 → 서버 중계
            cands = {int(q): (('https:' + p_) if p_.startswith('//') else p_).replace('&amp;', '&') for p_, q in rx.findall(html_.replace('\\/', '/').replace('\\u0026', '&'))}
            if cands:
                q = max([x for x in cands if x <= 720] or [min(cands)])
                u2 = cands[q]
                _vproxy_dyn[(urlsplit(u2).hostname or '').lower()] = time.time()
                out = {'st': 'ok', 'kind': 'mp4', 'src': vp(u2, url)}
                break
            continue
        if kind == 'epo':   # 720p 이하 중 가장 큰 것 (없으면 가장 작은 것)
            cands = {int(q): urljoin(url, p_) for p_, q in rx.findall(html_)}
            if cands:
                q = max([x for x in cands if x <= 720] or [min(cands)])
                fu = cands[q]
                if not epo_dload_ok(fu):   # 6.6: 로그인해야 받는 영상(긴 영상 등)
                    fu = epo_api(url, html_)   # 11.5: Eporner 영상 정보 창구(xhr)의 파일 주소로 다시 (원래 플레이어가 쓰는 길 · 로그인 없이)
                    if not fu:
                        out = {'st': 'no', 'why': 'login'}
                        break
                # 5.8: 폰 브라우저가 직접 받으면(다른 사이트에서 부름) Eporner가 1분짜리 '여기서만 볼 수 있어요' 영상을 줌 → 서버가 중계
                out = {'st': 'ok', 'kind': 'mp4', 'src': '/vproxy?u=' + urllib.parse.quote(fu, safe='') + '&r=' + urllib.parse.quote('https://www.eporner.com/', safe='')}
                th = [[int(t_), u_] for t_, u_ in _EPO_THUMBS.findall(html_)][:40]   # 6.3: 장면 사진 (시간 · 사진) — 영상을 안 받고 바로
                if th:
                    out['thumbs'] = th
                break
            continue
        if kind == 'tna':   # 720p → 480p → 360p 중 있는 것
            cands = sorted({x.replace('&amp;', '&') for x in rx.findall(html_)}, key=lambda x: -int(re.search(r'-(\d+)p\.mp4', x).group(1)))
            if cands:
                out = {'st': 'ok', 'kind': 'mp4', 'src': cands[0]}
                break
            continue
        if kind == 'frame':   # 8.0: 페이지 → 영상 창(iframe) → 그 안의 mp4 → 서버 중계 (Fyptt)
            m = rx[0].search(html_)
            if not m:
                continue
            try:
                c2, h2, _ = fetch(H.unescape(next(g for g in m.groups() if g)))
            except Exception:
                continue
            m = c2 == 200 and rx[1].search(h2.replace('&amp;', '&'))
            if m:
                u2 = m.group(1)
                if re.search(r'\.m3u8(?:\?|$)', u2):   # 12.2: HLS (Fyptt 새 창) — 영상 서버가 모든 곳 허용 → 화면이 바로
                    out = {'st': 'ok', 'kind': 'hls', 'src': u2}
                    break
                _vproxy_dyn[(urlsplit(u2).hostname or '').lower()] = time.time()
                out = {'st': 'ok', 'kind': 'mp4', 'src': vp(u2, url)}
                break
            continue
        m = rx.search(html_.replace('\\/', '/').replace('\\u0026', '&').replace('&amp;', '&'))
        if not m:
            continue
        if kind == 'pg':   # 6.1: 그 파일을 서버가 중계 (Referer 필요한 곳 · 같은 곳이라 소리 분석도 됨)
            u2 = urllib.parse.quote(urljoin(url, H.unescape(next(g for g in m.groups() if g)).replace('\\/', '/')), safe=":/?&=%#+,;@!$()*~-._")   # 주소에 ’ 같은 글자가 있어도 · 7.7: &#039; 같은 HTML 글자도 풀어서 (KoreanPornMovie)
            _vproxy_dyn[(urlsplit(u2).hostname or '').lower()] = time.time()
            out = {'st': 'ok', 'kind': 'mp4', 'src': vp(u2, url)}
            break
        if kind == 'phmp4':   # 화질 목록(JSON) → 720p 이하 중 가장 큰 것 → 서버 중계 주소
            try:
                c2, body, _ = fetch(urljoin(url, m.group(1)))
                lst = [x for x in json.loads(body) if x.get('format') == 'mp4' and x.get('videoUrl')]
                q = lambda x: int(re.sub(r'\D', '', str(x.get('quality', '0'))) or 0)
                pick = max([x for x in lst if q(x) <= 720] or lst, key=q)
                ref = f'{urlsplit(url).scheme}://{urlsplit(url).hostname}/'
                out = {'st': 'ok', 'kind': 'mp4', 'src': '/vproxy?u=' + urllib.parse.quote(pick['videoUrl'], safe='') + '&r=' + urllib.parse.quote(ref, safe='')}
            except Exception:
                out = {'st': 'no'}
            break
        src_ = m.group(1)
        if kind == 'hls' and '.av1.' in src_:   # 7.6: XHamster가 AV1만 적어 둠 → 같은 열쇠로 H.264판이 있으면 그쪽 (AV1은 폰에 따라 안 나옴)
            h264 = src_.replace('.av1.', '.h264.')
            try:
                c3, b3, _ = fetch(h264)
                if c3 == 200 and b3.lstrip().startswith('#EXTM3U'):
                    src_ = h264
            except Exception:
                pass
        out = {'st': 'ok', 'kind': kind, 'src': src_}
        sp_ = _XV_SPRITE.search(html_)   # 6.3: XVideos·XNXX 장면 묶음 사진 (10×10 = 영상 전체를 100장)
        if sp_:
            out['sprite'] = {'url': sp_.group(1), 'cols': 10, 'rows': 10}
        break
    _src_cache[url] = (time.time(), out)
    while len(_src_cache) > 200:
        _src_cache.popitem(last=False)
    return out


# 4.9: 🏷 영상 페이지의 태그·카테고리 (제목에 없는 무수정·장면 정보를 잡으려고)
TAG_HREF = re.compile(r'/(?:tags?|categor(?:y|ies)|genres?|keywords?|search/tag|c)/[^"\'#?]{1,60}', re.I)
_tag_cache = OrderedDict()


def video_tags(url):
    if not host_ok(url):
        return {'st': 'no', 'tags': []}
    hit = _tag_cache.get(url)
    if hit and time.time() - hit[0] < 3600:
        return hit[1]
    try:
        code, h, _ = fetch(url)
    except Exception:
        return {'st': 'err', 'tags': []}
    tags = []
    # 사이트 메뉴(카테고리 목록·머리·바닥) 링크는 빼고, 영상 제목(<h1>) 뒤 ~ 바닥(<footer>) 앞만
    i = h.find('<h1')
    body = h[i if i >= 0 else 0:]
    j = body.find('<footer')
    body = body[:j] if j > 0 else body
    body = re.sub(r'<(nav|header|aside)\b.*?</\1>', ' ', body, flags=re.S | re.I)
    body = re.sub(r'<ul\b[^>]*class="[^"]*(?:menu|nav|dropdown|sidebar)[^"]*".*?</ul>', ' ', body, flags=re.S | re.I)
    for m in re.finditer(r'<a\b[^>]*href="([^"]+)"[^>]*>(.*?)</a>', body, re.S | re.I):
        href, inner = m.group(1), re.sub(r'<[^>]+>', ' ', m.group(2))
        t = re.sub(r'\s+', ' ', H.unescape(inner)).strip()
        if TAG_HREF.search(href) and 1 < len(t) <= 40 and not re.match(r'^\d+$', t) and t.lower() not in ('tags', 'categories', 'more', 'all', '+'):
            if t not in tags:
                tags.append(t)
        if len(tags) >= 30:
            break
    # 페이지 안 JSON 태그 (XHamster 등)
    for m in re.finditer(r'"(?:tags|categories)"\s*:\s*\[([^\]]{0,4000})\]', h):
        for n in re.findall(r'"(?:name|title|label)"\s*:\s*"([^"]{2,40})"', m.group(1)):
            n = H.unescape(n)
            if n not in tags:
                tags.append(n)
    res = {'st': 'ok' if code == 200 else 'unk', 'tags': tags[:30]}
    _tag_cache[url] = (time.time(), res)
    while len(_tag_cache) > 500:
        _tag_cache.popitem(last=False)
    return res


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def log_message(self, *a):
        pass

    def host_ok_local(self):
        # 다른 사이트가 이 서버를 몰래 부르는 것 차단 (DNS 리바인딩·CSRF 방지)
        host = (self.headers.get('Host') or '').lower()
        origin = (self.headers.get('Origin') or '').lower()
        okh = (f'localhost:{PORT}', f'127.0.0.1:{PORT}')
        if host not in okh:
            return False
        return not origin or origin in ('http://' + h for h in okh)

    def do_POST(self):
        p = urllib.parse.urlsplit(self.path)
        if p.path not in ('/apply-update', '/backup', '/rimg', '/kot', '/checks') or not self.host_ok_local() or not self.headers.get('Origin'):
            self.send_error(403)
            return
        if p.path == '/checks':   # 12.1: 여러 사이트 확인을 한 번에 — 브라우저는 같은 서버에 6개씩만 보내서 줄 서느라 느렸음 → 서버가 16개씩 같이 확인하고 끝나는 대로 한 줄씩 보냄
            n = int(self.headers.get('Content-Length') or 0)
            if not 0 < n <= 400_000:
                self.send_error(400)
                return
            try:
                jobs = [j for j in json.loads(self.rfile.read(n)) if isinstance(j, dict) and isinstance(j.get('u'), str)][:400]
            except Exception:
                self.send_error(400)
                return
            return self.checks_stream(jobs)
        if p.path == '/rimg':   # 8.2: 📷 캡처로 찾기
            n = int(self.headers.get('Content-Length') or 0)
            if not 0 < n <= RIMG_MAX or not (self.headers.get('Content-Type') or '').startswith('image/'):
                self.send_error(400)
                return
            try:
                res = rimg_both(self.rfile.read(n))
            except Exception as e:
                res = {'ok': False, 'why': 'err', 'err': str(e)[:100]}
            return self.send_bytes('application/json', json.dumps(res, ensure_ascii=False).encode())
        if p.path == '/kot':   # 11.1: 🇰🇷 카드 제목 번역 ({sl: 언어, t: 제목 목록} → {제목: 한국어} · 사이트마다 따로 보내야 언어를 안 헷갈림)
            n = int(self.headers.get('Content-Length') or 0)
            if not 0 < n <= 200_000:
                self.send_error(400)
                return
            try:
                d = json.loads(self.rfile.read(n).decode('utf-8', 'ignore'))
                res = ko_titles(d.get('t') or [], str(d.get('sl') or 'auto')) if isinstance(d, dict) else {}
            except Exception:
                res = {}
            return self.send_bytes('application/json', json.dumps(res, ensure_ascii=False).encode())
        if p.path == '/backup':   # 5.3: 📦 자동 백업 저장
            n = int(self.headers.get('Content-Length') or 0)
            if not 0 < n <= BACKUP_MAX or 'json' not in (self.headers.get('Content-Type') or ''):
                self.send_error(400)
                return
            try:
                res = backup_save(self.rfile.read(n))
            except Exception as e:
                res = {'ok': False, 'err': str(e)[:100]}
            return self.send_bytes('application/json', json.dumps(res, ensure_ascii=False).encode())
        sync_files()
        _sync['at'] = 0
        self.send_bytes('application/json', json.dumps({'ok': apply_update()}).encode())

    def do_GET(self):
        if not self.host_ok_local():
            self.send_error(403)
            return
        p = urllib.parse.urlsplit(self.path)
        if p.path in ('/icon-192.png', '/icon-512.png'):
            n = int(p.path[6:9])
            if n not in _icons:
                _icons[n] = make_icon(n)
            return self.send_bytes('image/png', _icons[n], 'max-age=86400')
        if p.path in STATIC:
            return self.send_bytes(*STATIC[p.path])
        if p.path == '/codes':   # 🗂 품번 모음 · ?refresh=1 지금 새로 읽기 · ?add=계정 / ?del=계정
            qs = urllib.parse.parse_qs(p.query)
            add, rm = (qs.get('add') or [''])[0].lstrip('@'), (qs.get('del') or [''])[0].lstrip('@')
            addc = (qs.get('addcodes') or [''])[0]   # 4.2: 품번 직접 추가 (쉼표·줄바꿈) · grp=묶음 이름
            if addc:
                grp = ((qs.get('grp') or [''])[0].strip() or '직접 추가')[:20]
                n = codes_add_manual(re.split(r'[\s,]+', addc)[:300], grp)
                d = codes_load()
                return self.send_bytes('application/json', json.dumps({**codes_view(d), 'added': n}, ensure_ascii=False).encode())
            memo_c = (qs.get('memo') or [''])[0]   # 4.3: ✏ 사용자가 직접 쓰는 설명 (빈 글이면 지움)
            if memo_c:
                txt = re.sub(r'\s+', ' ', (qs.get('text') or [''])[0]).strip()[:200]
                with _codes_lock:
                    d = codes_load(); c = norm_code(memo_c) or memo_c
                    for it in d['items']:
                        if c in it.get('codes', []):
                            if txt:
                                it['memo'] = txt
                            else:
                                it.pop('memo', None)
                    codes_save(d)
            if (qs.get('retry') or [''])[0] == '1':   # 4.8: 못 찾은 제목을 새 방법으로 한 번 더
                with _codes_lock:
                    d = codes_load()
                    for it in d['items']:
                        if it.get('manual') and not it.get('title'):
                            it['t_try'] = 0; it['t_at'] = 0; it.pop('t_why', None)
                    codes_save(d)
                threading.Thread(target=codes_fill_manual, daemon=True).start()
            if (qs.get('purge') or [''])[0] == '1':   # 4.8: 제목 못 찾은 직접 추가 품번 지금 지우기 (막혀서 못 찾은 것도)
                with _codes_lock:
                    d = codes_load()
                    d['items'] = [it for it in d['items'] if not (it.get('manual') and not it.get('title') and it.get('t_try', 0) >= 1 and not CN_CODE.match((it.get('codes') or [''])[0]))]
                    codes_save(d)
            delc = (qs.get('delcode') or [''])[0]
            if delc:
                with _codes_lock:
                    d = codes_load(); c = norm_code(delc) or delc
                    d['items'] = [it for it in d['items'] if not (it.get('manual') and c in it.get('codes', []))]
                    codes_save(d)
            kind = (qs.get('kind') or [''])[0]   # 계정:new · 계정:pop · 계정: (지우기)
            if kind and ':' in kind:
                ka, kv = kind.split(':', 1)
                with _codes_lock:
                    d = codes_load()
                    if ka in d['accounts']:
                        if kv in ('new', 'pop'):
                            d['kinds'][ka] = kv
                        else:
                            d['kinds'].pop(ka, None)
                        codes_save(d)
            if add or rm:
                with _codes_lock:
                    d = codes_load()
                    if add and ACC_RE.match(add) and add not in d['accounts']:
                        d['accounts'].append(add); d['at'] = 0
                    if rm in d['accounts']:
                        d['kinds'].pop(rm, None)
                        d['accounts'].remove(rm); d['items'] = [it for it in d['items'] if it['acc'] != rm]
                    codes_save(d)
            d, added = codes_refresh(force=(qs.get('refresh') or [''])[0] == '1' or bool(add))
            if any((it.get('manual') and not it.get('title') and it.get('t_try', 0) < 2) or (it.get('title') and not it.get('thumb') and not it.get('th_try')) for it in d['items']) and not _fill_busy[0]:
                threading.Thread(target=codes_fill_manual, daemon=True).start()   # 4.4: 못 찾은 제목 다시 (JavDB)
            return self.send_bytes('application/json', json.dumps({**codes_view(d), 'added': added}, ensure_ascii=False).encode())
        if p.path == '/brk-reset':   # 10.1: [다시 확인] — 쉬는 사이트도 바로 다시
            brk_reset()
            return self.send_bytes('application/json', b'{"ok":1}')
        if p.path == '/info':
            sync_files()
            return self.send_bytes('application/json', json.dumps({'server': SERVER_VERSION, 'update': _pending['version'], 'stats': {**STATS, 'up': int(time.time() - STATS['start']), 'cache': len(_cache)}}).encode())
        if p.path == '/diag':   # 11.7: 🩺 진단 저장 (사이트 목록에 있는 주소만)
            qs = urllib.parse.parse_qs(p.query)
            u = (qs.get('u') or [''])[0]
            if not self.host_ok_local() or not host_ok(u):
                return self.send_error(403)
            return self.send_bytes('application/json', json.dumps(diag_save(u, (qs.get('n') or [''])[0], (qs.get('p') or [''])[0] == '1'), ensure_ascii=False).encode())
        if p.path == '/find':   # 🔁 바뀐 주소 찾기 (사이트 목록에 있는 주소만)
            u = (urllib.parse.parse_qs(p.query).get('u') or [''])[0]
            res = find_mirror(u) if host_ok(u) else {'ok': [], 'cf': [], 'moved': '', 'why': 'host-not-allowed'}
            return self.send_bytes('application/json', json.dumps(res).encode())
        if p.path == '/backup':   # 5.3: 📦 백업 목록 · 하나 받기
            qs = urllib.parse.parse_qs(p.query)
            if qs.get('get'):
                b = backup_get(qs['get'][0])
                return self.send_bytes('application/json', b) if b is not None else self.send_error(404)
            return self.send_bytes('application/json', json.dumps(backup_list(), ensure_ascii=False).encode())
        if p.path == '/repair':   # 5.2: 🔧 검색 주소 고치기
            qs = urllib.parse.parse_qs(p.query)
            return self.send_bytes('application/json', json.dumps(repair_search((qs.get('u') or [''])[0], (qs.get('w') or ['sex'])[0][:30])).encode())
        if p.path == '/vproxy':   # 5.0: 영상 중계 (Referer가 필요한 CDN만)
            return self.vproxy(urllib.parse.parse_qs(p.query))
        if p.path == '/tags':   # 4.9: 🏷 영상 태그
            u = (urllib.parse.parse_qs(p.query).get('u') or [''])[0]
            return self.send_bytes('application/json', json.dumps(video_tags(u), ensure_ascii=False).encode())
        if p.path == '/chan':   # 8.2: 📺 이 영상 올린 사람
            u = (urllib.parse.parse_qs(p.query).get('u') or [''])[0]
            try:
                res = chan_of(u)
            except Exception:
                res = {'ok': False, 'why': 'err'}
            return self.send_bytes('application/json', json.dumps(res, ensure_ascii=False).encode())
        if p.path == '/related':   # 8.3: 🌐 사이트 추천 관련 영상
            u = (urllib.parse.parse_qs(p.query).get('u') or [''])[0]
            try:
                res = related_of(u)
            except Exception:
                res = {'ok': False, 'why': 'err'}
            return self.send_bytes('application/json', json.dumps(res, ensure_ascii=False).encode())
        if p.path == '/fc2seller':   # 9.7: 👤 FC2 판매자의 다른 작품
            return self.send_bytes('application/json', json.dumps(fc2_seller((urllib.parse.parse_qs(p.query).get('u') or [''])[0]), ensure_ascii=False).encode())
        if p.path == '/meta':   # 8.2: 🎞 품번 정보
            return self.send_bytes('application/json', json.dumps(meta_of((urllib.parse.parse_qs(p.query).get('c') or [''])[0]), ensure_ascii=False).encode())
        if p.path == '/src':   # 4.1: 🎬 영상 파일 주소
            u = (urllib.parse.parse_qs(p.query).get('u') or [''])[0]
            return self.send_bytes('application/json', json.dumps(video_src(u)).encode())
        if p.path == '/img':
            return self.proxy_img((urllib.parse.parse_qs(p.query).get('u') or [''])[0])
        if p.path != '/check':
            if p.path not in ('/', '/index.html'):
                self.send_error(404)
                return
            sync_files()
            return super().do_GET()
        qs = urllib.parse.parse_qs(p.query)
        url = (qs.get('u') or [''])[0]
        ctl = (qs.get('c') or [''])[0]
        res = check(url, ctl, (qs.get('o') or [''])[0] == '1', (qs.get('w') or [''])[0]) if host_ok(url) else {'st': 'unk', 'why': 'host-not-allowed'}
        self.send_bytes('application/json', json.dumps(res).encode())

    def proxy_img(self, u):
        # 썸네일이 바로 안 뜰 때(사이트가 외부 표시를 막을 때)만 쓰는 대체 경로. 미리보기로 내보낸 주소만 허용
        base = _thumbs.get(u)
        if not base or not u.startswith('https://'):
            self.send_error(404)
            return
        try:
            req = urllib.request.Request(u, headers={'User-Agent': UA, 'Referer': base})
            r = urllib.request.urlopen(req, timeout=10)
            ctype = r.headers.get('Content-Type') or ''
            if not ctype.startswith('image/'):
                raise ValueError(ctype)
            self.send_bytes(ctype, r.read(1_500_000), 'max-age=86400')
        except Exception:
            self.send_error(502)

    def end_headers(self):
        if urllib.parse.urlsplit(self.path).path in ('/', '/index.html'):
            self.send_header('Cache-Control', 'no-cache')   # 업데이트가 바로 보이게
        super().end_headers()

    def vproxy(self, qs):
        u = (qs.get('u') or [''])[0]; ref = (qs.get('r') or [''])[0]
        kid = (qs.get('k') or [''])[0]
        tp = (qs.get('tp') or [''])[0].split('#')[0]
        if tp:   # 10.7: TokyoMotion 미리보기 — 영상 페이지에서 파일 주소를 찾아 그 중계 주소로 넘김
            out = video_src(tp) if _TP_PAGE.match(tp) else {'st': 'no'}
            if out.get('st') != 'ok' or not str(out.get('src', '')).startswith(('/vproxy?u=', '/vproxy?k=')):   # 11.0: KVS(JavBangers)는 k=
                self.send_error(502); return
            self.send_response(302); self.send_header('Location', out['src']); self.send_header('Cache-Control', 'no-store'); self.end_headers(); return
        kp = (qs.get('kp') or [''])[0]
        kph = (urlsplit(kp).hostname or '').lower() if kp.startswith('https://') else ''
        if kph and KVS_PV.search(kph) and '/get_file/' in kp:   # 10.4: KVS 미리보기 — 그 사이트 쿠키(kt_ips)가 있어야 열림 (AVJB)
            kid = 'pv:' + kp
            if kid not in _kvs_sess:
                try:
                    _kvs_sess[kid] = (kp, kvs_cookies(kph), f'https://{kph}/', time.time())
                except Exception:
                    self.send_error(502); return
                while len(_kvs_sess) > 60:
                    _kvs_sess.popitem(last=False)
        if kid:   # 5.9: KVS — 요청마다 새 영상 서버 주소
            ss = _kvs_sess.get(kid)
            if not ss or time.time() - ss[3] > 10800:
                self.send_error(410); return
            try:
                u = kvs_resolve(ss[0], ss[1], ss[2])
            except Exception:
                u = None
            if not u:
                self.send_error(502); return
            if isinstance(u, tuple):   # 6.2: 쿠키로 바로 받는 곳
                self.vproxy_cookie(u[1], ss[1], ss[2]); return
            _vproxy_dyn[(urlsplit(u).hostname or '').lower()] = time.time()
            sp0 = urlsplit(ss[2]); ref = f'{sp0.scheme}://{sp0.hostname}/'
        sp = urlsplit(u)
        if sp.scheme != 'https' or not vproxy_ok((sp.hostname or '').lower()) or not re.match(r'^https://[a-z0-9.-]+/$', ref):
            self.send_error(403); return
        hdr = {'User-Agent': UA, 'Referer': ref}
        if (sp.hostname or '').lower().endswith('twimg.com'):   # 7.8: X 영상 서버는 남의 Referer가 붙으면 403 (myfans 속보)
            hdr.pop('Referer')
        if self.headers.get('Range'):
            hdr['Range'] = self.headers['Range']
        try:
            r = urllib.request.urlopen(urllib.request.Request(u, headers=hdr), timeout=20)
        except urllib.error.HTTPError as e:
            self.send_error(e.code); return
        except Exception:
            self.send_error(502); return
        if 'text/html' in (r.headers.get('Content-Type') or '').lower():   # 6.6: 영상 대신 웹페이지(로그인 화면 등) → 바로 실패로 (재생 화면이 멈춰 있지 않고 원래 플레이어로 넘어가게)
            r.close(); self.send_error(502); return
        self.send_response(r.status)
        for k in ('Content-Type', 'Content-Length', 'Content-Range', 'Accept-Ranges'):
            if r.headers.get(k):
                v = r.headers[k]
                if k == 'Content-Type' and 'octet-stream' in v and '.mp4' in urlsplit(r.geturl()).path:
                    v = 'video/mp4'   # 5.8: Eporner는 파일 받기용 형식으로 줘서 영상으로 바꿔 알려줌
                self.send_header(k, v)
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        try:
            while True:
                chunk = r.read(256 * 1024)
                if not chunk:
                    break
                self.wfile.write(chunk)
        except Exception:
            pass
        finally:
            r.close()

    def vproxy_cookie(self, u, cj, page):   # 6.2: 쿠키·Referer를 붙여 그대로 중계 (XAsiat처럼 get_file이 바로 영상을 줌)
        hdr = {'User-Agent': UA, 'Referer': page}
        if self.headers.get('Range'):
            hdr['Range'] = self.headers['Range']
        try:
            r = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj)).open(urllib.request.Request(u, headers=hdr), timeout=20)
        except urllib.error.HTTPError as e:
            self.send_error(e.code); return
        except Exception:
            self.send_error(502); return
        self.send_response(r.status)
        for k in ('Content-Length', 'Content-Range', 'Accept-Ranges'):
            if r.headers.get(k):
                self.send_header(k, r.headers[k])
        ct = r.headers.get('Content-Type') or ''
        self.send_header('Content-Type', ct if ct.startswith('video/') else 'video/mp4')
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        try:
            while True:
                chunk = r.read(256 * 1024)
                if not chunk:
                    break
                self.wfile.write(chunk)
        except Exception:
            pass
        finally:
            r.close()

    def checks_stream(self, jobs):
        self.send_response(200)
        self.send_header('Content-Type', 'application/x-ndjson')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Connection', 'close')
        self.end_headers()
        def one(j):
            u = j['u']
            try:
                if j.get('f') and host_ok(u):   # 12.4: 새 결과 기다렸다 받기
                    wait_fresh(u, '*' if j.get('o') and (urllib.parse.urlsplit(u).hostname or '').lower().endswith(ORIG_HOSTS) else None)
                r = check(u, str(j.get('c') or ''), bool(j.get('o')), str(j.get('w') or '')) if host_ok(u) else {'st': 'unk', 'why': 'host-not-allowed'}
            except Exception:
                r = {'st': 'unk', 'why': 'err'}
            return u, r
        with concurrent.futures.ThreadPoolExecutor(max_workers=CHECKS_PAR) as ex:
            futs = [ex.submit(one, j) for j in jobs]
            try:
                for f in concurrent.futures.as_completed(futs):
                    u, r = f.result()
                    self.wfile.write((json.dumps({'u': u, 'r': r}) + '\n').encode())
                    self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError):   # 화면이 새 검색으로 넘어가면 남은 건 그만
                for f in futs:
                    f.cancel()

    def send_bytes(self, ctype, data, cache='no-store'):
        self.send_response(200)
        self.send_header('Content-Type', ctype)
        self.send_header('Cache-Control', cache)
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == '__main__':
    for i in range(10):          # 자동 재시작 직후 포트가 잠깐 안 풀릴 수 있어서 재시도
        try:
            srv = ThreadingHTTPServer(('127.0.0.1', PORT), Handler)
            break
        except OSError:
            time.sleep(1)
    else:
        sys.exit(1)
    threading.Thread(target=codes_loop, daemon=True).start()   # 3.5: 🗂 품번 모음 자동 새로고침
    cache_load()   # 12.3: 💾 지난번 결과
    threading.Thread(target=cache_loop, daemon=True).start()
    srv.serve_forever()
