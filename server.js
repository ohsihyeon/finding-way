const http = require("http");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const port = Number(process.env.PORT || 4174);

function loadLocalEnv() {
  const envPath = path.join(root, ".env");
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex === -1) continue;
    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim();
    if (key && !process.env[key]) process.env[key] = value;
  }
}

loadLocalEnv();

const odsayApiKey = process.env.ODSAY_API_KEY || "";

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
};

function sendJson(response, status, body) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify(body));
}

function normalizeOdsayRoutes(payload) {
  const paths = payload?.result?.path || [];
  return paths.slice(0, 5).map((pathItem, index) => {
    const info = pathItem.info || {};
    const subPaths = pathItem.subPath || [];
    const steps = subPaths.map((segment) => {
      if (segment.trafficType === 3) {
        return [segment.startName || "도보", `${segment.sectionTime || 0}분 도보 이동`];
      }
      const routeNames = (segment.lane || []).map((lane) => lane.name || lane.busNo).filter(Boolean).join(", ");
      return [
        segment.startName || "탑승",
        `${routeNames || "대중교통"} 이용 후 ${segment.endName || "하차"}까지 이동`,
      ];
    });

    return {
      name: info.firstStartStation ? `${info.firstStartStation} 출발 경로` : `추천 경로 ${index + 1}`,
      duration: Number(info.totalTime || 0),
      transfer: Number(info.busTransitCount || 0) + Number(info.subwayTransitCount || 0),
      walk: Number(info.totalWalkTime || 0),
      fare: info.payment ? `${Number(info.payment).toLocaleString("ko-KR")}원` : "요금 정보 없음",
      badge: index === 0 ? "추천" : "대안",
      tags: [
        `${info.totalTime || 0}분`,
        `환승 ${Number(info.busTransitCount || 0) + Number(info.subwayTransitCount || 0)}회`,
        `도보 ${info.totalWalkTime || 0}분`,
      ],
      steps: steps.length ? steps : [["경로 정보", "세부 이동 정보를 확인할 수 없어요."]],
    };
  });
}

async function handleRoutes(request, response, url) {
  const sx = url.searchParams.get("sx");
  const sy = url.searchParams.get("sy");
  const ex = url.searchParams.get("ex");
  const ey = url.searchParams.get("ey");

  if (!sx || !sy || !ex || !ey) {
    sendJson(response, 400, { message: "출발/도착 좌표가 필요해요." });
    return;
  }

  if (!odsayApiKey) {
    sendJson(response, 200, { source: "sample", routes: [] });
    return;
  }

  const apiUrl = new URL("https://api.odsay.com/v1/api/searchPubTransPathT");
  apiUrl.searchParams.set("SX", sx);
  apiUrl.searchParams.set("SY", sy);
  apiUrl.searchParams.set("EX", ex);
  apiUrl.searchParams.set("EY", ey);
  apiUrl.searchParams.set("apiKey", odsayApiKey);

  try {
    const apiResponse = await fetch(apiUrl);
    const payload = await apiResponse.json();
    if (!apiResponse.ok || payload.error) {
      sendJson(response, 502, { message: payload.error?.msg || "ODsay API 응답을 불러오지 못했어요." });
      return;
    }
    sendJson(response, 200, { source: "odsay", routes: normalizeOdsayRoutes(payload) });
  } catch (error) {
    sendJson(response, 502, { message: error.message });
  }
}

function serveStatic(response, pathname) {
  const requestedPath = pathname === "/" ? "/index.html" : pathname;
  const filePath = path.normalize(path.join(root, requestedPath));

  if (!filePath.startsWith(root)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      response.writeHead(404);
      response.end("Not found");
      return;
    }

    response.writeHead(200, {
      "Content-Type": mimeTypes[path.extname(filePath)] || "application/octet-stream",
    });
    response.end(content);
  });
}

const server = http.createServer((request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  if (url.pathname === "/api/routes") {
    handleRoutes(request, response, url);
    return;
  }
  serveStatic(response, decodeURIComponent(url.pathname));
});

server.listen(port, "127.0.0.1", () => {
  console.log(`편한길 서버: http://127.0.0.1:${port}`);
});
