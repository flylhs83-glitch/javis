'use strict';

/* ───────── 사이트 설정 ─────────
   mirrors : 주소 후보 (첫 번째가 기본). 점검하면 살아있는 첫 주소를 자동 선택
   search  : 검색 URL 템플릿. {base}=선택된 주소, {q}=인코딩된 검색어. 없으면 검색 미지원
   home    : 검색어 없을 때 붙일 경로 (기본 '')
   jav     : 노모 체크 시 'uncensored' 추가 */
const SITES = {
  // v10.7: 🇰🇷 한국 묶음 (실측 v9.9: 큰 사이트는 'korean + 영어'가 한국 작품이 가장 많음 · Eporner는 한글로만 쳐도 한국 업로드만 나옴 141/142)
  krLinks: [
    { name: 'KoreanPornMovie', native: true, mirrors: ['https://koreanpornmovie.com'], search: '{base}/?s={q}' },   // 한국 19금 영화 · 영어 검색 (실측 205)
    { name: 'Pornhub 🇰🇷', lang: 'pre', pre: 'korean', mirrors: ['https://www.pornhub.com'], search: '{base}/video/search?search={q}' },   // v16.2 · 2020년부터 인증 업로더만 올림 · 실측 'korean' 36개 중 한국 표시 11
    { name: '스트립챗 🇰🇷', linkOnly: true, home: '/girls/korean', mirrors: ['https://stripchat.com'] },   // v16.2 · 공식 캠 사이트 한국 카테고리 (실시간 · 연결만)
    { name: 'Eporner 🇰🇷', lang: 'pre', pre: 'korean', mirrors: ['https://www.eporner.com'], search: '{base}/search/{q}/' },   // 실측 205/230
    { name: 'Eporner 한글 🇰🇷', lang: 'ko', native: true, mirrors: ['https://www.eporner.com'], search: '{base}/search/{q}/' },   // 한글 그대로 · 실측 한국 141/142
    { name: 'XHamster 🇰🇷', lang: 'ko', koPre: '한국', mirrors: ['https://xhamster.com'], search: '{base}/search/{q}' },   // v10.8 실측: '한국 + 한글' 126 > 'korean + 영어' 98
    { name: 'XVideos 🇰🇷', lang: 'pre', pre: 'korean', mirrors: ['https://www.xvideos.com'], search: '{base}/?k={q}' },   // 실측 67/106
    { name: 'XNXX 🇰🇷', lang: 'pre', pre: 'korean', mirrors: ['https://www.xnxx.com'], search: '{base}/search/{q}' },   // 실측 64/140
    { name: 'TXXX 🇰🇷', lang: 'pre', pre: 'korean', mirrors: ['https://txxx.com'], search: '{base}/search/?s={q}' },   // v29.7 · 실측(korean+영어 6가지): 고유 326개 중 한국 표시 282 · 미리보기 282 · 영화 표시 14
    { name: 'Porn300 🇰🇷', lang: 'pre', pre: 'korean', mirrors: ['https://www.porn300.com'], search: '{base}/search?q={q}' },   // v29.7 · 실측 131개 중 한국 123 · 미리보기 123 (서버 11.0) · 영화 표시 4
    { name: 'Noodle 🇰🇷', lang: 'pre', pre: 'korean', noFilm: true, mirrors: ['https://noodlemagazine.com'], search: '{base}/video/{q}' },   // v29.7 · 실측 130개 중 한국 122 · 미리보기 93 · 영화 표시 21 · v30.4 사용자 결정: 이 사이트에만 한국 성인영화(가림 연기) 거름
    // v30.5 사용자 결정 · 실측(korean creampie·amateur·wife): 한국 표시 / 지금 🇰🇷 칸과 안 겹치는 것 · 모두 미리보기 됨
    { name: 'Analdin 🇰🇷', lang: 'pre', pre: 'korean', mirrors: ['https://www.analdin.com'], search: '{base}/search/{dash}/' },   // 180 / 180
    { name: 'SunPorno 🇰🇷', lang: 'pre', pre: 'korean', mirrors: ['https://www.sunporno.com'], search: '{base}/s/{q}' },   // 150 / 147
    { name: 'HClips 🇰🇷', lang: 'pre', pre: 'korean', mirrors: ['https://hclips.com'], search: '{base}/search/{q}/' },   // 172 / 144 (TXXX 계열이지만 결과 다름)
    { name: 'Xozilla 🇰🇷', lang: 'pre', pre: 'korean', mirrors: ['https://www.xozilla.com'], search: '{base}/search/{q}/' },   // 142 / 142
    { name: 'DrTuber 🇰🇷', lang: 'pre', pre: 'korean', mirrors: ['https://www.drtuber.com'], search: '{base}/search/videos/{dash}' },   // 121 / 117 · v30.6: 띄어 쓰면 엉뚱한 결과(blowjob 60개 중 한국 1) → 줄표로 (60개 중 60)
    { name: 'HClips 中文 🇰🇷', lang: 'zh', zhPre: '韩国', mirrors: ['https://hclips.com'], search: '{base}/search/{q}/' },   // v30.7 사용자 결정 · 중국어로 찾으면 다른 한국 BJ 영상 (실측 '韩国' 31개 전부 한국 · '韩国 内射' 59개 중 24) · 사전에 중국어 없으면 '韩国'만
  ],
  intlLinks: [
    { name: 'Pornhub', koRaw: true,   mirrors: ['https://www.pornhub.com'],  search: '{base}/video/search?search={q}' },
    { name: 'XVideos', koRaw: true,   mirrors: ['https://www.xvideos.com'],  search: '{base}/?k={q}' },
    { name: 'XHamster',  mirrors: ['https://xhamster.com'],     search: '{base}/search/{q}' },
    { name: 'XNXX', koRaw: true,      mirrors: ['https://www.xnxx.com'],     search: '{base}/search/{q}' },
    { name: 'Reddit',    mirrors: ['https://www.reddit.com'],   search: '{base}/search/?q={q}', home: '/r/porn' },
    { name: 'Eporner',   mirrors: ['https://www.eporner.com'],  search: '{base}/search/{q}/' },
    { name: 'SpankBang', mirrors: ['https://spankbang.com'],    search: '{base}/s/{q}/' },
    { name: 'MissAV',    lang: 'ja', code: '{base}/{code}',
      mirrors: ['https://missav.ai', 'https://missav.ws', 'https://missav.live', 'https://missav123.com'],
      search: '{base}/search/{q}', jav: true },
    { name: 'YouPorn', koRaw: true,   mirrors: ['https://www.youporn.com'],  search: '{base}/search/?query={q}' },
    { name: 'RedTube', koRaw: true,   mirrors: ['https://www.redtube.com'],  search: '{base}/?search={q}' },
    { name: 'HQPorner',  mirrors: ['https://hqporner.com'],     search: '{base}/?q={q}' },
    { name: 'NudeVista', mirrors: ['https://www.nudevista.com'], search: '{base}/?q={q}' },
    { name: 'PornMD', mirrors: ['https://www.pornmd.com'], search: '{base}/search?query={q}' },
  ],
  // 무료로 읽고 듣는 곳. lang 'ko' = 한글 검색어 그대로 보냄
  storyLinks: [
    { name: '노벨피아', lang: 'ko', mirrors: ['https://novelpia.com'], search: '{base}/search/all//1/{q}' },
    { name: '조아라', lang: 'ko', mirrors: ['https://www.joara.com'], search: '{base}/search?keyword={q}' },
    // Literotica 태그 페이지: 로그인 없이 무료, 태그는 띄어쓰기 그대로 (big tits)
    { name: 'Literotica', mirrors: ['https://tags.literotica.com'], search: '{base}/{tagsp}/' },
    { name: 'Chyoa', mirrors: ['https://chyoa.com'], search: '{base}/search?q={q}' },
    { name: 'SexStories', mirrors: ['https://www.sexstories.com'] },
    { name: 'StoriesOnline', mirrors: ['https://storiesonline.net'] },
    { name: 'Reddit 야설', mirrors: ['https://www.reddit.com'], search: '{base}/r/eroticliterature/search/?q={q}&restrict_sr=1', home: '/r/eroticliterature' },
    { name: '🎧 GWA 오디오', mirrors: ['https://www.reddit.com'], search: '{base}/r/gonewildaudio/search/?q={q}&restrict_sr=1', home: '/r/gonewildaudio' },
    { name: '🎧 낭독 오디오', mirrors: ['https://www.literotica.com'], home: '/c/audio-sex-stories' },
    { name: '🎧 Soundgasm', mirrors: ['https://soundgasm.net'] },
  ],
  amateurLinks: [
    { name: 'FikFap',    mirrors: ['https://fikfap.com'],       search: '{base}/search?q={q}' },
    // RedGIFs는 태그 페이지 방식: 첫 번째 키워드 하나로 /gifs/creampie, /gifs/big-tits
    { name: 'RedGIFs',   mirrors: ['https://www.redgifs.com'],  search: '{base}/gifs/{tag}' },
    { name: 'Scrolller', mirrors: ['https://scrolller.com'],    search: '{base}/search?keyword={q}' },
    { name: 'GW 커플', mirrors: ['https://www.reddit.com'], search: '{base}/r/GWCouples/search/?q={q}&restrict_sr=1', home: '/r/GWCouples' },
    { name: 'GW 글래머', mirrors: ['https://www.reddit.com'], search: '{base}/r/gonewildcurvy/search/?q={q}&restrict_sr=1', home: '/r/gonewildcurvy' },
    { name: 'GW 아시안', mirrors: ['https://www.reddit.com'], search: '{base}/r/AsiansGoneWild/search/?q={q}&restrict_sr=1', home: '/r/AsiansGoneWild' },
    { name: 'GW 30+', mirrors: ['https://www.reddit.com'], search: '{base}/r/gonewild30plus/search/?q={q}&restrict_sr=1', home: '/r/gonewild30plus' },
    { name: '임산부 레딧', mirrors: ['https://www.reddit.com'], search: '{base}/r/preggoporn/search/?q={q}&restrict_sr=1', home: '/r/preggoporn' },
    { name: 'Reddit GW', mirrors: ['https://www.reddit.com'],   search: '{base}/r/gonewild/search/?q={q}&restrict_sr=1', home: '/r/gonewild' },
    { name: 'Sharesome', mirrors: ['https://sharesome.com'],    search: '{base}/search?q={q}' },
    { name: 'PH 아마추어', mirrors: ['https://www.pornhub.com'], search: '{base}/video/search?search={q}&filter_category=3' },
    { name: 'XH 아마추어', mirrors: ['https://xhamster.com'],    search: '{base}/search/{q}%20amateur', home: '/categories/amateur' },
    { name: 'XV 아마추어', mirrors: ['https://www.xvideos.com'], search: '{base}/?k={q}%20amateur', home: '/c/amateur-65' },
    { name: 'XAsiat', mirrors: ['https://www.xasiat.com'], search: '{base}/search/?q={q}' },   // v10.0 · 아시아 일반인·FC2·스튜디오 섞임 · 영어·일본어 검색 됨 (실측 24) · 품번은 정확히 안 맞아서 품번 버튼 없음
    { name: 'Clips4Sale', mirrors: ['https://www.clips4sale.com'], search: '{base}/clips/search/{q}' },
    { name: 'Fansly',    mirrors: ['https://fansly.com'],       search: '{base}/explore/search/{q}' },
    { name: 'ManyVids',  mirrors: ['https://www.manyvids.com'] },
  ],
  javLinks: [
    // 무료 JAV 스트리밍 (주소가 자주 바뀜 → 🔍 주소 점검·미러 관리 활용)
    { name: 'TKTube', lang: 'ja', code: '{base}/?s={code}', mirrors: ['https://tktube.live', 'https://tktube.com'], search: '{base}/?s={q}' },   // 일본 성인 방문 3위 (Semrush 2026-03) · 정식 JAV(BRV·HRC 등) · 지금 주소 tktube.live
    // v9.2 (thepornlinks 일본 목록 31곳 중 직접 확인해서 넣은 곳 · lazy: JAV 칸을 펼쳤거나 🇯🇵 일본일 때만 결과 확인 → 평소 요청 안 늘림)
    { name: 'Javtiful', lang: 'ja', lazy: true, code: '{base}/search?q={code}', mirrors: ['https://javtiful.com'], search: '{base}/search?q={q}' },
    { name: 'JavGiga', lazy: true,   // v9.9 실측: 영어 검색이 더 잘 됨 (카드 191 vs 일본어 150)
      code: '{base}/?s={code}', mirrors: ['https://javgiga.com'], search: '{base}/?s={q}' },
    { name: 'KissJAV', lang: 'ja', lazy: true, code: '{base}/search/{code}/', mirrors: ['https://kissjav.li', 'https://kissjav.com'], search: '{base}/search/{q}/' },
    { name: 'JavTrailers', lang: 'ja', lazy: true, code: '{base}/search/{code}', mirrors: ['https://javtrailers.com'], search: '{base}/search/{q}' },   // 공식 예고편
    { name: 'JavGG', lazy: true, code: '{base}/?s={code}', mirrors: ['https://javgg.net'], search: '{base}/?s={q}' },   // 영어 제목 · 영어 자막
    { name: 'SexTB', code: '{base}/search/{code}', mirrors: ['https://sextb.net'] },   // 품번 전용
    { name: 'JavCosmos', lang: 'ja', noCheck: true, trendHome: true, code: '{base}/en/search?q={code}', home: '/en', mirrors: ['https://javcosmos.com'], search: '{base}/en/search?q={q}' },   // v20.3 사용자 요청 · 작품 목록+재생·중국어 자막 · 품번 검색 정확 · 일본어 배우 이름 → 배우 페이지 (영어 이름은 안 됨) · 자동 접속 확인(Cloudflare)이 있어 서버가 결과를 못 읽음 → 결과 확인·미리보기 없이 버튼만 (noCheck)
    { name: 'myfans 속보', lang: 'ja', trendHome: true, home: '/ranking/', mirrors: ['https://fans-sokuhou.com'], search: '{base}/genres/{q}/' },   // v22.6 사용자 요청 · myfans 크리에이터 본인이 X에 올린 홍보 영상 (장르로 찾음 · 앱 안 재생)
    { name: 'VJAV', mirrors: ['https://vjav.com'], search: '{base}/search/{q}/' },   // v22.6 사용자 요청 · TXXX 계열 일본 (영어 검색)
    { name: 'BrutalJAV', linkOnly: true, mirrors: ['https://brutaljav.com'] },
    { name: 'Avple', linkOnly: true, mirrors: ['https://avple.tv'] },   // v22.3 사용자 요청 · 중국어 자막 JAV · Cloudflare라 서버가 못 읽음 → 연결만
    { name: '딸튜브 일본', linkOnly: true, home: '/video/category/111', mirrors: ['https://kr33.ddaltube.com'] },   // v16.1 사용자 요청 · 일본 칸(유모·노모·일반)만 연결 (사이트 전체엔 국산 칸도 있어서 검색어 전달 없이 일본 칸 첫 화면만) · 여기선 Cloudflare로 내용 확인 못 함   // 사용자 요청으로 첫 화면 연결만 (검색어 전달·결과 확인·미리보기 없음)
    { name: 'Roshy', code: '{base}/?s={code}', mirrors: ['https://roshy.tv'], search: '{base}/?s={q}' },   // 사용자 요청 · 영어 검색만 됨 (일본어 0건 실측) · 서버 2.9부터 미리보기
    { name: 'WatchFree', ctl: 'creampie', code: '{base}/?s={code}', mirrors: ['https://s29.watchfreejavonline.co', 'https://watchfreejavonline.co'], search: '{base}/?s={q}' },   // WatchFreeJavOnline · 영어 검색만 됨 · s숫자 하위 주소가 바뀌면 뒤 주소가 새 주소로 넘겨줌 · 썸네일이 배경 이미지라 서버 2.9 필요
    { name: 'JavQuick', lazy: true, code: '{base}/search?q={code}', mirrors: ['https://javquick.com'], search: '{base}/search?q={q}' },   // v23.8 다시 확인: 검색 주소가 /search?q= 로 바뀌어 됨 (영어·일본어·품번 실측 12)
    // v26.1: Motherless 뺌 (2026-06 주소 정지 — 동의 없는 피해 영상 문제 · 대체 주소도 넣지 않음)
    { name: 'TokyoMotion', lang: 'ja', mirrors: ['https://www.tokyomotion.net'], search: '{base}/search?search_query={q}&search_type=videos' },   // v29.0 사용자 결정 · 일본 개인 업로드 모음 → 서버 10.7부터 이 사이트에만 거르는 말 1개(拾い物: ヒロイモノ·拾い) · 미리보기는 서버가 영상 페이지에서 찾아 줌 (2026-12 실측: 첫 화면 ロリ 태그 없음 · 유출 표시 160개 중 5)
    { name: 'JavBangers', mirrors: ['https://www.javbangers.com'], search: '{base}/search/{q}/' },   // v29.4 사용자 결정 · PornTrex 계열(KVS) · 영어 제목 · 검색어 6개 360개 · 미리보기는 서버 11.0이 영상 페이지에서 찾아 줌 (전체 영상 재생 확인) · premium 표시 영상(72개 중 16개쯤)도 섞여 나옴
    // 넣지 않은 곳: Twivideo(X 영상 모음·유출) · vJAV(Cloudflare) · CityHeaven(실제 업소 광고)
    { name: 'UkDevilz', lazy: true, mirrors: ['https://ukdevilz.com'], search: '{base}/video/{q}' },   // v28.6 사용자 결정 · 여러 나라 영상 모음(VK 업로드) → 서버 10.4부터 이 사이트에만 거르는 말 2개(school·daughter) · v28.8 품번·제작사 제목만 남기기는 뺌 (사용자 결정)
    { name: 'nJAV', lang: 'ja', code: '{base}/ja/search/{code}', mirrors: ['https://njavtv.com'], search: '{base}/ja/search/{q}' },   // v9.9: njavtv.com 으로 바꿈 (njav.com은 품번 검색 결과가 엉뚱했음) · /ja/ = 원래 일본어 제목 · 실측 일본어 71 > 영어 58
    { name: 'BestJavPorn', lang: 'ja', code: '{base}/?s={code}', mirrors: ['https://www.bestjavporn.com'], search: '{base}/?s={q}' },   // v9.9 사용자 요청 · 검색 실측 (일본어 137 · 영어 129 · 품번 됨)
    { name: 'JavHDPorn', lang: 'ja', code: '{base}/?s={code}', mirrors: ['https://www.javhdporn.net'], search: '{base}/?s={q}' },   // v10.0 · 검색 실측 (일본어 143 · 영어 141 · 품번 됨)
    { name: 'JavDock', code: '{base}/?s={code}', mirrors: ['https://www.javdock.com'], search: '{base}/?s={q}' },   // v10.0 · 검색 실측 (영어 144 · 일본어 142 · 품번 됨)
    { name: 'JavXXX', mirrors: ['https://www.javxxx.me'], search: '{base}/search/{q}/' },   // v10.2 · 인도네시아 상위 · 영어 24 ≥ 일본어 23
    { name: 'AV01', lang: 'ja', mirrors: ['https://www.av01.media'], search: '{base}/jp/search?q={q}' },   // v9.8: 베트남·대만 방문 상위 (Semrush 2026-11) · 일본어 검색 됨 · 품번 검색은 안 됨
    { name: '123AV', lang: 'ja', code: '{base}/en/search?keyword={code}', mirrors: ['https://123av.com', 'https://njav.tv'], search: '{base}/en/search?keyword={q}' },
    { name: 'JavDB', code: '{base}/search?q={code}&f=all', mirrors: ['https://javdb.com'] },   // 작품 정보 — 품번 전용 (일반 검색은 표지만 나와서 미리보기를 어지럽힘)
    { name: 'Jable', lang: 'ja', feed: '/rss/', code: '{base}/search/{code}/', mirrors: ['https://jable.tv'], search: '{base}/search/{q}/' },
    { name: 'SupJav', code: '{base}/?s={code}', mirrors: ['https://supjav.com'], search: '{base}/?s={q}' },
    { name: 'JavGuru', code: '{base}/?s={code}', mirrors: ['https://jav.guru'], search: '{base}/?s={q}' },
    { name: 'Javmost', code: '{base}/search/{code}/', mirrors: ['https://www.javmost.ws', 'https://www.javmost.cx', 'https://www.javmost.com'], search: '{base}/search/{q}/' },
    { name: 'FANZA', lang: 'ja', code: '{base}/search/=/searchstr={code}/',
      mirrors: ['https://www.dmm.co.jp'], search: '{base}/search/=/searchstr={q}/' },
    { name: 'JAVLibrary', code: '{base}/en/vl_searchbyid.php?keyword={code}',
      mirrors: ['https://www.javlibrary.com'], home: '/en/' },   // 품번 전용 → 위 🎬 품번 버튼으로 사용
  ],
  // 🇨🇳 중화권: 중국어 제목 작품 (실측: XVideos·XNXX·Eporner는 중국어 검색에 중국어 작품을 잘 돌려줌)
  // 91Porn: 개인 업로드(自拍) 위주 · 사이트 규칙상 몰카·미성년 금지 (미리보기는 서버 필터가 미성년·몰카·동물 제목을 숨김)
  // 넣지 않은 곳: 好色(hsex) — 몰카(偷拍)·'학생' 태그가 첫 화면 추천어 / 85PO — 첫 화면 인기 검색어에 中学生·高校生 (2026-11 확인) / avple — Cloudflare라 검색 주소 확인 불가
  cnLinks: [
    { name: '麻豆社', lang: 'zh', mirrors: ['https://madou.club'], search: '{base}/?s={q}' },
    { name: '91Porn', lang: 'zh', mirrors: ['https://91porn.com'], search: '{base}/search_result.php?search_id={q}&search_type=search_videos&page=1' },
    { name: '肉視頻', lang: 'zh', zhPrefix: '国产', mirrors: ['https://rou.video'], search: '{base}/search?q={q}' },   // 실측: '内射'만 치면 앞 10개가 전부 일본 AV(모자이크), '国产 内射'면 0개
    { name: 'TaiAV', lang: 'zh', mirrors: ['https://taiav.com'], search: '{base}/cn/search?q={q}' },   // v10.2 · 대만 · 중국어 15×4
    { name: '91Porny', lang: 'zh', mirrors: ['https://91porny.com'], search: '{base}/search?keywords={q}' },   // v29.1 사용자 요청 · 중국 개인 촬영(작성자 원작) · 2026-12 실측: 검색어 6개 제목 141개 중 문제 표시는 거의 오탐 · 미리보기·전체 영상은 HLS (서버 10.8이 주소를 찾아 줌)
    { name: 'PPP.Porn', lang: 'zh', zhT: true, mirrors: ['https://ppp.porn'], search: '{base}/search/?q={q}' },   // v29.5 사용자 결정 · 대만 · 중국어(번체) 제목 — 일본 아마추어 작품 + 대만·중국 개인 영상 · 번체로만 찾아짐 (内射 0 · 內射 24) · 미리보기 바로 됨 · 거르는 말 없음 (실측 119개 중 流出 3)
    { name: 'AVJB', lang: 'zh', mirrors: ['https://avjb.com'], search: '{base}/search/{q}/videos/' },   // v28.6 사용자 결정 · 중화권 커뮤니티 → 서버 10.4부터 이 사이트에만 거르는 말 2개(学生·强) · v28.8 품번·제작사 제목만 남기기는 뺌 (사용자 결정)
    { name: 'Jable 中文', lang: 'zh', feed: '/rss/', mirrors: ['https://jable.tv'], search: '{base}/search/{q}/' },
    { name: 'XVideos 中文', lang: 'zh', zhSuffix: '国产', mirrors: ['https://www.xvideos.com'], search: '{base}/?k={q}' },
    { name: 'XNXX 中文', lang: 'zh', zhSuffix: '国产', mirrors: ['https://www.xnxx.com'], search: '{base}/search/{q}' },
    { name: 'XHamster 中文', lang: 'zh', zhPre: 'chinese', mirrors: ['https://xhamster.com'], search: '{base}/search/{q}' },   // v10.6 실측: 'chinese + 중국어' 136 (중국어만 10)
    { name: 'Eporner 中文', lang: 'zh', mirrors: ['https://www.eporner.com'], search: '{base}/search/{q}/' },
  ],
  // 🌏 동남아: 큰 사이트를 현지어로 (실측: 태국어 검색 13~24/24가 태국 작품, 'pinay' 13~22/24가 필리핀 작품)
  // 현지 사이트는 넣지 않음 — 이쪽은 유출(หลุด·clip nóng·scandal) 위주인 곳이 많아서, 크리에이터·스튜디오 작품이 많은 큰 사이트로만 찾음
  seaLinks: [
    { name: 'XVideos 🇹🇭', lang: 'th', mirrors: ['https://www.xvideos.com'], search: '{base}/?k={q}' },
    { name: 'XNXX 🇹🇭', lang: 'th', mirrors: ['https://www.xnxx.com'], search: '{base}/search/{q}' },
    { name: 'Pornhub 🇹🇭', lang: 'th', thPlain: true, mirrors: ['https://www.pornhub.com'], search: '{base}/video/search?search={q}' },
    { name: 'XHamster 🇹🇭', lang: 'pre', pre: 'thai', mirrors: ['https://xhamster.com'], search: '{base}/search/{q}' },   // v10.5 실측 145 ('thai + 영어'가 제일 많음)
    { name: 'Eporner 🇹🇭', lang: 'pre', pre: 'thai', mirrors: ['https://www.eporner.com'], search: '{base}/search/{q}/' },   // v28.6 실측 'thai + 영어' 태국 표시 45/56 · 46/59 · 38/52 (태국어로는 7/14)
    { name: 'YouPorn 🇹🇭', lang: 'pre', pre: 'thai', mirrors: ['https://www.youporn.com'], search: '{base}/search/?query={q}' },   // v28.6 실측 24/31 · 14/31 · 19/31
    { name: 'XVideos 🇵🇭', lang: 'ph', mirrors: ['https://www.xvideos.com'], search: '{base}/?k={q}' },
    { name: 'Pornhub 🇵🇭', lang: 'ph', mirrors: ['https://www.pornhub.com'], search: '{base}/video/search?search={q}' },
    { name: 'Eporner 🇵🇭', lang: 'ph', mirrors: ['https://www.eporner.com'], search: '{base}/search/{q}/' },
    { name: 'XNXX 🇵🇭', lang: 'ph', mirrors: ['https://www.xnxx.com'], search: '{base}/search/{q}' },   // v10.5
    { name: 'YouPorn 🇵🇭', lang: 'ph', mirrors: ['https://www.youporn.com'], search: '{base}/search/?query={q}' },   // v28.6 실측 'pinay + 영어' 필리핀 표시 18/31 · 17/31 · 18/31
    { name: 'XHamster 🇻🇳', lang: 'pre', pre: 'vietnamese', mirrors: ['https://xhamster.com'], search: '{base}/search/{q}' },   // v10.5 실측 88
    { name: 'XVideos 🇻🇳', lang: 'vi', viNative: true, mirrors: ['https://www.xvideos.com'], search: '{base}/?k={q}' },
    { name: 'XNXX 🇻🇳', lang: 'vi', viNative: true, mirrors: ['https://www.xnxx.com'], search: '{base}/search/{q}' },
    { name: 'Eporner 🇻🇳', lang: 'vi', mirrors: ['https://www.eporner.com'], search: '{base}/search/{q}/' },
    // v10.0 (thepornlinks 아시아 목록 55곳 실측 · 검색 정상 · 첫 화면에 거르는 말 없음): 동남아 스튜디오 공식 사이트 · 아시아 스튜디오
    { name: 'AsianSexDiary', mirrors: ['https://asiansexdiary.com'], search: '{base}/?s={q}' },
    { name: 'TukTukPatrol', mirrors: ['https://tuktukpatrol.com'], search: '{base}/?s={q}' },
    { name: 'TwistedAsian', mirrors: ['https://twistedasian.com'], search: '{base}/?s={q}' },
    // 실측(XVideos+Eporner, 현지 작품 수): 베트남어만 '사과 cặp đôi' 2/24 · 'vietnamese couple' 42/48 · '베트남어 + việt nam' XVideos에서 13~24/24
    //  → XVideos는 '베트남어 + việt nam', 나머지는 'vietnamese + 영어'
  ],
  // 🌎 라틴 · 🇪🇺 동유럽: 실측상 '나라 이름 + 영어'가 가장 잘 됨 (brazilian creampie 40/48 · colombian amateur 43/48 · russian amateur 40/48)
  //   현지어만으로는 약함 (러시아어 домашнее 1/43) → pre: 앞에 붙일 나라 이름
  latLinks: [
    { name: 'XVideos 🇧🇷', lang: 'pre', pre: 'brazilian', mirrors: ['https://www.xvideos.com'], search: '{base}/?k={q}' },
    { name: 'Eporner 🇧🇷', lang: 'pre', pre: 'brazilian', mirrors: ['https://www.eporner.com'], search: '{base}/search/{q}/' },
    { name: 'CNNAmador 🇧🇷', native: true, loc: 'pt', mirrors: ['https://cnnamador.com'], search: '{base}/search/{dash}/' },   // 띄어쓰기는 - 로 (%20이면 첫 화면으로 튕김 · 실측)   // v10.2 · 브라질 상위 · 영어·포르투갈어 둘 다 51
    { name: 'PornoBrasil 🇧🇷', native: true, loc: 'pt', mirrors: ['https://pornobrasil.com'], search: '{base}/?s={q}' },   // v28.5 · 브라질 크리에이터·커플 영상 · 포르투갈어 검색 ('gozada' 31개 · 미리보기 31) · 첫 화면 유출·몰카 말 없음 (Semrush 브라질 상위 목록·리뷰 목록에서 찾아 확인)
    { name: 'Pornolandia 🇧🇷', native: true, loc: 'pt', mirrors: ['https://www.pornolandia.xxx'], search: '{base}/?s={q}' },   // v29.3 사용자 결정 · 다시 실측(검색어 6개 · 204개): 유출 표시 2 · novinha 4 · 미리보기는 서버 10.9가 영상 번호로 만들어 줌
    { name: 'XNXX 🇧🇷', lang: 'pre', pre: 'brazilian', mirrors: ['https://www.xnxx.com'], search: '{base}/search/{q}' },   // v10.5 실측 88
    { name: 'XVideos 🇨🇴', lang: 'pre', pre: 'colombian', mirrors: ['https://www.xvideos.com'], search: '{base}/?k={q}' },
    { name: 'Eporner 🇨🇴', lang: 'pre', pre: 'colombian', mirrors: ['https://www.eporner.com'], search: '{base}/search/{q}/' },
    { name: 'XNXX 🇨🇴', lang: 'pre', pre: 'colombian', mirrors: ['https://www.xnxx.com'], search: '{base}/search/{q}' },   // v10.5 실측 113
    { name: 'XVideos 🇲🇽', lang: 'pre', pre: 'mexican', mirrors: ['https://www.xvideos.com'], search: '{base}/?k={q}' },
    { name: 'Pornhub 🇲🇽', lang: 'pre', pre: 'mexican', mirrors: ['https://www.pornhub.com'], search: '{base}/video/search?search={q}' },
  ],
  eeLinks: [
    { name: 'XVideos 🇨🇿', lang: 'pre', pre: 'czech', mirrors: ['https://www.xvideos.com'], search: '{base}/?k={q}' },
    { name: 'Eporner 🇨🇿', lang: 'pre', pre: 'czech', mirrors: ['https://www.eporner.com'], search: '{base}/search/{q}/' },
    { name: 'XNXX 🇨🇿', lang: 'pre', pre: 'czech', mirrors: ['https://www.xnxx.com'], search: '{base}/search/{q}' },   // v10.5 실측 87
    { name: 'XHamster 🇨🇿', lang: 'pre', pre: 'czech', mirrors: ['https://xhamster.com'], search: '{base}/search/{q}' },   // v10.5 실측 64
    { name: 'XVideos 🇷🇺', lang: 'pre', pre: 'russian', mirrors: ['https://www.xvideos.com'], search: '{base}/?k={q}' },
    { name: 'Eporner 🇷🇺', lang: 'pre', pre: 'russian', mirrors: ['https://www.eporner.com'], search: '{base}/search/{q}/' },
    // v9.8: 그 나라 사이트 (Semrush 2026-11 그 나라 성인 사이트 상위 · 첫 화면에 미성년·몰카·유출 말 없음 · 검색 실측)
    { name: 'Pornuj 🇨🇿', native: true, loc: 'cs', mirrors: ['https://www.pornuj.cz'], search: '{base}/?s={q}' },
    { name: 'Yaeby 🇷🇺', native: true, loc: 'ru', mirrors: ['https://www.yaeby.pro'], search: '{base}/search/?q={q}' },
    { name: 'XNXX 🇷🇺', lang: 'pre', pre: 'russian', mirrors: ['https://www.xnxx.com'], search: '{base}/search/{q}' },   // v10.5 실측 93
    { name: 'XHamster 🇷🇺', lang: 'pre', pre: 'russian', mirrors: ['https://xhamster.com'], search: '{base}/search/{q}' },   // v10.5 실측 75
    { name: 'XNXX 🇺🇦', lang: 'pre', pre: 'ukrainian', mirrors: ['https://www.xnxx.com'], search: '{base}/search/{q}' },   // v10.5 실측 75
    { name: 'XVideos 🇺🇦', lang: 'pre', pre: 'ukrainian', mirrors: ['https://www.xvideos.com'], search: '{base}/?k={q}' },
    { name: 'Pornhub 🇺🇦', lang: 'pre', pre: 'ukrainian', mirrors: ['https://www.pornhub.com'], search: '{base}/video/search?search={q}' },
  ],
  undergroundLinks: [
    { name: 'Tube8',     mirrors: ['https://www.tube8.com'],    search: '{base}/searches.html/?q={q}' },
    { name: 'TNAFlix',   mirrors: ['https://www.tnaflix.com'],  search: '{base}/search?what={q}' },
    { name: 'YouJizz',   mirrors: ['https://www.youjizz.com'],  search: '{base}/search/{q}-1.html' },
    { name: 'Thumbzilla', mirrors: ['https://www.thumbzilla.com'], search: '{base}/search/?query={q}' },
    { name: 'DrTuber',   mirrors: ['https://www.drtuber.com'],  search: '{base}/search/videos/{q}' },
    { name: '4tube',     mirrors: ['https://www.4tube.com'],    search: '{base}/search?q={q}' },
    { name: 'XXXBunker', mirrors: ['https://xxxbunker.com'],    search: '{base}/search/{q}' },
    { name: 'HotMovs',   mirrors: ['https://hotmovs.com'],      search: '{base}/search/?q={q}' },
    { name: 'SunPorno',  mirrors: ['https://www.sunporno.com'], search: '{base}/s/{q}' },
    { name: 'PornOne',   mirrors: ['https://pornone.com'],      search: '{base}/search?q={q}' },
    { name: 'Eporner 하드', mirrors: ['https://www.eporner.com'], search: '{base}/search/{q}%20hardcore/' },
    { name: 'TXXX',      mirrors: ['https://txxx.com'],   // v9.8: www.txxx.com은 넘겨줄 때 검색어를 두 번 붙임 (실측)
          search: '{base}/search/?s={q}' },
    { name: 'HClips',    mirrors: ['https://hclips.com'],       search: '{base}/search/{q}/' },
    { name: 'Upornia',   mirrors: ['https://upornia.com'],      search: '{base}/search/{q}/' },   // v22.6 사용자 요청 · TXXX 계열 (서버 7.8부터 미리보기·앱 안 재생)
    { name: 'LuxureTV',  mirrors: ['https://luxuretv.com'],     search: '{base}/searchgate.php?q={q}' },   // v10.0 · 유럽 일반 사이트 · 검색 실측 35
    // v10.2 (나라별 상위 사이트 다시 확인 · 실제 검색창으로 찾은 검색 주소 · 첫 화면에 거르는 말 없음 · 실측)
    { name: 'FPO',       mirrors: ['https://www.fpo.xxx'],      search: '{base}/search/{q}/' },   // 독일·스페인·이탈리아·중남미 상위 · 24
    { name: 'ZBPorn',    mirrors: ['https://zbporn.tv'],        search: '{base}/search/{q}/' },   // 60
    { name: 'SexVid',    mirrors: ['https://www.sexvid.xxx'],   search: '{base}/s/{q}/' },        // 40
    { name: 'Amaporn 🇮🇹', loc: 'it', mirrors: ['https://www.amaporn.com'], search: '{base}/cerca/{q}/' },   // 이탈리아어 24×4
    { name: 'SoloPornoItaliani 🇮🇹', loc: 'it', mirrors: ['https://www.solopornoitaliani.xxx'], search: '{base}/search/{q}/' },   // 이탈리아어 23~30
    { name: 'Segavideo 🇮🇹', loc: 'it', mirrors: ['https://segavideo.it'], search: '{base}/search/{q}/' },   // 이탈리아어 20
    { name: 'ItPornIt 🇮🇹', loc: 'it', mirrors: ['https://www.itpornit.com'], search: '{base}/search/{q}/' },   // 이탈리아어 24
    { name: 'XGroovy',   mirrors: ['https://xgroovy.com'],      search: '{base}/search/?q={q}' },   // v9.8: 독일 방문 상위 (Semrush 2026-11)
    { name: 'Serviporno 🇪🇸', loc: 'es', mirrors: ['https://www.serviporno.com'], search: '{base}/search?q={q}' },   // v29.4 사용자 결정 · 스페인·중남미 (PornDroids와 같은 회사) · v29.6 스페인어 검색 (실측 blowjob 0/16 → mamada 16/16 · Porn300은 영어 사이트라 영어 그대로) · 미리보기는 서버 11.0이 영상 페이지에서 찾아 줌
    { name: 'Porn300', mirrors: ['https://www.porn300.com'], search: '{base}/search?q={q}' },   // v29.4 사용자 결정 · Serviporno와 같은 회사 · 미리보기는 서버 11.0
    { name: 'PornDroids', mirrors: ['https://www.porndroids.com'], search: '{base}/search/?q={q}' },   // v9.8: 프랑스 방문 상위 (Semrush 2026-11)
    { name: 'PornTrex',  mirrors: ['https://www.porntrex.com'], search: '{base}/search/{q}/' },
    { name: 'Rule34Video', mirrors: ['https://rule34video.com'], search: '{base}/search/{dash}/' },   // v23.1 사용자 요청 · 게임·애니 캐릭터 3D·애니 (움직이는 미리보기 · 앱 안 재생)
    { name: 'Fyptt', mirrors: ['https://fyptt.to'], search: '{base}/?s={q}' },   // v23.1 사용자 요청 · 틱톡식 짧은 세로 영상 (앱 안 재생)
    // v23.9 사용자 요청 · 폰 시험: 여기선 Cloudflare 확인 화면이라 검색 주소·미리보기 확인 못 함 → 폰 서버가 통과하면 미리보기 · 검색 주소가 틀리면 🔧 자동 고치기가 찾음
    { name: 'iXXX', mirrors: ['https://www.ixxx.com'], search: '{base}/search/{q}/' },
    { name: 'SxyPrn',    mirrors: ['https://sxyprn.com'],       search: '{base}/{dash}.html' },
    // v23.6 사용자 요청 · 사용자 업로드 익스트림 · v23.7 미리보기 켬 (서버 8.5~: 이 3곳만 voyeur 제목 숨김)
    { name: 'PervertTube', mirrors: ['https://www.perverttube.com'], search: '{base}/search/{dash}/' },
    { name: 'Heavy-R', mirrors: ['https://www.heavy-r.com'], search: '{base}/search/{q}.html' },
    { name: 'eFukt', mirrors: ['https://efukt.com'], search: '{base}/search/{q}/' },   // 여기선 지역 차단이라 검색 주소 확인 못 함
    { name: 'Beeg',       mirrors: ['https://beeg.com'],          search: '{base}/search?q={q}' },
    { name: 'FemdomTube', mirrors: ['https://femdomtube.com'] },
    { name: 'PissJapanTV', mirrors: ['https://www.pissjapantv.com'] },
    { name: 'TubeOrigin', mirrors: ['https://www.tubeorigin.com'], search: '{base}/search?q={q}' },
    { name: 'AnalVids',   mirrors: ['https://www.analvids.com'],  search: '{base}/search?query={q}' },
    { name: 'FapIndex',   mirrors: ['https://fapindex.com'] },
    // v21.9: 공개 저장소 scrappex(검색·다운로드 앱)가 쓰는 사이트 중 우리에게 없던 곳 — 서버로 검색 실측 (milf 40·40·50 · 움직이는 미리보기 전부)
    { name: 'Nuvid',      mirrors: ['https://www.nuvid.club', 'https://www.nuvid.com'], search: '{base}/search/videos/{q}' },
    { name: 'AnyPorn',    mirrors: ['https://anyporn.com'],       search: '{base}/search/{q}/' },
    { name: 'AnySex',     mirrors: ['https://www.anysex.com'],    search: '{base}/search/?q={q}' },
    // v25.4: yt-dlp가 지원하는 곳 중 우리에게 없던 곳 — 서버 실측 (움직이는 미리보기 · 접속 검사 없음 · 무료 · 우리 플레이어로 재생)
    { name: 'Noodlemagazine', mirrors: ['https://noodlemagazine.com'], search: '{base}/video/{q}' },
    // v26.1: 새 일반 튜브 3곳 — 서버 실측 (wife·big tits milf: 24~60개 · 움직이는 미리보기 전부 · 접속 검사 없음 · 무료 · 첫 화면 추천어 확인)
    //        넣지 않은 곳: OK.XXX(PornHat과 같은 계열) · Megatube(길이 없음·webm)
    { name: '3Movs',      mirrors: ['https://www.3movs.com'],     search: '{base}/search_videos/?q={q}' },
    { name: 'PornHat',    mirrors: ['https://www.pornhat.com'],   search: '{base}/search/{dash}/' },   // 띄어쓰기는 - 로 (%20이면 막힘)
    { name: 'Xozilla',    mirrors: ['https://www.xozilla.com'],   search: '{base}/search/{q}/' },
    { name: 'CrocoTube',  mirrors: ['https://www.crocotube.com'], search: '{base}/search/?q={q}' },   // 26.2: 검색어를 한 덩어리로 찾음 (3단어 이상은 0개가 잦음)
    { name: 'MyLust',     mirrors: ['https://mylust.com'],        search: '{base}/search/?q={q}' },
    { name: 'InXXX',      mirrors: ['https://www.inxxx.com'],     search: '{base}/s/{q}/' },
    { name: 'PornGem',    mirrors: ['https://www.porngem.com'],   search: '{base}/search/{q}/' },   // 26.4: 맨 앞 8개는 검색어와 상관없는 고정 카드
    { name: 'PornTop',    mirrors: ['https://porntop.com'],       search: '{base}/videos.php?q={q}' },
    { name: 'AmateurPorn', mirrors: ['https://amateurporn.me'],    search: '{base}/search?q={q}' },
    { name: 'PerfectGirls', mirrors: ['https://www.perfectgirls.xxx'], search: '{base}/search/{dash}/' },   // 26.6: 띄어쓰기 %20이면 막힘 → -
    { name: 'VivaTube',   mirrors: ['https://m.vivatube.com'],    search: '{base}/?search={q}' },   // 26.6 · 서버 10.0부터 제목 온전함 (검색어 강조 칸)
    { name: 'Ah-Me',      mirrors: ['https://www.ah-me.com'],     search: '{base}/search/{q}/' },   // 26.6: 제목 앞에 'Big Boobs Porn Video'가 붙음
    { name: 'Analdin',    mirrors: ['https://www.analdin.com'],   search: '{base}/search/{dash}/' },   // 27.3: 애널·하드 · 미리보기는 서버 10.2 중계
    { name: 'Shooshtime', mirrors: ['https://shooshtime.com'],    search: '{base}/search/{dash}/' },   // 27.3: 날것 아마추어 · 검색어에 따라 0개
    { name: 'PornID',     mirrors: ['https://www.pornid.xxx'],    search: '{base}/search/{dash}/' },   // 27.3: 사용자와 합의 — 거르는 말 jabardasti 1개 추가하고 넣음
    { name: 'Amateur8',   mirrors: ['https://www.amateur8.com'],  search: '{base}/search/{dash}/' },   // 29.2: 다시 실측 — 사이트 제목에만 Voyeur · 검색 결과는 일반 아마추어·스튜디오 (115개 중 문제 표시 3) · 미리보기 바로 됨
    { name: 'WatchMyGF',  mirrors: ['https://www.watchmygf.me'],  search: '{base}/search/{dash}/' },   // 29.2: 다시 실측 — 이름과 달리 연출 영상 위주 (200개 중 문제 표시 4 · 전부 오탐) · 미리보기 바로 됨
    { name: 'Pornditt',   mirrors: ['https://pornditt.com'],      search: '{base}/search/{q}/' },   // v29.4 사용자 결정 · 스튜디오 풀영상 모음(KVS) · 검색어 6개 179개 · 미리보기 영상은 다른 곳에서 온 요청이면 403 → 서버 11.0 중계
  ],
};
const ALL_SITES = Object.values(SITES).flat();

