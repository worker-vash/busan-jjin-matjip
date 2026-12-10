// 부산 숨은 찐맛집 초안 데이터 (샘플 데모 DB)
// 실제 서비스 전환 시 Supabase / Firebase / Google Sheets API 또는 크롤링 파이프라인과 연동할 수 있는 스키마입니다.

const BUSAN_DISTRICTS = {
  "전체": {
    center: [35.1595, 129.0756],
    zoom: 12,
    dongs: []
  },
  "중구": {
    center: [35.1028, 129.0323],
    zoom: 14,
    dongs: {
      "남포동": [35.0979, 129.0294],
      "보수동": [35.1038, 129.0268],
      "부평동": [35.1018, 129.0258],
      "중앙동": [35.1045, 129.0365]
    }
  },
  "영도구": {
    center: [35.0912, 129.0679],
    zoom: 14,
    dongs: {
      "남항동": [35.0885, 129.0412],
      "봉래동": [35.0942, 129.0468],
      "신선동": [35.0846, 129.0465],
      "영선동": [35.0820, 129.0402]
    }
  },
  "부산진구": {
    center: [35.1577, 129.0591],
    zoom: 14,
    dongs: {
      "전포동": [35.1552, 129.0645],
      "부전동": [35.1588, 129.0596],
      "양정동": [35.1715, 129.0710],
      "가야동": [35.1545, 129.0345]
    }
  },
  "동구": {
    center: [35.1293, 129.0454],
    zoom: 14,
    dongs: {
      "초량동": [35.1182, 129.0408],
      "수정동": [35.1280, 129.0445],
      "범일동": [35.1415, 129.0588]
    }
  },
  "동래구": {
    center: [35.2048, 129.0837],
    zoom: 14,
    dongs: {
      "온천동": [35.2145, 129.0772],
      "수안동": [35.2022, 129.0842],
      "명륜동": [35.2095, 129.0815],
      "안락동": [35.1972, 129.1045]
    }
  },
  "수영구": {
    center: [35.1556, 129.1135],
    zoom: 14,
    dongs: {
      "광안동": [35.1582, 129.1132],
      "남천동": [35.1418, 129.1088],
      "망미동": [35.1718, 129.1085],
      "수영동": [35.1665, 129.1152]
    }
  },
  "해운대구": {
    center: [35.1731, 129.1585],
    zoom: 13,
    dongs: {
      "우동": [35.1642, 129.1465],
      "중동": [35.1658, 129.1682],
      "반여동": [35.2035, 129.1245],
      "재송동": [35.1885, 129.1268]
    }
  },
  "남구": {
    center: [35.1365, 129.0843],
    zoom: 14,
    dongs: {
      "대연동": [35.1368, 129.0932],
      "용호동": [35.1185, 129.1112],
      "문현동": [35.1445, 129.0695]
    }
  },
  "사하구": {
    center: [35.1045, 128.9748],
    zoom: 13,
    dongs: {
      "괴정동": [35.0998, 128.9922],
      "하단동": [35.1065, 128.9662],
      "다대동": [35.0545, 128.9685]
    }
  },
  "금정구": {
    center: [35.2428, 129.0924],
    zoom: 14,
    dongs: {
      "장전동": [35.2335, 129.0885],
      "부곡동": [35.2255, 129.0915],
      "구서동": [35.2485, 129.0902]
    }
  }
};

const CATEGORIES = [
  "전체",
  "국밥·면",
  "해산물·회",
  "노포·한식",
  "고기·구이",
  "중식·일식",
  "분식·기타"
];

