/* ───────── 저장소 ───────── */
const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch { return fallback; }
  },
  set(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch {} },
};

let userDict = store.get('ms.userDict', {});            // { 한글: [영어...] }
let extraMirrors = store.get('ms.extraMirrors', {});    // { 사이트명: [url...] }
let activeBase = store.get('ms.activeBase', {});        // { 사이트명: url }
let probeInfo = store.get('ms.probe', { at: 0, result: {} }); // result: { 사이트명: 'alive'|'dead' }
let taste = store.get('ms.taste', { sites: {}, words: {}, n: 0 });   // 🔥 취향 학습 데이터
let tasteOn = store.get('ms.tasteOn', true);
const dirtySections = new Set();   // 접혀 있어서 아직 안 그린 섹션 (펼칠 때 그림)
// 🔎 결과 확인 상태 (TDZ 방지로 위쪽에 선언)
/* ───────── 버전 ─────────
   고칠 때마다 숫자를 올림 (화면 제목 아래에 표시). 서버 버전은 자비스 서버로 열 때만 표시 */
const APP_VERSION = '32.3', APP_DATE = '2026-12-14';
const RES_OK = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.protocol === 'http:';
const resInfo = {};
// v10.2: 검색 주소 → 그 주소에 넣은 검색어 (결과가 없으면 서버가 단어를 줄여 다시 찾을 때 씀)
const HREF_Q = new Map();           // href → { st: 'wait'|'yes'|'no'|'unk', n }
let resAuto = store.get('ms.resAuto', true), resHide = store.get('ms.resHide', false);
let resTimer = null, resRun = 0;
let pvJpAlt = [], pvJpAltKey = '';
let pvPage = 1, pvLoading = false, pvSetOpen = store.get('ms.pvSetOpen', false), enOpen = store.get('ms.enOpen', false);
let myCombos = store.get('ms.myCombos', []);
let favSnap = store.get('ms.favSnap', {}), favNew = store.get('ms.favNew', {}), favPrev = null;
let pvHold = store.get('ms.pvHold', true);   // v22.9: 👆 꾹 눌러야 움직임 (끄면 화면에 보이는 카드 최대 6개가 저절로 · v27.6)
const PV_HOLD_MS = 1000, PV_HOLD_MAX = 6;
let pvKoT = store.get('ms.pvKoT', true);   // v29.6(서버 11.1): 🇰🇷 카드 제목 한 줄 번역
let pvMotion = store.get('ms.pvMotion', true), pvAutoNext = store.get('ms.pvAutoNext', false);
let codeTagWait = false;
let altKey = '', altPlanNow = [], altStamp = 0, pvShowCodeMiss = false, codeTrailers = [], codeCensored = 0, pvShowCensored = false, decensorHid = 0, pvShowKw = '';
const TRAILER_SITES = new Set(['JavTrailers']);   // v12.8: 공식 예고편만 있는 사이트
let waitCodes = store.get('ms.waitCodes', []);   // [{code, t, found}]   // v12.0: 움직이는 미리보기 · 자동 다음
let pvInline = store.get('ms.pvInline', true), pvHideSeen = store.get('ms.pvHideSeen', false), pvSort = store.get('ms.pvSort', 'mix'), pvSite = '';
// v17.8: 🇯🇵 일본은 노모만 (주소 만들기·결과 확인에서 먼저 쓰여서 여기 둠)
let jpUncOnly = store.get('ms.jpUncOnly', false);
const JAV_SITE_NAMES = new Set((SITES.javLinks || []).map(s => s.name));
let seenMap = store.get('ms.seen', {});   // 본 영상: 주소 → 본 시각
let pvCn = store.get('ms.pvCn', false);
let pvSea = store.get('ms.pvSea', false), pvSeaC = store.get('ms.pvSeaC', 'all'), pvSeaR = store.get('ms.pvSeaR', 'sea');   // 나라 고르는 지역 모드 · 나라 · 지역(sea/lat/ee)   // 🌏 동남아만 · 나라(all/th/ph/vi)   // 🇨🇳 중화권만 (일본만과 동시에 켜지지 않음)
let pvJp = store.get('ms.pvJp', false), pvUncOpen = store.get('ms.pvUncOpen', true), pvNoStory = store.get('ms.pvNoStory', true), pvMin = store.get('ms.pvMin', 3), pvOpen = store.get('ms.pvOpen', true), pvBlur = store.get('ms.pvBlur', false), pvLimit = 24, pvLimitKey = '', pvSig = '', pvTimer = null;
let tasteSlow = store.get('ms.tasteSlow', false);   // 켜면 하루 1%만 줄어듦 (기본 3%)
let histOn = store.get('ms.histOn', false);           // 최근 검색 기록 (기본 꺼짐)
let histList = store.get('ms.histList', []);

const asArr = v => (Array.isArray(v) ? v : [v]);
// 사전은 내 사전이 바뀔 때만 다시 만들고, 나머지는 캐시를 씀 (입력할 때마다 재생성하던 것 개선)
let DICT = {}, KEYS = [], PHRASES = [], JAMO = new Map();
let RANK = null;   // 자동 정렬용 단어 순위 캐시
/* ───────── 👩 배우 이름 사전 (성인 배우 예명만) ─────────
   [한글(띄어쓰기 포함), 영어/로마자, 일본어 표기(일본 배우만)]
   띄어 쓴 것·붙여 쓴 것 둘 다 인식. 서양 사이트엔 영어, JAV 사이트엔 일본어 이름으로 검색 */