/* ───────── 사이트 설명 (버튼 아래 한 줄) ───────── */
const SITE_DESC = {
  'BrutalJAV': '🔗 연결만 · 첫 화면만 열림',
  'myfans 속보': '일본 · myfans 크리에이터 본인 홍보 영상 · 장르 검색 · 앱 안 재생',
  'Avple': '🔗 연결만 · 중국어 자막 JAV · 첫 화면만 열림',
  '딸튜브 일본': '🔗 연결만 · 일본 칸(유모·노모·일반) 첫 화면',
  'Pornhub 🇰🇷': '인증 업로더만 · korean 검색',
  '스트립챗 🇰🇷': '🔗 연결만 · 공식 캠 한국 카테고리 (실시간)',
  'Roshy': 'JAV · 영어 검색 · 품번 됨',
  'WatchFree': 'WatchFreeJavOnline · 영어 검색 · 품번 됨',
  'nJAV': 'JAV 무료 스트리밍 · 한국어 화면',
  'Javtiful': 'JAV 스트리밍 · 무료', 'JavGiga': 'JAV 스트리밍 · 무료', 'KissJAV': 'JAV 스트리밍 · 무료', 'JavTrailers': '공식 예고편', 'JavGG': '영어 자막 JAV', 'SexTB': '품번 전용 (🎬 품번 버튼)', 'JavCosmos': 'JAV 작품 목록·재생 · 중국어 자막 · 품번·일본어 배우 이름 (검색은 버튼만 · 새 작품은 🔥 지금 뜨는에)',
  'XVideos 🇧🇷': 'XVideos · brazilian', 'Eporner 🇧🇷': 'Eporner · brazilian', 'XVideos 🇨🇴': 'XVideos · colombian', 'Eporner 🇨🇴': 'Eporner · colombian', 'XVideos 🇲🇽': 'XVideos · mexican', 'Pornhub 🇲🇽': 'Pornhub · mexican', 'XVideos 🇨🇿': 'XVideos · czech', 'Eporner 🇨🇿': 'Eporner · czech', 'XVideos 🇷🇺': 'XVideos · russian', 'Eporner 🇷🇺': 'Eporner · russian', 'XVideos 🇺🇦': 'XVideos · ukrainian', 'Pornhub 🇺🇦': 'Pornhub · ukrainian', '123AV': 'JAV 스트리밍 · 무료', 'TKTube': '일본 방문 3위 · JAV · 짧은 검색어가 잘 됨', 'JavDB': '작품 정보 · 품번 전용 (🎬 품번 버튼)',
  'XVideos 🇹🇭': 'XVideos를 태국어로', 'XNXX 🇹🇭': 'XNXX를 태국어로', 'Pornhub 🇹🇭': 'Pornhub을 태국어로', 'XVideos 🇵🇭': 'XVideos에서 pinay', 'Pornhub 🇵🇭': 'Pornhub에서 pinay', 'Eporner 🇵🇭': 'Eporner에서 pinay', 'XVideos 🇻🇳': 'XVideos를 베트남어로', 'XNXX 🇻🇳': 'XNXX를 베트남어로', 'Eporner 🇻🇳': 'Eporner에서 vietnamese',
  '麻豆社': '중화권 제작사 드라마형 작품 모음', '91Porn': '중화권 개인 업로드 · 커플 셀프', '肉視頻': '중국어 AV 모음 · 국산·JAV', 'Jable 中文': '대만 · 중국어 자막 일본 AV (모자이크 · 중화권만 보기에선 뺌)', 'XVideos 中文': 'XVideos를 중국어로 검색', 'XNXX 中文': 'XNXX를 중국어로 검색', 'Eporner 中文': 'Eporner를 중국어로 검색',
  'Pornhub': '최대 규모 · 공식채널', 'XVideos': '영상 수 최다 · 아마추어', 'XHamster': '아마추어 · 유럽 많음',
  'XNXX': 'XVideos 계열 · 가벼움', 'Reddit': '게시판 · 짧은 클립', 'Eporner': 'HD/4K · 광고 적음',
  'SpankBang': '고화질 · 아시아 많음', 'MissAV': 'JAV · 무수정', 'YouPorn': 'Pornhub 계열 · 깔끔',
  'RedTube': 'Pornhub 계열 · 프로', 'HQPorner': '고화질 전용 · 프로 작품', 'PornMD': '여러 사이트 통합검색',
  'FANZA': '일본 공식 · 모자이크', 'JAVLibrary': '품번 → 배우·제목',
  'Tube8': 'Pornhub 계열', 'TNAFlix': '오래된 대형 튜브', 'YouJizz': '짧은 클립 많음',
  'Thumbzilla': '썸네일 보며 고르기', 'DrTuber': '카테고리 다양', '4tube': '프로 스튜디오 위주',
  'XXXBunker': '풀영상 위주', 'Noodlemagazine': '일반 모음 사이트 · 미리보기 · 우리 플레이어', 'Nuvid': '큰 일반 사이트 · 아시아 많음', 'AnyPorn': '프로 작품 · 미리보기', '3Movs': '일반 사이트 · 미리보기 · 길이', 'PornHat': '일반 사이트 · 미리보기 360p (서버 9.9~)', 'Xozilla': '일반 사이트 · 미리보기 (서버 9.9~) · 길이 없음', 'CrocoTube': '일반 사이트 · 미리보기 · 길이 · 짧은 검색어에 강함', 'MyLust': '아마추어·홈메이드 많음 · 미리보기 · 길이', 'InXXX': '결과 많음 · 미리보기 · 길이', 'PornGem': '일반 사이트 · 미리보기', 'PornTop': '일반 사이트 · 미리보기 · 길이 · 일본어·중국어 검색 됨', 'AmateurPorn': '날것 아마추어·홈메이드 · 미리보기 · 길이', 'PerfectGirls': '일반 사이트 · 미리보기 · 길이', 'VivaTube': '일반 사이트 · 미리보기 · 길이', 'Ah-Me': '일반 사이트 · 미리보기 · 결과 많음', 'Analdin': '애널·하드 프로 작품 · 미리보기 (서버 10.2~)', 'Shooshtime': '날것 아마추어 · 미리보기', 'PornID': '일반 사이트 · 미리보기 · 결과 많음', 'Amateur8': '아마추어·홈메이드 · 미리보기 · 길이', 'WatchMyGF': '커플·연출 아마추어 · 미리보기 · 길이', 'Pornditt': '스튜디오 풀영상 · 미리보기 · 길이', 'Serviporno 🇪🇸': '스페인·중남미 · 스페인어 검색 · 미리보기', 'Porn300': '스페인 계열 일반 사이트 · 미리보기', 'JavBangers': '일본 영상 · 영어 제목 · 미리보기 · 일부 유료', 'PPP.Porn': '대만 · 중국어 번체 제목 · 미리보기', 'AnySex': '프로 작품 · 미리보기', 'HotMovs': 'TXXX 계열 · 프로 작품', 'SunPorno': '카테고리 탐색 편함',
  'PornOne': '중형 튜브 · 프로 작품', 'RedGIFs': 'GIF · 첫 단어만 검색', 'Eporner 하드': 'Eporner + hardcore',
  'TXXX': '프로 풀영상 많음', 'HClips': 'TXXX 계열 · 클립', 'Upornia': 'TXXX 계열 · 풀영상', 'VJAV': 'TXXX 계열 · 일본', 'PornTrex': '고화질 풀영상', 'Rule34Video': '게임·애니 캐릭터 3D·애니', 'Fyptt': '틱톡식 짧은 세로 영상',
  'SxyPrn': '최신 업로드 빠름', 'JavQuick': 'JAV 스트리밍 · 영어 제목', 'iXXX': '🧪 폰 시험 · 여러 튜브 통합검색', 'PervertTube': '익스트림 페티시 · 사용자 업로드', 'Heavy-R': '익스트림 · 사용자 업로드', 'eFukt': '엽기·유머 성인 · 사용자 업로드', 'Beeg': '깔끔한 UI · 프로 작품',
  'TubeOrigin': '중형 튜브', 'AnalVids': '애널 전문 스튜디오', 'FapIndex': '성인 사이트 모음 목록',
};
Object.assign(SITE_DESC, {
  'FikFap': '틱톡식 세로 숏폼', 'Scrolller': '짤·클립 무한 스크롤', 'Reddit GW': '본인 인증 업로더',
  'Sharesome': '성인 SNS · 크리에이터', 'PH 아마추어': 'Pornhub 아마추어', 'XH 아마추어': 'xHamster 아마추어',
  'XV 아마추어': 'XVideos 아마추어', 'Clips4Sale': '크리에이터 판매 · 페티시', 'Fansly': '크리에이터 구독',
  'ManyVids': '크리에이터 판매', 'NudeVista': '성인 통합 검색엔진',
});
// 💰 유료 사이트 (전체 영상은 구매/구독 필요, 샘플·예고편은 무료)
const PAID = new Set(['FANZA', 'Clips4Sale', 'ManyVids', 'Fansly', 'AnalVids', 'PissJapanTV']);
// 🔇 소리 없는 짤·GIF·이미지가 대부분인 곳 (영상에 소리가 꼭 필요하면 숨김)
const SILENT = new Set(['RedGIFs', 'Scrolller', 'Reddit GW']);
const isHidden = site =>
  (PAID.has(site.name) && document.getElementById('hidePaid')?.checked) ||
  (SILENT.has(site.name) && document.getElementById('soundOnly')?.checked);

