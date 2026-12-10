// 부산 숨은찐맛 — 인터랙티브 지도 & 역필터링 앱 로직

const STORAGE_KEYS = {
  USER_SPOTS: "busan_jjin_user_spots_v1",
  BOOKMARKS: "busan_jjin_bookmarks_v1",
  LIKE_COUNTS: "busan_jjin_like_counts_v1",
  GRADUATED_IDS: "busan_jjin_graduated_v1",
  HIDDEN_IDS: "busan_jjin_hidden_v1",
  ADMIN_REPORTS: "busan_jjin_admin_reports_v1"
};

const state = {
  allSpots: [],
  filteredSpots: [],
  selectedSource: "all", // all | combo | naver_only | google_only
  includeGraduated: true,
  standaloneOnly: false,
  selectedGu: "전체",
  selectedDong: "전체",
  selectedCategory: "전체",
  maxReviews: 300,
  max6mReviews: 999,
  minPositiveRate: 0,
  searchQuery: "",
  sortBy: "score",
  bookmarksOnly: false,
  bookmarks: new Set(),
  graduatedIds: new Set(),
  hiddenIds: new Set(),
  adminReports: [],
  likeCounts: {},
  selectedSpotId: null,
  pickingLocation: false,
  visibleLimit: 40
};

let map = null;
let markerLayer = null;
let markersById = new Map();
let toastTimer = null;
let pendingMapView = null;
let overlayHistoryDepth = 0;
let suppressNextPopState = false;

function pushOverlayHistory(kind) {
  try {
    history.pushState({ busanOverlay: kind }, "");
    overlayHistoryDepth += 1;
  } catch {}
}

function popOverlayHistoryIfNeeded(fromPopState) {
  if (fromPopState) {
    overlayHistoryDepth = Math.max(0, overlayHistoryDepth - 1);
    return;
  }
  if (overlayHistoryDepth > 0) {
    overlayHistoryDepth -= 1;
    suppressNextPopState = true;
    try {
      history.back();
    } catch {
      suppressNextPopState = false;
    }
  }
}

// DOM Elements
const els = {
  searchInput: document.getElementById("searchInput"),
  clearSearchBtn: document.getElementById("clearSearchBtn"),
  bookmarkFilterBtn: document.getElementById("bookmarkFilterBtn"),
  bookmarkCount: document.getElementById("bookmarkCount"),
  openStatsModalBtn: document.getElementById("openStatsModalBtn"),
  openAdminInboxBtn: document.getElementById("openAdminInboxBtn"),
  adminInboxCount: document.getElementById("adminInboxCount"),
  adminInboxOverlay: document.getElementById("adminInboxOverlay"),
  closeAdminInboxBtn: document.getElementById("closeAdminInboxBtn"),
  adminInboxBody: document.getElementById("adminInboxBody"),
  statsModalOverlay: document.getElementById("statsModalOverlay"),
  closeStatsModalBtn: document.getElementById("closeStatsModalBtn"),
  statsModalBody: document.getElementById("statsModalBody"),
  sourceTabs: document.querySelectorAll(".source-tab[data-source]"),
  includeGraduatedCheck: document.getElementById("includeGraduatedCheck"),
  standaloneOnlyCheck: document.getElementById("standaloneOnlyCheck"),
  openAddModalBtn: document.getElementById("openAddModalBtn"),

  mobileListTab: document.getElementById("mobileListTab"),
  mobileMapTab: document.getElementById("mobileMapTab"),
  filterSection: document.getElementById("filterSection"),
  toggleMobileFiltersBtn: document.getElementById("toggleMobileFiltersBtn"),
  workspace: document.querySelector(".workspace"),

  guSelect: document.getElementById("guSelect"),
  dongSelect: document.getElementById("dongSelect"),
  guQuickChips: document.getElementById("guQuickChips"),
  resetAllFiltersBtn: document.getElementById("resetAllFiltersBtn"),

  maxReviewsSlider: document.getElementById("maxReviewsSlider"),
  maxReviewsValue: document.getElementById("maxReviewsValue"),
  max6mPills: document.querySelectorAll(".pill-btn[data-max-6m]"),
  positivePills: document.querySelectorAll(".pill-btn[data-min-pos]"),
  categoryChips: document.getElementById("categoryChips"),

  demoNotice: document.getElementById("demoNotice"),
  closeNoticeBtn: document.getElementById("closeNoticeBtn"),

  resultCountText: document.getElementById("resultCountText"),
  sortSelect: document.getElementById("sortSelect"),
  restaurantList: document.getElementById("restaurantList"),
  footerDbMeta: document.getElementById("footerDbMeta"),

  resetMapViewBtn: document.getElementById("resetMapViewBtn"),
  pickLocationBanner: document.getElementById("pickLocationBanner"),
  cancelPickBtn: document.getElementById("cancelPickBtn"),

  detailDrawer: document.getElementById("detailDrawer"),
  drawerBadges: document.getElementById("drawerBadges"),
  drawerShowOnMapBtn: document.getElementById("drawerShowOnMapBtn"),
  drawerBookmarkBtn: document.getElementById("drawerBookmarkBtn"),
  closeDrawerBtn: document.getElementById("closeDrawerBtn"),
  drawerCoverWrap: document.getElementById("drawerCoverWrap"),
  drawerCoverImg: document.getElementById("drawerCoverImg"),
  drawerSourcePill: document.getElementById("drawerSourcePill"),
  drawerLikePill: document.getElementById("drawerLikePill"),
  drawerYtCard: document.getElementById("drawerYtCard"),
  drawerLifecycleBanner: document.getElementById("drawerLifecycleBanner"),
  drawerName: document.getElementById("drawerName"),
  drawerMenu: document.getElementById("drawerMenu"),
  drawerAddress: document.getElementById("drawerAddress"),
  drawerScore: document.getElementById("drawerScore"),
  drawerCountLabel: document.getElementById("drawerCountLabel"),
  drawerNaverCount: document.getElementById("drawerNaverCount"),
  drawerPositiveRate: document.getElementById("drawerPositiveRate"),
  drawerYtViews: document.getElementById("drawerYtViews"),
  drawerNote: document.getElementById("drawerNote"),
  drawerInfoGrid: document.getElementById("drawerInfoGrid"),
  drawerPriceBox: document.getElementById("drawerPriceBox"),
  drawerHoursBox: document.getElementById("drawerHoursBox"),
  drawerPrice: document.getElementById("drawerPrice"),
  drawerHours: document.getElementById("drawerHours"),
  drawerYtMeta: document.getElementById("drawerYtMeta"),
  drawerYtTitle: document.getElementById("drawerYtTitle"),
  drawerYtLink: document.getElementById("drawerYtLink"),
  drawerReviewsTitle: document.getElementById("drawerReviewsTitle"),
  drawerRecent30d: document.getElementById("drawerRecent30d"),
  drawerReviewsList: document.getElementById("drawerReviewsList"),
  drawerNaverMapBtn: document.getElementById("drawerNaverMapBtn"),
  drawerKakaoMapBtn: document.getElementById("drawerKakaoMapBtn"),
  drawerGoogleMapBtn: document.getElementById("drawerGoogleMapBtn"),
  drawerReportFamousBtn: document.getElementById("drawerReportFamousBtn"),
  drawerReportIssueBtn: document.getElementById("drawerReportIssueBtn"),
  drawerGraduateBtn: document.getElementById("drawerGraduateBtn"),
  drawerHideSpotBtn: document.getElementById("drawerHideSpotBtn"),
  deleteUserSpotBtn: document.getElementById("deleteUserSpotBtn"),

  addModalOverlay: document.getElementById("addModalOverlay"),
  closeAddModalBtn: document.getElementById("closeAddModalBtn"),
  cancelAddModalBtn: document.getElementById("cancelAddModalBtn"),
  addSpotForm: document.getElementById("addSpotForm"),
  formName: document.getElementById("formName"),
  formGu: document.getElementById("formGu"),
  formDong: document.getElementById("formDong"),
  formNote: document.getElementById("formNote"),

  toast: document.getElementById("toast")
};

// Utility functions
function formatViews(num) {
  if (!num || num < 1000) return `${num || 0}회`;
  if (num < 10000) return `${(num / 1000).toFixed(1)}천`;
  return `${(num / 10000).toFixed(1)}만`;
}

function getTierClass(score) {
  if (score >= 90) return "tier-s";
  if (score >= 80) return "tier-a";
  return "tier-b";
}

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.add("hidden");
  }, 2600);
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function safeEncode(str) {
  const cleaned = String(str || "").replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "");
  try {
    return encodeURIComponent(cleaned);
  } catch {
    return encodeURIComponent(cleaned.replace(/[^\u0020-\u007E\uAC00-\uD7A3\s]/g, ""));
  }
}

