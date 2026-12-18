/* ───────── 📚 용어 백과사전 (v11.0) ─────────
   [용어, 외국어 표기, 한 줄 설명] — ＋는 사전에 있는 말이면 눌러서 검색어에 넣기 */
const GLOSSARY = [
  ['🔍 이 앱에서 쓰는 말', [
    ['노모', '無修正 · uncensored', '모자이크 없는 일본 작품. 맨 위 🇯🇵 노모를 켜면 일본 사이트엔 無修正, 영어 사이트엔 uncensored를 붙이고 무수정 제작사 칸이 열려요.'],
    ['流出', 'りゅうしゅつ · leaked', '원래 모자이크판으로 나온 작품의 무모자이크 판이 퍼진 것. 맨 위 ＋流出로 일본 사이트 검색에 붙여요.'],
    ['무수정 제작사', 'カリビアンコム · 一本道 · 東京熱 …', '처음부터 모자이크 없이 만드는 일본 제작사 14곳. 노모일 때 제작사별로 따로 찾아줘요.'],
    ['품번', 'SSIS-123 · FC2-PPV-1234567', '일본 작품마다 붙은 번호. 검색창에 치면 작품 정보·스트리밍 사이트로 바로 찾아요.'],
    ['🎚 강도', 'hardcore · ハード · 激烈', '검색어 끝에 강도 말을 붙여요. 🔥 하드는 hardcore, 💥 극한은 rough hardcore extreme.'],
    ['✂ 줄여 찾음', '', '모든 단어가 맞아야 찾아주는 사이트에서 0개면, 단어를 빼서 다시 찾은 결과예요. 버튼을 누르면 그 검색으로 열려요.'],
    ['맛보기 제외', '', '예고편·샘플·짧은 클립(기본 3분 미만)을 미리보기에서 숨겨요. 미리보기 설정에서 바꿔요.'],
    ['거르는 말', '', '미성년·몰카·동물을 뜻하는 말이 제목에 있으면 미리보기 카드를 숨겨요. 맨 아래 🚫 목록에서 볼 수 있어요.'],
    ['✅ · ❌ · ?', '', '사이트별 결과: 있음 · 없음 · 확인 못 함(로봇 확인·막힘). 숫자는 찾은 영상 수.'],
  ]],
  ['🇯🇵 일본(JAV) 용어', [
    ['질내사정', '中出し · creampie', '안에 사정. 중출·질싸와 같은 말.'],
    ['딥스로트', 'イラマチオ · deepthroat', '목 깊숙이 넣는 오럴. 일본에선 이라마치오.'],
    ['시오후키', '潮吹き · squirting', '여성 사정(분수).'],
    ['파이즈리', 'パイズリ · titjob', '가슴 사이로 하는 것.'],
    ['스마타', '素股 · thigh job', '넣지 않고 허벅지·사타구니로 비비는 것.'],
    ['손코키', '手コキ · handjob', '손으로 해주는 것.'],
    ['보빨', 'クンニ · cunnilingus', '여성 쪽을 입으로 해주는 것.'],
    ['하메도리', 'ハメ撮り · POV', '하는 사람이 직접 찍는 1인칭 영상.'],
    ['아헤가오', 'アヘ顔 · ahegao', '절정 때 혀를 내밀고 풀린 표정.'],
    ['네토라레', 'NTR · 寝取られ', '내 애인·아내를 남에게 빼앗기는 설정.'],
    ['핫와이프', '寝取らせ · hotwife', '남편이 아내를 일부러 다른 남자와 하게 하는 설정.'],
    ['갸루', 'ギャル · gyaru', '화려한 화장·태닝의 일본 패션 여성.'],
    ['그라비아', 'グラビア · gravure', '수영복·속옷 화보 모델 장르.'],
    ['치녀', '痴女', '여자가 적극적으로 리드하는 장르.'],
    ['전마', '電マ · wand vibrator', '안마기 모양의 큰 진동기.'],
    ['조교', '調教 · training', '주종 관계에서 길들이는 설정 (합의된 BDSM).'],
    ['긴박', '緊縛 · shibari', '밧줄로 묶는 일본식 본디지.'],
    ['부카케', 'ぶっかけ · bukkake', '여럿이 한 사람에게 사정.'],
    ['삼키기', 'ごっくん · swallow', '정액을 삼키는 것.'],
    ['FC2', 'FC2-PPV', '일반인·소규모 제작자 판매 작품. 번호로 찾아요.'],
    ['이라마치오', 'イラマチオ · throat fuck', '목 깊숙이 박는 거친 오럴. 딥스로트보다 남자가 주도.'],
    ['즉하메', '即ハメ · free use', '만나자마자 바로 넣는 장르. 프리유즈.'],
    ['멘에스', 'メンエス', '남성 대상 에스테(마사지) 가게. 아슬아슬한 서비스 장르.'],
    ['소프랜드', 'ソープランド', '일본 거품 목욕 업소 장르.'],
    ['데리헬', 'デリヘル · escort', '출장 서비스 장르.'],
    ['캬바쿠라', 'キャバクラ · hostess', '술집 호스티스 장르.'],
    ['도엠 · 도에스', 'ドM · ドS', '아주 강한 M(받는 쪽) · S(주는 쪽) 성향.'],
    ['역NTR', '逆寝取られ', '여자 쪽이 남의 남자를 빼앗는 설정.'],
    ['흰자', '白目 · eyes rolling', '절정 때 눈이 뒤집히는 것.'],
    ['경련절정', '痙攣 · shaking orgasm', '온몸이 떨리며 가는 것.'],
    ['포르치오', 'ポルチオ', '자궁 입구 쪽을 깊게 자극하는 것.'],
    ['교배프레스', '種付けプレス · mating press', '다리를 접고 위에서 깊게 누르며 박는 체위.'],
    ['기승위', '騎乗位 · cowgirl', '여자가 위에서. 역기승위는 등을 보이고.'],
    ['서서후배위', '立ちバック', '서서 뒤에서.'],
    ['전속', '専属 · exclusive', '한 제작사 전속 배우의 작품.'],
    ['은퇴작', '引退作', '배우의 마지막 작품.'],
    ['자막', '字幕 · subbed', '자막 있는 판. 한글자막·영어자막.'],
    ['모자이크 제거', 'AI 修正 · decensored', 'AI로 모자이크를 지운 판. 진짜 노모와 달라요.'],
    ['그라인딩', 'グラインド', '위에서 허리를 비비듯 돌리는 것.'],
    ['육변기', '肉便器 · cum dump', '여러 명의 정액받이가 되는 하드 설정.'],
    ['노콘', '生ハメ · bareback', '콘돔 없이.'],
    ['드라이오르가즘', 'ドライ · dry orgasm', '사정 없이 가는 것 (주로 남자, 전립선).'],
  ]],
  ['💦 행위 · 사정', [
    ['크림파이먹기', 'creampie eating', '안에 싼 것을 입으로 받아먹는 것.'],
    ['스노우볼', 'snowball', '입에 받은 정액을 키스로 주고받는 것.'],
    ['펠칭', 'felching', '흘러나온 정액을 빨아먹는 것.'],
    ['얼굴사정', '顔射 · facial', '얼굴에 사정. 얼싸.'],
    ['입사정', '口内射精 · cum in mouth', '입에 사정. 입싸.'],
    ['리밍', 'rimjob', '항문을 핥는 것. 똥까시.'],
    ['페이스시팅', 'facesitting', '얼굴 위에 앉는 것.'],
    ['풋잡', 'footjob', '발로 해주는 것.'],
    ['식스나인', '69', '서로 동시에 오럴.'],
    ['엣징', 'edging', '사정 직전에 멈추기를 반복하는 것. 사정관리.'],
    ['강제절정', '強制絶頂 · forced orgasm', '묶어 두고 기구로 계속 절정시키는 BDSM 장르.'],
    ['연속절정', '連続絶頂 · multiple orgasms', '여러 번 연달아 절정.'],
    ['질내흘러넘침', '中出し 溢れ', '안에 싼 게 흘러나오는 장면.'],
    ['크림파이외출', '中出し 外出', '안에 싼 채로 밖에 나가는 장르. 정액산책.'],
    ['사정관리', '射精管理 · orgasm control', '사정을 허락받고 하는 주종 플레이.'],
    ['노핸드', 'hands free cum', '손 안 대고 사정.'],
    ['트리빙', '貝合わせ · tribbing', '여자끼리 맞대고 비비는 것.'],
    ['핑거링', '手マン · fingering', '손가락으로.'],
    ['핸드잡', '手コキ · handjob', '손으로. 대딸·손코키.'],
    ['청소펠라', 'お掃除フェラ', '끝난 뒤 입으로 닦아주는 것.'],
    ['애널', 'アナル · anal', '항문 섹스.'],
    ['에어타이트', 'airtight', '입·앞·뒤 세 군데 동시에.'],
    ['클리고문', 'クリ責め', '클리를 집중적으로 계속 자극하는 BDSM.'],
  ]],
  ['👥 인원 · 관계', [
    ['쓰리썸', '3P · threesome', '셋이서. 남2여1은 MMF, 여2남1은 FFM.'],
    ['포섬', '4P · foursome', '넷이서.'],
    ['갱뱅', 'gangbang', '한 사람과 여러 명이 차례로 하는 합의 장르.'],
    ['하렘', 'ハーレム · reverse gangbang', '남자 하나에 여자 여럿. 역갱뱅.'],
    ['난교', '乱交 · orgy', '여럿이 한꺼번에.'],
    ['스와핑', 'swingers', '커플끼리 파트너를 바꾸는 것.'],
    ['쿠콜드', 'cuckold', '아내가 다른 남자와 하는 걸 남편이 보는 설정.'],
    ['인터레이셜', '異人種 · interracial', '인종이 다른 커플.'],
    ['펨돔', 'femdom', '여자가 지배하는 BDSM.'],
    ['페깅', 'pegging', '여자가 기구(스트랩온)로 남자에게 하는 것.'],
    ['펫플레이', 'pet play', '애완동물 역할극 (사람끼리).'],
    ['역3P', '逆3P · FFM', '여자 둘에 남자 하나.'],
    ['돌림빵', '輪番 · gangbang', '여럿이 돌아가며 하는 합의 장르. 갱뱅.'],
    ['와이프쉐어링', 'wife sharing', '아내를 다른 남자와 나누는 합의 설정.'],
    ['퀸오브스페이드', 'QoS', '흑인 남성을 선호하는 백인 여성 설정.'],
    ['레즈', 'レズ · lesbian', '여자끼리.'],
    ['쉬메일', 'shemale', '트랜스 여성(영어권 성인 장르 용어).'],
    ['뉴하프', 'ニューハーフ', '일본식 트랜스 여성 용어.'],
    ['레이디보이', 'ladyboy', '태국식 트랜스 여성 용어.'],
    ['후타나리', 'ふたなり · futanari', '양쪽 성기를 가진 판타지 (주로 애니).'],
    ['시시', 'sissy', '여장하고 여성 역할을 하는 남자.'],
    ['섹파', 'セフレ · fuck buddy', '연애 없이 섹스만 하는 관계.'],
  ]],
  ['🧍 몸 · 사람', [
    ['밀프', 'MILF', '매력적인 엄마뻘 여성. 유부녀·아줌마 쪽.'],
    ['쿠거', 'cougar', '연하 남자를 좋아하는 연상 여성.'],
    ['빅뷰티', 'BBW', '풍만한 체형.'],
    ['육덕', 'ムチムチ · thick', '살집 있고 탄탄한 체형.'],
    ['거유', '巨乳 · big tits', '큰 가슴. 폭유·초거유는 더 큰 것.'],
    ['빈유', '貧乳 · small tits', '작은 가슴.'],
    ['백보지', 'パイパン · shaved', '털 없는 것. 무모·왁싱.'],
    ['슬렌더', 'スレンダー · slender', '마른 체형.'],
    ['오엘', 'OL · office lady', '회사원 여성.'],
    ['폭유', '爆乳', '아주 큰 가슴. 초거유·슈퍼거유.'],
    ['미유', '美乳', '모양이 예쁜 가슴.'],
    ['큰유륜', 'デカ乳輪', '유륜이 큰 것.'],
    ['함몰유두', '陥没乳首', '젖꼭지가 들어간 것.'],
    ['애플힙', 'bubble butt', '둥글고 탄탄한 엉덩이.'],
    ['꿀벅지', 'thick thighs', '탄탄한 허벅지.'],
    ['털보지', 'hairy', '털이 많은 것.'],
    ['겨털', '腋毛', '겨드랑이 털.'],
    ['거근', 'デカチン · big cock', '큰 남자. 대물.'],
    ['소추', '短小', '작은 남자.'],
    ['글래머', 'curvy', '굴곡 있는 몸매.'],
    ['흑갸루', '黒ギャル', '태닝한 갸루.'],
    ['혼혈', 'ハーフ', '혼혈 배우.'],
    ['냉미녀', 'クール美女', '차가운 인상의 미녀.'],
    ['숙녀', '熟女 · mature', '중년 여성 장르.'],
    ['미시', 'young wife', '젊은 유부녀.'],
    ['과부', '未亡人 · widow', '남편을 잃은 여성 설정.'],
    ['임산부', '妊婦 · pregnant', '임신한 여성 장르.'],
    ['모유', '母乳 · lactating', '젖이 나오는 장르.'],
  ]],
  ['🏫 학교 · 직업 설정', [
    ['여교사', '女教師 · teacher', '선생님 역할. 학교·교실·교무실 설정과 함께.'],
    ['교실', '教室 · classroom', '선생님이 나오는 교실 설정 (검색은 선생님 쪽으로).'],
    ['교무실', '職員室', '선생님들 방.'],
    ['가정방문', '家庭訪問', '선생님이 집으로 찾아가는 설정. 학부모와.'],
    ['여교수', '女教授', '대학 교수. 연구실 설정.'],
    ['여대생', '女子大生 · college', '대학생 장르. 캠퍼스·동아리·엠티.'],
    ['동아리', 'サークル', '대학 동아리 설정 (술자리·엠티).'],
    ['체육선생', '体育教師 · coach', '체육 선생님·코치.'],
    ['여상사', '女上司', '여자 상사.'],
    ['간호사', 'ナース · nurse', '간호사·병원 설정.'],
    ['여의사', '女医', '여의사 설정.'],
    ['승무원', 'CA · stewardess', '항공 승무원 설정.'],
    ['여경', '婦警 · police', '여경 설정.'],
    ['메이드', 'メイド · maid', '하녀·메이드 설정.'],
    ['가정부', '家政婦 · housekeeper', '가사도우미 설정.'],
    ['수리공', 'repairman', '집에 고치러 온 사람 설정. 배관공.'],
    ['배달원', 'delivery', '배달·택배 설정.'],
    ['트레이너', 'trainer', '헬스장 개인 트레이닝 설정.'],
    ['마사지사', 'masseuse', '마사지 설정. 오일·누루.'],
  ]],
  ['📍 장소 · 상황', [
    ['노천탕', '露天風呂', '야외 온천.'],
    ['혼욕', '混浴', '남녀가 같이 들어가는 탕.'],
    ['료칸', '旅館', '일본식 여관.'],
    ['찜질방', 'sauna', '찜질방·사우나.'],
    ['피팅룸', '試着室', '옷 갈아입는 곳.'],
    ['엘리베이터', 'elevator', '엘리베이터 안.'],
    ['카섹스', 'car sex', '차 안에서.'],
    ['지하철', '電車 · subway', '지하철·전철 안.'],
    ['공공장소', 'public', '사람 있는 곳에서 (합의된 노출 장르).'],
    ['노출', '露出 · exhibitionist', '보여주는 걸 즐기는 장르.'],
    ['들킬뻔', 'almost caught', '들킬 뻔한 아슬아슬함.'],
    ['회식', '飲み会', '직장 술자리.'],
    ['엠티', '合宿', '대학 엠티·합숙.'],
    ['출장', '出張', '출장지 호텔 설정. 상사와 같은 방 등.'],
    ['캠핑', 'camping', '캠핑·텐트.'],
  ]],
  ['👗 의상', [
    ['가터벨트', 'ガーター', '스타킹을 거는 끈.'],
    ['팬티스타킹', 'パンスト · pantyhose', '팬스. 검스는 검은 스타킹.'],
    ['니삭스', 'ニーハイ', '무릎 위 양말.'],
    ['바니걸', 'バニー', '토끼 의상.'],
    ['차이나드레스', 'チャイナドレス', '치파오.'],
    ['알몸앞치마', '裸エプロン', '앞치마만 입은 것.'],
    ['남친셔츠', '彼シャツ', '남자 셔츠만 걸친 것.'],
    ['마이크로비키니', 'マイクロビキニ', '아주 작은 비키니.'],
    ['코르셋', 'corset', '허리를 조이는 속옷.'],
    ['라텍스', 'ラバー · latex', '광택 고무 옷 (BDSM).'],
  ]],
  ['🔌 기구', [
    ['로터', 'ローター', '작은 진동 알.'],
    ['리모컨바이브', 'リモコンバイブ', '원격으로 켜는 진동기. 밖에서 몰래.'],
    ['우머나이저', '吸引 · suction', '빨아들이는 클리 기구.'],
    ['딜도', 'ディルド', '모형 기구.'],
    ['오나홀', 'オナホ', '남성용 기구.'],
    ['애널플러그', 'アナルプラグ', '항문에 끼우는 기구. 꼬리플러그도.'],
    ['애널비즈', 'アナルビーズ', '구슬이 이어진 항문 기구.'],
    ['스트랩온', 'ペニバン', '차는 딜도. 페깅에 써요.'],
    ['전기자극', '電気責め', '저주파 전기 자극.'],
  ]],
  ['🎥 형식', [
    ['1인칭', '主観 · POV', '보는 사람 시점으로 찍은 영상.'],
    ['브이알', 'VR', '가상현실용 360도 영상.'],
    ['컴필레이션', 'ベスト · compilation', '여러 장면을 모은 영상.'],
    ['캐스팅', 'casting', '면접·오디션 설정.'],
    ['데뷔', 'デビュー · debut', '배우의 첫 작품.'],
    ['아마추어', '素人 · amateur', '일반인·개인 제작.'],
    ['셀프캠', 'self shot', '혼자 찍은 영상.'],
    ['온리팬스', 'OnlyFans', '개인 크리에이터 유료 영상.'],
    ['비제이', 'BJ · camgirl', '개인 방송인. 라이브캠.'],
    ['세로영상', 'vertical', '폰 세로 화면 영상.'],
    ['풀영상', 'full video', '잘리지 않은 전체 영상.'],
    ['4시간', '4時間 · BEST', '일본 모음집(4~8시간 베스트).'],
    ['비하인드', 'behind the scenes', '촬영 뒷이야기.'],
    ['헨타이', 'hentai', '성인 애니.'],
    ['더티토크', '淫語 · dirty talk', '야한 말을 하는 것.'],
    ['자위지시', 'JOI', '자위를 이렇게 하라고 지시하는 장르.'],
    ['에이에스엠알', 'ASMR', '귀에 속삭이는 소리 장르.'],
  ]],
  ['🔥 하드 · BDSM (합의된 성인 장르)', [
    ['하드코어', 'ハード · hardcore', '강하고 거친 장르 전반.'],
    ['러프섹스', '激しい · rough sex', '거칠게 하는 것.'],
    ['본디지', 'bondage', '묶는 플레이.'],
    ['스팽킹', 'spanking', '엉덩이 때리기.'],
    ['초킹', '首絞め · choking', '목을 조르는 플레이 (합의된 브레스 플레이).'],
    ['피스팅', 'fisting', '손 전체를 넣는 것.'],
    ['거핑', 'gaping', '벌어진 구멍을 보여주는 것.'],
    ['이중삽입', '二穴 · DP', '두 군데 동시에. 에어타이트는 세 군데.'],
    ['글로리홀', '壁尻 · gloryhole', '벽 구멍 너머로 하는 것.'],
    ['골든샤워', 'golden shower', '소변 플레이.'],
    ['섹스머신', 'sex machine', '기계로 움직이는 기구.'],
    ['사정지옥', '射精地獄', '계속 사정시키는 남성 대상 BDSM.'],
    ['초하드', '超ハード · extreme', '하드코어보다 더 센 것.'],
    ['러프', 'rough', '거칠게. 머리채·뺨·세게 박기 같은 것.'],
    ['머리채', '髪掴み · hair pulling', '머리를 잡고 하는 것.'],
    ['뺨때리기', 'ビンタ · face slapping', '얼굴을 때리는 하드 플레이.'],
    ['침뱉기', '唾 · spitting', '침을 뱉는 하드 플레이.'],
    ['침범벅', 'よだれ · sloppy', '침이 범벅된 오럴.'],
    ['헛구역질', 'えずき · gagging', '깊은 오럴에서 컥컥대는 것.'],
    ['목구멍사정', 'throatpie', '목 깊이 사정.'],
    ['프리유즈', 'free use', '언제든 바로 써도 되는 걸로 미리 합의한 설정.'],
    ['노예계약', '奴隷契約', '주종을 계약서로 정하는 설정.'],
    ['성노예', '性奴隷 · sex slave', '주종 관계의 노예 역할.'],
    ['완전복종', '絶対服従', '주인에게 다 따르는 역할.'],
    ['여왕님', '女王様 · mistress', '지배하는 여성 역할.'],
    ['마조', 'マゾ · masochist', '아픔·굴욕을 즐기는 쪽.'],
    ['사디스트', 'ドS · sadist', '주는 쪽.'],
    ['결박', '拘束 · bondage', '움직이지 못하게 묶는 것.'],
    ['매달기', '吊り · suspension', '묶어서 매다는 것.'],
    ['재갈', '猿轡 · gag', '입에 물리는 도구.'],
    ['눈가리개', '目隠し · blindfold', '눈을 가리는 것.'],
    ['촛농', '蝋燭 · wax play', '촛농을 떨어뜨리는 것.'],
    ['젖집게', '乳首クリップ', '젖꼭지에 집게.'],
    ['정조대', '貞操帯 · chastity', '못 하게 채우는 잠금 도구.'],
    ['연속절정고문', '連続絶頂', '쉬지 않고 계속 절정시키는 것.'],
    ['애널갭', 'anal gape', '항문이 벌어진 것을 보여주는 것.'],
    ['항문확장', 'anal stretching', '항문을 점점 넓히는 것.'],
    ['관장', '浣腸 · enema', '관장 플레이.'],
    ['구토', 'puke', '깊은 오럴에서 토하는 하드 장르.'],
    ['최면', '催眠 · hypnosis', '최면에 걸린 설정의 판타지. 최면섹스·최면조교.'],
    ['세뇌', '洗脳 · brainwash', '머릿속을 바꾼다는 판타지 설정.'],
    ['마인드컨트롤', 'mind control', '조종당하는 판타지 설정.'],
    ['촉수', '触手 · tentacle', '촉수 판타지 (주로 애니).'],
  ]],
];
function renderGloss() {
  const q = ($('glossQ').value || '').trim().toLowerCase();
  const out = [];
  for (const [cat, items] of GLOSSARY) {
    const hit = items.filter(([t, f, d]) => !q || (t + ' ' + f + ' ' + d).toLowerCase().includes(q));
    if (!hit.length) continue;
    out.push(Object.assign(document.createElement('div'), { className: 'gloss-cat', textContent: cat }));
    for (const [t, f, d] of hit) {
      const row = Object.assign(document.createElement('div'), { className: 'gloss-item' });
      row.append(Object.assign(document.createElement('b'), { textContent: t }));
      if (f) row.append(Object.assign(document.createElement('span'), { className: 'fx', textContent: f }));
      if (DICT[t]) {
        const add = Object.assign(document.createElement('button'), { type: 'button', className: 'add', textContent: '＋', title: `'${t}' 검색어에 넣기` });
        add.addEventListener('click', () => { toggleWord(t); window.scrollTo({ top: 0, behavior: 'smooth' }); });
        row.append(add);
      }
      row.append(Object.assign(document.createElement('span'), { className: 'd', textContent: d }));
      out.push(row);
    }
  }
  if (q) {   // v27.1: 해설이 없는 사전 단어도 찾아 줌 (같은 뜻 말 해설 · 외국어 뜻)
    const shown = new Set(GLOSSARY.flatMap(([, l]) => l.map(x => x[0]))), fd = fullDict(), more = [];
    for (const w of Object.keys(BASE_DICT)) {
      if (shown.has(w) || !fd[w]) continue;
      const en = asArr(fd[w]);
      if (!(w.toLowerCase().includes(q) || en.some(e => String(e).toLowerCase().includes(q)) || (JA_DICT[w] || '').includes(q))) continue;
      more.push(w); if (more.length >= 60) break;
    }
    if (more.length) {
      out.push(Object.assign(document.createElement('div'), { className: 'gloss-cat', textContent: '📖 사전 단어 (외국어 뜻)' }));
      for (const w of more) {
        const [d, via] = wordGloss(w);
        const row = Object.assign(document.createElement('div'), { className: 'gloss-item' });
        row.append(Object.assign(document.createElement('b'), { textContent: w }));
        row.append(Object.assign(document.createElement('span'), { className: 'fx', textContent: [asArr(fd[w]).slice(0, 3).join(', '), JA_DICT[w]].filter(Boolean).join(' · ') }));
        const add = Object.assign(document.createElement('button'), { type: 'button', className: 'add', textContent: '＋', title: `'${w}' 검색어에 넣기` });
        add.addEventListener('click', () => { toggleWord(w); window.scrollTo({ top: 0, behavior: 'smooth' }); });
        row.append(add);
        if (d) row.append(Object.assign(document.createElement('span'), { className: 'd', textContent: d + (via ? ` (‘${via}’ 항목)` : '') }));
        out.push(row);
      }
    }
  }
  if (!out.length) out.push(Object.assign(document.createElement('p'), { className: 'hint', textContent: '찾는 용어가 없어요.' }));
  $('glossList').replaceChildren(...out);
}
$('glossBox').addEventListener('toggle', () => { if ($('glossBox').open && !$('glossList').childElementCount) renderGloss(); });
$('glossQ').addEventListener('input', renderGloss);