// 숨은 찐맛집 점수 계산 (희소성 + 최근 긍정률/구글 평점 + 3중 발굴/조용함 종합, 변별력 보정)
function calculateHiddenScore(item) {
  const nCnt = Math.max(0, Number(item.naverReviewCount || 0));
  const pos = Math.max(70, Math.min(98, Number(item.recentPositiveRate || 85)));
  const gRat = Number(item.googleRating || 0);
  const gCnt = Number(item.googleReviewCount || 0);
  const m6m = Number(item.recentReviewCount6m || 0);
  const hasYt = Boolean(item.youtubeVideoUrl || item.youtubeChannel || item.sourceType === "combo");

  // 1) 희소성 점수 (최대 40점): 연속 곡선으로 동점 최소화
  let rarityScore = 40;
  if (nCnt <= 20) {
    rarityScore = 40 - (nCnt / 20) * 3; // 37~40
  } else if (nCnt <= 100) {
    rarityScore = 37 - ((nCnt - 20) / 80) * 11; // 26~37
  } else if (nCnt <= 250) {
    rarityScore = 26 - ((nCnt - 100) / 150) * 13; // 13~26
  } else {
    rarityScore = Math.max(5, 13 - ((nCnt - 250) / 150) * 8);
  }

  // 2) 품질·긍정률 점수 (최대 40점): 긍정률 + 구글 실제 평점 가중 (지점별 수치 없음/리뷰 1~2개는 보수 반영)
  const sentimentPart = item.positiveRateUnavailable
    ? 12
    : Math.max(0, Math.min(30, ((pos - 72) / 26) * 30));
  const googlePart = gRat >= 4.1 && gCnt >= 3
    ? 4 + ((Math.min(gRat, 5.0) - 4.1) / 0.9) * 6 // 4~10점
    : gRat >= 4.1 && gCnt >= 1
      ? 3 + ((Math.min(gRat, 5.0) - 4.1) / 0.9) * 2 // 리뷰 1~2개: 3~5점 보수 반영
      : 3; // 구글 미등록 로컬 노포 기본 3점

  // 3) 발굴·조용함 보너스 (최대 18점): 유튜브 3중 발굴 + 최근 6개월 조용함
  let bonus = 0;
  if (hasYt) {
    const ytViews = Number(item.youtubeViews || 0);
    if (ytViews > 0 && ytViews <= 30000) bonus += 12;
    else if (ytViews <= 120000) bonus += 10;
    else bonus += 8;
  } else if (gRat >= 4.4 && gCnt >= 5) {
    bonus += 6;
  } else {
    bonus += 3;
  }
  // 최근 6개월 조용함 가산점 (0~6점)
  bonus += Math.max(0, 6 - Math.floor(m6m / 2));

  return Math.max(40, Math.min(98, Math.round(rarityScore + sentimentPart + googlePart + bonus)));
}