function getCategoryEmoji(cat) {
  if (cat === "국밥·면") return "🍜";
  if (cat === "해산물·회") return "🐟";
  if (cat === "고기·구이") return "🥩";
  if (cat === "중식·일식") return "🥟";
  if (cat === "분식·기타") return "☕";
  return "🍲";
}

function getSpotPhotoUrl(spot) {
  if (spot.imageUrl) return spot.imageUrl;
  if (spot.youtubeVideoUrl) {
    const m = spot.youtubeVideoUrl.match(/[?&]v=([^&]+)/);
    if (m) return `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg`;
  }
  return "";
}

function getSpotSourceType(spot) {
  if (spot.sourceType === "youtube_naver") return "combo";
  if (spot.sourceType) return spot.sourceType;
  return spot.youtubeChannel || spot.youtubeVideoUrl ? "combo" : "naver_only";
}

function formatShortDate(dateStr) {
  if (!dateStr) return "2026-12-08";
  const m = String(dateStr).match(/(\d{2,4})-(\d{2})-(\d{2})/);
  if (!m) return dateStr;
  const yr = m[1].length === 2 ? `20${m[1]}` : m[1];
  return `${yr}-${m[2]}-${m[3]}`;
}

function formatGoogleRating(spot) {
  if (!spot.googleRating) return "";
  const cnt = Number(spot.googleReviewCount || 0);
  if (cnt >= 1 && cnt <= 2) {
    return `★${spot.googleRating} (리뷰 ${cnt}개 기준)`;
  }
  return `★${spot.googleRating} (${cnt})`;
}

function isPlaceholderInfo(val) {
  const s = String(val || "").trim();
  return !s || s.includes("지도 확인") || s.includes("네이버 확인") || s === "현장 확인";
}

function isIncompleteHours(val) {
  if (isPlaceholderInfo(val)) return true;
  const s = String(val || "").trim();
  // 월요일 한 줄만 저장된 불완전 영업시간은 숨기고 지도 링크로 안내
  const hasMonOnly = /^월요일\s*:/.test(s) && !/(화요일|수요일|목요일|금요일|토요일|일요일)/.test(s);
  return hasMonOnly;
}

function getSpotLikeCount(spotId) {
  return Number(state.likeCounts[spotId] || 0);
}

// Storage
function loadStoredData() {
  try {
    const savedBookmarks = JSON.parse(localStorage.getItem(STORAGE_KEYS.BOOKMARKS) || "[]");
    state.bookmarks = new Set(savedBookmarks);
  } catch {
    state.bookmarks = new Set();
  }

  try {
    state.likeCounts = JSON.parse(localStorage.getItem(STORAGE_KEYS.LIKE_COUNTS) || "{}");
  } catch {
    state.likeCounts = {};
  }

  try {
    state.graduatedIds = new Set(JSON.parse(localStorage.getItem(STORAGE_KEYS.GRADUATED_IDS) || "[]"));
  } catch {
    state.graduatedIds = new Set();
  }

  try {
    state.hiddenIds = new Set(JSON.parse(localStorage.getItem(STORAGE_KEYS.HIDDEN_IDS) || "[]"));
  } catch {
    state.hiddenIds = new Set();
  }

  try {
    state.adminReports = JSON.parse(localStorage.getItem(STORAGE_KEYS.ADMIN_REPORTS) || "[]");
  } catch {
    state.adminReports = [];
  }

  let userSpots = [];
  try {
    userSpots = JSON.parse(localStorage.getItem(STORAGE_KEYS.USER_SPOTS) || "[]");
  } catch {
    userSpots = [];
  }

  const autoSpots = Array.isArray(window.AUTO_COLLECTED_RESTAURANTS)
    ? window.AUTO_COLLECTED_RESTAURANTS
    : [];

  // 자동 수집된 실제 데이터가 있으면 샘플 대신 실제 데이터를 기본으로 표시!
  const baseSpots = autoSpots.length > 0 ? autoSpots : SAMPLE_RESTAURANTS;

  // 자동 수집된 구/동이 BUSAN_DISTRICTS에 없으면 자동으로 목록에 등록
  autoSpots.forEach((s) => {
    if (!s.gu) return;
    if (!BUSAN_DISTRICTS[s.gu]) {
      BUSAN_DISTRICTS[s.gu] = { center: [s.lat || 35.1595, s.lng || 129.0756], zoom: 13, dongs: {} };
    }
    if (s.dong && !BUSAN_DISTRICTS[s.gu].dongs[s.dong]) {
      BUSAN_DISTRICTS[s.gu].dongs[s.dong] = [s.lat || 35.1595, s.lng || 129.0756];
    }
  });

  if (autoSpots.length > 0 && window.AUTO_COLLECTED_META && els.demoNotice) {
    const m = window.AUTO_COLLECTED_META;
    const noticeText = els.demoNotice.querySelector(".demo-notice-text");
    if (noticeText) {
      const summary = m.comboCount != null
        ? `3중조합 ${m.comboCount} · 네이버단독 ${m.naverOnlyCount || 0} · 구글단독 ${m.googleOnlyCount || 0} (★4.1+ 기준)`
        : `숨은 찐맛집 ${m.passedCount}곳`;
      noticeText.innerHTML = `<strong>실제 3트랙 DB (${escapeHtml(m.updatedAt)})</strong> — <b>${summary}</b>`;
    }
    els.demoNotice.style.background = "#eaf6f1";
    els.demoNotice.style.borderColor = "#a7dfca";
    els.demoNotice.style.color = "#0f5132";
    if (els.footerDbMeta) {
      els.footerDbMeta.textContent = `DB 갱신: ${m.updatedAt} · 총 ${m.passedCount}곳 · 찐지수는 희소성·최근 평점·긍정도를 종합한 자체 지표입니다.`;
    }
  }

  const combined = [...userSpots, ...baseSpots].map((spot) => ({
    ...spot,
    sourceType: getSpotSourceType(spot),
    status: state.graduatedIds.has(spot.id) ? "graduated" : (spot.status || "hidden"),
    hiddenScore: calculateHiddenScore(spot)
  }));
  state.allSpots = combined;

  // Ensure every bookmarked spot has at least 1 like count recorded
  state.bookmarks.forEach((id) => {
    if (!state.likeCounts[id]) state.likeCounts[id] = 1;
  });
}

function saveBookmarks() {
  localStorage.setItem(STORAGE_KEYS.BOOKMARKS, JSON.stringify([...state.bookmarks]));
  localStorage.setItem(STORAGE_KEYS.LIKE_COUNTS, JSON.stringify(state.likeCounts));
  els.bookmarkCount.textContent = state.bookmarks.size;
}

function saveUserSpot(newSpot) {
  let userSpots = [];
  try {
    userSpots = JSON.parse(localStorage.getItem(STORAGE_KEYS.USER_SPOTS) || "[]");
  } catch {
    userSpots = [];
  }
  userSpots.unshift(newSpot);
  localStorage.setItem(STORAGE_KEYS.USER_SPOTS, JSON.stringify(userSpots));
}

function removeUserSpot(id) {
  let userSpots = [];
  try {
    userSpots = JSON.parse(localStorage.getItem(STORAGE_KEYS.USER_SPOTS) || "[]");
  } catch {
    userSpots = [];
  }
  userSpots = userSpots.filter((s) => s.id !== id);
  localStorage.setItem(STORAGE_KEYS.USER_SPOTS, JSON.stringify(userSpots));
  state.allSpots = state.allSpots.filter((s) => s.id !== id);
  state.bookmarks.delete(id);
  saveBookmarks();
}

