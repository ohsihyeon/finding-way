const places = {
  hongdae: { name: "홍대입구역", x: 126.923778, y: 37.556748 },
  gangnam: { name: "강남역", x: 127.027621, y: 37.497942 },
  seoul: { name: "서울역", x: 126.972559, y: 37.554678 },
  home: { name: "집", x: 126.93687, y: 37.56138 },
  work: { name: "회사", x: 127.03962, y: 37.50112 },
  jamsil: { name: "잠실역", x: 127.100159, y: 37.513305 },
  yongsan: { name: "용산역", x: 126.964775, y: 37.529849 },
};

const sampleRoutes = [
  {
    name: "2호선 중심 빠른 경로",
    duration: 37,
    transfer: 1,
    walk: 8,
    fare: "1,550원",
    arrival: "오후 3:42",
    badge: "추천",
    tags: ["가장 빠름", "환승 1회", "도보 8분"],
    segments: [
      { type: "walk", label: "도보", minutes: 4, from: "출발지", to: "홍대입구역 8번 출구", detail: "약 260m 이동" },
      { type: "subway", label: "2호선", minutes: 24, from: "홍대입구역", to: "교대역", detail: "내선순환 · 12개 역 이동" },
      { type: "subway", label: "2호선", minutes: 5, from: "교대역", to: "강남역", detail: "같은 승강장 방향 확인" },
      { type: "walk", label: "도보", minutes: 4, from: "강남역 11번 출구", to: "도착지", detail: "약 310m 이동" },
    ],
  },
  {
    name: "도보 적은 환승 경로",
    duration: 43,
    transfer: 1,
    walk: 4,
    fare: "1,550원",
    arrival: "오후 3:48",
    badge: "덜 걷기",
    tags: ["도보 4분", "계단 적음", "막차 여유"],
    segments: [
      { type: "walk", label: "도보", minutes: 2, from: "출발지", to: "홍대입구역", detail: "가까운 출입구 이용" },
      { type: "subway", label: "공항철도", minutes: 8, from: "홍대입구역", to: "공덕역", detail: "서울역 방향" },
      { type: "subway", label: "6호선", minutes: 19, from: "공덕역", to: "약수역", detail: "환승 통로 약 2분" },
      { type: "bus", label: "740", minutes: 12, from: "약수역 정류장", to: "강남역", detail: "실시간 도착 6분 후" },
      { type: "walk", label: "도보", minutes: 2, from: "강남역 정류장", to: "도착지", detail: "횡단보도 1회" },
    ],
  },
  {
    name: "환승 없는 버스 경로",
    duration: 52,
    transfer: 0,
    walk: 7,
    fare: "1,500원",
    arrival: "오후 3:57",
    badge: "편한 이동",
    tags: ["환승 없음", "좌석 가능", "교통상황 변동"],
    segments: [
      { type: "walk", label: "도보", minutes: 3, from: "출발지", to: "홍대입구 정류장", detail: "중앙차로 정류장" },
      { type: "bus", label: "간선 740", minutes: 45, from: "홍대입구", to: "강남역", detail: "한남대교 경유 · 교통상황 반영" },
      { type: "walk", label: "도보", minutes: 4, from: "강남역 정류장", to: "도착지", detail: "약 280m 이동" },
    ],
  },
  {
    name: "막차 여유 경로",
    duration: 41,
    transfer: 1,
    walk: 9,
    fare: "1,550원",
    arrival: "오후 3:46",
    badge: "막차 안전",
    tags: ["막차 42분 여유", "배차 안정", "환승 1회"],
    segments: [
      { type: "walk", label: "도보", minutes: 5, from: "출발지", to: "홍대입구역", detail: "큰길 위주 이동" },
      { type: "subway", label: "2호선", minutes: 28, from: "홍대입구역", to: "역삼역", detail: "막차 연결 여유 있음" },
      { type: "bus", label: "마을버스", minutes: 4, from: "역삼역", to: "강남역", detail: "정류장 도착 4분 후" },
      { type: "walk", label: "도보", minutes: 4, from: "강남역", to: "도착지", detail: "약 300m 이동" },
    ],
  },
];

const state = {
  mode: "transit",
  filter: "balanced",
  selectedIndex: 0,
  routes: sampleRoutes,
  usingApi: false,
};

const originInput = document.querySelector("#originInput");
const destinationInput = document.querySelector("#destinationInput");
const timeMode = document.querySelector("#timeMode");
const routeList = document.querySelector("#routeList");
const resultCount = document.querySelector("#resultCount");
const routeSummary = document.querySelector("#routeSummary");
const selectedRouteName = document.querySelector("#selectedRouteName");
const detailTitle = document.querySelector("#detailTitle");
const detailBadge = document.querySelector("#detailBadge");
const detailStats = document.querySelector("#detailStats");
const routeSteps = document.querySelector("#routeSteps");
const segmentBar = document.querySelector("#segmentBar");
const apiStatus = document.querySelector("#apiStatus");