const ACTRESSES_WEST = [
  ['앤젤라 화이트', 'Angela White'], ['라나 로즈', 'Lana Rhoades'], ['리사 앤', 'Lisa Ann'], ['줄리아 앤', 'Julia Ann'], ['브랜디 러브', 'Brandi Love'],
  ['아벨라 데인저', 'Abella Danger'], ['라일리 리드', 'Riley Reid'], ['아드리아나 체칙', 'Adriana Chechik'], ['미아 말코바', 'Mia Malkova'],
  ['엘사 진', 'Elsa Jean'], ['오텀 폴스', 'Autumn Falls'], ['에바 엘피', 'Eva Elfie'], ['블레이크 블러섬', 'Blake Blossom'],
  ['바이올렛 마이어스', 'Violet Myers'], ['켄드라 러스트', 'Kendra Lust'], ['코리 체이스', 'Cory Chase'], ['조니 신스', 'Johnny Sins'],
  ['마누엘 페라라', 'Manuel Ferrara'], ['니콜 애니스턴', 'Nicole Aniston'], ['알렉시스 텍사스', 'Alexis Texas'], ['자다 스티븐스', 'Jada Stevens'],
  ['키미 그레인저', 'Kimmy Granger'], ['레이시 레논', 'Lacy Lennon'], ['개비 카터', 'Gabbie Carter'], ['아바 애덤스', 'Ava Addams'],
  ['레나 폴', 'Lena Paul'], ['엠마 힉스', 'Emma Hix'], ['브리 다니엘스', 'Bree Daniels'], ['키라 누아르', 'Kira Noir'],
  ['애나 폭스', 'Ana Foxxx'], ['엘라 휴즈', 'Ella Hughes'], ['대니 다니엘스', 'Dani Daniels'], ['아사 아키라', 'Asa Akira'],
  ['사샤 그레이', 'Sasha Grey'], ['제나 제임슨', 'Jenna Jameson'], ['에밀리 윌리스', 'Emily Willis'], ['셰리 드빌', 'Cherie DeVille'],
  ['스위티 폭스', 'Sweetie Fox'], ['리틀 카프리스', 'Little Caprice'],
];
const ACTRESSES_JP = [
  ['미카미 유아', 'Yua Mikami', '三上悠亜'], ['아오이 소라', 'Sora Aoi', '蒼井そら'], ['하타노 유이', 'Yui Hatano', '波多野結衣'],
  ['츠보미', 'Tsubomi', 'つぼみ'], ['아스카 키라라', 'Kirara Asuka', '明日花キララ'], ['하시모토 아리나', 'Arina Hashimoto', '橋本ありな'],
  ['시이나 소라', 'Sora Shiina', '椎名そら'], ['카와키타 사이카', 'Saika Kawakita', '河北彩伽'], ['아마츠카 모에', 'Moe Amatsuka', '天使もえ'],
  ['사쿠라 마나', 'Mana Sakura', '紗倉まな'], ['요시자와 아키호', 'Akiho Yoshizawa', '吉沢明歩'], ['오츠키 히비키', 'Hibiki Otsuki', '大槻ひびき'],
  ['아이자와 미나미', 'Minami Aizawa', '相沢みなみ'], ['유메노 아이카', 'Aika Yumeno', '夢乃あいか'], ['키시 아이노', 'Aino Kishi', '希志あいの'],
  ['마츠모토 이치카', 'Ichika Matsumoto', '松本いちか'], ['아라타 아리나', 'Arina Arata', '新有菜'], ['사사키 아키', 'Aki Sasaki', '佐々木あき'],
  ['모모노기 카나', 'Kana Momonogi', '桃乃木かな'], ['아오이 츠카사', 'Tsukasa Aoi', '葵つかさ'], ['시노다 유', 'Yu Shinoda', '篠田ゆう'],
  ['혼조 스즈', 'Suzu Honjo', '本庄鈴'], ['카에데 카렌', 'Karen Kaede', '楓カレン'], ['오하시 미쿠', 'Miku Ohashi', '大橋未久'],
  ['하마사키 마오', 'Mao Hamasaki', '浜崎真緒'], ['야마기시 아이카', 'Aika Yamagishi', '山岸逢花'], ['쿠루루기 아오이', 'Aoi Kururugi', '枢木あおい'],
  ['이시카와 미오', 'Mio Ishikawa', '石川澪'], ['오쿠다 사키', 'Saki Okuda', '奥田咲'], ['하츠카와 미나미', 'Minami Hatsukawa', '初川みなみ'],
  ['미즈노 아사히', 'Asahi Mizuno', '水野朝陽'], ['키자키 제시카', 'Jessica Kizaki', '希崎ジェシカ'],
];
/* v23.4: 배우 별명 (v25.3: MDCx 배우 표로 옛 예명·간체·번체 보강 · 다른 사람과 겹칠 수 있는 짧은 이름은 뺌) (GitHub MDCz의 '배우 별명 묶기'에서 가져온 생각) — 같은 사람을 다르게 쓴 이름도 같은 배우로 알아봄
   일본 배우는 이름 순서를 뒤집은 것(Mikami Yua)도 자동 · 장음 표기(Ootsuki)·바뀐 이름(河北彩花→河北彩伽)·중국어 사이트 표기(三上悠亞) */
