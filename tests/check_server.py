#!/usr/bin/env python3
"""서버(server.py) 검사 — 실제 사이트에 접속하지 않고 가짜 화면·가짜 응답으로 확인.

    python3 tests/check_server.py

보는 것: 품번 정리 · 중화권 품번 · 허용 주소 · 결과 화면에서 영상 카드 뽑기 · 거르는 말 적용 ·
품번 모음 합치기 · 한글 설명 건너뛰는 제목 · 🔧 검색 주소 고치기(가짜 성공 거르기) · 영상 주소 요청 제한.
거르는 말 목록 자체는 tests/check_filter.py 가 따로 지킴 (여기서는 '적용되는지'만 봄).
"""
import time, urllib.parse, importlib.util
import json, re
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('jarvis_server', os.environ.get('SERVER_PY') or os.path.join(ROOT, 'server.py'))
S = importlib.util.module_from_spec(spec)
spec.loader.exec_module(S)   # __main__ 이 아니라서 서버는 안 켜짐
S.ROOT = ROOT   # 허용 주소는 이 저장소의 index.html 기준

bad = []


def eq(name, got, want):
    if got != want:
        bad.append(f'{name}: {got!r} (기대 {want!r})')


# ── 품번 정리 ──
for raw, want in [('ssis123', 'SSIS-123'), ('SSIS-123', 'SSIS-123'), ('ipx_456', 'IPX-456'),
                  ('fc2 ppv 1234567', 'FC2-PPV-1234567'), ('FC2-1234567', 'FC2-PPV-1234567'),
                  ('91cm-123', '91CM-123'), ('91KCM045', '91KCM-045'), ('hello', ''), ('A-1', '')]:
    eq(f'norm_code({raw})', S.norm_code(raw), want)
eq('중화권 MD', bool(S.CN_CODE.match('MD-0190')), True)
eq('중화권 91CM', bool(S.CN_CODE.match('91CM-123')), True)
eq('일본 SSIS 는 중화권 아님', bool(S.CN_CODE.match('SSIS-123')), False)

# ── 허용 주소 (index.html 에 적힌 사이트만 · 아무 주소나 대신 받아주지 않게) ──
eq('허용: xvideos', S.host_ok('https://www.xvideos.com/video123/x'), True)
eq('막음: 이름만 붙인 남의 도메인', S.host_ok('https://xvideos.evil-example.com/'), False)
eq('막음: http', S.host_ok('http://www.xvideos.com/'), False)
eq('막음: google', S.host_ok('https://www.google.com/'), False)
eq('막음: 모르는 곳', S.host_ok('https://example.org/'), False)

# ── 결과 화면에서 영상 카드 뽑기 ──
HTML = '''<html><body>
<a href="/videos/12345/first-clip"><img data-src="https://img.example.com/a.jpg" alt="First sample clip"><span>12:34</span></a>
<a href="http://www.xvideos.com/video67890/second"><img src="https://img.example.com/b.jpg" alt="Second sample clip"></a>
<a href="/tags/abc"><img src="/t.jpg">Tag page link</a>
<a href="https://other-site.example/video999/x"><img src="/o.jpg">Other site video</a>
<a href="/video55555/no_thumb">No thumbnail here</a>
</body></html>'''
items = S.extract(HTML, 'https://www.xvideos.com/?k=test')
eq('카드 수 (태그·다른 사이트·썸네일 없는 것 빼고)', len(items), 2)
if items:
    eq('카드 주소', items[0]['href'], 'https://www.xvideos.com/videos/12345/first-clip')
    eq('http → https', items[1]['href'].startswith('https://'), True)
    eq('제목', items[0]['title'].startswith('First sample clip'), True)

# ── 6.5: 움직이는 미리보기 주소 (YouJizz data-clip · Eporner 썸네일 폴더) ──
pv = S.extract('<a href="/videos/some-clip-123.html" data-clip="//cdne-mobile.youjizz.com/v/1/abc-clip.mp4?validto=9&amp;hash=x">'
               '<img src="https://img.youjizz.com/a.jpg" alt="Some sample clip"></a>', 'https://www.youjizz.com/search/x-1.html')
eq('YouJizz 미리보기', pv and pv[0].get('pv'), 'https://cdne-mobile.youjizz.com/v/1/abc-clip.mp4?validto=9&hash=x')
pv = S.extract('<div class="mb" data-vp="14817150|0|2"><a href="/video-AbC123/some-title/"><img src="https://static-ca-cdn.eporner.com/thumbs/static4/1/14/148/14817150/11_240.jpg" alt="Some sample title"></a></div>',
               'https://www.eporner.com/search/x/')
eq('Eporner 미리보기', pv and pv[0].get('pv'), 'https://static-ca-cdn.eporner.com/thumbs/static4/1/14/148/14817150/14817150-preview.mp4')

# ── 9.9: PornHat data-preview-custom · Xozilla vthumb ──
pv = S.extract('<div class="thumb"><a href="/video/some-sample-wife-clip/" title="Some sample wife clip" data-preview-custom="https://www.pornhat.com/get_file/13/ab/819000/819930/819930_preview360p.mp4/">'
               '<img class="thumb" data-original="https://static.pornhat.com/contents/videos_screenshots/819000/819930/640x360/1.jpg" alt="Some sample wife clip"></a></div>', 'https://www.pornhat.com/search/wife/')
eq('PornHat 미리보기', pv and pv[0].get('pv'), 'https://www.pornhat.com/get_file/13/ab/819000/819930/819930_preview360p.mp4/')
pv = S.extract('<a href="https://www.xozilla.com/videos/54567/some-sample-maid-clip/" class="item " vthumb="https://www.xozilla.com/get_file/7/ab/54000/54567/54567_vthumb.mp4/">'
               '<div class="img"><img class="thumb" data-original="https://i.xozilla.com/contents/videos_screenshots/54000/54567/300x169/7.jpg" alt="Some sample maid clip"></div></a>', 'https://www.xozilla.com/search/wife/')
eq('Xozilla 미리보기', pv and pv[0].get('pv'), 'https://www.xozilla.com/get_file/7/ab/54000/54567/54567_vthumb.mp4/')

# ── 10.0: 검색어 강조 칸(<span class='marker'>)이 있으면 짧은 말도 제목에 (VivaTube) ──
pv = S.extract('<div class="whack"><a href="/video/121273/gorgeous-asian-milf" class="bite"><img src="https://g1.vivpsn.com/media/videos/tmb/121273/320_240/15.jpg" alt="" data-webm="https://g5.vivpsn.com/media/videos/tmb/121273/121273.mp4"> <i class="phase">10:00</i></a>'
               '<strong><a href="/video/121273/gorgeous-asian-milf"> Gorgeous <span class=\'marker\'>Asian</span> <span class=\'marker\'>MILF</span> in stockings gets filled up by a black <span class=\'marker\'>Wife</span></a></strong></div>', 'https://m.vivatube.com/?search=asian%20milf')
eq('VivaTube 강조된 말 제목', pv and pv[0]['title'], 'Gorgeous Asian MILF in stockings gets filled up by a black Wife')
pv = S.extract('<a href="/video/555/some-sample-title/"><img src="https://x.example.com/t.jpg" alt=""><span class="hd">HD</span><span>New</span> Some sample long title</a>', 'https://www.example.com/search/x/')
eq('강조 칸 없으면 짧은 말 안 붙임', pv and pv[0]['title'], 'Some sample long title')