function initPlaces() {
  const options = Object.entries(places)
    .map(([key, place]) => `<option value="${key}">${place.name}</option>`)
    .join("");
  originInput.innerHTML = options;
  destinationInput.innerHTML = options;
  originInput.value = "hongdae";
  destinationInput.value = "gangnam";
}

function selectedPlace(select) {
  return places[select.value] || places.hongdae;
}

function modeLabel(mode) {
  return { transit: "대중교통", car: "자동차", walk: "도보", bike: "자전거" }[mode] || "대중교통";
}

function sortedRoutes() {
  const routes = [...state.routes];
  if (state.filter === "fast") return routes.sort((a, b) => a.duration - b.duration);
  if (state.filter === "lessWalk") return routes.sort((a, b) => a.walk - b.walk || a.duration - b.duration);
  if (state.filter === "fewTransfer") return routes.sort((a, b) => a.transfer - b.transfer || a.duration - b.duration);
  if (state.filter === "lastTrain") {
    return routes.sort((a, b) => Number(b.badge.includes("막차")) - Number(a.badge.includes("막차")) || a.duration - b.duration);
  }
  return routes.sort((a, b) => scoreRoute(a) - scoreRoute(b));
}

function scoreRoute(route) {
  return route.duration + route.transfer * 6 + route.walk * 0.8 - (route.badge === "추천" ? 5 : 0);
}

function tagClass(tag) {
  if (tag.includes("막차") || tag.includes("안정") || tag.includes("계단")) return "green";
  if (tag.includes("변동") || tag.includes("좌석")) return "yellow";
  if (tag.includes("가장")) return "red";
  return "";
}

function segmentIcon(type) {
  if (type === "subway") return "지하철";
  if (type === "bus") return "버스";
  return "도보";
}

function segmentColor(type) {
  if (type === "subway") return "subway";
  if (type === "bus") return "bus";
  return "walk";
}

function normalizeRoute(route, index) {
  if (route.segments) return route;
  const steps = route.steps || [];
  return {
    ...route,
    arrival: route.arrival || "도착 시간 계산 중",
    segments: steps.map(([from, detail], stepIndex) => ({
      type: stepIndex === 0 || stepIndex === steps.length - 1 ? "walk" : detail.includes("버스") ? "bus" : "subway",
      label: detail.includes("버스") ? "버스" : detail.includes("도보") ? "도보" : "대중교통",
      minutes: Math.max(2, Math.round((route.duration || 30) / Math.max(steps.length, 1))),
      from,
      to: stepIndex === steps.length - 1 ? "도착지" : steps[stepIndex + 1]?.[0] || `구간 ${index + 1}`,
      detail,
    })),
  };
}

async function fetchRoutes() {
  const origin = selectedPlace(originInput);
  const destination = selectedPlace(destinationInput);

  if (state.mode !== "transit") {
    state.routes = buildNonTransitRoutes(origin, destination);
    state.usingApi = false;
    apiStatus.textContent = `${modeLabel(state.mode)} 경로는 샘플 계산으로 보여주고 있어요.`;
    renderRoutes();
    return;
  }

  apiStatus.textContent = "대중교통 경로를 확인하는 중...";
  apiStatus.classList.remove("is-error");

  try {
    const params = new URLSearchParams({
      sx: origin.x,
      sy: origin.y,
      ex: destination.x,
      ey: destination.y,
    });
    const response = await fetch(`/api/routes?${params.toString()}`);
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.message || "API 호출 실패");

    state.routes = (payload.routes.length ? payload.routes : sampleRoutes).map(normalizeRoute);
    state.usingApi = payload.source === "odsay";
    apiStatus.textContent = state.usingApi
      ? "ODsay API 경로를 불러왔어요."
      : "API 키가 없어 샘플 경로를 보여주고 있어요.";
  } catch (error) {
    state.routes = sampleRoutes;
    state.usingApi = false;
    apiStatus.textContent = `API 연결 실패: ${error.message}. 샘플 경로로 전환했어요.`;
    apiStatus.classList.add("is-error");
  }

  state.selectedIndex = 0;
  renderRoutes();
}