const ACT_ALIAS = {
  'Yua Mikami': ['三上悠亞', '三上悠亚', '鬼头桃菜'], 'Sora Aoi': ['蒼井空', '苍井空'], 'Kirara Asuka': ['明日花綺羅', '明日花绮罗'],
  'Arina Hashimoto': ['橋本有菜', '桥本有菜', '上乃木まな', '岩谷志季', '新ありな', '新有菜'], 'Sora Shiina': ['椎名空', '浅野奈都紀'], 'Saika Kawakita': ['河北彩花'], 'Moe Amatsuka': ['天使萌'],
  'Mana Sakura': ['紗倉真奈', '纱仓真菜', '紗倉真菜'], 'Akiho Yoshizawa': ['吉澤明步', '吉沢明步', '吉澤明歩'],
  'Hibiki Otsuki': ['Hibiki Ootsuki', 'Hibiki Ohtsuki', '大槻響', '大槻响', '安藤絵里', '本庄芹那', '浜田絵梨', '牧野里穂', '綿貫沙織'], 'Minami Aizawa': ['相澤南', '相泽南'],
  'Aika Yumeno': ['夢乃愛華', '梦乃爱华', '夢野あいか'], 'Aino Kishi': ['希志愛野', '希志爱野'], 'Ichika Matsumoto': ['松本一香'], 'Aki Sasaki': ['佐佐木明希', '橋本楓'],
  'Kana Momonogi': ['桃乃木香奈', '松嶋真麻'], 'Tsukasa Aoi': ['葵司'],
  'Yu Shinoda': ['Yuu Shinoda', '篠田優', '筿田优', '中山ユウ', '城田優子', '松島智子', '桧山彩音', '橋本真紀', '白井ゆう', '秋元優子', '筱田优', '篠崎ゆう子', '篠田优', '高木早希'],
  'Suzu Honjo': ['Suzu Honjou', '本莊鈴', '本庄铃'], 'Karen Kaede': ['楓花戀', '田中柠檬', '田中檸檬', '田中レモン', '枫可怜', '枫花恋', '楓可憐'], 'Miku Ohashi': ['Miku Oohashi', '大桥未久'],
  'Mao Hamasaki': ['濱崎真緒', '浜崎真绪', '京野恵理奈', '京野恵里奈', '浜崎まお', '滨崎真绪'], 'Aoi Kururugi': ['樞木葵', '枢木葵', '吉岡さち', '山内愛'], 'Saki Okuda': ['奧田咲'], 'Minami Hatsukawa': ['初川南'],
  'Jessica Kizaki': ['希崎傑西卡', '希崎洁西卡', '希崎潔西卡'], 'Lana Rhoades': ['Lana Rhodes'], 'Ana Foxxx': ['Ana Foxx'], 'Yui Hatano': ['波多野结衣', '酒井愛美'],
  'Arina Arata': ['桥本有菜', '橋本有菜', '橋本ありな', '上乃木まな', '岩谷志季', '新ありな'], 'Aika Yamagishi': ['山岸あや花'], 'Asahi Mizuno': ['水野朝阳', '堀江麻里子', '奥村由実', '本多翼', '水野朝美', '白瀬真希'],
};
const actNames = a => [...new Set([a[1], ...(a[2] ? [a[1].split(' ').reverse().join(' ')] : []), a[2], ...(ACT_ALIAS[a[1]] || [])].filter(Boolean))];
const actRe = a => new RegExp(actNames(a).map(n => { const e = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return /[a-z]/i.test(n) ? '\\b' + e + '\\b' : e; }).join('|'), 'i');
const compactKo = ko => ko.replace(/ /g, '');
const ACTRESS_KEYS = new Set([...ACTRESSES_WEST, ...ACTRESSES_JP].map(a => compactKo(a[0])));

function rebuildDict() {
  DICT = {};
  for (const [k, v] of Object.entries(BASE_DICT)) DICT[k] = asArr(v);
  // 배우: 띄어 쓴 이름(구 단위)과 붙여 쓴 이름 둘 다 등록. 사이트에서 이름이 쪼개지지 않게 따옴표 없이 한 덩어리
  for (const [ko, en] of [...ACTRESSES_WEST, ...ACTRESSES_JP]) { DICT[ko] = [en]; DICT[compactKo(ko)] = [en]; }
  for (const [k, v] of Object.entries(userDict)) DICT[k] = asArr(v);
  if (typeof SYN_GROUPS !== 'undefined' && SYN_GROUPS) synAugment();   // v18.1: 같은 뜻 묶음 (04에 있음 · 처음엔 아직 없음)
  const all = Object.keys(DICT);
  KEYS = all.filter(k => !k.includes(' ')).sort((a, b) => b.length - a.length);
  PHRASES = all.filter(k => k.includes(' ')).sort((a, b) => b.length - a.length);
  JAMO = new Map(KEYS.map(k => [k, toJamo(k)]));
  RANK = null;
}
const fullDict = () => DICT;

/* ───────── 한글 → 영어 변환 ─────────
   결과: parts = [{ src: 한글원문, opts: [동의어...], sel: 선택 인덱스 }] */
const PARTICLE_RE = /(에서|으로|이랑|하고|까지|부터|한테|에게|처럼|같이|은|는|이|가|을|를|의|로|도|만|와|과|랑|에)$/;
// 용언 어미: '섹시한' → '섹시', '하드코어한' → '하드코어'
const ENDING_RE = /(하면서|해주는|해주기|시키는|스러운|적인|하는|되는|하기|하고|해서|하며|당하는|받는|한|된|인|스런)$/;
// 문장에서 의미 없는 말 (조용히 생략)
const STOPWORDS = new Set([
  '또', '줄에', '신고', '놓고', '잡고', '같이',   // v11.6
  '스스로', '되도록', '보여주고',   // v12.0
  '품은', '채로',   // v12.1
  '다시', '옷으로',   // v12.2
  '진짜', '정말', '완전', '너무', '엄청', '아주', '되게', '매우', '존나', '개', '막', '좀', '그냥', '계속',
  '그리고', '그래서', '하는', '있는', '되는', '같은', '하고', '해서', '하면서', '많이', '많은', '제일', '최고',
  '영상', '동영상', '야동', '비디오', '보고싶어', '보고싶다', '찾아줘', '찾아', '추천', '보여줘', '나오는', '검색해줘', '틀어줘', '열어줘', '재생', '재생해줘', '줘', '해줘',
  '여러', '여러명', '두명', '한명', '같이', '함께', '안에', '속에', '위에', '아래', '다른', '그', '저', '이', '사이', '안', '속', '좋은', '좋아하는', '멋진', '후', '받아', '받아서', '옮겨', '옮기기', '옮겨먹기', '옮겨주는', '옮겨서', '확장', '실제', '앞에서', '앞', '난', '많은', '해주는', '해주기', '해주고', '받는', '받기', '올리고', '올린', '여러', '번', '끼우는', '끼워서', '끼고',
  '거', '것', '걸', '낀', '쓴', '입은', '신은', '차림', '플레이', '장면', '씬', '하는거', '나오는거', '당하는', '당하기', '가리고', '가린', '가리기', '다양한', '여러가지', '터지는', '터지기', '폭발하는', '다니기', '다니는', '다니는거', '다니면서', '다니며', '돌아다니기', '돌아다니는', '돌아다니면서', '나가기', '나가는', '걷기', '걷는', '입고', '마구', '잔뜩', '묻은', '묻어있는', '묻어', '묻힌', '묻히고', '상태에서', '상태로', '채로', '그대로',
]);
// v10.8: 문장 검색 실측에서 '모름'으로 뜨던 연결말 (뜻 없이 문장을 잇는 말이라 조용히 생략)
['받다가', '하다가', '하다', '둘이서', '셋이서', '찍은', '찍는', '만난', '만나서', '피는', '피다', '중에', '중', '둘', '셋', '하나', '혼자서', '당하다가', '하면', '되면', '보면', '보는', '나서', '와서', '가서', '해서는', '하면서도'].forEach(w => STOPWORDS.add(w));
const HANGUL_RE = /[ㄱ-ㅎㅏ-ㅣ가-힣]/;
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function segment(word, keys) {
  const out = [];
  let i = 0;
  while (i < word.length) {
    const k = keys.find(k => word.startsWith(k, i));
    if (!k) return null;
    out.push(k);
    i += k.length;
  }
  // 한 글자 조각은 옆에 두 글자 이상 조각이 붙어 있을 때만 인정
  // (털+보지 → OK, 큰+손 / 손+목 → 다른 뜻의 낱말일 가능성이 높아서 거부)
  if (out.length > 1 && out.some((k, j) => k.length === 1 &&
      !((out[j - 1] && out[j - 1].length > 1) || (out[j + 1] && out[j + 1].length > 1)))) return null;
  return out;
}