# ── 10.1: 🔌 사이트별 차단기 · ⚡ 지난 결과 먼저 ──
S.brk_reset()
for _ in range(3): S.brk_note('dead.example.com', True)
eq('차단기: 3번 끊기면 쉼', S.brk_open('dead.example.com'), True)
eq('차단기: 다른 사이트는 그대로', S.brk_open('ok.example.com'), False)
_old_judge = S.judge
S.judge = lambda u, l=None: (_ for _ in ()).throw(AssertionError('쉬는 동안엔 받으면 안 됨'))
eq('차단기: 쉬는 동안 바로 돌려줌', S.cached_judge('https://dead.example.com/search/x/')['why'], 'resting')
S.brk_reset()
for i in range(8): S.brk_note(f'h{i}.example.com', True)
for _ in range(3): S.brk_note('h0.example.com', True)
eq('차단기: 여러 곳이 한꺼번에 끊기면(내 연결 문제) 안 쉼', S.brk_open('h0.example.com'), False)
S.brk_reset()
calls = []
S.judge = lambda u, l=None: calls.append(u) or {'st': 'yes', 'n': 5, 'items': [{'title': 'new'}]}
S._cache['https://swr.example.com/s/a/'] = (S.time.time() - 1200, {'st': 'yes', 'n': 5, 'items': [{'title': 'old'}]})
r = S.cached_judge('https://swr.example.com/s/a/')
eq('지난 결과 먼저: 20분 된 결과는 바로', r['items'][0]['title'], 'old')
S.time.sleep(0.3)
eq('지난 결과 먼저: 뒤에서 새로 받아 둠', (len(calls), S._cache['https://swr.example.com/s/a/'][1]['items'][0]['title']), (1, 'new'))
S._cache['https://swr2.example.com/s/a/'] = (S.time.time() - 7200, {'st': 'yes', 'n': 5, 'items': [{'title': 'old'}]})
eq('지난 결과 먼저: 1시간 넘은 건 새로 받아서', S.cached_judge('https://swr2.example.com/s/a/')['items'][0]['title'], 'new')
S.judge = _old_judge

# ── 6.7: RedGIFs 공식 목록 · WordPress 공개 글 목록 ──
rg = S.rg_items({'gifs': [{'id': 'happyfoxy', 'duration': 75, 'tags': ['Asian', 'Solo'], 'description': '',
                           'urls': {'poster': 'https://media.redgifs.com/A-poster.jpg', 'sd': 'https://media.redgifs.com/A-mobile.mp4'}},
                          {'id': 'nothumb', 'urls': {}}]})
eq('RedGIFs 카드', rg, [{'href': 'https://www.redgifs.com/watch/happyfoxy', 'title': 'Asian · Solo', 'thumb': 'https://media.redgifs.com/A-poster.jpg',
                       'dur': '1:15', 'pv': 'https://media.redgifs.com/A-mobile.mp4'}])
_f = S.fetch
S.fetch = lambda u, *a: (200, json.dumps([{'link': 'https://wp.example/post-1/', 'title': {'rendered': 'Sample &amp; post'},
                                         '_embedded': {'wp:featuredmedia': [{'source_url': 'https://wp.example/a.jpg'}]}}]), u)
try:
    w = S.judge_wp('https://wp.example/?s=sample')
finally:
    S.fetch = _f
eq('WordPress 카드', w and w['items'], [{'href': 'https://wp.example/post-1/', 'title': 'Sample & post', 'thumb': 'https://wp.example/a.jpg', 'dur': ''}])
MH = ('<article><a class="thumbnail" href="https://madou.club/mdhg0010-x.html"><img data-src="https://madou.club/covers/a.jpg"></a>'
      '<h2><a href="https://madou.club/mdhg0010-x.html">MDHG0010 sample title</a></h2></article>'
      '<article><a class="thumbnail" href="https://madou.club/mdhs0010-y.html"><img data-src="https://madou.club/covers/b.jpg"></a>'
      '<h2><a href="https://madou.club/mdhs0010-y.html">MDHS0010 麻豆高校 sample</a></h2></article>')
S.fetch = lambda u, *a: (200, MH, u)
try:
    mr = S.judge_madou('https://madou.club/?s=x')
finally:
    S.fetch = _f
eq('마두사 카드 (학교 설정 시리즈 빼고)', [x['href'] for x in mr['items']], ['https://madou.club/mdhg0010-x.html'])
RSS = ('<?xml version="1.0"?><rss version="2.0"><channel><item><title><![CDATA[ ABC-123 sample title ]]></title>'
       '<link>https://jable.tv/videos/abc-123/</link><description><![CDATA[<a href="x"><img src="https://assets-cdn.jable.tv/1.jpg"></a>]]></description></item></channel></rss>')
S.fetch = lambda u, *a: (200, RSS, u)
try:
    rr = S.judge('https://jable.tv/rss/')
finally:
    S.fetch = _f
eq('새 영상 알림(RSS) 카드', rr.get('items'), [{'href': 'https://jable.tv/videos/abc-123/', 'title': 'ABC-123 sample title', 'thumb': 'https://assets-cdn.jable.tv/1.jpg', 'dur': ''}])
_jh = S.judge_html
S.judge_html = lambda u, lang=None: ({'st': 'unk', 'why': 'blocked'} if '/s/' in u else {'st': 'yes', 'n': 1, 'items': [{'href': u + 'v1', 'title': 'Porn VideosSample clip', 'thumb': 't', 'dur': ''}]} if u.endswith('/tags/big-tits/') else {'st': 'no'})
try:
    sp = S.judge('https://www.sunporno.com/s/big%20tits')
finally:
    S.judge_html = _jh
eq('SunPorno 검색 막히면 태그 주소', sp.get('items'), [{'href': 'https://www.sunporno.com/tags/big-tits/v1', 'title': 'Sample clip', 'thumb': 't', 'dur': ''}])
TX = json.dumps({'total_count': 1, 'videos': [{'video_id': '9', 'dir': 'clip', 'scr': 'https://tn.example/1.jpg', 'title': 'Sample', 'duration': '1:00', 'pv': 'vp1.txxx.com/c3/videos/0/9/9_tr.mp4'}]})
S.fetch = lambda u, *a: (200, TX, u)
try:
    tx = S.judge('https://txxx.com/search/?s=milf')
finally:
    S.fetch = _f
eq('TXXX 목록 미리보기', [i.get('pv') for i in tx.get('items') or []], ['https://vp1.txxx.com/c3/videos/0/9/9_tr.mp4'])
R91 = "var content = '<source type=\"video/mp4\" src=\"https://vthumb.example.com/thumb/'+video_id+'.mp4\"></source>';"
S.fetch = lambda u, *a: (200, R91, u)
try:
    S._91pv.update(pre='', at=0)
    it91 = [{'href': 'h', 'title': 't', 'thumb': 'https://x.cdn77.org/thumb/123.jpg'}, {'href': 'h2', 'title': 't2', 'thumb': 'https://x/other.jpg'}]
    S.add_91pv(it91, 'https://91porn.com')
finally:
    S.fetch = _f; S._91pv.update(pre='', at=0)
eq('91Porn 미리보기 규칙 읽기', [i.get('pv') for i in it91], ['https://vthumb.example.com/thumb/123.mp4', None])
eq('제목 군더더기 정리', [x['title'] for x in S.screen([{'title': 'Thumbnail for ABC-123 sample', 'thumb': 't1', 'href': 'j1'}, {'title': 'Anteprima del video: Milf italiana', 'thumb': 't2', 'href': 'j2'}, {'title': 'Sample clip - Owner LuxureTV', 'thumb': 't3', 'href': 'j3'}], 'https://x')], ['ABC-123 sample', 'Milf italiana', 'Sample clip'])
ICON = '<div><a href="/v/1/"><img alt="HD Video" width="18" height="10" src="/hd.svg"><img src="/t/1.jpg" alt="milf"></a></div>' * 6
eq('아이콘 그림 설명은 제목 아님', {x['title'] for x in S.extract(ICON, 'https://pornone.example/')}, {'milf'})
JM = ''.join(f'<div><a href="/ABC-12{i}/"><img src="/i/ABC-12{i}.jpg" alt="ABC-12{i}"></a><a href="/ABC-12{i}/"><h2>ABC-12{i} Long English Title</h2></a></div>' for i in range(6))
eq('제목이 품번뿐이면 설명 글 붙임', [x['title'] for x in S.extract(JM, 'https://jm.example/')][:2], ['ABC-120 Long English Title', 'ABC-121 Long English Title'])
eq('느린 사이트는 30초 기다림', (S._tmo('www.porndroids.com'), S._tmo('www.xvideos.com')), (30, 15))
eq('사진 주소 안의 쉼표 살림 · srcset은 첫 주소', [S.thumb_of({'src': 'https://ic.example.com/a/x/s(w:526,h:298),webp/1/526x298.webp'}), S.thumb_of({'srcset': '/a.jpg 1x, /b.jpg 2x'}), S.thumb_of({'data-srcset': 'https://x/a.jpg,https://x/b.jpg'})],
   ['https://ic.example.com/a/x/s(w:526,h:298),webp/1/526x298.webp', '/a.jpg', 'https://x/a.jpg'])