// v27.1: ❓ 단어 뜻 — 단어 패널에서 바로 뜻 보기 (해설집 237개 + 같은 뜻 말·같은 영어 말의 해설 + 외국어 뜻)
const GLOSS_MAP = new Map(), GLOSS_EN = new Map();
for (const [cat, items] of GLOSSARY) for (const [t, f, d] of items) {
  GLOSS_MAP.set(t, [f, d, cat]);
  for (const x of String(f || '').split('·')) { const e = x.trim().toLowerCase(); if (/^[a-z][a-z0-9 '\-]+$/.test(e) && !GLOSS_EN.has(e)) GLOSS_EN.set(e, t); }
}
function wordGloss(w) {   // [해설, 어디서 가져왔나(같은 말 이름) 또는 '']
  if (GLOSS_MAP.has(w)) return [GLOSS_MAP.get(w)[1], ''];
  for (const o of synOf(w) || []) if (GLOSS_MAP.has(o)) return [GLOSS_MAP.get(o)[1], o];
  for (const e of asArr(fullDict()[w] || [])) { const t = GLOSS_EN.get(String(e).toLowerCase()); if (t && t !== w) return [GLOSS_MAP.get(t)[1], t]; }
  return ['', ''];
}
let meanMode = false, _wiWord = '';
function showWordInfo(w) {
  _wiWord = w;
  const box = $('wordInfo'), [d, via] = wordGloss(w), en = asArr(fullDict()[w] || []).slice(0, 4);
  const row = (k, v) => { const p = Object.assign(document.createElement('div'), { className: 'wi-row' }); p.append(Object.assign(document.createElement('span'), { className: 'k', textContent: k }), v); return p; };
  const out = [Object.assign(document.createElement('b'), { className: 'wi-w', textContent: w })];
  out.push(Object.assign(document.createElement('p'), { className: 'wi-d' + (d ? '' : ' none'),
    textContent: d ? d + (via ? ` (‘${via}’ 항목)` : '') : '아직 한국어 해설은 없어요. 아래 외국어 뜻을 참고하세요.' }));
  if (en.length) out.push(row('영어', en.join(' · ')));
  if (JA_DICT[w]) out.push(row('일본어', JA_DICT[w]));
  if (ZH_DICT[w]) out.push(row('중국어', ZH_DICT[w]));
  const syn = (synOf(w) || []).filter(o => o !== w);
  if (syn.length) out.push(row('같은 말', syn.slice(0, 8).join(', ')));
  const on = kwTokens().includes(w);
  const bar = Object.assign(document.createElement('div'), { className: 'wi-bar' });
  const add = Object.assign(document.createElement('button'), { type: 'button', className: 'wi-add', textContent: on ? '− 검색어에서 빼기' : '＋ 검색어에 넣기' });
  add.addEventListener('click', () => { toggleWord(w); hideWordInfo(); });
  const more = Object.assign(document.createElement('button'), { type: 'button', textContent: '📚 사전에서 보기' });
  more.addEventListener('click', () => openGloss(via || w));
  const x = Object.assign(document.createElement('button'), { type: 'button', textContent: '닫기' });
  x.addEventListener('click', hideWordInfo);
  bar.append(add, more, x); out.push(bar);
  box.replaceChildren(...out); box.hidden = false;
}
function hideWordInfo() { $('wordInfo').hidden = true; _wiWord = ''; }
function openGloss(q = '') {   // 📚 용어 백과사전 열고 그 말로 찾기
  hideWordInfo(); if (typeof closeSheet === 'function') closeSheet(false);
  const b = $('glossBox'); b.open = true; $('glossQ').value = q; renderGloss();
  setTimeout(() => b.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
}
const wordOf = b => b && b.classList.contains('word') && !b.matches('.more-btn,.basic-toggle,.syn-toggle,.combo') ? (b.firstChild && b.firstChild.nodeType === 3 ? b.firstChild.textContent.trim() : '') : '';
$('meanBtn').addEventListener('click', () => {
  meanMode = !meanMode; $('meanBtn').classList.toggle('on', meanMode); $('wordPanel').classList.toggle('mean-mode', meanMode);
  if (!meanMode) hideWordInfo();
  $('catHint').textContent = meanMode ? '❓ 뜻 보기 중 · 단어를 누르면 뜻이 나와요 (다시 ❓ 누르면 고르기로).' : '';
});
$('catWords').addEventListener('click', e => {   // 뜻 보기 중엔 단어를 눌러도 넣지 않고 뜻만
  if (!meanMode || e.target.closest('.syn-n')) return;
  const w = wordOf(e.target.closest('button')); if (!w) return;
  e.stopPropagation(); e.preventDefault(); showWordInfo(w);
}, true);
{ // 꾹 누르기(0.5초) = 뜻 보기 (언제든)
  let tm = 0, skip = false;
  $('catWords').addEventListener('pointerdown', e => { const w = wordOf(e.target.closest('button')); if (!w) return; tm = setTimeout(() => { skip = true; showWordInfo(w); }, 500); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) $('catWords').addEventListener(ev, () => clearTimeout(tm), true);
  $('catWords').addEventListener('scroll', () => clearTimeout(tm), true);
  $('wordPanel').addEventListener('scroll', () => clearTimeout(tm));
  $('catWords').addEventListener('click', e => { if (skip) { skip = false; e.stopPropagation(); e.preventDefault(); } }, true);
  $('catWords').addEventListener('contextmenu', e => { if (e.target.closest('button.word')) e.preventDefault(); });
}
$('glossOpenBtn').addEventListener('click', () => openGloss(''));
for (const id of ['sheetDone', 'sheetDim']) $(id).addEventListener('click', hideWordInfo);