// 한글 음절 → 자모 배열 (초성·중성·종성). 오타 비교용
function toJamo(str) {
  const out = [];
  for (const ch of str) {
    const c = ch.charCodeAt(0) - 0xAC00;
    if (c >= 0 && c < 11172) {
      out.push('c' + Math.floor(c / 588), 'v' + Math.floor((c % 588) / 28));
      if (c % 28) out.push('t' + (c % 28));
    } else out.push(ch);
  }
  return out;
}
function editDist(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i-1][j] + 1, dp[i][j-1] + 1, dp[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
  return dp[a.length][b.length];
}
// 사전 키 중 자모 1개 차이인 단어가 '딱 하나'면 그걸로 교정
// 2글자 단어는 오교정이 잦아서(발기→빨기 등) 3글자 이상만. 2글자 변형은 사전에 직접 넣음
// 자음 계열: ㄱㄲㅋ / ㄷㄸㅌ / ㅂㅃㅍ / ㅅㅆ / ㅈㅉㅊ (초성 인덱스)
const CONS_GROUP = { 0: 'g', 1: 'g', 15: 'g', 3: 'd', 4: 'd', 16: 'd', 7: 'b', 8: 'b', 17: 'b', 9: 's', 10: 's', 12: 'j', 13: 'j', 14: 'j', 11: 'h', 18: 'h' };
function similarJamo(a, b) {
  if (a[0] === 'v' && b[0] === 'v') return true;                 // 모음끼리 (ㅐ/ㅔ, ㅓ/ㅕ, ㅡ/ㅓ …)
  if (a[0] === 't' && b[0] === 't') return true;                 // 받침끼리
  if (a[0] === 'c' && b[0] === 'c') { const ga = CONS_GROUP[a.slice(1)], gb = CONS_GROUP[b.slice(1)]; return !!ga && ga === gb; }
  return false;
}
function closeTypo(wj, kj) {
  if (wj.length === kj.length) {
    const diff = wj.map((x, i) => (x === kj[i] ? -1 : i)).filter(i => i >= 0);
    return diff.length === 1 && similarJamo(wj[diff[0]], kj[diff[0]]);
  }
  // 받침 하나만 더 있거나 빠진 경우 (퍼브릭 ↔ 퍼블릭)
  const [long, short] = wj.length > kj.length ? [wj, kj] : [kj, wj];
  if (long.length - short.length !== 1) return false;
  for (let i = 0; i < long.length; i++) {
    if (long[i] !== short[i]) return long[i][0] === 't' && long.slice(i + 1).join() === short.slice(i).join();
  }
  return false;
}
function fuzzyKey(word) {
  if (word.length < 3) return null;
  const wj = toJamo(word);
  const hits = KEYS.filter(k => Math.abs(k.length - word.length) <= 1 && Math.abs(JAMO.get(k).length - wj.length) <= 1
    && closeTypo(wj, JAMO.get(k)));
  return hits.length === 1 ? hits[0] : null;
}

rebuildDict();

/* ───────── 명령어 해석 (자비스 모드) ─────────
   "폰허브에서 트랜스 정액범벅 찾아줘" → 사이트=Pornhub, 검색어=트랜스 정액범벅, 바로 열기
   사이트 별명과 명령어(찾아줘·틀어줘 등)는 검색어에서 빠짐 */