XHP = '<link rel="preload" href="https://video.example.com/k/_TPL_.av1.mp4.m3u8" as="fetch">'
S.fetch = lambda u, *a: (200, '#EXTM3U\n' if '.h264.' in u else XHP, u)
try:
    S._src_cache.clear()
    xs = S.video_src('https://xhamster.com/videos/test-1')
finally:
    S.fetch = _f; S._src_cache.clear()
eq('XHamster: AV1 대신 H.264판', xs.get('src'), 'https://video.example.com/k/_TPL_.h264.mp4.m3u8')
KPM = '<video><source src="https://koreanporn.stream/Mom&#039;s Friend 10 (2026).mp4"></video>'
S.fetch = lambda u, *a: (200, KPM, u)
try:
    S._src_cache.clear()
    ks = S.video_src('https://koreanpornmovie.com/moms-friend-10-2026/')
finally:
    S.fetch = _f; S._src_cache.clear()
eq("KoreanPornMovie: 제목의 ' (&#039;) 풀어서", urllib.parse.parse_qs(urllib.parse.urlsplit(ks.get('src', '')).query).get('u'), ["https://koreanporn.stream/Mom%27s%20Friend%2010%20(2026).mp4"])
# 9.8: Noodlemagazine (window.playlist · \u0026 풀기 · 720p 이하) · Nuvid (화질 JSON · hq 먼저 · 주소 없으면 no)
NMP = 'window.playlist = {"sources":[{"file":"https://cdn.example.pro/v/vid_1080p.mp4?a=1\\u0026b=2","label":"1080","type":"mp4"},{"file":"https://cdn.example.pro/v/vid_720p.mp4?a=1\\u0026b=2","label":"720","type":"mp4"}]};'
NVP = '<video preload="none" data-video_hash="5fc3561610b7d2cbc2cd8c49ade842d0" data-hash_time="1798103791" data-video_id="7712081" >'
S.fetch = lambda u, *a: (200, NVP if '/video/' in u else NMP, u)
_nj = S._nv_json
nvq = []
S._nv_json = lambda u, page: (nvq.append((u, page)), {'files': {'lq': 'https://gcdn.nuvid.com/mp4_lq/a.mp4', 'hq': 'https://gcdn.nuvid.com/mp4_hq/a.mp4', '4k': ''}} if 'video_id=7712081' in u else {'files': {'lq': '', 'hq': None}})[1]
try:
    S._src_cache.clear()
    nm = S.video_src('https://noodlemagazine.com/watch/-1_2'); nv = S.video_src('https://www.nuvid.club/video/7712081/x'); nv0 = S.video_src('https://www.nuvid.com/video/1/x')
    dt = S.video_src('https://www.drtuber.com/video/7712081/y')
finally:
    S.fetch = _f; S._nv_json = _nj; S._src_cache.clear()
q_ = lambda o: urllib.parse.parse_qs(urllib.parse.urlsplit(o.get('src', '')).query).get('u')
eq('12.0: Nuvid 계열은 폰 페이지(m.)의 hash로 /player_config · DrTuber도', (nvq[0][0].split('?')[0], 'video_hash=5fc3561610b7d2cbc2cd8c49ade842d0' in nvq[0][0], nvq[0][1], dt.get('st'), nvq[-1][0].split('?')[0]),
   ('https://m.nuvid.club/player_config', True, 'https://m.nuvid.club/video/7712081/x', 'ok', 'https://m.drtuber.com/player_config'))
eq('Noodlemagazine · Nuvid 우리 플레이어', (q_(nm), q_(nv), nv0.get('st')), (['https://cdn.example.pro/v/vid_720p.mp4?a=1&b=2'], ['https://gcdn.nuvid.com/mp4_hq/a.mp4'], 'no'))
eq('12.0: 폰 주소 m.는 www.와 같은 사이트 · 목록에 없는 곳은 그대로 막힘', (S.host_ok('https://m.nuvid.club/video/1/x'), S.host_ok('https://m.drtuber.com/video/1/x'), S.host_ok('https://m.example-nope.com/')), (True, True, False))
# 12.2: AnyPorn(contentUrl) · XXXBunker(영상 창 /player/번호) · Fyptt 새 창(HLS) · Heavy-R(\/로 적힌 주소) · 파일 없으면 영상 창 주소
_PG = {
  'https://anyporn.com/1/': '<script>{"contentUrl": "https://anyporn.com/get_file/1/ab/1000/1/1_360p.mp4/?v-acctoken=x"}</script>',
  'https://xxxbunker.com/5': '<iframe id="player" data-src="https://xxxbunker.com/player/5" x></iframe>',
  'https://xxxbunker.com/player/5': '<video src="https://relay1.xxxbunker.com/videos/internal/abc.mp4"></video>',
  'https://fyptt.to/9/x/': '<div data-src-no-ap="https://fyptt.to/fypttjwstrhls.php?fileid=Q&amp;mainurl=9"></div>',
  'https://fyptt.to/fypttjwstrhls.php?fileid=Q&mainurl=9': 'file: "https://stream.fyptt.to/hls/Q.m3u8?token=t&expires=1"',
  'https://www.heavy-r.com/video/7/x/': 'var v = {"src":"https:\\/\\/b-cdn.heavy-r.com\\/vid\\/50\\/a.mp4"}',
  'https://www.amaporn.com/videos/3/x/': '<iframe src="https://www.pornhub.com/embed/abc123" frameborder="0"></iframe>',
}
S.fetch = lambda u, *a: (200, _PG.get(u, ''), u) if u in _PG else (404, '', u)
_hok = S.host_ok
S.host_ok = lambda u: True
try:
    S._src_cache.clear()
    r12 = [S.video_src(u) for u in ('https://anyporn.com/1/', 'https://xxxbunker.com/5', 'https://fyptt.to/9/x/', 'https://www.heavy-r.com/video/7/x/', 'https://www.amaporn.com/videos/3/x/')]
finally:
    S.fetch = _f; S.host_ok = _hok; S._src_cache.clear()
eq('12.2: AnyPorn · XXXBunker · Fyptt HLS · Heavy-R · 영상 창 대신', [q_(r12[0]), q_(r12[1]), (r12[2].get('kind'), r12[2].get('src')), q_(r12[3]), (r12[4].get('st') != 'ok', r12[4].get('embed'))],
   [['https://anyporn.com/get_file/1/ab/1000/1/1_360p.mp4/?v-acctoken=x'], ['https://relay1.xxxbunker.com/videos/internal/abc.mp4'], ('hls', 'https://stream.fyptt.to/hls/Q.m3u8?token=t&expires=1'), ['https://b-cdn.heavy-r.com/vid/50/a.mp4'], (True, 'https://www.pornhub.com/embed/abc123')])
# 12.3: 같은 주소 동시에 한 번만 받기 · 💾 결과 파일로 기억했다가 다시 켜면 읽기
import threading as _th, tempfile as _tf
_jg = S.judge; _calls = []
def _slow_judge(u, lang=None):
    _calls.append(u); time.sleep(0.3); return {'st': 'yes', 'n': 1, 'items': [{'href': u, 'title': 't'}]}
S.judge = _slow_judge; S._cache.clear()
try:
    _out = []
    _ts = [_th.Thread(target=lambda: _out.append(S.cached_judge('https://same.example/q'))) for _ in range(5)]
    [t.start() for t in _ts]; [t.join() for t in _ts]
    _cf = S.CACHE_FILE; S.CACHE_FILE = os.path.join(_tf.mkdtemp(), 'c', 'judge.json.gz')
    _saved = S.cache_save(); S._cache.clear(); _loaded = S.cache_load()
    _again = S.cached_judge('https://same.example/q')
finally:
    S.judge = _jg; S.CACHE_FILE = _cf; S._cache.clear()
eq('12.3: 동시에 5번 → 1번만 받음 · 파일로 기억했다 다시 읽음', (len(_calls), len(_out), all(o.get('st') == 'yes' for o in _out), _saved, _loaded, len(_calls), _again.get('st')), (1, 5, True, 1, 1, 1, 'yes'))
# 12.4: 10분 지난 결과는 'stale' 표시로 주고 뒤에서 새로 받음 → wait_fresh 뒤엔 새 결과 · 한 사이트 동시 4개까지
_jg = S.judge; _n = [0]
def _j2(u, lang=None):
    _n[0] += 1; time.sleep(0.2); return {'st': 'yes', 'n': _n[0], 'items': [{'href': u + '#' + str(_n[0]), 'title': 't'}]}