// Map initialization
function initMap() {
  map = L.map("map", {
    center: BUSAN_DISTRICTS["전체"].center,
    zoom: BUSAN_DISTRICTS["전체"].zoom,
    zoomControl: false
  });

  L.control.zoom({ position: "bottomright" }).addTo(map);

  // 구글 지도 한글 타일 (file:// 로컬 실행에서도 차단 없이 선명한 한글 지명 표시)
  L.tileLayer("https://mt{s}.google.com/vt/lyrs=m&hl=ko&x={x}&y={y}&z={z}", {
    subdomains: ["0", "1", "2", "3"],
    attribution: "&copy; Google Maps",
    maxZoom: 20
  }).addTo(map);

  markerLayer = typeof L.markerClusterGroup === "function"
    ? L.markerClusterGroup({
        maxClusterRadius: 48,
        showCoverageOnHover: false,
        spiderfyOnMaxZoom: true,
        disableClusteringAtZoom: 16
      }).addTo(map)
    : L.layerGroup().addTo(map);

  if (typeof markerLayer.on === "function") {
    markerLayer.on("clusterclick", (e) => {
      const children = e.layer && typeof e.layer.getAllChildMarkers === "function"
        ? e.layer.getAllChildMarkers()
        : [];
      if (!children.length) return;
      const guCounts = {};
      const dongCounts = {};
      children.forEach((m) => {
        const sp = m.options && m.options.spotData;
        if (!sp) return;
        if (sp.gu) guCounts[sp.gu] = (guCounts[sp.gu] || 0) + 1;
        if (sp.dong) dongCounts[`${sp.gu}|${sp.dong}`] = (dongCounts[`${sp.gu}|${sp.dong}`] || 0) + 1;
      });
      const topGu = Object.entries(guCounts).sort((a, b) => b[1] - a[1])[0]?.[0];
      const topPair = Object.entries(dongCounts).sort((a, b) => b[1] - a[1])[0]?.[0];
      if (!topGu) return;

      if (state.selectedGu !== topGu) {
        state.selectedGu = topGu;
        els.guSelect.value = topGu;
        updateDongSelect(topGu);
        document.querySelectorAll("#guQuickChips .chip").forEach((c) => {
          c.classList.toggle("active", c.dataset.gu === topGu);
        });
        applyFilters();
        showToast(`📍 ${topGu} 목록으로 이동했습니다.`);
      } else if (topPair) {
        const [, topDong] = topPair.split("|");
        if (topDong && state.selectedDong !== topDong && els.dongSelect.querySelector(`option[value="${topDong}"]`)) {
          state.selectedDong = topDong;
          els.dongSelect.value = topDong;
          applyFilters();
          showToast(`📍 ${topGu} ${topDong} 목록으로 이동했습니다.`);
        }
      }
    });
  }

  map.on("click", (e) => {
    if (!state.pickingLocation) return;
    const { lat, lng } = e.latlng;
    els.formLat.value = lat.toFixed(6);
    els.formLng.value = lng.toFixed(6);
    els.pickedCoordStatus.textContent = `선택된 좌표: ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    exitPickLocationMode(true);
    showToast("지도 위치가 선택되었습니다.");
  });
}

// Initialize UI Controls
function initDistrictControls() {
  const realGus = Object.keys(BUSAN_DISTRICTS)
    .filter((g) => g !== "전체")
    .sort((a, b) => a.localeCompare(b, "ko"));
  const guList = ["전체", ...realGus];

  // Main Gu select
  els.guSelect.innerHTML = guList
    .map((gu) => `<option value="${gu}">${gu === "전체" ? "부산 전체" : gu}</option>`)
    .join("");

  // Quick Gu chips
  els.guQuickChips.innerHTML = guList
    .map((gu) => `<button type="button" class="chip ${gu === "전체" ? "active" : ""}" data-gu="${gu}">${gu}</button>`)
    .join("");

  // Modal Gu select (excluding "전체")
  els.formGu.innerHTML = realGus.map((gu) => `<option value="${gu}">${gu}</option>`).join("");
  updateFormDongOptions(realGus[0]);

  // Category chips
  els.categoryChips.innerHTML = CATEGORIES
    .map((cat) => `<button type="button" class="chip ${cat === "전체" ? "active" : ""}" data-cat="${cat}">${cat}</button>`)
    .join("");
}

function updateDongSelect(gu) {
  if (gu === "전체" || !BUSAN_DISTRICTS[gu]) {
    els.dongSelect.innerHTML = `<option value="전체">전체 동</option>`;
    els.dongSelect.disabled = true;
    state.selectedDong = "전체";
    return;
  }

  const dongs = Object.keys(BUSAN_DISTRICTS[gu].dongs).sort((a, b) => a.localeCompare(b, "ko"));
  els.dongSelect.innerHTML =
    `<option value="전체">${gu} 전체</option>` +
    dongs.map((d) => `<option value="${d}">${d}</option>`).join("");
  els.dongSelect.disabled = false;
  state.selectedDong = "전체";
}

function updateFormDongOptions(gu) {
  const dongs = Object.keys(BUSAN_DISTRICTS[gu]?.dongs || {}).sort((a, b) => a.localeCompare(b, "ko"));
  els.formDong.innerHTML = dongs.map((d) => `<option value="${d}">${d}</option>`).join("");
}

function safeFlyMap(center, zoom) {
  if (!map || !center) return;
  const mapEl = document.getElementById("map");
  const isVisible = mapEl && mapEl.offsetWidth > 0 && mapEl.offsetHeight > 0;
  if (!isVisible) {
    pendingMapView = { center, zoom };
    return;
  }
  pendingMapView = null;
  try {
    map.flyTo(center, zoom, { duration: 0.55 });
  } catch {
    try {
      map.setView(center, zoom);
    } catch {}
  }
}

function safeFitBounds(spots) {
  if (!map || !spots || spots.length === 0) return;
  const coords = spots.filter((s) => s.lat && s.lng).map((s) => [s.lat, s.lng]);
  if (coords.length === 0) return;
  const mapEl = document.getElementById("map");
  const isVisible = mapEl && mapEl.offsetWidth > 0 && mapEl.offsetHeight > 0;
  if (coords.length === 1) {
    safeFlyMap(coords[0], 15);
    return;
  }
  const bounds = L.latLngBounds(coords);
  if (!isVisible) {
    pendingMapView = { bounds };
    return;
  }
  pendingMapView = null;
  try {
    map.fitBounds(bounds, { padding: [44, 44], maxZoom: 15 });
  } catch {}
}

function flyToRegion(gu, dong) {
  if (!map) return;
  if (gu !== "전체" && dong !== "전체" && BUSAN_DISTRICTS[gu]?.dongs[dong]) {
    safeFlyMap(BUSAN_DISTRICTS[gu].dongs[dong], 15);
  } else if (BUSAN_DISTRICTS[gu]) {
    safeFlyMap(BUSAN_DISTRICTS[gu].center, BUSAN_DISTRICTS[gu].zoom);
  }
}

// Filtering & Sorting
function applyFilters() {
  state.visibleLimit = 40;
  const q = state.searchQuery.trim().toLowerCase();
  const qTokens = q ? q.split(/\s+/).filter(Boolean) : [];

  const matchesSpot = (spot, ignoreRegion = false) => {
    if (state.hiddenIds.has(spot.id)) return false;
    if (
      state.standaloneOnly &&
      (spot.isMultiBranch || (/(?:\s|[가-힣0-9])(?:직영점|분점|호점|\S+점)$/.test(spot.name) && !/본점$/.test(spot.name)))
    ) {
      return false;
    }
    const isGrad = spot.status === "graduated";
    if (isGrad && !state.includeGraduated) return false;
    if (state.selectedSource !== "all" && getSpotSourceType(spot) !== state.selectedSource) return false;
    if (!ignoreRegion) {
      if (state.selectedGu !== "전체" && spot.gu !== state.selectedGu) return false;
      if (state.selectedDong !== "전체" && spot.dong !== state.selectedDong) return false;
    }
    if (state.selectedCategory !== "전체" && spot.category !== state.selectedCategory) return false;
    if (!isGrad && state.maxReviews < 300 && spot.naverReviewCount > state.maxReviews) return false;
    if (!isGrad && state.max6mReviews < 999 && Number(spot.recentReviewCount6m || 0) > state.max6mReviews) return false;
    if (state.minPositiveRate > 0 && (spot.positiveRateUnavailable || spot.recentPositiveRate < state.minPositiveRate)) return false;
    if (state.bookmarksOnly && !state.bookmarks.has(spot.id)) return false;

    if (qTokens.length > 0) {
      const hay = [
        spot.name,
        spot.gu,
        spot.dong,
        spot.address,
        spot.category,
        spot.signatureMenu,
        spot.youtubeChannel,
        spot.curatorNote
      ]
        .join(" ")
        .toLowerCase();
      if (!qTokens.every((tok) => hay.includes(tok))) return false;
    }
    return true;
  };

  let list = state.allSpots.filter((spot) => matchesSpot(spot, false));

  // 검색어가 있는데 현재 구/동 필터 때문에 0건이면 자동으로 '부산 전체'로 확장해 검색 차단 방지
  if (qTokens.length > 0 && list.length === 0 && state.selectedGu !== "전체") {
    const allBusanList = state.allSpots.filter((spot) => matchesSpot(spot, true));
    if (allBusanList.length > 0) {
      const prevGu = state.selectedGu;
      state.selectedGu = "전체";
      state.selectedDong = "전체";
      els.guSelect.value = "전체";
      updateDongSelect("전체");
      document.querySelectorAll("#guQuickChips .chip").forEach((c) => {
        c.classList.toggle("active", c.dataset.gu === "전체");
      });
      list = allBusanList;
      showToast(`🔍 '${prevGu}'에 결과가 없어 '부산 전체'로 자동 검색했습니다.`);
    }
  }

  // Sort
  if (state.sortBy === "score") {
    list.sort((a, b) => b.hiddenScore - a.hiddenScore || a.naverReviewCount - b.naverReviewCount);
  } else if (state.sortBy === "bookmarksDesc") {
    list.sort((a, b) => getSpotLikeCount(b.id) - getSpotLikeCount(a.id) || b.hiddenScore - a.hiddenScore);
  } else if (state.sortBy === "reviewsAsc") {
    list.sort((a, b) => a.naverReviewCount - b.naverReviewCount);
  } else if (state.sortBy === "recentPos") {
    list.sort((a, b) => b.recentPositiveRate - a.recentPositiveRate || a.naverReviewCount - b.naverReviewCount);
  } else if (state.sortBy === "ytRecent") {
    list.sort((a, b) => (b.youtubeDate || "").localeCompare(a.youtubeDate || ""));
  }

  state.filteredSpots = list;
  // 현재 열려있는 상세 패널의 가게가 필터 결과에 없으면 패널 자동 닫기
  if (state.selectedSpotId && !list.some((s) => s.id === state.selectedSpotId)) {
    els.detailDrawer.classList.add("hidden");
    state.selectedSpotId = null;
  }
  renderList();
  renderMarkers();
  if (q && list.length > 0 && list.length <= 25) {
    safeFitBounds(list);
  }
}

// Render Sidebar Cards
function renderList() {
  els.resultCountText.innerHTML = `<strong>${state.filteredSpots.length}</strong>곳 발견`;
  if (els.mobileListTab) {
    els.mobileListTab.textContent = `목록 보기 (${state.filteredSpots.length}곳)`;
  }

  if (state.filteredSpots.length === 0) {
    els.restaurantList.innerHTML = `
      <div class="empty-state">
        <p>조건에 맞는 숨은 맛집이 아직 없어요.<br/>리뷰 수 상한을 조금 넓히거나 필터를 초기화해보세요.</p>
        <button type="button" class="btn-outline" id="emptyResetBtn">조건 초기화</button>
      </div>
    `;
    const btn = document.getElementById("emptyResetBtn");
    if (btn) btn.addEventListener("click", resetAllFilters);
    return;
  }

  const visibleSpots = state.filteredSpots.slice(0, state.visibleLimit);
  const cardsHtml = visibleSpots
    .map((spot) => {
      const tier = getTierClass(spot.hiddenScore);
      const isSaved = state.bookmarks.has(spot.id);
      const isSelected = state.selectedSpotId === spot.id;
      const cleanName = escapeHtml(spot.name);
      const photoUrl = getSpotPhotoUrl(spot);
      const srcType = getSpotSourceType(spot);
      const likeCount = getSpotLikeCount(spot.id);

      const emptyThumbHtml = `<div class="card-thumb-empty"><span class="no-photo-icon" aria-hidden="true">📷</span><span class="no-photo-label">사진 없음</span></div>`;
      const thumbHtml = photoUrl
        ? `<img class="card-thumb" src="${escapeHtml(photoUrl)}" alt="${cleanName}" loading="lazy" onerror="this.outerHTML='<div class=\\'card-thumb-empty\\'><span class=\\'no-photo-icon\\' aria-hidden=\\'true\\'>📷</span><span class=\\'no-photo-label\\'>사진 없음</span></div>'" />`
        : emptyThumbHtml;

      const srcBadge = srcType === "google_only"
        ? `<span class="source-mini-badge gg">구글 단독</span>`
        : srcType === "naver_only"
          ? `<span class="source-mini-badge nv">네이버 단독</span>`
          : `<span class="source-mini-badge yt">3중 조합</span>`;

      const gradHtml = spot.status === "graduated"
        ? `<div class="grad-badge">🏆 ${formatShortDate(spot.discoveredDate)} 기준 숨은맛집 · 현재 유명맛집</div>`
        : "";

      return `
        <article class="spot-card ${isSelected ? "selected" : ""}" data-id="${spot.id}">
          ${gradHtml}
          <div class="card-top">
            <div class="card-badges">
              <span class="score-badge ${tier}">찐지수 ${spot.hiddenScore}</span>
              <span class="loc-badge">${escapeHtml(spot.gu)} ${escapeHtml(spot.dong)}</span>
              ${srcBadge}
              ${spot.isUserAdded ? `<span class="user-badge">내 등록</span>` : ""}
            </div>
            <div class="card-heart-wrap">
              ${likeCount > 0 ? `<span class="card-like-num">${likeCount}</span>` : ""}
              <button type="button" class="card-heart ${isSaved ? "saved" : ""}" data-heart-id="${spot.id}" aria-label="찜하기">
                ${isSaved ? "♥" : "♡"}
              </button>
            </div>
          </div>
          <div class="card-main-row">
            <div class="card-text-col">
              <h3 class="card-title">${cleanName}</h3>
              <p class="card-menu">${escapeHtml(spot.signatureMenu)}</p>
              <div class="card-metrics">
                <span class="metric-chip">블로그 검색 <strong>${spot.branchCountUnavailable ? "지점별 수치 없음" : `${spot.naverReviewCount}건`}</strong></span>
                <span class="metric-chip ${spot.positiveRateUnavailable ? "" : "positive"}">긍정 <strong>${spot.positiveRateUnavailable ? "없음" : `${spot.recentPositiveRate}%`}</strong></span>
                ${spot.googleRating ? `<span class="metric-chip">구글 <strong>${formatGoogleRating(spot)}</strong></span>` : (srcType === "combo" && spot.youtubeViews ? `<span class="metric-chip">유튜브 <strong>${formatViews(spot.youtubeViews)}</strong></span>` : "")}
              </div>
            </div>
            ${thumbHtml}
          </div>
        </article>
      `;
    })
    .join("");

  const remaining = state.filteredSpots.length - visibleSpots.length;
  const loadMoreHtml = remaining > 0
    ? `<button type="button" id="loadMoreBtn" class="load-more-btn">더 보기 (${visibleSpots.length} / ${state.filteredSpots.length}곳)</button>`
    : "";

  els.restaurantList.innerHTML = cardsHtml + loadMoreHtml;
}

// Render Map Markers (목록 표시 단위 visibleLimit와 동일하게 동기화)
function renderMarkers() {
  if (!markerLayer) return;
  markerLayer.clearLayers();
  markersById.clear();

  const mapSpots = state.filteredSpots.slice(0, state.visibleLimit);
  mapSpots.forEach((spot) => {
    const isGrad = spot.status === "graduated";
    const tier = isGrad ? "tier-grad" : getTierClass(spot.hiddenScore);
    const isActive = state.selectedSpotId === spot.id;
    const shortName = spot.name.replace(/\s*\(샘플\)$/, "");

    const icon = L.divIcon({
      className: "custom-pin-wrapper",
      html: `<div class="custom-pin ${tier} ${isActive ? "active" : ""}">
               <span>${isGrad ? "🏆" : spot.hiddenScore}</span>
               <span class="pin-name">${escapeHtml(shortName)}</span>
             </div>`,
      iconSize: null
    });

    const marker = L.marker([spot.lat, spot.lng], {
      icon,
      zIndexOffset: isActive ? 1000 : spot.hiddenScore,
      spotData: { id: spot.id, gu: spot.gu, dong: spot.dong }
    });

    marker.on("click", () => {
      selectSpot(spot.id, { panToMap: false, scrollCard: true });
    });

    marker.addTo(markerLayer);
    markersById.set(spot.id, marker);
  });
}

// Select Spot & Open Detail Drawer
function selectSpot(id, options = { panToMap: true, scrollCard: false }) {
  const spot = state.allSpots.find((s) => s.id === id);
  if (!spot) return;

  state.selectedSpotId = id;
  openDetailDrawer(spot);
  renderList();
  renderMarkers();

  if (options.panToMap && map) {
    const targetZoom = Math.max(map.getZoom ? map.getZoom() : 15, 15);
    safeFlyMap([spot.lat, spot.lng], targetZoom);
  }

  if (options.scrollCard) {
    const cardEl = els.restaurantList.querySelector(`.spot-card[data-id="${id}"]`);
    if (cardEl) cardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

function openDetailDrawer(spot) {
  const tier = getTierClass(spot.hiddenScore);
  const isSaved = state.bookmarks.has(spot.id);
  const searchName = spot.name.replace(/\s*\(샘플\)$/, "");
  const queryTerm = safeEncode(`부산 ${spot.dong} ${searchName}`);

  els.drawerBadges.innerHTML = `
    <span class="score-badge ${tier}">찐지수 ${spot.hiddenScore}</span>
    <span class="loc-badge">${escapeHtml(spot.gu)} ${escapeHtml(spot.dong)}</span>
    <span class="cat-badge">${escapeHtml(spot.category)}</span>
    ${spot.isUserAdded ? `<span class="user-badge">내 등록</span>` : ""}
  `;

  els.drawerBookmarkBtn.textContent = isSaved ? "♥" : "♡";
  els.drawerBookmarkBtn.classList.toggle("saved", isSaved);
  els.drawerBookmarkBtn.dataset.id = spot.id;

  els.drawerName.textContent = spot.name;
  els.drawerMenu.textContent = spot.signatureMenu;
  els.drawerAddress.textContent = spot.address;

  // Representative Photo in Drawer
  const photoUrl = getSpotPhotoUrl(spot);
  const srcType = getSpotSourceType(spot);
  const likeCount = getSpotLikeCount(spot.id);
  els.drawerSourcePill.textContent =
    srcType === "google_only"
      ? "구글 단독 역발굴"
      : srcType === "naver_only"
        ? "네이버 단독 역발굴"
        : "유튜브 · 네이버 · 구글 3중 조합";
  els.drawerLikePill.textContent = `♥ 찜 ${likeCount}`;

  if (spot.status === "graduated") {
    els.drawerLifecycleBanner.textContent = `🏆 ${formatShortDate(spot.discoveredDate)} 기준 숨은맛집 발굴 → 현재는 유명맛집으로 명예졸업!`;
    els.drawerLifecycleBanner.classList.remove("hidden");
  } else if (spot.discoveredDate) {
    els.drawerLifecycleBanner.textContent = `📍 ${formatShortDate(spot.discoveredDate)} 기준 숨은 찐맛집으로 등재됨`;
    els.drawerLifecycleBanner.classList.remove("hidden");
  } else {
    els.drawerLifecycleBanner.classList.add("hidden");
  }
  if (photoUrl) {
    els.drawerCoverWrap.classList.remove("hidden");
    els.drawerCoverImg.src = photoUrl;
    els.drawerCoverImg.style.display = "block";
    els.drawerCoverImg.onerror = () => {
      els.drawerCoverImg.style.display = "none";
    };
  } else {
    els.drawerCoverWrap.classList.add("hidden");
  }

  els.drawerScore.textContent = spot.hiddenScore;
  els.drawerCountLabel.textContent = "블로그 검색량";
  els.drawerReviewsTitle.textContent = "최근 네이버·구글 리뷰 요약";
  els.drawerNaverCount.textContent = spot.branchCountUnavailable ? "지점별 수치 없음" : `${spot.naverReviewCount}건`;
  els.drawerPositiveRate.textContent = spot.positiveRateUnavailable ? "없음" : `${spot.recentPositiveRate}%`;
  if (spot.googleRating) {
    els.drawerYtViews.textContent = formatGoogleRating(spot);
  } else {
    els.drawerYtViews.textContent = srcType === "naver_only" ? "단독발굴" : formatViews(spot.youtubeViews);
  }

  // 발굴 포인트: 사용자 직접 입력 메모가 아니면 항상 현재 수치와 100% 일치하게 동적 생성
  if (spot.isUserAdded && spot.curatorNote) {
    els.drawerNote.textContent = spot.curatorNote;
  } else {
    const gPart = spot.googleRating >= 4.1
      ? `구글 ${formatGoogleRating(spot)}`
      : "구글 미등록 노포";
    const posText = spot.positiveRateUnavailable ? "긍정률 없음 · 가산점 제외" : `긍정 ${spot.recentPositiveRate}%`;
    const blogPart = spot.branchCountUnavailable
      ? `지점별 블로그 수치 없음(${posText})`
      : `네이버 블로그 검색량 ${spot.naverReviewCount}건(${posText})`;
    if (srcType === "combo") {
      els.drawerNote.textContent = `유튜브(${spot.youtubeChannel || "로컬채널"}) 발굴 · ${blogPart} · ${gPart}`;
    } else if (srcType === "naver_only") {
      els.drawerNote.textContent = `네이버 단독 역발굴 · ${blogPart} · ${gPart}`;
    } else {
      els.drawerNote.textContent = `구글 단독 역발굴 · ${gPart} · ${blogPart}`;
    }
  }

  // 가격대 / 영업시간: 가격대는 실제 값이 있을 때만 표시, 영업시간은 항상 항목을 유지하되 불완전/미제공 시 '영업시간 정보 없음' 명시
  const hasPrice = !isPlaceholderInfo(spot.priceRange);
  const hasCompleteHours = !isIncompleteHours(spot.openHours);
  if (els.drawerPriceBox) els.drawerPriceBox.classList.toggle("hidden", !hasPrice);
  if (els.drawerHoursBox) els.drawerHoursBox.classList.remove("hidden");
  if (els.drawerInfoGrid) {
    els.drawerInfoGrid.classList.remove("hidden");
    els.drawerInfoGrid.classList.toggle("single-col", !hasPrice);
  }
  if (hasPrice) els.drawerPrice.textContent = spot.priceRange;
  if (hasCompleteHours) {
    const rawHours = String(spot.openHours).trim();
    const lines = rawHours.split(/\s*[|/;\n]\s*/).filter(Boolean);
    if (lines.length > 1) {
      els.drawerHours.innerHTML = `
        <details class="hours-details">
          <summary>${escapeHtml(lines[0])} (전체 요일 ▾)</summary>
          <div class="hours-details-body">${lines.map((l) => escapeHtml(l)).join("<br/>")}</div>
        </details>
      `;
    } else {
      els.drawerHours.innerHTML = `<strong>${escapeHtml(rawHours)}</strong>`;
    }
  } else {
    els.drawerHours.innerHTML = `<span style="color:var(--ink-muted);font-size:12.5px;font-weight:600;">영업시간 정보 없음 (아래 지도에서 확인)</span>`;
  }

  if (srcType !== "combo") {
    els.drawerYtCard.classList.add("hidden");
  } else {
    els.drawerYtCard.classList.remove("hidden");
    els.drawerYtMeta.textContent = `${spot.youtubeChannel || "로컬 유튜버"} · ${spot.youtubeDate || "최근"}`;
    els.drawerYtTitle.textContent = spot.youtubeVideoTitle || `부산 ${spot.dong} ${searchName} 숨은 맛집 탐방`;
    if (spot.youtubeVideoUrl) {
      els.drawerYtLink.href = spot.youtubeVideoUrl;
      els.drawerYtLink.textContent = "실제 유튜브 영상 바로 보기 ↗";
    } else {
      els.drawerYtLink.href = `https://www.youtube.com/results?search_query=${queryTerm}`;
      els.drawerYtLink.textContent = "유튜브에서 이 집 영상 찾아보기 ↗";
    }
  }

  const cnt30 = Number(spot.recentReviewCount30d || 0);
  const cnt6m = Number(spot.recentReviewCount6m || 0);
  const shownCount = (spot.recentReviews || []).length;
  if (cnt30 > 0) {
    els.drawerRecent30d.textContent = `최근 30일 +${cnt30}건`;
  } else if (cnt6m > 0) {
    els.drawerRecent30d.textContent = `최근 6개월 +${cnt6m}건`;
  } else {
    els.drawerRecent30d.textContent = `수집 리뷰 ${shownCount}건`;
  }

  const reviews = spot.recentReviews && spot.recentReviews.length > 0
    ? spot.recentReviews
    : [{ date: "안내", text: "가게명·지역과 직접 일치하는 블로그 리뷰 요약이 아직 부족합니다. 아래 네이버·구글 지도에서 최신 리뷰를 확인해 주세요.", tag: "지도확인" }];

  els.drawerReviewsList.innerHTML = reviews
    .map(
      (r) => `
      <div class="review-item">
        <div class="review-meta">
          <span>${escapeHtml(r.date)}</span>
          <span class="review-tag">#${escapeHtml(r.tag)}</span>
        </div>
        <p>${escapeHtml(r.text)}</p>
      </div>
    `
    )
    .join("");

  const isMobileDevice = window.innerWidth <= 900 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
  els.drawerNaverMapBtn.href = isMobileDevice
    ? `https://m.map.naver.com/search2/search.naver?query=${queryTerm}`
    : `https://map.naver.com/p/search/${queryTerm}`;
  els.drawerKakaoMapBtn.href = `https://map.kakao.com/?q=${queryTerm}`;
  els.drawerGoogleMapBtn.href = spot.googleMapsUri || `https://www.google.com/maps/search/?api=1&query=${queryTerm}`;
  if (els.drawerShowOnMapBtn) {
    els.drawerShowOnMapBtn.dataset.id = spot.id;
  }

  els.drawerReportFamousBtn.dataset.id = spot.id;
  els.drawerReportIssueBtn.dataset.id = spot.id;
  els.drawerGraduateBtn.dataset.id = spot.id;
  els.drawerGraduateBtn.textContent =
    spot.status === "graduated"
      ? "↩ [관리자] 숨은맛집 복구"
      : "🏆 [관리자] 명예졸업 전환";
  els.drawerHideSpotBtn.dataset.id = spot.id;

  if (spot.isUserAdded) {
    els.deleteUserSpotBtn.classList.remove("hidden");
    els.deleteUserSpotBtn.dataset.id = spot.id;
  } else {
    els.deleteUserSpotBtn.classList.add("hidden");
  }

  const wasHidden = els.detailDrawer.classList.contains("hidden");
  els.detailDrawer.classList.remove("hidden");
  if (wasHidden) {
    pushOverlayHistory("drawer");
  }
}