const SAMPLE_RESTAURANTS = [
  {
    id: "bs-01",
    name: "보수골목 손칼국수 (샘플)",
    gu: "중구",
    dong: "보수동",
    address: "부산 중구 보수동1가 책방골목 안쪽",
    lat: 35.1035,
    lng: 129.0262,
    category: "국밥·면",
    signatureMenu: "멸치손칼국수 · 수제비",
    priceRange: "7,000원 ~ 8,000원",
    openHours: "11:00 ~ 19:30 (일요일 휴무)",
    naverReviewCount: 38,
    naverRating: 4.82,
    recentPositiveRate: 97,
    recentReviewCount30d: 6,
    youtubeChannel: "부산골목아재",
    youtubeVideoTitle: "보수동 토박이만 가는 간판 없는 30년 손칼국수",
    youtubeViews: 11400,
    youtubeDate: "2026-10-18",
    curatorNote: "관광객은 1도 없고 보수동 상인분들만 점심에 줄 서는 집. 멸치육수가 비린내 없이 묵직함.",
    recentReviews: [
      { date: "2026-11-29", text: "면발이 기계면이랑 차원이 달라요. 겉절이 김치가 진짜 예술입니다.", tag: "재방문" },
      { date: "2026-11-14", text: "리뷰 적어서 반신반의했는데 국물 한 숟가락 먹고 바로 단골 예약했습니다.", tag: "현지인추천" }
    ],
    isSample: true
  },
  {
    id: "bs-02",
    name: "봉래 선어횟집 (샘플)",
    gu: "영도구",
    dong: "봉래동",
    address: "부산 영도구 봉래동2가 수리조선소 인근",
    lat: 35.0948,
    lng: 129.0474,
    category: "해산물·회",
    signatureMenu: "제철 숙성 선어회 모둠 · 매운탕",
    priceRange: "소 35,000원 / 중 50,000원",
    openHours: "16:30 ~ 22:30 (월요일 휴무)",
    naverReviewCount: 24,
    naverRating: 4.91,
    recentPositiveRate: 98,
    recentReviewCount30d: 5,
    youtubeChannel: "영도술꾼TV",
    youtubeVideoTitle: "영도 조선소 형님들이 퇴근하고 몰래 가는 숙성 선어집",
    youtubeViews: 8200,
    youtubeDate: "2026-11-02",
    curatorNote: "SNS에 거의 안 올라온 영도 찐 노포. 두툼하게 썬 삼치·방어 숙성도가 미쳤음.",
    recentReviews: [
      { date: "2026-12-01", text: "사장님이 그날 새벽 경매받은 생선만 쓰셔서 신선도가 남다릅니다. 매운탕 필수!", tag: "신선함" },
      { date: "2026-11-20", text: "유명해지면 웨이팅 생길까봐 리뷰 쓰기 아까운 집...", tag: "숨은맛집" }
    ],
    isSample: true
  },
  {
    id: "bs-03",
    name: "전포 뒷골목 스지전골 (샘플)",
    gu: "부산진구",
    dong: "전포동",
    address: "부산 부산진구 전포동 공구거리 끝자락",
    lat: 35.1541,
    lng: 129.0668,
    category: "노포·한식",
    signatureMenu: "한우 스지전골 · 도가니 수육",
    priceRange: "전골 32,000원",
    openHours: "17:00 ~ 23:00 (일요일 휴무)",
    naverReviewCount: 67,
    naverRating: 4.76,
    recentPositiveRate: 95,
    recentReviewCount30d: 9,
    youtubeChannel: "국물헌터김씨",
    youtubeVideoTitle: "전포카페거리 말고 공구거리 끝! 스지전골 찐맛집",
    youtubeViews: 23500,
    youtubeDate: "2026-09-25",
    curatorNote: "전포 핫플 상권에서 딱 두 블록 벗어난 곳. 인스타 감성은 없지만 국물 깊이가 압도적.",
    recentReviews: [
      { date: "2026-11-27", text: "스지가 입에서 녹아요. 잡내 전혀 없고 소주가 술술 들어가는 맛.", tag: "안주최고" },
      { date: "2026-11-11", text: "최근에 반찬 구성이 더 좋아졌네요. 깍두기랑 먹으면 끝장납니다.", tag: "최근호평" }
    ],
    isSample: true
  },
  {
    id: "bs-04",
    name: "초량 이바구 돼지국밥 (샘플)",
    gu: "동구",
    dong: "초량동",
    address: "부산 동구 초량동 산복도로 초입",
    lat: 35.1194,
    lng: 129.0389,
    category: "국밥·면",
    signatureMenu: "섞어국밥 · 항정수육백반",
    priceRange: "9,500원 ~ 13,000원",
    openHours: "08:30 ~ 20:00",
    naverReviewCount: 52,
    naverRating: 4.85,
    recentPositiveRate: 96,
    recentReviewCount30d: 7,
    youtubeChannel: "국밥로드부산",
    youtubeVideoTitle: "부산역 앞 유명 국밥집 웨이팅할 시간에 여기 올라가세요",
    youtubeViews: 18900,
    youtubeDate: "2026-10-30",
    curatorNote: "부산역 유명 국밥집들 웨이팅을 피해 걸어 올라갈 만한 가치가 충분. 맑으면서도 진한 육수.",
    recentReviews: [
      { date: "2026-12-03", text: "다대기 안 풀고 먹어도 깔끔하고 깊은 맛! 항정수육이 야들야들해요.", tag: "깔끔한국물" },
      { date: "2026-11-19", text: "관광객 없이 조용해서 좋았고, 어르신들이 많이 드시는 진짜 동네 맛집.", tag: "동네맛집" }
    ],
    isSample: true
  },
  {
    id: "bs-05",
    name: "온천장 골목 볶음짬뽕 (샘플)",
    gu: "동래구",
    dong: "온천동",
    address: "부산 동래구 온천동 시장 골목 2층",
    lat: 35.2152,
    lng: 129.0785,
    category: "중식·일식",
    signatureMenu: "불향 볶음짬뽕 · 옛날 탕수육",
    priceRange: "8,500원 ~ 18,000원",
    openHours: "11:30 ~ 20:30 (브레이크 15:00~17:00)",
    naverReviewCount: 84,
    naverRating: 4.74,
    recentPositiveRate: 93,
    recentReviewCount30d: 11,
    youtubeChannel: "동래미식일기",
    youtubeVideoTitle: "배달 안 하는 온천장 2층 중국집, 웍질 소리부터 다름",
    youtubeViews: 31200,
    youtubeDate: "2026-10-05",
    curatorNote: "배달 앱 입점 안 하고 홀 장사만 하는 곳. 주문 즉시 볶아내는 불향 짬뽕이 시그니처.",
    recentReviews: [
      { date: "2026-11-30", text: "요즘 자극적인 캡사이신 맛이 아니라 진짜 웍 불향이에요. 탕수육도 바삭!", tag: "불향가득" },
      { date: "2026-11-16", text: "주차는 불편하지만 일부러 찾아올 만합니다. 최근 먹은 중식 중 1등.", tag: "재방문의사" }
    ],
    isSample: true
  },
  {
    id: "bs-06",
    name: "망미동 작은 아구수육 (샘플)",
    gu: "수영구",
    dong: "망미동",
    address: "부산 수영구 망미동 주택가 코너",
    lat: 35.1724,
    lng: 129.1072,
    category: "해산물·회",
    signatureMenu: "생아구 수육 · 아구탕",
    priceRange: "소 38,000원 / 중 48,000원",
    openHours: "12:00 ~ 21:30 (화요일 휴무)",
    naverReviewCount: 41,
    naverRating: 4.88,
    recentPositiveRate: 96,
    recentReviewCount30d: 4,
    youtubeChannel: "부산바다식객",
    youtubeVideoTitle: "광안리 말고 망미동! 생물 아구 애(간) 녹아내리는 집",
    youtubeViews: 14600,
    youtubeDate: "2026-11-10",
    curatorNote: "냉동 아구가 아닌 생물 아구만 취급. 아구 간(애)과 위장의 식감이 완벽하게 살아있음.",
    recentReviews: [
      { date: "2026-12-02", text: "아구 애가 크림처럼 고소해요. 비린 맛 1도 없고 국물이 시원합니다.", tag: "생물아구" },
      { date: "2026-11-22", text: "테이블 5개뿐이라 전화 예약 추천. 아는 사람만 오는 진짜 보물 같은 곳.", tag: "예약추천" }
    ],
    isSample: true
  },
  {
    id: "bs-07",
    name: "남천동 골목 숯불뒷고기 (샘플)",
    gu: "수영구",
    dong: "남천동",
    address: "부산 수영구 남천동 해변시장 뒤편",
    lat: 35.1425,
    lng: 129.1098,
    category: "고기·구이",
    signatureMenu: "특수부위 뒷고기 모둠 · 된장라면",
    priceRange: "100g 6,500원",
    openHours: "17:00 ~ 23:30",
    naverReviewCount: 95,
    naverRating: 4.79,
    recentPositiveRate: 94,
    recentReviewCount30d: 12,
    youtubeChannel: "고기굽는부산남자",
    youtubeVideoTitle: "남천동 유명한 빵집 옆에 숨어있는 미친 가성비 뒷고기",
    youtubeViews: 42000,
    youtubeDate: "2026-09-12",
    curatorNote: "비싼 해운대/광안리 고깃집 대신 현지인들이 모이는 노포. 김치 구워 먹으면 끝남.",
    recentReviews: [
      { date: "2026-11-28", text: "고기 질이 요즘 대기업 프랜차이즈보다 훨씬 좋아요. 사장님 멜젓이 킥!", tag: "가성비최고" },
      { date: "2026-11-15", text: "연기 좀 나지만 그게 매력. 마지막에 된장술밥 꼭 드세요.", tag: "로컬분위기" }
    ],
    isSample: true
  },
  {
    id: "bs-08",
    name: "대연동 주택가 멸치국수 (샘플)",
    gu: "남구",
    dong: "대연동",
    address: "부산 남구 대연동 못골시장 옆 골목",
    lat: 35.1358,
    lng: 129.0921,
    category: "국밥·면",
    signatureMenu: "진멸치물국수 · 땡초김밥",
    priceRange: "6,000원 ~ 7,500원",
    openHours: "10:30 ~ 18:30 (일요일 휴무)",
    naverReviewCount: 29,
    naverRating: 4.86,
    recentPositiveRate: 97,
    recentReviewCount30d: 5,
    youtubeChannel: "남구로컬탐방",
    youtubeVideoTitle: "리뷰 30개도 안 되는데 점심마다 동네 어르신 꽉 차는 국수집",
    youtubeViews: 6900,
    youtubeDate: "2026-11-15",
    curatorNote: "할머니 혼자 운영하시는 작은 가게. 멸치 똥을 다 손질해서 쓴맛 없이 깔끔한 감칠맛.",
    recentReviews: [
      { date: "2026-12-04", text: "국물 한 모금 마시자마자 감탄했어요. 땡초김밥이랑 조합이 완벽합니다.", tag: "숨은고수" },
      { date: "2026-11-25", text: "가격도 착하고 양도 푸짐해요. 최근에 찾은 대연동 최고의 발견!", tag: "가성비" }
    ],
    isSample: true
  },
  {
    id: "bs-09",
    name: "재송동 야장 꼼장어 (샘플)",
    gu: "해운대구",
    dong: "재송동",
    address: "부산 해운대구 재송동 시장 입구 골목",
    lat: 35.1892,
    lng: 129.1274,
    category: "고기·구이",
    signatureMenu: "연탄 소금구이 꼼장어 · 양념꼼장어",
    priceRange: "중 38,000원 / 대 48,000원",
    openHours: "17:00 ~ 23:00 (격주 일요일 휴무)",
    naverReviewCount: 58,
    naverRating: 4.81,
    recentPositiveRate: 95,
    recentReviewCount30d: 8,
    youtubeChannel: "해운대토박이",
    youtubeVideoTitle: "해운대 해변 꼼장어 말고 진짜 현지인이 가는 재송동 연탄구이",
    youtubeViews: 27400,
    youtubeDate: "2026-10-12",
    curatorNote: "해운대 바닷가 관광지 가격의 70% 수준인데 양과 신선도는 두 배. 소금구이 강추.",
    recentReviews: [
      { date: "2026-11-26", text: "산 꼼장어 바로 손질해 주셔서 식감이 탱글탱글합니다. 볶음밥 필수!", tag: "연탄향" },
      { date: "2026-11-08", text: "관광객 바가지 전혀 없고 사장님이 직접 구워주셔서 너무 편했어요.", tag: "친절함" }
    ],
    isSample: true
  },
  {
    id: "bs-10",
    name: "괴정 골목 생선구이 정식 (샘플)",
    gu: "사하구",
    dong: "괴정동",
    address: "부산 사하구 괴정동 시장 안쪽 골목",
    lat: 35.1004,
    lng: 128.9935,
    category: "노포·한식",
    signatureMenu: "모둠 연탄생선구이 백반 · 시락국",
    priceRange: "11,000원",
    openHours: "11:00 ~ 20:00",
    naverReviewCount: 46,
    naverRating: 4.83,
    recentPositiveRate: 94,
    recentReviewCount30d: 6,
    youtubeChannel: "서부산맛지도",
    youtubeVideoTitle: "사하구에서 만천원에 연탄 생선구이 4종에 반찬 9첩 나오는 집",
    youtubeViews: 19300,
    youtubeDate: "2026-10-22",
    curatorNote: "고등어·열기·가자미·갈치를 연탄불에 겉바속촉으로 구워냄. 밑반찬 하나하나가 집밥 퀄리티.",
    recentReviews: [
      { date: "2026-12-01", text: "비린내 하나도 없이 껍질이 바삭해요. 같이 나오는 시락국이 진짜 구수합니다.", tag: "집밥느낌" },
      { date: "2026-11-18", text: "요즘 물가에 이 구성 실화인가요... 부모님 모시고 또 오고 싶어요.", tag: "푸짐함" }
    ],
    isSample: true
  },
  {
    id: "bs-11",
    name: "장전동 작은 사누키우동 (샘플)",
    gu: "금정구",
    dong: "장전동",
    address: "부산 금정구 장전동 부산대 후문 골목",
    lat: 35.2342,
    lng: 129.0872,
    category: "중식·일식",
    signatureMenu: "붓카케 우동 · 반숙계란 튀김",
    priceRange: "9,000원 ~ 11,500원",
    openHours: "11:30 ~ 19:30 (재료 소진 시 마감)",
    naverReviewCount: 73,
    naverRating: 4.87,
    recentPositiveRate: 96,
    recentReviewCount30d: 10,
    youtubeChannel: "면치기연구소",
    youtubeVideoTitle: "일본에서 배워온 자가제면, 부산대 후문에 숨은 우동 고수",
    youtubeViews: 21800,
    youtubeDate: "2026-10-28",
    curatorNote: "화려한 마케팅 없이 매일 아침 직접 반죽하고 족타하는 1인 셰프 우동집. 냉우동 탄력이 압도적.",
    recentReviews: [
      { date: "2026-12-03", text: "면이 쫀득하면서도 매끄럽게 넘어가요. 닭튀김도 육즙이 팡 터집니다.", tag: "자가제면" },
      { date: "2026-11-21", text: "리뷰 많이 없을 때 빨리 가봐야 하는 집. 조용하고 깔끔해서 혼밥도 좋아요.", tag: "혼밥추천" }
    ],
    isSample: true
  },
  {
    id: "bs-12",
    name: "남항동 새벽 복국 (샘플)",
    gu: "영도구",
    dong: "남항동",
    address: "부산 영도구 남항동 방파제 인근",
    lat: 35.0879,
    lng: 129.0405,
    category: "해산물·회",
    signatureMenu: "까치복 지리 · 복껍질 무침",
    priceRange: "15,000원 ~ 18,000원",
    openHours: "07:00 ~ 16:00 (수요일 휴무)",
    naverReviewCount: 33,
    naverRating: 4.89,
    recentPositiveRate: 98,
    recentReviewCount30d: 4,
    youtubeChannel: "부산해장일기",
    youtubeVideoTitle: "해운대 유명한 복국집 가지 마세요, 영도 뱃사람들 해장하는 곳",
    youtubeViews: 13200,
    youtubeDate: "2026-11-05",
    curatorNote: "아침 7시 오픈, 오후 4시 마감. 식초 한 방울 떨어뜨려 먹으면 전날 숙취가 5분 만에 사라짐.",
    recentReviews: [
      { date: "2026-11-30", text: "콩나물이 아삭하고 국물이 정말 맑고 개운해요. 복어 살도 엄청 실합니다.", tag: "해장최고" },
      { date: "2026-11-12", text: "유명 복국집보다 훨씬 덜 짜고 재료 본연의 맛이 살아있어요.", tag: "로컬맛집" }
    ],
    isSample: true
  },
  {
    id: "bs-13",
    name: "양정 골목 부추밀면 (샘플)",
    gu: "부산진구",
    dong: "양정동",
    address: "부산 부산진구 양정동 주택가 안쪽",
    lat: 35.1721,
    lng: 129.0702,
    category: "국밥·면",
    signatureMenu: "한방 육수 물밀면 · 비빔밀면 · 손만두",
    priceRange: "7,500원 ~ 8,500원",
    openHours: "11:00 ~ 20:00",
    naverReviewCount: 61,
    naverRating: 4.78,
    recentPositiveRate: 93,
    recentReviewCount30d: 7,
    youtubeChannel: "부산면로드",
    youtubeVideoTitle: "3대 밀면집 줄 서지 말고 양정동 여기 가보세요 (한방육수 찐)",
    youtubeViews: 29100,
    youtubeDate: "2026-09-18",
    curatorNote: "너무 달기만 한 요즘 밀면과 달리 은은한 한약재 향과 깔끔한 산미가 조화로움.",
    recentReviews: [
      { date: "2026-11-24", text: "겨울인데도 온육수가 너무 맛있어서 밀면 먹으러 왔어요. 만두도 직접 빚으심!", tag: "온육수맛집" },
      { date: "2026-11-09", text: "비빔 양념이 과하게 달지 않고 감칠맛이 딱 좋습니다.", tag: "깔끔함" }
    ],
    isSample: true
  },
  {
    id: "bs-14",
    name: "부평동 2층 노포 빈대떡 (샘플)",
    gu: "중구",
    dong: "부평동",
    address: "부산 중구 부평동 깡통시장 옆 골목",
    lat: 35.1012,
    lng: 129.0251,
    category: "분식·기타",
    signatureMenu: "녹두빈대떡 · 파전 · 동동주",
    priceRange: "12,000원 ~ 16,000원",
    openHours: "16:00 ~ 23:00",
    naverReviewCount: 49,
    naverRating: 4.80,
    recentPositiveRate: 95,
    recentReviewCount30d: 8,
    youtubeChannel: "남포동밤산책",
    youtubeVideoTitle: "깡통시장 관광객 거리 바로 옆, 현지인만 올라가는 2층 전집",
    youtubeViews: 16800,
    youtubeDate: "2026-10-15",
    curatorNote: "직접 맷돌에 간 녹두로 바삭하게 부쳐내는 빈대떡. 비 오는 날 창가 자리가 명당.",
    recentReviews: [
      { date: "2026-12-02", text: "기름지지 않고 겉이 과자처럼 바삭해요. 간장 양파절임이랑 찰떡!", tag: "바삭함" },
      { date: "2026-11-17", text: "시장 메인 거리보다 훨씬 조용하고 맛은 훨씬 깊습니다.", tag: "숨은노포" }
    ],
    isSample: true
  },
  {
    id: "bs-15",
    name: "수안동 연탄 돼지갈비 (샘플)",
    gu: "동래구",
    dong: "수안동",
    address: "부산 동래구 수안동 동래시장 뒤편",
    lat: 35.2028,
    lng: 129.0851,
    category: "고기·구이",
    signatureMenu: "수제 양념 돼지갈비 · 물냉면",
    priceRange: "1인분 13,000원",
    openHours: "16:30 ~ 22:30 (월요일 휴무)",
    naverReviewCount: 112,
    naverRating: 4.77,
    recentPositiveRate: 92,
    recentReviewCount30d: 14,
    youtubeChannel: "동래구민채널",
    youtubeVideoTitle: "동래시장 뒤 25년째 단골만 가는 수제 양념갈비",
    youtubeViews: 36500,
    youtubeDate: "2026-09-29",
    curatorNote: "과일로만 단맛을 내어 먹고 나서도 갈증이 안 나는 진짜 양념 돼지갈비.",
    recentReviews: [
      { date: "2026-11-29", text: "고기가 진짜 부드럽고 양념이 자극적이지 않아서 아이들도 잘 먹어요.", tag: "가족외식" },
      { date: "2026-11-14", text: "요즘 110개대 리뷰 치고 퀄리티가 너무 좋아서 자주 갑니다.", tag: "단골집" }
    ],
    isSample: true
  },
  {
    id: "bs-16",
    name: "용호동 골목 물회·회덮밥 (샘플)",
    gu: "남구",
    dong: "용호동",
    address: "부산 남구 용호동 골목시장 인근",
    lat: 35.1191,
    lng: 129.1104,
    category: "해산물·회",
    signatureMenu: "자연산 잡어 물회 · 회덮밥",
    priceRange: "13,000원 ~ 16,000원",
    openHours: "11:30 ~ 20:30",
    naverReviewCount: 37,
    naverRating: 4.84,
    recentPositiveRate: 96,
    recentReviewCount30d: 5,
    youtubeChannel: "부산로컬식당",
    youtubeVideoTitle: "이기대 산책 후 절대 관광객 식당 가지 말고 여기로 오세요",
    youtubeViews: 12100,
    youtubeDate: "2026-11-01",
    curatorNote: "고추장 양념에 사이다 붓는 흔한 물회가 아니라, 직접 담근 배·매실 초장으로 비벼 먹는 부산식 원조 물회.",
    recentReviews: [
      { date: "2026-11-27", text: "회 양이 밥보다 많아요! 비벼 먹다가 육수 조금 부어 먹으면 기가 막힙니다.", tag: "회듬뿍" },
      { date: "2026-11-10", text: "숨어있는 위치인데도 점심에 동네 분들 꽤 오시네요. 찐입니다.", tag: "찐맛집" }
    ],
    isSample: true
  },
  {
    id: "bs-17",
    name: "다대포 선창 아귀찜 (샘플)",
    gu: "사하구",
    dong: "다대동",
    address: "부산 사하구 다대동 낫개포구 인근",
    lat: 35.0558,
    lng: 128.9698,
    category: "해산물·회",
    signatureMenu: "방아향 아귀찜 · 감자사리",
    priceRange: "소 33,000원 / 중 43,000원",
    openHours: "12:00 ~ 21:00 (화요일 휴무)",
    naverReviewCount: 28,
    naverRating: 4.88,
    recentPositiveRate: 97,
    recentReviewCount30d: 4,
    youtubeChannel: "사하구먹방러",
    youtubeVideoTitle: "다대포 노을 보고 낫개포구로! 리뷰 28개짜리 아귀찜 숨은 고수",
    youtubeViews: 9400,
    youtubeDate: "2026-11-12",
    curatorNote: "전분 떡칠 없이 콩나물과 아귀살에 양념이 촥 배어있음. 방아잎은 요청 시 조절 가능.",
    recentReviews: [
      { date: "2026-12-03", text: "아귀 살이 탱탱하고 양념이 깔끔하게 매콤해요. 감자사리 비벼 먹는 게 하이라이트!", tag: "양념맛집" },
      { date: "2026-11-19", text: "리뷰 적어서 걱정했는데 먹어보고 바로 네이버 리뷰 남깁니다. 대만족!", tag: "강력추천" }
    ],
    isSample: true
  },
  {
    id: "bs-18",
    name: "범일동 할매 추어탕 (샘플)",
    gu: "동구",
    dong: "범일동",
    address: "부산 동구 범일동 자유시장 뒤편 골목",
    lat: 35.1419,
    lng: 129.0596,
    category: "노포·한식",
    signatureMenu: "경상도식 맑은 추어탕 · 미꾸라지 튀김",
    priceRange: "10,000원",
    openHours: "09:30 ~ 19:30 (일요일 휴무)",
    naverReviewCount: 44,
    naverRating: 4.85,
    recentPositiveRate: 95,
    recentReviewCount30d: 6,
    youtubeChannel: "부산노포아카이브",
    youtubeVideoTitle: "자유시장 상인들의 40년 소울푸드, 산초가루 톡톡 경상도 추어탕",
    youtubeViews: 15700,
    youtubeDate: "2026-10-08",
    curatorNote: "배추 우거지를 푹 끓여낸 경상도식 맑은 추어탕. 제피(산초) 가루 넣으면 감칠맛 폭발.",
    recentReviews: [
      { date: "2026-11-28", text: "진한데 텁텁하지 않아서 끝까지 싹 비웠습니다. 밑반찬 멸치볶음도 맛나요.", tag: "보양식" },
      { date: "2026-11-13", text: "어르신들 사이에서 혼자 먹었는데 대접받는 기분. 진짜 숨은 노포.", tag: "노포감성" }
    ],
    isSample: true
  },
  {
    id: "bs-19",
    name: "우동 골목 심야 야키토리 (샘플)",
    gu: "해운대구",
    dong: "우동",
    address: "부산 해운대구 우동 해리단길 외곽 주택가",
    lat: 35.1636,
    lng: 129.1478,
    category: "중식·일식",
    signatureMenu: "비장탄 닭꼬치 5종 · 닭육수 오뎅",
    priceRange: "꼬치 3,000원 ~ 4,500원",
    openHours: "18:00 ~ 01:00 (일요일 휴무)",
    naverReviewCount: 64,
    naverRating: 4.86,
    recentPositiveRate: 96,
    recentReviewCount30d: 9,
    youtubeChannel: "부산심야식당",
    youtubeVideoTitle: "해리단길 인파 피해 걸어가는 8석짜리 비장탄 야키토리",
    youtubeViews: 24900,
    youtubeDate: "2026-10-25",
    curatorNote: "다찌 8석 규모의 조용한 1인 이자카야. 껍질과 염통 굽기 밸런스가 수준급.",
    recentReviews: [
      { date: "2026-12-04", text: "염통이 이렇게 촉촉할 수 있나요... 하이볼도 진하게 잘 말아주십니다.", tag: "굽기장인" },
      { date: "2026-11-23", text: "조용히 한잔하기 최고. 아직 덜 알려져서 웨이팅 없이 들어갔어요!", tag: "분위기굿" }
    ],
    isSample: true
  },
  {
    id: "bs-20",
    name: "구서동 손두부 청국장 (샘플)",
    gu: "금정구",
    dong: "구서동",
    address: "부산 금정구 구서동 산성 아래 골목",
    lat: 35.2491,
    lng: 129.0894,
    category: "노포·한식",
    signatureMenu: "직접 띄운 청국장 · 모두부 김치",
    priceRange: "10,000원 ~ 14,000원",
    openHours: "11:00 ~ 20:00 (월요일 휴무)",
    naverReviewCount: 53,
    naverRating: 4.82,
    recentPositiveRate: 94,
    recentReviewCount30d: 7,
    youtubeChannel: "금정산등산객",
    youtubeVideoTitle: "금정산 하산 후 오리고기 말고 여기! 직접 만든 손두부 청국장",
    youtubeViews: 17300,
    youtubeDate: "2026-10-19",
    curatorNote: "매일 새벽 국산 콩으로 두부를 직접 만듦. 냄새가 과하지 않고 구수함이 살아있는 청국장.",
    recentReviews: [
      { date: "2026-11-30", text: "모두부가 따끈따끈할 때 나와서 고소함이 미쳤어요. 청국장에 보리밥 비벼 먹으니 꿀맛.", tag: "직접만든두부" },
      { date: "2026-11-15", text: "등산 후 들렀는데 자극적이지 않고 속이 편안해서 다음에도 또 갈 예정입니다.", tag: "건강한맛" }
    ],
    isSample: true
  },
  {
    id: "bs-21",
    name: "광안동 뒷길 떡볶이·튀김 (샘플)",
    gu: "수영구",
    dong: "광안동",
    address: "부산 수영구 광안동 민락시장 방면 골목",
    lat: 35.1588,
    lng: 129.1144,
    category: "분식·기타",
    signatureMenu: "무채 가래떡볶이 · 오징어 통튀김",
    priceRange: "4,500원 ~ 6,000원",
    openHours: "12:00 ~ 20:00 (수요일 휴무)",
    naverReviewCount: 35,
    naverRating: 4.84,
    recentPositiveRate: 95,
    recentReviewCount30d: 6,
    youtubeChannel: "부산분식헌터",
    youtubeVideoTitle: "유명한 남천/해운대 떡볶이보다 맛있는 광안동 무채 가래떡볶이",
    youtubeViews: 14100,
    youtubeDate: "2026-11-08",
    curatorNote: "물 한 방울 안 넣고 무에서 나오는 채수로만 졸여낸 부산식 가래떡볶이.",
    recentReviews: [
      { date: "2026-12-01", text: "가래떡이 쫀득쫀득하고 양념이 달짝매콤해서 계속 당겨요. 튀김 기름도 깨끗!", tag: "부산식떡볶이" },
      { date: "2026-11-18", text: "유명 떡볶이집 줄 서는 게 아까울 정도로 여기가 훨씬 맛있습니다.", tag: "숨은분식" }
    ],
    isSample: true
  },
  {
    id: "bs-22",
    name: "중앙동 직장인 갈비탕 (샘플)",
    gu: "중구",
    dong: "중앙동",
    address: "부산 중구 중앙동4가 인쇄골목 안",
    lat: 35.1051,
    lng: 129.0358,
    category: "국밥·면",
    signatureMenu: "한우 갈비탕 · 육회비빔밥",
    priceRange: "14,000원 ~ 16,000원",
    openHours: "11:00 ~ 15:00 (점심 한정, 주말 휴무)",
    naverReviewCount: 47,
    naverRating: 4.89,
    recentPositiveRate: 97,
    recentReviewCount30d: 8,
    youtubeChannel: "부산직장인점심",
    youtubeVideoTitle: "하루 60그릇만 파는 중앙동 인쇄골목 갈비탕 (오후 2시면 끝)",
    youtubeViews: 19800,
    youtubeDate: "2026-10-27",
    curatorNote: "평일 점심 4시간만 영업하는 숨은 강자. 뼈에서 고기가 젓가락만 대도 쏙 발라짐.",
    recentReviews: [
      { date: "2026-12-02", text: "국물이 맑고 기름기가 잘 걷혀 있어서 깔끔해요. 고기 양도 정말 넉넉합니다.", tag: "점심한정" },
      { date: "2026-11-20", text: "중앙동에서 10년 일했는데 이제야 알았네요. 12시 전에 가셔야 안전합니다.", tag: "직장인강추" }
    ],
    isSample: true
  }
];