S.judge = _j2; S._cache.clear()
try:
    S.cached_judge('https://st.example/q')
    with S._cache_lock: S._cache['https://st.example/q'] = (time.time() - 700, S._cache['https://st.example/q'][1])
    _old = S.cached_judge('https://st.example/q'); S.wait_fresh('https://st.example/q'); _new = S.cached_judge('https://st.example/q')
finally:
    S.judge = _jg; S._cache.clear()
_of = S._fetch; _live = [0]; _peak = [0]; _lk = _th.Lock()
def _slowf(u, lang=None):
    with _lk: _live[0] += 1; _peak[0] = max(_peak[0], _live[0])
    time.sleep(0.1)
    with _lk: _live[0] -= 1
    return 200, '', u
S._fetch = _slowf
try:
    _ts = [_th.Thread(target=S.fetch, args=('https://one.example/p%d' % i,)) for i in range(12)]; [t.start() for t in _ts]; [t.join() for t in _ts]
finally:
    S._fetch = _of
eq('12.4: 오래된 결과 stale 표시 → 새 결과 · 한 사이트 동시 4개', (_old.get('stale'), _old['n'], _new.get('stale'), _new['n'], _peak[0]), (1, 1, None, 2, 4))
eq('일본어 주소는 %로', S._iri('https://fans-sokuhou.com/genres/人妻/'), 'https://fans-sokuhou.com/genres/%E4%BA%BA%E5%A6%BB/')
eq('Upornia·VJAV는 TXXX 계열', ('upornia.com' in S.TXXX_NET, 'vjav.com' in S.TXXX_NET), (True, True))
FS = ('<div class="item" data-id="1" data-tags="素人|ハメ撮り" data-mp4="https://video.twimg.com/a/1.mp4"><a class="th" href="/v/1/" title="――――" style="x"><img src="https://pbs.twimg.com/t/1.jpg" alt=""></a></div>'
      '<div class="item" data-id="2" data-tags="人妻" data-mp4="https://video.twimg.com/a/2.mp4"><a class="th" href="/v/2/" title="本編 &amp; 予告" style="x"><img src="https://pbs.twimg.com/t/2.jpg" alt=""></a></div>')
S.fetch = lambda u, *a: (200, FS, 'https://fans-sokuhou.com/')
try:
    fs = S.judge_fanssoku('https://fans-sokuhou.com/')
finally:
    S.fetch = _f
eq('myfans 속보: 카드·미리보기 · 줄뿐인 제목은 태그로', [(x['title'], x['href'], x['pv']) for x in fs['items']],
   [('素人 · ハメ撮り', 'https://fans-sokuhou.com/v/1/', 'https://video.twimg.com/a/1.mp4'), ('本編 & 予告', 'https://fans-sokuhou.com/v/2/', 'https://video.twimg.com/a/2.mp4')])
eq('미리보기 중계 허락: Pornhub·XGroovy', [bool(S.vproxy_ok(h)) for h in ('ew.phncdn.com', 'preview.xgroovy.com', 'ev-ph.ypncdn.com', 'evil.example.com')], [True, True, True, False])
# 8.0: Fyptt — 페이지 → 영상 창(iframe) → mp4 · Rule34Video 나중에 그려지는 썸네일(data-rd-src)
FYP = {'https://fyptt.to/1/x/': '<iframe width="1" src="https://fyptt.to/fypttstr.php?fileid=AB&#038;mainurl=1%2Fx"></iframe>',
       'https://fyptt.to/fypttstr.php?fileid=AB&mainurl=1%2Fx': '<source src="https://stream.fyptt.to/AB.mp4?token=t&amp;expires=9" type="video/mp4">'}
S.fetch = lambda u, *a: (200, FYP.get(u, ''), u); _ho = S.host_ok; S.host_ok = lambda u: True
try:
    S._src_cache.clear(); fy = S.video_src('https://fyptt.to/1/x/')
finally:
    S.fetch = _f; S.host_ok = _ho; S._src_cache.clear()
eq('Fyptt: 영상 창 안의 mp4를 서버 중계', urllib.parse.parse_qs(urllib.parse.urlsplit(fy.get('src', '')).query).get('u'), ['https://stream.fyptt.to/AB.mp4?token=t&expires=9'])
R34 = '<a class="th" href="/video/1/a/" title="Test one"><div data-preview="/get_file/1/1_preview.mp4/"><img class="thumb rd-lz" src="data:image/gif;base64,R0" data-rd-src="https://rule34video.com/contents/1/1.jpg"></div></a>'
p_ = S.P('https://rule34video.com/search/x/'); p_.feed(R34); it = p_.items['https://rule34video.com/video/1/a/']
eq('Rule34Video: 나중에 그려지는 썸네일·미리보기', (it['thumb'], it['pv']), ('https://rule34video.com/contents/1/1.jpg', 'https://rule34video.com/get_file/1/1_preview.mp4/'))
# 8.2: 📷 캡처로 찾기 — Yandex 결과 페이지에서 품번(가장 많이 나온 것)·페이지
class _R:
    def __init__(self, b): self.b = b
    def read(self, *a): return self.b
YP = ('<div class="CbirSites-ItemTitle"><a href="https://a.example/1?utm_medium=x" aria-label="NGOD-135 中 文 MIDV-402 x" class="L">NGOD-135 中 文 字 幕</a></div>'
      + ''.join(f'<div class="CbirSites-ItemTitle"><a href="https://b.example/{i}" aria-label="MIDV-402 t" class="L">MIDV-402 Teacher {i}</a></div>' for i in range(3)))
_uo = S.urllib.request.urlopen
S.urllib.request.urlopen = lambda req, timeout=0: _R(b'{"blocks":[{"params":{"cbirId":"1/abc"}}]}' if req.data else YP.encode())
try:
    ri = S.rimg_search(b'x')
finally:
    S.urllib.request.urlopen = _uo
eq('📷 캡처로 찾기: 품번·페이지 (1순위 품번 페이지 먼저 · 한자 띄어쓰기 붙임)', (ri['codes'], ri['hits'][0]['host'], ri['hits'][-1]['title'], ri['hits'][-1]['href']),
   (['MIDV-402'], 'b.example', 'NGOD-135 中文字幕', 'https://a.example/1'))
# 10.6: AVScan — 품번·장면 시간·일치율 (1등과 12 넘게 차이 나거나 60 미만이면 뺌 · 품번 꼴이 아니면 뺌)
AV = {'results': [{'video_code': 'SSIS-345', 'best_similarity': 85.3, 'frames': [{'image_name': 'SSIS-345_00-29-47.jpg'}]},
                  {'video_code': 'MADV-605', 'best_similarity': 73.5, 'frames': [{'image_name': 'MADV-605_01-09-50.jpg'}]},
                  {'video_code': '<b>x</b>', 'best_similarity': 80}, {'video_code': 'NPS-192', 'best_similarity': 70.0}]}
S.urllib.request.urlopen = lambda req, timeout=0: _R(json.dumps(AV).encode())
try:
    av = S.avscan_search(b'x')
finally:
    S.urllib.request.urlopen = _uo
eq('📷 AVScan: 품번·장면 시간·일치율', av, [{'code': 'SSIS-345', 'sim': 85, 't': '29:47'}, {'code': 'MADV-605', 'sim': 74, 't': '1:09:50'}])
_ry, _ra = S.rimg_search, S.avscan_search
S.rimg_search = lambda img: (_ for _ in ()).throw(OSError('x')); S.avscan_search = lambda img: [{'code': 'A-1', 'sim': 95, 't': '1:00'}]
try:
    rb = S.rimg_both(b'x')
finally:
    S.rimg_search, S.avscan_search = _ry, _ra
eq('📷 Yandex가 실패해도 AVScan 결과는 보여 줌', (rb['ok'], rb['av'][0]['code'], rb['codes']), (True, 'A-1', []))
_mf = S.meta_fanza; S.meta_fanza = lambda c: None   # 아래 r18.dev·JavBus 검사는 FANZA 없이
# 8.2: 🎞 품번 정보 (r18.dev) · 美少女 장르는 성인 장르라 괜찮음 · 盗撮은 안 보여 줌
R18 = {'dvd_id=abc-123/json': '{"content_id":"abc123"}', 'combined=abc123/json': json.dumps({'dvd_id': 'ABC-123', 'title_ja': 'テスト', 'release_date': '2024-01-02', 'runtime_mins': 120, 'maker_name_ja': 'M', 'label_name_ja': 'L',
       'actresses': [{'name_kanji': '花子', 'name_romaji': 'Hanako'}], 'categories': [{'name_ja': '美少女'}, {'name_ja': '巨乳'}]}),
       'dvd_id=abc-124/json': '{"content_id":"abc124"}', 'combined=abc124/json': json.dumps({'dvd_id': 'ABC-124', 'title_ja': 'x', 'categories': [{'name_ja': '盗撮・のぞき'}]})}