function closeDetailDrawer(fromPopState = false) {
  if (els.detailDrawer.classList.contains("hidden")) return;
  els.detailDrawer.classList.add("hidden");
  state.selectedSpotId = null;
  renderList();
  renderMarkers();
  popOverlayHistoryIfNeeded(fromPopState);
}

function toggleBookmark(id) {
  if (state.bookmarks.has(id)) {
    state.bookmarks.delete(id);
    state.likeCounts[id] = Math.max(0, getSpotLikeCount(id) - 1);
    showToast("찜 목록에서 제거했습니다.");
  } else {
    state.bookmarks.add(id);
    state.likeCounts[id] = getSpotLikeCount(id) + 1;
    showToast("가볼 곳(찜 목록)에 저장했습니다.");
  }
  saveBookmarks();

  if (state.selectedSpotId === id) {
    const isSaved = state.bookmarks.has(id);
    els.drawerBookmarkBtn.textContent = isSaved ? "♥" : "♡";
    els.drawerBookmarkBtn.classList.toggle("saved", isSaved);
    els.drawerLikePill.textContent = `♥ 찜 ${getSpotLikeCount(id)}`;
  }
  applyFilters();
}

function saveAdminReports() {
  localStorage.setItem(STORAGE_KEYS.ADMIN_REPORTS, JSON.stringify(state.adminReports));
  if (els.adminInboxCount) {
    els.adminInboxCount.textContent = state.adminReports.length;
  }
}