const SITE_ALIAS = {
  '폰허브': 'Pornhub', '포르노허브': 'Pornhub', '폰헙': 'Pornhub', 'pornhub': 'Pornhub', 'ph': 'Pornhub',
  '엑스비디오': 'XVideos', '엑스비디오스': 'XVideos', '엑비': 'XVideos', 'xvideos': 'XVideos',
  '엑스햄스터': 'XHamster', '햄스터': 'XHamster', 'xhamster': 'XHamster',
  '엑스엔엑스엑스': 'XNXX', 'xnxx': 'XNXX', '레딧': 'Reddit', 'reddit': 'Reddit',
  '이포너': 'Eporner', '이포르너': 'Eporner', 'eporner': 'Eporner',
  '스팽뱅': 'SpankBang', '스팽크뱅': 'SpankBang', 'spankbang': 'SpankBang',
  '미스에이브이': 'MissAV', '미스av': 'MissAV', '미샙': 'MissAV', 'missav': 'MissAV',
  '유폰': 'YouPorn', '유포른': 'YouPorn', 'youporn': 'YouPorn', '레드튜브': 'RedTube', 'redtube': 'RedTube',
  '픽팹': 'FikFap', 'fikfap': 'FikFap', '판자': 'FANZA', '팬자': 'FANZA', 'fanza': 'FANZA',
  '레드기프': 'RedGIFs', '레드짤': 'RedGIFs', 'redgifs': 'RedGIFs',
  '비그': 'Beeg', 'beeg': 'Beeg', '에이치큐포너': 'HQPorner', 'hqporner': 'HQPorner', '누드비스타': 'NudeVista',
  '클립포세일': 'Clips4Sale', '팬슬리': 'Fansly', 'fansly': 'Fansly',
  '누비드': 'Nuvid', '닥터튜버': 'DrTuber', '비바튜브': 'VivaTube', '조질라': 'Xozilla', '튜브오리진': 'TubeOrigin',   // v31.5
};
const GO_WORDS = new Set(['찾아줘', '찾아', '검색해줘', '검색해', '검색', '보여줘', '틀어줘', '틀어', '열어줘', '열어',
  '재생', '재생해줘', '보고싶어', '보고싶다', '줘', '해줘']);
let cmdTarget = null, cmdGo = false, lastCmdText = '';
let cmdOnly = null;   // v31.5: 'nuvid만 질싸' → 미리보기를 그 사이트 결과로만 (앱 안에서)
let lastUnkKo = [];   // v31.2: 사전에 없는 한글 말 (한글 사이트 검색어에 그대로 넣음)
function extractCommand(raw) {
  let target = null, go = false;
  const keep = [];
  let only = null;
  for (const tok of raw.split(/\s+/)) {
    // v31.5: '사이트이름만' (예: nuvid만 · 누비드만 · v31.6: 누비드에서만) → 그 사이트 결과만 미리보기 (새 탭으로 안 열림)
    const mo = tok.match(/^(.+?)만$/);
    if (mo) { const k0 = mo[1].toLowerCase(), k = SITE_ALIAS[k0] || ALL_SITES.some(s => s.name.toLowerCase() === k0) ? k0 : k0.replace(/에서$/, ''), nm = SITE_ALIAS[k] || ALL_SITES.find(s => s.name.toLowerCase() === k)?.name, st = nm && ALL_SITES.find(s => s.name === nm && s.search);
      if (st) { only = st; continue; } }
    const base = tok.replace(PARTICLE_RE, '').toLowerCase();
    const site = SITE_ALIAS[base] || SITE_ALIAS[tok.toLowerCase()] ||
      ALL_SITES.find(s => s.name.toLowerCase() === base)?.name;
    if (site) { target = ALL_SITES.find(s => s.name === site) || target; continue; }
    if (GO_WORDS.has(tok) || GO_WORDS.has(base)) { go = true; continue; }
    keep.push(tok);
  }
  return { text: keep.join(' '), target, go, only };
}

/* ───────── 문장 조합 규칙 ─────────
   문장에서 따로 잡힌 단어 둘을 실제 태그 하나로 합침.
   예) '얼굴에 정액 범벅' → 얼굴 + 정액 → '얼굴사정'(facial)
   a·b: 둘 다 있으면 → to(사전 키)로 교체. skipOk: a를 생략된 말(안에/속에/사이)에서 찾아도 됨 */