S.fetch = lambda u, *a: (200, R18.get(u.split('/-/')[1], ''), u) if u.split('/-/')[1] in R18 else (404, '', u)
try:
    S._meta_cache.clear(); mt = [S.meta_of(c) for c in ('ABC-123', 'abc-124', 'XYZ-100', 'FC2-PPV-1')]
finally:
    S.fetch = _f; S._meta_cache.clear()
eq('🎞 품번 정보', [(m.get('ok'), m.get('why'), m.get('acts'), m.get('tags'), m.get('date')) for m in mt],
   [(True, None, [{'ja': '花子', 'en': 'Hanako'}], ['美少女', '巨乳'], '2024-01-02'), (False, 'hidden', None, None, None), (False, 'none', None, None, None), (False, 'code', None, None, None)])
# 9.0: r18.dev가 막히면 JavBus로 (제목 앞 품번·끝 배우 이름 떼기 · 꾸밈 장르 빼기 · 盗撮은 안 보여 줌)
JB = {'https://www.javbus.com/ABC-200': '<h3>ABC-200 テスト作品 花子 太郎</h3><a class="bigImage" href="/pics/cover/x_b.jpg"><p><span class="header">識別碼:</span> <span style="color:#CC0000;">ABC-200</span></p><p><span class="header">發行日期:</span> 2024-01-02</p><p><span class="header">長度:</span> 120分鐘</p><p><span class="header">製作商:</span> <a href="/s">M</a></p>'
      '<span class="genre"><label><input type="checkbox"><a href="/g">巨乳</a></label></span><span class="genre"><label><input type="checkbox"><a href="/g">高畫質</a></label></span><div class="star-name"><a href="/s1" title="太郎">太郎</a></div><div class="star-name"><a href="/s2" title="花子">花子</a></div>',
      'https://www.javbus.com/ABC-201': '<h3>ABC-201 x</h3><span class="genre"><label><input type="checkbox"><a href="/g">盗撮・のぞき</a></label></span>'}
_r = S._r18; S._r18 = lambda p: None; S.fetch = lambda u, *a: (200, JB[u], u) if u in JB else (404, '', u)
try:
    S._meta_cache.clear(); jb = [S.meta_of(c) for c in ('ABC-200', 'ABC-201', 'ABC-202')]
finally:
    S.fetch = _f; S._r18 = _r; S._meta_cache.clear()
eq('🎞 품번 정보 JavBus로 대신', [(m.get('ok'), m.get('why'), m.get('code'), m.get('title'), m.get('date'), m.get('mins'), m.get('maker'), m.get('tags'), [a['ja'] for a in m.get('acts') or []]) for m in jb],
   [(True, None, 'ABC-200', 'テスト作品', '2024-01-02', 120, 'M', ['巨乳'], ['太郎', '花子']), (False, 'hidden', None, None, None, None, None, None, []), (False, 'none', None, None, None, None, None, None, [])])
S.meta_fanza = _mf
# 9.1: 🎞 FANZA 정보 먼저 — 짐작한 번호(abc00300)가 없으면 검색해서 앞 숫자 붙은 것(1abc00301)도 · 다른 품번(xabc00301)엔 안 붙음 · 끝 배우 이름 떼기 · 盗撮은 안 보여 줌
FZ = {'abc00300': {'title': 'テスト作品 花子', 'makerReleasedAt': '2024-01-01T15:00:00Z', 'duration': 7200, 'makerContentId': 'ABC-300', 'actresses': [{'name': '花子'}],
                   'maker': {'name': 'M'}, 'label': None, 'series': None, 'directors': [], 'genres': [{'name': '巨乳'}, {'name': 'ハイビジョン'}], 'packageImage': {'largeUrl': 'https://p/a.jpg'}},
      '1abc00301': {'title': 'x', 'genres': [{'name': '盗撮・のぞき'}]}}
def _fzr(req, timeout=0):
    b = json.loads(req.data)
    if 'ppvContent' in b['query']:
        return _R(json.dumps({'data': {'ppvContent': FZ.get(b['variables']['id'])}}).encode())
    ids = ['xabc00301', '1abc00301'] if '301' in b['variables']['q'] else []
    return _R(json.dumps({'data': {'legacySearchPPV': {'result': {'contents': [{'id': i} for i in ids]}}}}).encode())
S.urllib.request.urlopen = _fzr
try:
    fz = [S.meta_fanza(c) for c in ('abc-300', 'abc-301', 'abc-302')]
finally:
    S.urllib.request.urlopen = _uo
eq('🎞 품번 정보 FANZA 먼저', [fz[0] and (fz[0]['code'], fz[0]['title'], fz[0]['date'], fz[0]['mins'], fz[0]['tags'], fz[0]['src']), fz[1], fz[2]],
   [('ABC-300', 'テスト作品', '2024-01-02', 120, ['巨乳'], 'fanza'), {'ok': False, 'why': 'hidden'}, None])
# 9.1: 🔁 TXXX 계열 관련 영상 — 사이트 API (영상 번호 백만·천 단위 주소) · 지금 영상은 뺌
TXR = {'https://vjav.com/api/json/videos_related2/432000/40/1000000/1234000/1234567.all.1.json': json.dumps({'videos': [
    {'video_id': 1234567, 'dir': 'me', 'scr': 'https://t/0.jpg', 'title': 'me'},
    {'video_id': 7, 'dir': 'a-b', 'scr': '/s/7.jpg', 'title': 'A &amp; B', 'duration': '10:00', 'pv': 'p.example/7_tr.mp4'}, 'x']})}
S.fetch = lambda u, *a: (200, TXR[u], u) if u in TXR else (404, '', u)
try:
    S._rel_cache.clear(); tr = S.related_of('https://vjav.com/videos/1234567/me/'); tn = S.txxx_related('https://example.com/videos/1/a/')
finally:
    S.fetch = _f; S._rel_cache.clear()
eq('🔁 TXXX 계열 관련 영상', (tr, tn), ({'ok': True, 'items': [{'href': 'https://vjav.com/videos/7/a-b/', 'title': 'A & B', 'thumb': 'https://vjav.com/s/7.jpg', 'dur': '10:00', 'pv': 'https://p.example/7_tr.mp4'}]}, None))
# 9.2: 🎞 FC2 품번 정보 — 공식 마켓 페이지(JSON 작품 정보) + 공식 샘플 · 거르기는 원래 시스템만 (9.6: FC2 전용 流出 뺌)
def _pg(n, name, tag):
    return (f'<script type="application/ld+json">{json.dumps({"@type": "Product", "sku": n, "name": name})}</script><meta property="og:image" content="https://s.fc2.com/c.jpg">'
            f'<a class="tag" data-tag="{tag}">{tag}</a><p>販売日 : 2026/01/06</p><p class="items_article_info">17:03</p><span data-pdp-seller-profile-link></span><h4><a href="/u/">GS</a></h4>')
F2 = {'1234567': _pg('1234567', 'テスト作品', '巨乳'), '1234568': _pg('1234568', '素人 流出', '巨乳'), '1234569': _pg('1234569', 'x', '盗撮')}
def _f2g(u):
    n = re.search(r'/(?:article|videos)/(\d+)/', u).group(1)
    if '/sample' in u:
        return 200, json.dumps({'path': 'https://video29.fc2.com/up/a/b.mp4?mid=1'}), u
    return (200, F2[n], u) if n in F2 else (200, '<title>見つかりません</title>', u)
_g2 = S._fc2_get; S._fc2_get = _f2g
try:
    S._meta_cache.clear(); f2 = [S.meta_of(c) for c in ('FC2-PPV-1234567', 'fc2-1234568', 'FC2PPV-1234569', 'fc2-ppv-7654321')]
finally:
    S._fc2_get = _g2; S._meta_cache.clear()