function submitPublicReport(spotId, type) {
  const spot = state.allSpots.find((s) => s.id === spotId);
  if (!spot) return;
  const label = type === "famous" ? "이미 유명함(명예졸업 요청)" : "폐업·정보 오류";
  const reason = prompt(`[${spot.name}] ${label} 제보 사유를 간단히 적어주세요 (선택):`, "");
  if (reason === null) return; // 취소

  state.adminReports.unshift({
    reportId: `rep-${Date.now()}`,
    spotId: spot.id,
    spotName: spot.name,
    gu: spot.gu,
    dong: spot.dong,
    type,
    reason: reason.trim() || label,
    createdAt: new Date().toISOString().slice(0, 16).replace("T", " ")
  });
  saveAdminReports();
  showToast("관리자에게 제보가 접수되었습니다! 확인 후 반영됩니다.");
}

function openAdminInboxModal() {
  if (state.adminReports.length === 0) {
    els.adminInboxBody.innerHTML = `<p style="font-size:13.5px;color:var(--ink-muted);padding:16px 0;text-align:center;">대기 중인 사용자 제보가 없습니다.</p>`;
  } else {
    els.adminInboxBody.innerHTML = state.adminReports
      .map(
        (r) => `
        <div class="top-like-item" style="cursor:default;flex-direction:column;align-items:stretch;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>${escapeHtml(r.spotName)} <span style="font-weight:500;color:var(--ink-muted);">(${escapeHtml(r.gu)} ${escapeHtml(r.dong)})</span></strong>
            <span style="font-size:11px;color:var(--ink-light);">${escapeHtml(r.createdAt)}</span>
          </div>
          <div style="font-size:12.5px;color:var(--ink-muted);">
            [${r.type === "register_request" ? "✨ 신규 등록 요청" : r.type === "famous" ? "📢 유명해짐 제보" : "🚫 폐업·오류 제보"}] ${escapeHtml(r.reason)}
          </div>
          <div style="display:flex;gap:6px;justify-content:flex-end;">
            ${r.type === "register_request" ? `<a class="btn-outline-sm" style="text-decoration:none;" target="_blank" rel="noopener noreferrer" href="https://map.naver.com/p/search/${safeEncode(`부산 ${r.dong} ${r.spotName}`)}">네이버 확인 ↗</a>` : `<button type="button" class="btn-outline-sm" data-admin-act="graduate" data-rid="${r.reportId}" data-sid="${r.spotId}">🏆 명예졸업 승인</button><button type="button" class="btn-outline-sm" data-admin-act="hide" data-rid="${r.reportId}" data-sid="${r.spotId}">✕ 제외 승인</button>`}
            <button type="button" class="btn-outline-sm" data-admin-act="dismiss" data-rid="${r.reportId}" data-sid="${r.spotId}">${r.type === "register_request" ? "확인 완료" : "기각"}</button>
          </div>
        </div>
      `
      )
      .join("");
  }
  const wasHidden = els.adminInboxOverlay.classList.contains("hidden");
  els.adminInboxOverlay.classList.remove("hidden");
  if (wasHidden) pushOverlayHistory("adminInbox");
}