function buildNonTransitRoutes(origin, destination) {
  const base = state.mode === "car" ? 31 : state.mode === "walk" ? 96 : 42;
  const type = state.mode === "car" ? "car" : state.mode === "walk" ? "walk" : "bike";
  const label = modeLabel(state.mode);
  return [
    {
      name: `${label} 추천 경로`,
      duration: base,
      transfer: 0,
      walk: state.mode === "walk" ? base : 0,
      fare: state.mode === "car" ? "통행료 없음" : "0원",
      arrival: "도착 시간 계산 중",
      badge: "샘플",
      tags: [label, "샘플 경로", "상세 API 예정"],
      segments: [
        { type, label, minutes: base, from: origin.name, to: destination.name, detail: "이동수단별 상세 경로 API 연결 예정" },
      ],
    },
  ];
}

function renderRoutes() {
  const routes = sortedRoutes();
  const origin = selectedPlace(originInput);
  const destination = selectedPlace(destinationInput);

  resultCount.textContent = `${routes.length}개`;
  routeSummary.textContent = `${origin.name}에서 ${destination.name}까지 · ${modeLabel(state.mode)} · ${timeMode.options[timeMode.selectedIndex].text}`;
  routeList.innerHTML = "";

  routes.forEach((route, index) => {
    const button = document.createElement("button");
    button.className = `route-card${index === state.selectedIndex ? " is-selected" : ""}`;
    button.type = "button";
    button.innerHTML = `
      <div class="route-card-top">
        <div>
          <span class="route-badge">${route.badge}</span>
          <strong>${route.name}</strong>
          <small>${route.arrival} 도착 · 요금 ${route.fare} · 환승 ${route.transfer}회 · 도보 ${route.walk}분</small>
        </div>
        <span class="duration">${route.duration}분</span>
      </div>
      <div class="mini-segments">
        ${route.segments.map((segment) => `<span class="${segmentColor(segment.type)}">${segment.label}</span>`).join("")}
      </div>
      <div class="tags">
        ${route.tags.map((tag) => `<span class="tag ${tagClass(tag)}">${tag}</span>`).join("")}
      </div>
    `;
    button.addEventListener("click", () => {
      state.selectedIndex = index;
      renderRoutes();
      renderDetail();
    });
    routeList.appendChild(button);
  });

  renderDetail();
}

function renderDetail() {
  const routes = sortedRoutes();
  const route = routes[state.selectedIndex] || routes[0];
  if (!route) return;

  selectedRouteName.textContent = route.name;
  detailTitle.textContent = route.name;
  detailBadge.textContent = route.badge;
  detailStats.innerHTML = `
    <span class="stat">총 ${route.duration}분</span>
    <span class="stat">환승 ${route.transfer}회</span>
    <span class="stat">도보 ${route.walk}분</span>
    <span class="stat">${route.fare}</span>
  `;
  segmentBar.innerHTML = route.segments
    .map((segment) => `<span class="${segmentColor(segment.type)}" style="flex:${Math.max(segment.minutes, 2)}">${segment.minutes}분</span>`)
    .join("");
  routeSteps.innerHTML = route.segments
    .map(
      (segment) => `
        <li class="${segmentColor(segment.type)}">
          <span class="timeline-icon">${segmentIcon(segment.type)}</span>
          <div>
            <strong>${segment.from} → ${segment.to}</strong>
            <p>${segment.label} · ${segment.minutes}분</p>
            <small>${segment.detail}</small>
          </div>
        </li>
      `,
    )
    .join("");
}

document.querySelector("#routeForm").addEventListener("submit", (event) => {
  event.preventDefault();
  fetchRoutes();
});

document.querySelector("#swapButton").addEventListener("click", () => {
  const origin = originInput.value;
  originInput.value = destinationInput.value;
  destinationInput.value = origin;
  fetchRoutes();
});

document.querySelectorAll(".mode-tab").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelector(".mode-tab.is-active").classList.remove("is-active");
    button.classList.add("is-active");
    state.mode = button.dataset.mode;
    state.selectedIndex = 0;
    fetchRoutes();
  });
});

document.querySelectorAll(".filter").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelector(".filter.is-active").classList.remove("is-active");
    button.classList.add("is-active");
    state.filter = button.dataset.filter;
    state.selectedIndex = 0;
    renderRoutes();
  });
});

document.querySelectorAll("[data-destination]").forEach((button) => {
  button.addEventListener("click", () => {
    destinationInput.value = button.dataset.destination;
    fetchRoutes();
  });
});

document.querySelector("#useCurrentLocation").addEventListener("click", () => {
  apiStatus.textContent = "현재 위치는 다음 단계에서 GPS 좌표 검색으로 연결할 예정이에요.";
});

document.querySelector("#refreshButton").addEventListener("click", fetchRoutes);
timeMode.addEventListener("change", fetchRoutes);

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

initPlaces();
fetchRoutes();