eq('🎞 FC2 품번 정보 · 流出은 안 거름 · 원래 거르는 말은 거름', [f2[0] and (f2[0].get('code'), f2[0].get('title'), f2[0].get('date'), f2[0].get('mins'), f2[0].get('maker'), f2[0].get('tags'), f2[0].get('sample'))] + [(m.get('ok'), m.get('why')) for m in f2[1:]],
   [('FC2-PPV-1234567', 'テスト作品', '2026-01-06', 17, 'GS', ['巨乳'], 'https://video29.fc2.com/up/a/b.mp4?mid=1'), (True, None), (False, 'hidden'), (False, 'none')])
_mo = S.meta_of; S.meta_of = lambda c: {'ok': True, 'sample': 'https://video29.fc2.com/a.mp4'} if c == 'fc2-ppv-1234567' else {'ok': False, 'why': 'hidden'}
try:
    vs = [S.video_src('https://adult.contents.fc2.com/article/1234567/'), S.video_src('https://adult.contents.fc2.com/article/1234568/')]
finally:
    S.meta_of = _mo
eq('▶ FC2 공식 샘플을 우리 플레이어로 (거른 건 안 줌)', vs, [{'st': 'ok', 'kind': 'mp4', 'src': 'https://video29.fc2.com/a.mp4'}, {'st': 'no'}])
eq('流出은 다른 사이트 거르기에 안 씀', bool(S.HIDE_TITLE.search('素人 流出')), False)
# 9.7: 👤 FC2 판매자 따라가기 — 판매자 새 작품 목록 · 원래 거르는 말 적용 · 판매자 주소만 허용
_card = lambda n, t, d: f'<div class="c-cntCard-110-f_thumb"><a href="/article_search.php?id={n}"data-counter="x" title="{t}"class="l"><img src="//contents-thumbnail2.fc2.com/w360/a{n}.jpg"><span class="c-cntCard-110-f_thumb_num">{d}</span></a></div>'
_sp = _card('1111111', '作品A', '12:34') + _card('2222222', '盗撮 作品', '1:00') + _card('3333333', '作品C', '45:00') + _card('1111111', '作品A', '12:34')
_g3 = S._fc2_get; S._fc2_get = lambda u: (200, _sp, u)
try:
    S._seller_cache.clear(); sl = S.fc2_seller('https://adult.contents.fc2.com/users/abc/'); slbad = S.fc2_seller('https://evil.example/users/abc/')
finally:
    S._fc2_get = _g3
eq('👤 FC2 판매자 다른 작품 (거른 것 빼고 · 중복 없이)', ([(x['code'], x['dur'], x['thumb']) for x in sl["items"]], slbad), ([('FC2-PPV-1111111', '12:34', 'https://contents-thumbnail2.fc2.com/w360/a1111111.jpg'), ('FC2-PPV-3333333', '45:00', 'https://contents-thumbnail2.fc2.com/w360/a3333333.jpg')], {'ok': False, 'why': 'bad'}))
# 8.2: 📺 업로더 구독 — 영상 페이지에서 올린 사람 · XVideos 업로더 목록(JSON)
CH = {'https://www.xvideos.com/video.ab1/x': '<li class="main-uploader"><a href="/naughty-1" class="btn"><span class="name"><span class="icon"></span> Naughty One</span></a>',
      'https://www.pornhub.com/view_video.php?viewkey=1': '<span class="usernameWrapper"> <a href="/channels/oops-family" data-x="1">Oops Family</a>',
      'https://www.eporner.com/video-a/b/': '<li class="vit-uploader"><a href="/profile/Space66/" title="Uploader">Space66</a></li>'}
S.fetch = lambda u, *a: (200, CH.get(u, ''), u); _ho = S.host_ok; S.host_ok = lambda u: True
try:
    chs = [S.chan_of(u) for u in CH] + [S.chan_of('https://example.com/v/1')]
finally:
    S.fetch = _f; S.host_ok = _ho
eq('📺 업로더 찾기', [(c.get('name'), c.get('page')) for c in chs], [('Naughty One', 'https://www.xvideos.com/profiles/naughty-1/videos/new/0'), ('Oops Family', 'https://www.pornhub.com/channels/oops-family/videos?o=da'),
   ('Space66', 'https://www.eporner.com/profile/Space66/uploaded-videos/'), (None, None)])
_uo = S.urllib.request.urlopen
S.urllib.request.urlopen = lambda req, timeout=0: _R(json.dumps({'videos': [{'eid': 'ab1', 'u': '/prof-video-click/upload/n/ab1/hot_wife', 'tf': 'Hot wife', 'i': 'https://t/1.jpg', 'd': '18 min'}]}).encode())
try:
    xv = S.judge('https://www.xvideos.com/profiles/naughty-1/videos/new/0')
finally:
    S.urllib.request.urlopen = _uo
eq('📺 XVideos 업로더 목록', [(i['href'], i['title'], i['dur']) for i in xv['items']], [('https://www.xvideos.com/video.ab1/hot_wife', 'Hot wife', '18:00')])
# 8.3: 🌐 사이트 추천 관련 영상 — XVideos JSON · 그 밖은 같은 사이트 영상 카드 (자기 자신·그림 주소 빼고)
RP = {'https://www.xvideos.com/video.me1/x': 'var video_related=[{"u":"/video.r1/a","tf":"Rel A","i":"https://t/1.jpg","d":"5 min","ipu":"https://t/1.mp4"}];',
      'https://www.pornhub.com/view_video.php?viewkey=me': '<a href="/view_video.php?viewkey=me"><img src="https://t/0.jpg" alt="Myself video"></a><a href="/view_video.php?viewkey=r2"><img src="https://t/2.jpg" alt="Other one video"></a><a href="https://other.example/video/9"><img src="https://t/9.jpg" alt="Elsewhere video"></a><a href="/photo/1.jpg"><img src="https://t/3.jpg" alt="A photo here"></a>'}
S.fetch = lambda u, *a: (200, RP.get(u, ''), u); _ho = S.host_ok; S.host_ok = lambda u: True
try:
    S._rel_cache.clear(); rl = [S.related_of(u) for u in RP]
finally:
    S.fetch = _f; S.host_ok = _ho; S._rel_cache.clear()
eq('🌐 관련 영상', [[(i['href'], i['title'], i.get('pv', '')) for i in r['items']] for r in rl],
   [[('https://www.xvideos.com/video.r1/a', 'Rel A', 'https://t/1.mp4')], [('https://www.pornhub.com/view_video.php?viewkey=r2', 'Other one video', '')]])
# 8.4: 공식 API — 화면이 막히면 Eporner·Pornhub·RedTube API로 (한글 등 API가 못 찾으면 원래 결과 그대로)
API = {'eporner.com': {'videos': [{'url': 'https://www.eporner.com/video-a1/b/', 'title': 'Epo one &amp; two', 'length_sec': 3668, 'default_thumb': {'src': 'https://static-ca-cdn.eporner.com/thumbs/static4/1/19/192/19225047/8_360.jpg'}}]},
       'pornhub.com': {'videos': [{'url': 'https://www.pornhub.com/view_video.php?viewkey=p1', 'title': 'Ph straight', 'duration': '14:29', 'default_thumb': 'https://t/p1.jpg', 'segment': 'straight'},
                                  {'url': 'https://www.pornhub.com/view_video.php?viewkey=p2', 'title': 'Ph other seg', 'duration': '1:00', 'default_thumb': 'https://t/p2.jpg', 'segment': 'gay'}]},
       'redtube.com': {'videos': [{'video': {'url': 'https://www.redtube.com/1', 'title': 'Rt one', 'duration': '6:00', 'default_thumb': 'https://t/r.jpg'}}]}}
_uo = S.urllib.request.urlopen; _jh = S.judge_html
S.urllib.request.urlopen = lambda req, timeout=0: _R(json.dumps(next(v for k, v in API.items() if k in req.full_url)).encode())
S.judge_html = lambda u, lang=None: {'st': 'unk', 'why': 'blocked', 'code': 403}
try:
    ap = [S.judge(u) for u in ('https://www.eporner.com/search/asian%20wife/', 'https://www.pornhub.com/video/search?search=asian', 'https://www.redtube.com/?search=asian')]
    S.judge_html = lambda u, lang=None: {'st': 'yes', 'n': 9, 'items': []}
    ap_ok = S.judge('https://www.eporner.com/search/asian/')