function closeAdminInboxModal(fromPopState = false) {
  if (!els.adminInboxOverlay || els.adminInboxOverlay.classList.contains("hidden")) return;
  els.adminInboxOverlay.classList.add("hidden");
  popOverlayHistoryIfNeeded(fromPopState);
}

// Render Bookmark Statistics Modal
function openStatsModal() {
  const totalLikes = state.allSpots.reduce((sum, s) => sum + getSpotLikeCount(s.id), 0);
  const likedSpots = state.allSpots
    .filter((s) => getSpotLikeCount(s.id) > 0)
    .sort((a, b) => getSpotLikeCount(b.id) - getSpotLikeCount(a.id) || b.hiddenScore - a.hiddenScore);

  const guCounts = {};
  state.allSpots.forEach((s) => {
    const c = getSpotLikeCount(s.id);
    if (c > 0) guCounts[s.gu] = (guCounts[s.gu] || 0) + c;
  });
  const guEntries = Object.entries(guCounts).sort((a, b) => b[1] - a[1]);
  const maxGuVal = guEntries[0]?.[1] || 1;

  const topHtml = likedSpots.length
    ? likedSpots
        .slice(0, 5)
        .map(
          (s, idx) => `
          <div class="top-like-item" data-jump-id="${s.id}">
            <span class="top-rank">${idx + 1}</span>
            <div class="top-info">
              <strong>${escapeHtml(s.name)}</strong>
              <span>${escapeHtml(s.gu)} ${escapeHtml(s.dong)} · 네이버 리뷰 ${s.naverReviewCount}개 · 찐지수 ${s.hiddenScore}</span>
            </div>
            <span class="top-count">♥ ${getSpotLikeCount(s.id)}</span>
          </div>
        `
        )
        .join("")
    : `<p style="font-size:13px;color:var(--ink-muted);padding:12px 0;">아직 찜된 맛집이 없어요. 마음에 드는 숨은 맛집의 ♡ 버튼을 눌러 찜 통계를 쌓아보세요!</p>`;

  const guBarsHtml = guEntries.length
    ? guEntries
        .map(
          ([gu, cnt]) => `
          <div class="gu-bar-row">
            <strong>${escapeHtml(gu)}</strong>
            <div class="gu-bar-track"><div class="gu-bar-fill" style="width:${Math.round((cnt / maxGuVal) * 100)}%"></div></div>
            <span>${cnt}찜</span>
          </div>
        `
        )
        .join("")
    : `<p style="font-size:12.5px;color:var(--ink-light);">찜이 쌓이면 부산 구별 인기 분포가 자동으로 계산됩니다.</p>`;

  els.statsModalBody.innerHTML = `
    <div class="stats-kpi-row">
      <div class="kpi-box"><span>전체 누적 찜</span><strong>${totalLikes}</strong></div>
      <div class="kpi-box"><span>찜 받은 맛집</span><strong>${likedSpots.length}곳</strong></div>
      <div class="kpi-box"><span>등록된 찐맛집</span><strong>${state.allSpots.length}곳</strong></div>
    </div>

    <div class="stats-block">
      <h3>🔥 사용자 찜 인기 TOP 5</h3>
      <div class="top-like-list">${topHtml}</div>
    </div>

    <div class="stats-block">
      <h3>📍 부산 구별 찜 분포</h3>
      <div class="gu-bar-list">${guBarsHtml}</div>
    </div>

    <div class="stats-note">
      현재는 내 브라우저의 찜 기록을 기준으로 집계됩니다. 무료 공개 배포 시 <strong>Supabase 무료 DB</strong>를 연결하면 모든 방문자의 찜이 실시간으로 합산되어 공유 통계로 작동합니다.
    </div>
  `;

  const wasHidden = els.statsModalOverlay.classList.contains("hidden");
  els.statsModalOverlay.classList.remove("hidden");
  if (wasHidden) pushOverlayHistory("statsModal");
}