Object.assign(SITE_DESC, {
  '노벨피아': '한글 · 자유연재 무료', '조아라': '한글 · 무료 연재분', 'Literotica': '최대 야설 · 태그별 · 무료',
  'Reddit 야설': '야설 게시판 · 무료', 'Chyoa': '골라 읽는 야설',
  'SexStories': '장르별 야설 모음 · 무료', 'StoriesOnline': '장편 야설 · 무료 회원', '🎧 GWA 오디오': '성우 인증 · 무료',
  '🎧 낭독 오디오': 'Literotica 낭독 · 무료', '🎧 Soundgasm': '오디오 업로드 · 무료',
});
Object.assign(SITE_DESC, {
  'Jable': '대만 계열 · 화질 좋음', 'SupJav': '무료 스트리밍', 'JavGuru': '작품 정보 + 스트리밍', 'Javmost': '무료 · 주소 자주 바뀜',
});
Object.assign(SITE_DESC, {
  'GW 커플': '커플 본인 인증 게시판', 'GW 글래머': '글래머 본인 인증', 'GW 아시안': '아시안 본인 인증', 'GW 30+': '30대 이상 본인 인증',
  '임산부 레딧': '임산부 게시판', 'FemdomTube': '펨돔 전문 커뮤니티', 'PissJapanTV': '일본 소변 플레이 공식',
});
const SECTION_DESC = {
  krLinks: '한국 영화·BJ 사이트 + 큰 사이트를 korean + 영어로 · Eporner 한글은 한글 그대로 검색 (한국 업로드만 나옴) · 미리보기는 🇰🇷 한국만에서',
  storyLinks: '전부 무료 · 한글 사이트는 한글로 검색 · 영어 사이트는 크롬 ⋮ → 번역으로 한글로 읽기',
  amateurLinks: '짧은 클립과 일반인·크리에이터 영상 · 🔇는 소리 없는 짤 위주',
  intlLinks: '트래픽이 가장 큰 대형 사이트 · 먼저 여기서 검색',
  javLinks: '무료 스트리밍은 주소가 자주 바뀌어요 → 안 열리면 🔧 관리·도구 → 🔍 주소 점검 (새 주소도 찾아줘요) · 품번은 위 🎬 버튼',
  undergroundLinks: '중소 튜브 · 대형 사이트에 없는 영상을 찾을 때',
  seaLinks: '🇹🇭 태국어 · 🇵🇭 pinay + 영어 · 🇻🇳 베트남어로 검색 · 미리보기 🌏 동남아만에서 나라별로',
  latLinks: '🇧🇷 브라질 · 🇨🇴 콜롬비아 · 🇲🇽 멕시코 — 나라 이름 + 영어로 검색 · 스튜디오는 📖 🌍 지역 스튜디오 탭',
  eeLinks: '🇨🇿 체코 · 🇷🇺 러시아 · 🇺🇦 우크라이나 — 나라 이름 + 영어로 검색 · 스튜디오는 📖 🌍 지역 스튜디오 탭',
  cnLinks: '중국어로 검색 · 마두·천미 같은 중화권 제작사 작품 (📖 🇨🇳 중화권 제작사 탭) · 麻豆社 미리보기는 서버 6.8부터',
};