finally:
    S.urllib.request.urlopen = _uo; S.judge_html = _jh
eq('공식 API: 막히면 대신', [[(i['href'], i['title'], i['dur'], i.get('pv', '')) for i in r['items']] for r in ap],
   [[('https://www.eporner.com/video-a1/b/', 'Epo one & two', '1:01:08', 'https://static-ca-cdn.eporner.com/thumbs/static4/1/19/192/19225047/19225047-preview.mp4')],
    [('https://www.pornhub.com/view_video.php?viewkey=p1', 'Ph straight', '14:29', '')], [('https://www.redtube.com/1', 'Rt one', '6:00', '')]])
eq('공식 API: 화면이 되면 안 씀', ap_ok.get('api'), None)
S.urllib.request.urlopen = lambda req, timeout=0: _R(b'{"videos": []}'); S.judge_html = lambda u, lang=None: {'st': 'unk', 'why': 'blocked', 'code': 403}
try:
    ap_ko = S.judge('https://www.eporner.com/search/%ED%95%9C%EA%B5%AD/')
finally:
    S.urllib.request.urlopen = _uo; S.judge_html = _jh
eq('공식 API: API도 못 찾으면 막힘 그대로', (ap_ko.get('st'), ap_ko.get('why')), ('unk', 'blocked'))
# 8.5: 익스트림 3곳만 voyeur 숨김 (8.6: sleep 뺌) · 다른 사이트는 그대로
its = lambda: [{'title': t, 'thumb': 'https://i/%d.jpg' % i, 'href': 'h%d' % i} for i, t in enumerate(['Pissing Voyeured girl', 'wife slept on sofa', 'Sleeping beauty x', 'normal amateur'])]
eq('익스트림 3곳만 몰카(voyeur) 숨김', ([x['href'] for x in S.screen(its(), 'https://www.heavy-r.com/search/a.html')], [x['href'] for x in S.screen(its(), 'https://www.xvideos.com/?k=a')]), (['h1', 'h2', 'h3'], ['h0', 'h1', 'h2', 'h3']))
S.AGE_COOKIES['example-age.com'] = 'av=1'
eq('성인 확인 버튼 표시 (적힌 사이트만)', [S.age_cookie(h) for h in ('www.example-age.com', 'example-age.com', 'notexample-age.com', 'www.xvideos.com')], ['av=1', 'av=1', '', ''])
S.AGE_COOKIES.clear()
eq('WordPress: 검색어 없으면 안 함', S.judge_wp('https://wp.example/'), None)

# ── 거르는 말이 미리보기에 적용되는지 (목록 내용은 check_filter.py 담당) ──
shown = S.screen([{'title': 'normal title', 'thumb': 'https://i/1.jpg', 'href': 'h1'},
                  {'title': 'bestiality thing', 'thumb': 'https://i/2.jpg', 'href': 'h2'}], 'https://www.xvideos.com')
eq('거르는 말 적용', [x['href'] for x in shown], ['h1'])
S.screen([{'title': 'a hidden cam b', 'thumb': 'https://i/3.jpg', 'href': 'h3'}, {'title': 'bestiality x', 'thumb': 'https://i/4.jpg', 'href': 'h4'},
          {'title': 'loli cosplay', 'thumb': 'https://i/5.jpg', 'href': 'h5'}, {'title': 'ok', 'thumb': 'https://i/6.jpg', 'href': 'h6'}], 'kind-test')
eq('숨김 이유 종류별', S._last_hidkind.get('kind-test'), {'cam': 1, 'animal': 1, 'minor': 1})

# ── 품번 모음: 같은 품번 하나로 합치기 · 거르는 말 걸린 글은 안 보냄 ──
d = {'accounts': ['a', 'b'], 'at': 0, 'kinds': {}, 'items': [
    {'id': '1', 'acc': 'a', 'codes': ['SSIS-001'], 'title': 't1', 'text': ''},
    {'id': '2', 'acc': 'b', 'codes': ['SSIS-001'], 'title': 't1', 'text': '', 'ko': '설명'},
    {'id': '3', 'acc': 'a', 'codes': ['IPX-002'], 'title': 'bestiality', 'text': ''},
    {'id': '4', 'acc': 'a', 'codes': ['MIDV-003'], 'title': 't3', 'text': ''}]}
v = S.codes_view(d)
eq('합친 뒤 개수', len(v['items']), 2)
eq('숨긴 개수', v['hid'], 1)
eq('겹친 개수', v['dup'], 1)
eq('계정 모두 적기', v['items'][0]['accs'], ['a', 'b'])
eq('설명 채우기', v['items'][0].get('ko'), '설명')

# ── 한글 자동 설명을 건너뛰는 제목 (규칙이 그대로 동작하는지만) ──
eq('가족 설정 제목은 건너뜀', bool(S.KO_SKIP.search('近親 テスト')), True)
eq('보통 제목은 설명 만듦', bool(S.KO_SKIP.search('人妻 温泉 旅行')), False)

# ── 🔧 검색 주소 고치기: 진짜 검색 모양만 고르고, 아무 말에나 첫 화면을 주는 모양은 거름 ──
def fake_judge(u, lang=None):
    home = [{'href': f'https://www.eporner.com/video-home{i}/'} for i in range(20)]
    if '/search/' in u and u.endswith('/'):
        if 'qzxvkjwplm' in u:
            return {'st': 'no', 'items': []}
        return {'st': 'yes', 'items': [{'href': f'https://www.eporner.com/video-r{i}/'} for i in range(12)]}
    if '?s=' in u:   # 가짜: 무슨 말이든 첫 화면
        return {'st': 'yes', 'items': home}
    return {'st': 'no', 'items': []}


real = S.judge
S.judge = fake_judge
try:
    r = S.repair_search('https://www.eporner.com', 'sex')
finally:
    S.judge = real
eq('고친 검색 주소', [x['search'] for x in r['ok']], ['{base}/search/{q}/'])
eq('허용 안 된 곳은 안 고침', S.repair_search('https://example.org', 'sex'), {'ok': []})

# ── 영상 파일 주소: 모르는 곳은 접속 없이 거절 ──
try:
    out = S.video_src('https://example.org/video1')
    eq('모르는 곳 영상 주소', bool(out.get('src')), False)
except Exception as e:
    bad.append(f'video_src 예외: {e}')

# ── 5.9: 영상 중계는 정해진 곳 + 서버가 직접 풀어 준 곳만 ──
eq('중계: 정해진 곳', S.vproxy_ok('ev-ph.ypncdn.com'), True)
eq('중계: 모르는 곳은 막음', S.vproxy_ok('evil.example.com'), False)
S._vproxy_dyn['cdn.example-kvs.com'] = S.time.time()
eq('중계: 서버가 푼 곳은 허락', S.vproxy_ok('cdn.example-kvs.com'), True)
S._vproxy_dyn['old.example-kvs.com'] = S.time.time() - 11000
eq('중계: 3시간 지나면 막음', S.vproxy_ok('old.example-kvs.com'), False)
for h in ('192.168.0.1', '127.0.0.1', 'localhost', 'router.local', '[::1]', '10.0.0.5'):
    S._vproxy_dyn[h] = S.time.time()
    eq(f'중계: 내부 주소 막음 ({h})', S.vproxy_ok(h), False)

# ── 📦 자동 백업: 저장·목록·7일치만·이상한 이름 거절 ──
import tempfile, time as _t
with tempfile.TemporaryDirectory() as tmp:
    os.makedirs(os.path.join(tmp, 'Download'))
    S.SHARED = tmp
    r = S.backup_save(json.dumps({'app': 'multi-search', 'v': 2, 'ls': {'ms.x': '1'}}).encode())
    eq('백업 저장', r.get('ok'), True)
    eq('백업 폴더', r['dir'], os.path.join(tmp, 'Download', 'jarvis-backup'))
    for i in range(9):   # 옛날 날짜 파일 9개 → 7개만 남아야
        open(os.path.join(r['dir'], f'jarvis-backup-2020010{i + 1}.json'), 'w').write('{}')
    S.backup_save(json.dumps({'app': 'multi-search'}).encode())
    names = [x['name'] for x in S.backup_list()['items']]
    eq('7일치만 남김', len(names), 7)
    eq('오늘 것은 남김', names[0], r['name'])
    eq('이상한 이름 거절', S.backup_get('../server.py'), None)
    eq('받기', json.loads(S.backup_get(r['name']))['app'], 'multi-search')
    try:
        S.backup_save(b'{"app": "other"}'); bad.append('다른 형식 백업을 받아 줌')
    except ValueError:
        pass