function closeStatsModal(fromPopState = false) {
  if (els.statsModalOverlay.classList.contains("hidden")) return;
  els.statsModalOverlay.classList.add("hidden");
  popOverlayHistoryIfNeeded(fromPopState);
}

function resetAllFilters() {
  state.selectedSource = "all";
  state.includeGraduated = true;
  state.standaloneOnly = false;
  state.selectedGu = "전체";
  state.selectedDong = "전체";
  state.selectedCategory = "전체";
  state.maxReviews = 300;
  state.max6mReviews = 999;
  state.minPositiveRate = 0;
  state.searchQuery = "";
  state.bookmarksOnly = false;
  state.sortBy = "score";

  els.sourceTabs.forEach((t) => t.classList.toggle("active", t.dataset.source === "all"));
  if (els.includeGraduatedCheck) els.includeGraduatedCheck.checked = true;
  if (els.standaloneOnlyCheck) els.standaloneOnlyCheck.checked = false;
  els.guSelect.value = "전체";
  updateDongSelect("전체");
  els.searchInput.value = "";
  els.clearSearchBtn.classList.add("hidden");
  els.maxReviewsSlider.value = 300;
  els.maxReviewsValue.textContent = "300개+ (전체)";
  els.sortSelect.value = "score";
  els.bookmarkFilterBtn.classList.remove("active");

  document.querySelectorAll("#guQuickChips .chip").forEach((c) => {
    c.classList.toggle("active", c.dataset.gu === "전체");
  });
  document.querySelectorAll("#categoryChips .chip").forEach((c) => {
    c.classList.toggle("active", c.dataset.cat === "전체");
  });
  els.max6mPills.forEach((p) => {
    p.classList.toggle("active", p.dataset.max6m === "999");
  });
  els.positivePills.forEach((p) => {
    p.classList.toggle("active", p.dataset.minPos === "0");
  });

  applyFilters();
  flyToRegion("전체", "전체");
}

// Modal & Pick-on-Map flow
function openAddModal() {
  const wasHidden = els.addModalOverlay.classList.contains("hidden");
  els.addModalOverlay.classList.remove("hidden");
  if (wasHidden) pushOverlayHistory("addModal");
}

function closeAddModal(fromPopState = false) {
  const wasOpen = !els.addModalOverlay.classList.contains("hidden");
  els.addModalOverlay.classList.add("hidden");
  exitPickLocationMode(false);
  if (wasOpen) popOverlayHistoryIfNeeded(fromPopState);
}

function enterPickLocationMode() {
  state.pickingLocation = true;
  els.addModalOverlay.classList.add("hidden");
  els.pickLocationBanner.classList.remove("hidden");
  if (window.innerWidth <= 900) {
    setMobileView("map");
  }
  const gu = els.formGu.value;
  const dong = els.formDong.value;
  flyToRegion(gu, dong);
}

function exitPickLocationMode(reopenModal) {
  state.pickingLocation = false;
  els.pickLocationBanner.classList.add("hidden");
  if (reopenModal) {
    els.addModalOverlay.classList.remove("hidden");
  }
}

function handleAddSpotSubmit(e) {
  e.preventDefault();
  const gu = els.formGu.value;
  const dong = els.formDong.value || "";
  const name = els.formName.value.trim();
  const note = els.formNote.value.trim();

  if (!name || !note) return;

  state.adminReports.unshift({
    reportId: `req-${Date.now()}`,
    spotId: "",
    spotName: name,
    gu,
    dong,
    type: "register_request",
    reason: note,
    createdAt: new Date().toISOString().slice(0, 16).replace("T", " ")
  });
  saveAdminReports();

  els.addSpotForm.reset();
  closeAddModal();
  showToast(`'${name}' 등록 요청이 관리자에게 접수되었습니다! 검토 후 반영됩니다.`);
}

// Mobile View Switcher
function setMobileView(mode) {
  const isMap = mode === "map";
  els.workspace.classList.toggle("mobile-map-active", isMap);
  els.mobileListTab.classList.toggle("active", !isMap);
  els.mobileMapTab.classList.toggle("active", isMap);
  if (isMap && map) {
    const applyMapLayout = () => {
      try {
        map.invalidateSize(true);
        if (pendingMapView) {
          const pv = pendingMapView;
          pendingMapView = null;
          if (pv.bounds) {
            map.fitBounds(pv.bounds, { padding: [44, 44], maxZoom: 15, animate: false });
          } else if (pv.center) {
            map.setView(pv.center, pv.zoom, { animate: false });
          }
        }
      } catch {}
    };
    setTimeout(applyMapLayout, 60);
    setTimeout(() => {
      try { map.invalidateSize(true); } catch {}
    }, 280);
  }
}

