function normalizeOdsayRoutes(payload) {
  const paths = payload?.result?.path || [];
  return paths.slice(0, 5).map((pathItem, index) => {
    const info = pathItem.info || {};
    const subPaths = pathItem.subPath || [];
    const steps = subPaths.map((segment) => {
      if (segment.trafficType === 3) {
        return [segment.startName || "Walk", `${segment.sectionTime || 0} min walk`];
      }

      const routeNames = (segment.lane || [])
        .map((lane) => lane.name || lane.busNo)
        .filter(Boolean)
        .join(", ");

      return [
        segment.startName || "Board",
        `${routeNames || "Transit"} to ${segment.endName || "destination"}`,
      ];
    });

    const transferCount = Number(info.busTransitCount || 0) + Number(info.subwayTransitCount || 0);
    const walkMinutes = Number(info.totalWalkTime || 0);
    const duration = Number(info.totalTime || 0);

    return {
      name: info.firstStartStation ? `${info.firstStartStation} route` : `Recommended route ${index + 1}`,
      duration,
      transfer: transferCount,
      walk: walkMinutes,
      fare: info.payment ? `${Number(info.payment).toLocaleString("ko-KR")}원` : "요금 정보 없음",
      badge: index === 0 ? "추천" : "대안",
      tags: [`${duration}분`, `환승 ${transferCount}회`, `도보 ${walkMinutes}분`],
      steps: steps.length ? steps : [["Route info", "No detailed steps were returned."]],
    };
  });
}

module.exports = async function handler(request, response) {
  const { sx, sy, ex, ey } = request.query;

  if (!sx || !sy || !ex || !ey) {
    response.status(400).json({ message: "Missing origin or destination coordinates." });
    return;
  }

  if (!process.env.ODSAY_API_KEY) {
    response.status(200).json({ source: "sample", routes: [] });
    return;
  }

  const apiUrl = new URL("https://api.odsay.com/v1/api/searchPubTransPathT");
  apiUrl.searchParams.set("SX", sx);
  apiUrl.searchParams.set("SY", sy);
  apiUrl.searchParams.set("EX", ex);
  apiUrl.searchParams.set("EY", ey);
  apiUrl.searchParams.set("apiKey", process.env.ODSAY_API_KEY);

  try {
    const apiResponse = await fetch(apiUrl);
    const payload = await apiResponse.json();
    if (!apiResponse.ok || payload.error) {
      response.status(502).json({ message: payload.error?.msg || "ODsay API request failed." });
      return;
    }
    response.status(200).json({ source: "odsay", routes: normalizeOdsayRoutes(payload) });
  } catch (error) {
    response.status(502).json({ message: error.message });
  }
};