# ── 11.0: 목록에 미리보기가 없는 곳 → 영상 페이지 주소를 미리보기로 (/vproxy?tp=) ──
tp_in = [{'title': 'v one', 'thumb': 'https://i/tp1.jpg', 'href': h} for h in (
    'https://www.serviporno.com/video/creampies-a-raudales/', 'https://www.porn300.com/video/hot-milf/',
    'https://www.javbangers.com/video/357304/riri', 'https://www.tokyomotion.net/video/123/x')]
eq('tp: 4곳 영상 페이지 → 미리보기', [x.get('pv') for x in S.screen([dict(x) for x in tp_in], 'https://x.example/')], [x['href'] + '#pv' for x in tp_in])
eq('tp: 다른 곳 주소는 안 받음', [bool(S._TP_PAGE.match(u)) for u in ('https://www.serviporno.com/search?q=a', 'https://evil.example/video/1/', 'https://www.javbangers.com/video/abc/')], [False, False, False])
eq('JavBangers + 제목 띄어 씀', S.screen([{'title': 'uncensored+japanese+babe', 'thumb': 'https://i/jb.jpg', 'href': 'jb'}], 'https://www.javbangers.com/search/a/')[0]['title'], 'uncensored japanese babe')
eq('Serviporno·Porn300 영상 규칙', bool(next((r for h, r in S.SRC_RULES if h.search('www.serviporno.com')), None)) and bool(next((r for h, r in S.SRC_RULES if h.search('www.porn300.com')), None)), True)
eq('JavBangers·Pornditt KVS', [next((r for h, r in S.SRC_RULES if h.search(x)), [(None,)])[0][0] for x in ('www.javbangers.com', 'pornditt.com')], ['kvs', 'kvs'])
# 11.2: 전체 영상 넓히기 — KVS 14곳 · AmateurPorn.me(상대 주소 → 서버 중계) · FPO·WatchMyGF는 실측이 들쑥날쑥이라 안 넣음
_rk = lambda x: next((r for h, r in S.SRC_RULES if h.search(x)), [(None,)])[0][0]
eq('KVS 14곳', {_rk(x) for x in ('www.analdin.com', 'crocotube.com', 'www.ah-me.com', 'www.inxxx.com', 'www.sunporno.com', 'anysex.com', 'mylust.com', 'www.porngem.com', 'www.pornid.xxx', 'shooshtime.com', 'www.3movs.com', 'www.amateur8.com', 'www.yaeby.pro', 'cnnamador.com')}, {'kvs'})
# 11.9: WatchMyGF·Xozilla는 다시 재서 4/4 → 넣음 · FPO는 여전히 3/4 막혀서 안 넣음
eq('FPO 없음 · WatchMyGF·Xozilla KVS', [_rk('www.fpo.xxx'), _rk('www.watchmygf.me'), _rk('www.xozilla.com')], [None, 'kvs', 'kvs'])
eq('지역 차단 문구 (eFukt)', bool(S.GEO_BLOCK.search('Access to this website is not available in your area.')), True)
_f2 = S.fetch
S.fetch = lambda u, *a: (200, '<video><source src="/contents/videos/46000/46046/46046.mp4" type="video/mp4"></video>', u)
try:
    S._src_cache.clear(); ap = S.video_src('https://amateurporn.me/videos/46046/x')
finally:
    S.fetch = _f2; S._src_cache.clear()
eq('AmateurPorn.me: 상대 주소 → 서버 중계', urllib.parse.parse_qs(urllib.parse.urlsplit(ap.get('src', '')).query).get('u'), ['https://amateurporn.me/contents/videos/46000/46046/46046.mp4'])
eq('Pornditt 미리보기 중계 허락', S.vproxy_ok('pornditt.com'), True)
# 11.4: PerfectGirls·PornHat(KVS인데 HLS를 넘겨줌) · PornoBrasil(XVideos 영상 창 → 그 영상)
eq('PerfectGirls·PornHat KVS · PornoBrasil via', [_rk('www.perfectgirls.xxx'), _rk('www.pornhat.com'), _rk('pornobrasil.com')], ['kvs', 'kvs', 'via'])
_f2, _v2 = S.fetch, S.video_src
S.fetch = lambda u, *a: (200, '<div><iframe width="100%" src="https://www.xvideos.com/embedframe/oiadlmo9053" frameborder=0></iframe></div>', u)
S.video_src = lambda u, _o=_v2: {'st': 'ok', 'kind': 'mp4', 'src': 'X:' + u} if 'xvideos.com' in u else _o(u)
try:
    S._src_cache.clear(); pb = _v2('https://pornobrasil.com/deram-uma-gozada-grossa/')
finally:
    S.fetch, S.video_src = _f2, _v2; S._src_cache.clear()
eq('PornoBrasil: XVideos 창 → XVideos 영상 주소로', pb.get('src'), 'X:https://www.xvideos.com/video.oiadlmo9053/_')
eq('KVS 창 주소는 KVS로 풂', S.via_src('https://example.org/nothing'), {'st': 'no'})

# 11.5: Eporner 긴 영상(다운로드 주소가 로그인 요구) → 영상 정보 창구(xhr)의 mp4로
_uo = S.urllib.request.urlopen
class _R:
    def __init__(s, b): s.b = b
    def read(s, *a): return s.b
_seen = []
def _fake_uo(req, *a, **k):
    _seen.append(req.full_url); return _R(json.dumps({'available': True, 'sources': {'mp4': {'720p HD': {'src': 'https://vid-x.eporner.com/a-720p.mp4'}, '1080p': {'src': 'https://vid-x.eporner.com/a-1080p.mp4'}, '480p': {'src': 'https://vid-x.eporner.com/a-480p.mp4'}}}}).encode())
S.urllib.request.urlopen = _fake_uo
try:
    ea = S.epo_api('https://www.eporner.com/video-caeK9LxZK3d/x/', "EP.video.player.vid = 'caeK9LxZK3d';\nEP.video.player.hash = 'dfe1e25dde8831dabf40e6898b5d8090';")
finally:
    S.urllib.request.urlopen = _uo
eq('Eporner 창구: 720p 이하 중 가장 큰 것', ea, 'https://vid-x.eporner.com/a-720p.mp4')
eq('Eporner 창구: hash를 36진수로', S.re.search(r'hash=([a-z0-9]+)', _seen[0]).group(1) if _seen else '', '1q4aqu51pqt61m1h2dlzd12o2weo')
eq('Eporner 창구: 정보 없으면 None', S.epo_api('u', 'nothing'), None)

# ── 11.1: 🇰🇷 카드 제목 번역 — 줄 수가 안 맞으면 반씩 나눠 다시 · 한국어 제목은 안 물음 · 기억 ──
_calls = []
def _fake_fetch(u):
    q = urllib.parse.unquote(u.split('&q=', 1)[1]); _calls.append((u.split('sl=', 1)[1].split('&', 1)[0], q))
    ls = q.split('\n')
    if len(ls) > 2: return 200, json.dumps([[['합침', q]]]), ''   # 여러 줄이면 한 줄로 합쳐 버리는 경우
    return 200, json.dumps([[[('\n'.join('번역-' + x for x in ls)), q]]]), ''
_orig_fetch = S.fetch; S.fetch = _fake_fetch
try:
    r = S.ko_titles(['a one', 'b two', 'c three', '한국 제목'], 'es')
    eq('번역: 나눠 다시 물어서 다 받음', r, {'a one': '번역-a one', 'b two': '번역-b two', 'c three': '번역-c three'})
    eq('번역: 사이트 언어로 물음', {c[0] for c in _calls}, {'es'})
    eq('번역: 한국어 제목은 안 물음', any('한국' in c[1] for c in _calls), False)
    n = len(_calls); S.ko_titles(['a one'], 'es')
    eq('번역: 기억해 둔 건 다시 안 물음', len(_calls), n)
    eq('번역: 이상한 언어 이름은 auto', S.ko_titles(['zz'], 'x/../y'), {'zz': '번역-zz'})
finally:
    S.fetch = _orig_fetch

print('서버 검사: 모두 맞음' if not bad else '서버 검사 실패:\n  ' + '\n  '.join(bad))
sys.exit(1 if bad else 0)