// Event Listeners
function bindEvents() {
  // Search
  els.searchInput.addEventListener("input", (e) => {
    state.searchQuery = e.target.value;
    els.clearSearchBtn.classList.toggle("hidden", !state.searchQuery);
    applyFilters();
  });

  els.clearSearchBtn.addEventListener("click", () => {
    state.searchQuery = "";
    els.searchInput.value = "";
    els.clearSearchBtn.classList.add("hidden");
    applyFilters();
  });

  // Source mode tabs (전체 / 3중 조합 / 네이버 단독 / 구글 단독)
  els.sourceTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      state.selectedSource = tab.dataset.source;
      els.sourceTabs.forEach((t) => t.classList.toggle("active", t === tab));
      applyFilters();
    });
  });

  els.includeGraduatedCheck.addEventListener("change", (e) => {
    state.includeGraduated = e.target.checked;
    applyFilters();
  });

  if (els.standaloneOnlyCheck) {
    els.standaloneOnlyCheck.addEventListener("change", (e) => {
      state.standaloneOnly = e.target.checked;
      applyFilters();
    });
  }

  // Bookmark stats modal
  els.openStatsModalBtn.addEventListener("click", openStatsModal);
  els.closeStatsModalBtn.addEventListener("click", () => closeStatsModal(false));
  els.statsModalOverlay.addEventListener("click", (e) => {
    if (e.target === els.statsModalOverlay) closeStatsModal(false);
    const jump = e.target.closest(".top-like-item[data-jump-id]");
    if (jump) {
      closeStatsModal(false);
      selectSpot(jump.dataset.jumpId, { panToMap: true, scrollCard: true });
    }
  });

  // Bookmark filter toggle
  els.bookmarkFilterBtn.addEventListener("click", () => {
    state.bookmarksOnly = !state.bookmarksOnly;
    els.bookmarkFilterBtn.classList.toggle("active", state.bookmarksOnly);
    applyFilters();
  });

  // Gu select
  els.guSelect.addEventListener("change", (e) => {
    const gu = e.target.value;
    state.selectedGu = gu;
    updateDongSelect(gu);
    document.querySelectorAll("#guQuickChips .chip").forEach((c) => {
      c.classList.toggle("active", c.dataset.gu === gu);
    });
    applyFilters();
    flyToRegion(gu, "전체");
  });

  // Dong select
  els.dongSelect.addEventListener("change", (e) => {
    state.selectedDong = e.target.value;
    applyFilters();
    flyToRegion(state.selectedGu, state.selectedDong);
  });

  // Quick Gu chips
  els.guQuickChips.addEventListener("click", (e) => {
    const chip = e.target.closest(".chip[data-gu]");
    if (!chip) return;
    const gu = chip.dataset.gu;
    state.selectedGu = gu;
    els.guSelect.value = gu;
    updateDongSelect(gu);
    document.querySelectorAll("#guQuickChips .chip").forEach((c) => {
      c.classList.toggle("active", c === chip);
    });
    applyFilters();
    flyToRegion(gu, "전체");
  });

  // Max reviews slider
  els.maxReviewsSlider.addEventListener("input", (e) => {
    const val = parseInt(e.target.value, 10);
    state.maxReviews = val;
    els.maxReviewsValue.textContent = val >= 300 ? "300개+ (전체)" : `${val}개 이하`;
    applyFilters();
  });

  // 6-month velocity pills
  els.max6mPills.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.max6mReviews = parseInt(btn.dataset.max6m, 10);
      els.max6mPills.forEach((b) => b.classList.toggle("active", b === btn));
      applyFilters();
    });
  });

  // Positive rate pills
  els.positivePills.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.minPositiveRate = parseInt(btn.dataset.minPos, 10);
      els.positivePills.forEach((b) => b.classList.toggle("active", b === btn));
      applyFilters();
    });
  });

  // Category chips
  els.categoryChips.addEventListener("click", (e) => {
    const chip = e.target.closest(".chip[data-cat]");
    if (!chip) return;
    state.selectedCategory = chip.dataset.cat;
    document.querySelectorAll("#categoryChips .chip").forEach((c) => {
      c.classList.toggle("active", c === chip);
    });
    applyFilters();
  });

  // Sort select
  els.sortSelect.addEventListener("change", (e) => {
    state.sortBy = e.target.value;
    applyFilters();
  });

  // Reset filters
  els.resetAllFiltersBtn.addEventListener("click", resetAllFilters);

  // Close demo notice
  els.closeNoticeBtn.addEventListener("click", () => {
    els.demoNotice.classList.add("hidden");
  });

  // Card list click delegation
  els.restaurantList.addEventListener("click", (e) => {
    const loadMore = e.target.closest("#loadMoreBtn");
    if (loadMore) {
      state.visibleLimit += 40;
      renderList();
      renderMarkers();
      return;
    }
    const heart = e.target.closest(".card-heart");
    if (heart) {
      e.stopPropagation();
      toggleBookmark(heart.dataset.heartId);
      return;
    }
    const card = e.target.closest(".spot-card");
    if (card) {
      selectSpot(card.dataset.id, { panToMap: true, scrollCard: false });
    }
  });

  // Drawer actions
  els.closeDrawerBtn.addEventListener("click", () => closeDetailDrawer(false));
  if (els.drawerShowOnMapBtn) {
    els.drawerShowOnMapBtn.addEventListener("click", () => {
      const id = els.drawerShowOnMapBtn.dataset.id;
      const spot = state.allSpots.find((s) => s.id === id);
      if (!spot) return;
      pendingMapView = { center: [spot.lat, spot.lng], zoom: 16 };
      setMobileView("map");
    });
  }
  els.drawerReportFamousBtn.addEventListener("click", () => {
    submitPublicReport(els.drawerReportFamousBtn.dataset.id, "famous");
  });
  els.drawerReportIssueBtn.addEventListener("click", () => {
    submitPublicReport(els.drawerReportIssueBtn.dataset.id, "issue");
  });
  if (els.openAdminInboxBtn) {
    els.openAdminInboxBtn.addEventListener("click", openAdminInboxModal);
  }
  if (els.closeAdminInboxBtn) {
    els.closeAdminInboxBtn.addEventListener("click", () => closeAdminInboxModal(false));
  }
  if (els.adminInboxOverlay) {
    els.adminInboxOverlay.addEventListener("click", (e) => {
      if (e.target === els.adminInboxOverlay) closeAdminInboxModal(false);
      const btn = e.target.closest("button[data-admin-act]");
      if (!btn) return;
      const { adminAct, rid, sid } = btn.dataset;
      const spot = state.allSpots.find((s) => s.id === sid);
      if (adminAct === "graduate" && spot) {
        spot.status = "graduated";
        state.graduatedIds.add(sid);
        localStorage.setItem(STORAGE_KEYS.GRADUATED_IDS, JSON.stringify([...state.graduatedIds]));
        showToast(`'${spot.name}' 명예졸업 승인 완료!`);
      } else if (adminAct === "hide" && spot) {
        state.hiddenIds.add(sid);
        localStorage.setItem(STORAGE_KEYS.HIDDEN_IDS, JSON.stringify([...state.hiddenIds]));
        showToast(`'${spot.name}' 목록 제외 승인 완료!`);
      }
      state.adminReports = state.adminReports.filter((r) => r.reportId !== rid);
      saveAdminReports();
      applyFilters();
      openAdminInboxModal();
    });
  }
  els.drawerGraduateBtn.addEventListener("click", () => {
    const id = els.drawerGraduateBtn.dataset.id;
    const spot = state.allSpots.find((s) => s.id === id);
    if (!spot) return;
    if (spot.status === "graduated") {
      spot.status = "hidden";
      state.graduatedIds.delete(id);
      showToast(`'${spot.name}'을(를) 숨은맛집으로 되돌렸습니다.`);
    } else {
      spot.status = "graduated";
      state.graduatedIds.add(id);
      showToast(`'${spot.name}'을(를) 🏆 명예졸업(유명맛집)으로 전환했습니다.`);
    }
    localStorage.setItem(STORAGE_KEYS.GRADUATED_IDS, JSON.stringify([...state.graduatedIds]));
    applyFilters();
    openDetailDrawer(spot);
  });
  els.drawerHideSpotBtn.addEventListener("click", () => {
    const id = els.drawerHideSpotBtn.dataset.id;
    const spot = state.allSpots.find((s) => s.id === id);
    if (!spot) return;
    state.hiddenIds.add(id);
    localStorage.setItem(STORAGE_KEYS.HIDDEN_IDS, JSON.stringify([...state.hiddenIds]));
    closeDetailDrawer();
    applyFilters();
    showToast(`'${spot.name}'을(를) 목록에서 제외했습니다.`);
  });
  els.drawerBookmarkBtn.addEventListener("click", () => {
    if (els.drawerBookmarkBtn.dataset.id) {
      toggleBookmark(els.drawerBookmarkBtn.dataset.id);
    }
  });
  els.deleteUserSpotBtn.addEventListener("click", () => {
    const id = els.deleteUserSpotBtn.dataset.id;
    if (!id) return;
    if (confirm("내가 등록한 이 맛집을 삭제할까요?")) {
      removeUserSpot(id);
      closeDetailDrawer();
      applyFilters();
      showToast("등록한 맛집을 삭제했습니다.");
    }
  });

  // Map reset view
  els.resetMapViewBtn.addEventListener("click", () => {
    flyToRegion("전체", "전체");
  });

  // Modal controls
  els.openAddModalBtn.addEventListener("click", openAddModal);
  els.closeAddModalBtn.addEventListener("click", () => closeAddModal(false));
  els.cancelAddModalBtn.addEventListener("click", () => closeAddModal(false));
  els.addModalOverlay.addEventListener("click", (e) => {
    if (e.target === els.addModalOverlay) closeAddModal(false);
  });
  els.formGu.addEventListener("change", (e) => {
    updateFormDongOptions(e.target.value);
  });
  els.addSpotForm.addEventListener("submit", handleAddSpotSubmit);

  // Mobile tabs
  els.mobileListTab.addEventListener("click", () => setMobileView("list"));
  els.mobileMapTab.addEventListener("click", () => setMobileView("map"));

  if (els.toggleMobileFiltersBtn && els.filterSection) {
    els.toggleMobileFiltersBtn.addEventListener("click", () => {
      const collapsed = els.filterSection.classList.toggle("mobile-collapsed");
      els.toggleMobileFiltersBtn.textContent = collapsed ? "상세 조건 열기 ▼" : "상세 조건 접기 ▲";
      els.toggleMobileFiltersBtn.setAttribute("aria-expanded", String(!collapsed));
    });
  }

  // Mobile/Browser Back button (뒤로가기 -> 열린 세부창/모달부터 닫기, 다시 뒤로가기 시 페이지 이탈)
  window.addEventListener("popstate", () => {
    if (suppressNextPopState) {
      suppressNextPopState = false;
      return;
    }
    if (!els.addModalOverlay.classList.contains("hidden")) {
      closeAddModal(true);
    } else if (!els.statsModalOverlay.classList.contains("hidden")) {
      closeStatsModal(true);
    } else if (els.adminInboxOverlay && !els.adminInboxOverlay.classList.contains("hidden")) {
      closeAdminInboxModal(true);
    } else if (!els.detailDrawer.classList.contains("hidden")) {
      closeDetailDrawer(true);
    }
  });

  // Escape key closes drawer or modal
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!els.addModalOverlay.classList.contains("hidden")) {
        closeAddModal();
      } else if (state.pickingLocation) {
        exitPickLocationMode(true);
      } else if (!els.detailDrawer.classList.contains("hidden")) {
        closeDetailDrawer();
      }
    }
  });
}

// Bootstrap
function init() {
  // 관리자 전용 버튼(유튜브 발굴기, 데이터 출처)은 ?admin=1 일 때만 표시 (공개 배포 시 자동 숨김)
  const isAdmin = new URLSearchParams(window.location.search).get("admin") === "1";
  if (isAdmin) {
    document.querySelectorAll(".admin-only").forEach((el) => el.classList.remove("hidden"));
  }

  loadStoredData();
  els.bookmarkCount.textContent = state.bookmarks.size;
  if (els.adminInboxCount) els.adminInboxCount.textContent = state.adminReports.length;
  initDistrictControls();
  initMap();
  bindEvents();
  applyFilters();
}

document.addEventListener("DOMContentLoaded", init);