const CUM = ['정액', '싸는', '싸버리는', '싸주는', '싸고', '싸서', '싸기', '싸줘', '사정', '발사', '범벅', '정액범벅', '대량사정'];
const SUCK = ['핥는', '핥기', '빠는', '빨기', '핥아주는', '빨아주는', '빨고', '빨아', '핥고', '핥아'];
const FUCK = ['박기', '박는', '박히는', '박아주는', '박고', '박아', '박혀', '박히고'];
const COMBO_RULES = [
  // 받아먹기·옮겨먹기 (가장 구체적인 것이라 맨 먼저)
  { a: ['애널', '후장', '항문', '똥꼬', '애널질내사정'], b: ['받아먹기', '받아먹는', '먹는', '먹기', '먹고', '빨아먹는', '빨아먹기', '핥아먹는', '펠칭'], to: '애널정액먹기', absorb: ['정액', '사정', '흘러내리', '흘러내린', '흘린', '흘리는', '흐르는', '흘러나오는', '흘러넘치는', '흘러내리는 정액', '질내사정', '질싸', '질사', '중출', '안싸'] },
  { a: ['보지', '질', '질내사정', '질싸', '질사', '중출', '흘러내리는 정액', '흘러내린', '흘린', '크림파이'], b: ['받아먹기', '받아먹는', '먹는', '먹기', '먹고', '빨아먹는', '빨아먹기', '핥아먹는', '펠칭'], to: '크림파이먹기', absorb: ['정액', '사정', '흘러내리', '흘러내린', '흘린', '흘리는', '흐르는', '흘러나오는', '흘러넘치는', '흘러내리는 정액', '질내사정', '질싸', '질사', '중출', '안싸'] },
  { a: ['정액', '입', '입싸', '입사정', '키스'], b: ['옮겨', '옮기기', '옮겨먹기', '옮겨주는', '옮겨서'], to: '입에서입으로', skipOk: true, skipSide: 'b', absorb: ['정액', '입', '입싸', '입사정', '키스', '먹는', '먹기'] },
  { a: ['정액'], b: ['받아먹기', '받아먹는'], to: '정액받아먹기' },
  { a: ['정액', '입싸'], b: ['키스', '딥키스', '혀키스'], to: '정액키스' },
  // 넘침·흘러내림·뱉기 (더 구체적인 것 먼저)
  { a: ['애널', '후장', '항문', '똥꼬', '애널질내사정'], b: ['흘러내리', '흐르는', '흘리는', '흘러나오는', '흘러넘치는', '흘러내리는 정액'], to: '애널정액흘러내림', absorb: ['정액', '질내사정', '질싸'] },
  { a: ['질내사정', '질싸', '질사', '중출', '정액', '질내', '보지', '흘러내리는 정액'], b: ['넘침', '흘러넘치는', '가득'], to: '질내흘러넘침' },
  { a: ['정액', '사정', '입싸', '입사정'], b: ['뱉기', '뱉는'], to: '정액뱉기' },
  // 싸기
  { a: ['애널', '후장', '항문', '똥꼬'], b: ['질내사정', '질싸', '질사', '중출', '안싸', '싸는', '싸버리는', '사정', '정액'], to: '애널질내사정' },
  { a: ['진짜', '리얼', '실제'], b: ['질내사정', '질싸', '질사', '중출', '안싸'], to: '진짜질싸', skipOk: true },
  { a: ['연속', '여러번'], b: ['질내사정', '질싸', '질사', '중출', '안싸'], to: '연속질싸' },
  { a: ['연속', '여러번'], b: ['사정', '싸는', '발사', '싸고', '싸기'], to: '연발' },
  { a: ['연속', '여러번'], b: ['절정', '오르가즘'], to: '연속절정' },
  { a: ['연속', '여러번'], b: ['시오', '시오후키', '스퀴팅', '스쿼팅'], to: '연속시오' },
  { a: ['사정', '싸는', '질내사정', '싸버리는', '싸고', '싸서'], b: ['계속'], to: '사정후계속', skipOk: true, skipSide: 'b' },
  { a: ['몸'], b: CUM, to: '몸싸' },
  { a: ['발', '발가락'], b: CUM, to: '발싸' },
  { a: ['배'], b: CUM, to: '배싸' },
  { a: ['모음'], b: ['사정', '얼굴사정', '정액'], to: '사정모음' },
  { a: ['관장'], b: ['정액'], to: '정액관장' },
  { a: ['애널', '항문', '후장'], b: ['피스팅', '딥피스트'], to: '항문피스팅' },
  { a: ['애널', '항문', '후장'], b: ['벌어진'], to: '항문확장' },
  { a: ['애널', '항문', '후장'], b: ['확장'], to: '항문확장', skipOk: true, skipSide: 'b' },
  { a: ['임신', '임산부'], b: ['배'], to: '임신배' },
  { a: ['사정', '정액'], b: ['폭발', '터지는', '터지기', '폭발하는'], to: '사정폭발', skipOk: true, skipSide: 'b' },
  { a: ['기구', '기구물', '장비', '성인용품', '자위기구', '바이브', '전마', '딜도', '로터', '리모컨바이브', '우머나이저', '흡입바이브', '섹스머신', '오나홀', '전동오나홀', '전립선마사지기', '전기자극', '전기플레이', '저주파', '밀킹', '장난감', '바이브묶기'], b: ['사정', '싸기', '싸는', '절정', '오르가즘'], to: '기구사정' },
  { a: ['남편'], b: ['몰래'], to: '남편몰래' },
  { a: ['애널', '후장', '항문', '똥꼬', '애널질내사정'], b: ['범람', '넘침', '흘러넘치는'], to: '애널범람' },
  { a: ['질내사정', '질싸', '질사', '중출', '크림파이', '질내'], b: ['범람', '넘침', '흘러넘치는'], to: '질내범람' },
  { a: ['청소펠라'], b: ['재삽입'], to: '청소펠라재삽입' },
  { a: ['서서'], b: ['후배위', '도기'], to: '서서후배위' },
  { a: ['리버스', '역'], b: ['카우걸'], to: '리버스카우걸' },
  { a: ['엠자', 'M자'], b: ['다리', '개각', '벌리기'], to: '엠자다리' },
  { a: ['벽', '벽에'], b: ['박기', '섹스', '박는'], to: '벽치기' },
  { a: ['허리'], b: ['돌리기', '돌리는'], to: '허리돌리기' },
  { a: ['허리'], b: ['흔들기', '흔드는'], to: '허리흔들기' },
  { a: ['체위'], b: ['변경', '바꾸기', '바꾸는'], to: '체위변경' },
  { a: ['체위'], b: ['여러', '다양한'], to: '여러체위', skipOk: true, skipSide: 'b' },
  { a: ['그룹', '집단'], b: ['섹스'], to: '그룹섹스' },
  { a: ['난교', '섹스'], b: ['파티'], to: '섹스파티' },
  { a: ['스와핑', '스윙어'], b: ['파티'], to: '스와핑파티' },
  { a: ['집단', '그룹'], b: ['사정', '부카케'], to: '집단사정' },
  { a: ['낯선'], b: ['남자', '사람', '남성', '아저씨'], to: '낯선남자' },
  { a: ['아내', '와이프', '부인'], b: ['몰래'], to: '아내몰래' },
  { a: ['친구'], b: ['아빠'], to: '친구아빠' },
  { a: ['친구'], b: ['와이프', '아내', '부인'], to: '친구와이프' },
  { a: ['친구'], b: ['여친', '여자친구'], to: '친구여친' },
  { a: ['남친', '남자친구'], b: ['친구'], to: '남친친구' },
  { a: ['지하철', '전철', '지하철역'], b: ['크림파이', '질내사정', '질싸', '질사', '중출'], to: '지하철크림파이' },
  { a: ['지하철', '전철'], b: ['섹스', '박기', '삽입'], to: '지하철섹스' },
  { a: ['공중', '공용', '공개'], b: ['화장실'], to: '공중화장실' },
  { a: ['화장실', '공중화장실', '공개화장실'], b: ['크림파이', '질내사정', '질싸', '질사', '중출'], to: '화장실크림파이' },
  { a: ['화장실', '공중화장실', '공개화장실'], b: ['섹스', '박기', '삽입'], to: '화장실섹스' },
  { a: ['차안', '자동차'], b: ['크림파이', '질내사정', '질싸', '질사', '중출'], to: '카크림파이' },
  { a: ['차안', '자동차'], b: ['섹스', '박기', '삽입'], to: '카섹스' },
  { a: ['야외', '공원', '숲', '해변', '옥상', '캠핑', '공공장소', '퍼블릭', '공개', '밖'], b: ['크림파이', '질내사정', '질싸', '질사', '중출'], to: '야외크림파이' },
  { a: ['엘리베이터'], b: ['섹스', '박기', '삽입'], to: '엘리베이터섹스' },
  { a: ['크림파이', '질내사정', '질싸', '질사', '중출', '정액'], b: ['팬티'], to: '팬티크림파이' },
  { a: ['질질', '흘리는', '흘리고', '흘리며', '흘리면서', '흘러내리는 정액', '싸면서'], b: ['길거리', '거리', '산책', '외출', '공공장소', '밖'], to: '흘리며산책', absorb: ['정액범벅', '정액', '크림파이', '질내사정', '질싸', '질사', '중출', '질질', '흘리는', '흘리고', '흘리며', '흘리면서', '흘러내리는 정액', '싸면서', '범벅', '범벅으로'] },
  { a: ['질질', '흘리는', '흘리고', '흘리며', '흘리면서', '흘러내리는 정액', '싸면서'], b: ['다니기', '다니는', '다니는거', '다니면서', '다니며', '돌아다니기', '돌아다니는', '돌아다니면서', '나가기', '나가는', '걷기', '걷는'], to: '흘리며산책', skipOk: true, skipSide: 'b', absorb: ['정액범벅', '정액', '크림파이', '질내사정', '질싸', '질사', '중출', '질질', '흘리는', '흘리고', '흘리며', '흘리면서', '흘러내리는 정액', '싸면서', '범벅', '범벅으로'] },
  { a: ['정액범벅', '정액', '크림파이', '질내사정', '질싸', '질사', '중출'], b: ['길거리', '거리', '산책', '외출'], to: '정액산책', absorb: ['범벅', '정액범벅', '정액', '범벅으로'] },
  { a: ['정액범벅', '정액', '크림파이', '질내사정', '질싸', '질사', '중출'], b: ['다니기', '다니는', '다니는거', '다니면서', '다니며', '돌아다니기', '돌아다니는', '돌아다니면서', '나가기', '나가는', '걷기', '걷는'], to: '정액산책', skipOk: true, skipSide: 'b', absorb: ['범벅', '정액범벅', '정액', '범벅으로'] },
  { a: ['스타킹', '팬티스타킹', '팬스', '검스', '흰스타킹'], b: ['정액', '정액범벅', '하얀 정액', '하얀정액', '사정', '부카케', '싸기', '싸고', '싸면서', '범벅'], to: '스타킹정액', absorb: ['정액', '정액범벅', '하얀 정액', '하얀정액', '범벅', '범벅으로'] },
  { a: ['버스'], b: ['크림파이', '질내사정', '질싸', '질사', '중출'], to: '버스크림파이' },
  { a: ['버스'], b: ['섹스', '박기', '삽입'], to: '버스섹스' },
  { a: ['젖꼭지', '유두'], b: ['애무', '빨기', '핥기'], to: '젖꼭지애무' },
  { a: ['클리', '클리토리스'], b: ['애무', '문지르기'], to: '클리애무' },
  { a: ['클리', '클리토리스'], b: ['빨기', '핥기'], to: '클리빨기' },
  { a: ['귀'], b: ['애무', '핥기', '빨기'], to: '귀애무' },
  { a: ['전신', '온몸'], b: ['애무', '핥기'], to: '전신애무' },
  { a: ['오일'], b: ['마사지'], to: '오일마사지' },
  { a: ['임산부', '임신', '만삭', '임신배'], b: ['질내사정', '질싸', '질사', '중출', '생질싸', '진짜질싸', '진짜질내사정', '씨뿌리기', '임신시키기'], to: '임산부질싸' },
  { a: ['임산부', '임신', '만삭', '임신배'], b: ['애널', '항문', '후장'], to: '임산부애널' },
  { a: ['임산부', '임신', '만삭', '임신배'], b: ['펠라', '사까시', '오럴', '블로우잡'], to: '임산부오럴' },
  { a: ['임산부', '임신', '만삭', '임신배'], b: ['모유', '수유'], to: '임산부모유' },
  { a: ['보지'], b: ['실금', '오줌'], to: '실금' },
  { a: ['남편'], b: ['앞에서', '앞'], to: '남편앞에서', skipOk: true, skipSide: 'b' },
  { a: ['겨드랑이'], b: ['털', '털많은'], to: '겨드랑이털' },
  { a: ['보지'], b: ['털', '털많은'], to: '보지털' },
  { a: ['귀'], b: SUCK, to: '귀까시' },
  { a: ['노핸드', '핸즈프리'], b: ['사정', '싸는', '싸기', '싸고', '정액'], to: '노핸드' },
  // 먹기
  { a: ['질내사정', '크림파이', '질싸', '중출'], b: ['먹는', '먹기', '먹고', '먹어', '핥아먹는', ...SUCK], to: '크림파이먹기' },
  { a: ['정액'], b: ['먹는', '먹기', '먹고', '먹어', '핥아먹는'], to: '정액먹기' },
  { a: ['불알'], b: SUCK, to: '불알빨기' },
  // 핥기
  { a: ['보지'], b: SUCK, to: '보지핥기' },
  { a: ['젖꼭지', '유두'], b: SUCK, to: '젖꼭지빨기' },
  { a: ['발', '발가락'], b: SUCK, to: '발빨기' },
  { a: ['겨드랑이'], b: SUCK, to: '겨드랑이핥기' },
  { a: ['항문', '똥꼬', '엉덩이'], b: ['핥는', '핥기', '핥아주는', '핥고', '핥아'], to: '항문핥기' },
  { a: ['온몸', '전신'], b: SUCK, to: '온몸핥기' },
  { a: ['자지'], b: ['빠는', '빨기', '빨아주는', '빨고', '빨아'], to: '펠라' },
  // 박기
  { a: ['얼굴', '입'], b: FUCK, to: '얼굴박기' },
  { a: ['세게', '거칠게', '쾅쾅'], b: FUCK, to: '세게박기' },
  { a: ['서서'], b: [...FUCK, '섹스'], to: '서서박기' },
  { a: ['들고'], b: [...FUCK, '섹스'], to: '들고박기' },
  { a: ['다리'], b: ['올리고', '올린'], to: '교배프레스', skipOk: true, skipSide: 'b' },
  { a: ['보지', '질'], b: ['흘러내리는 정액'], to: '흘러내리는 정액' },
  { a: ['보지', '질'], b: ['흘러내리', '흐르는', '흘리는', '흘러나오는', '흘러넘치는'], to: '흘러내리는 정액', needCum: true },
  { a: ['보지', '질', '안에', '안', '속', '속에'], b: CUM, to: '질내사정', skipOk: true },
  { a: ['얼굴'], b: CUM, to: '얼굴사정' },
  { a: ['입', '입안'], b: CUM, to: '입사정' },
  { a: ['입', '입안', '정액'], b: ['삼키는', '삼키기', '꿀꺽'], to: '삼키기' },
  { a: ['엉덩이', '큰엉덩이'], b: CUM, to: '엉싸' },
  { a: ['가슴', '큰가슴', '거유', '왕가슴'], b: CUM, to: '가싸' },
  { a: ['등'], b: CUM, to: '등싸' },
  { a: ['정액'], b: ['범벅', '가득', '끈적한'], to: '정액범벅' },
  { a: ['목구멍', '목'], b: ['박히는', '박는', '박아주는', '넣는', '깊게', '빠는', '빨아주는'], to: '딥스로트' },
  { a: ['가슴', '큰가슴', '거유'], b: ['사이'], to: '파이즈리', skipOk: true, skipSide: 'b' },
  { a: ['짧은', '미니'], b: ['치마'], to: '미니스커트' },
  { a: ['눈'], b: ['가리고', '가린', '가리기', '가리개'], to: '눈가리개', skipOk: true, skipSide: 'b' },
  { a: ['긴'], b: ['머리', '머리카락'], to: '롱헤어' },
  { a: ['짧은'], b: ['머리', '머리카락'], to: '숏컷' },
  { a: ['긴'], b: ['다리'], to: '롱다리' },
  { a: ['굵은', '큰', '두꺼운'], b: ['허벅지'], to: '꿀벅지' },
  { a: ['젖은', '축축한'], b: ['보지'], to: '젖은보지' },
  { a: ['작은', '짧은'], b: ['자지'], to: '작은자지' },
  { a: ['큰'], b: ['가슴'], to: '큰가슴' },
  { a: ['작은'], b: ['가슴'], to: '작은가슴' },
  { a: ['큰'], b: ['엉덩이'], to: '큰엉덩이' },
  { a: ['큰', '굵은'], b: ['자지'], to: '큰자지' },
  { a: ['흑인'], b: ['자지', '큰자지', '거근'], to: '흑인자지' },
  { a: ['손가락', '손'], b: ['넣는', '삽입'], to: '핑거링' },
  { a: ['발'], b: ['자지', '해주는', '문지르는'], to: '풋잡' },
  { a: ['누루'], b: ['마사지', '안마'], to: '누루마사지' },
  { a: ['공개', '퍼블릭', '퍼브릭', '공공장소', '길거리', '야외'], b: ['섹스'], to: '공개섹스' },
  { a: ['전립선'], b: ['마사지', '안마'], to: '전립선마사지' },
  { a: ['마사지', '안마'], b: ['해피엔딩'], to: '해피엔딩' },
];
function applyCombos(parts, seenSkip) {
  const done = [];
  for (const r of COMBO_RULES) {
    if (!DICT[r.to]) continue;
    const idx = w => parts.findIndex(p => p.src === w);
    const find = list => { for (const w of list) { const i = idx(w); if (i >= 0) return i; } return -1; };
    const inSkip = list => list.some(w => seenSkip.has(w));
    const ia = find(r.a);
    // b쪽은 해당하는 단어를 전부 흡수 (얼굴+정액+범벅 → facial 하나로)
    const ibs = parts.map((p, i) => (r.b.includes(p.src) ? i : -1)).filter(i => i >= 0);
    const aOk = ia >= 0 || (r.skipOk && r.skipSide !== 'b' && inSkip(r.a));
    const bOk = ibs.length > 0 || (r.skipOk && r.skipSide === 'b' && inSkip(r.b));
    if (!aOk || !bOk || (ia < 0 && !ibs.length)) continue;
    if (r.needCum && find(['정액']) < 0) continue;
    if (r.needOrder && !(ia >= 0 && ibs.length && Math.min(...ibs) > ia)) continue;
    const used = [ia, ...ibs].filter(i => i >= 0);
    if (r.needCum) used.push(...parts.map((p, i) => (CUM.includes(p.src) ? i : -1)).filter(i => i >= 0 && !used.includes(i)));
    // absorb: 규칙이 적용될 때만 같이 흡수할 단어 (예: 애널+흘러내리는 → '정액'도 흡수)
    if (r.absorb) used.push(...parts.map((p, i) => (r.absorb.includes(p.src) ? i : -1)).filter(i => i >= 0 && !used.includes(i)));
    const label = used.map(i => parts[i].src).join('+') || r.to;
    const at = Math.min(...used);
    const rest = parts.filter((_, i) => !used.includes(i));
    if (rest.some(p => p.src === r.to)) { parts.splice(0, parts.length, ...rest); }
    else { rest.splice(Math.min(at, rest.length), 0, { src: r.to, opts: DICT[r.to], sel: 0 }); parts.splice(0, parts.length, ...rest); }
    done.push(`${label}→${r.to}`);
  }
  return done;
}

