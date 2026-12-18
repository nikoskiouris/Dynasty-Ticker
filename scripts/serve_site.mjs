import { createReadStream, existsSync, statSync } from "node:fs";
import http from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { publishedPaths } from "../content/manifest.js";
import { isAssetLikePath, isSpaPath } from "../docs/modules/history-route.js";
import { createMarketHandler, isMarketFile } from "../netlify/lib/market-data.js";
import { createSharePageHandler } from "../netlify/lib/trade-share.js";
import { createTradeCardHandler } from "../netlify/lib/trade-card.js";
import { createPlayerPageHandler } from "../netlify/lib/player-share.js";
import sitemap from "../netlify/functions/sitemap.js";
import espnLeague from "../netlify/functions/espn-league.mjs";

const root = join(process.cwd(), "dist");
const port = Number(process.env.PORT || 4173);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
};

function fileAt(rel) {
  const full = normalize(join(root, rel));
  const rootPrefix = root.endsWith(sep) ? root : `${root}${sep}`;
  if (full !== root && !full.startsWith(rootPrefix)) return null;
  if (!existsSync(full) || !statSync(full).isFile()) return null;
  return full;
}

function decodePath(pathname) {
  try {
    return decodeURIComponent(String(pathname || "/").split("?")[0]);
  } catch {
    return null;
  }
}

// A real file wins. SPA_REWRITES (the same placeholder rules as netlify.toml,
// including the trailing-slash forms) fall back to leagues.html. A segment
// like x.js matches too. /api stays a 404. Everything else, including a
// /data miss, returns 404.html.
export function classifyRequest(pathname) {
  const clean = decodePath(pathname);
  if (clean == null) return { status: 400, file: null };
  if (clean === "/.netlify/functions/espn-league") return { status: 200, file: null, fn: "espn-league" };
  if (clean.startsWith("/api/") || clean.startsWith("/.netlify/")) return { status: 404, file: fileAt("/404.html") };
  if (clean === "/sitemap.xml") return { status: 200, file: null, fn: "sitemap" };
  if (isMarketFile(clean.slice(1))) return { status: 200, file: null, fn: "market" };
  // Same as netlify.toml: shared trades and their cards go to the functions.
  if (/^\/t\/[^/]+\/?$/.test(clean)) return { status: 200, file: fileAt("/shell.html"), fn: "trade-page" };
  if (/^\/og\/t\/[^/]+$/.test(clean)) return { status: 200, file: null, fn: "trade-card" };
  if (/^\/player\/[^/]+(\/[^/]+)?\/?$/.test(clean) && !isAssetLikePath(clean)) return { status: 200, file: fileAt("/shell.html"), fn: "player-page" };
  // Match the exact editorial rewrites in dist/_redirects. Netlify normalizes
  // trailing slashes. Never fall through to a 200 shell for a missing story.
  const path = clean.replace(/\/$/, "");
  if (publishedPaths.includes(path)) {
    const file = fileAt(path + ".html");
    if (file) return { status: 200, file };
  }
  // Netlify's pretty URLs serve /privacy from privacy.html. The footer links
  // /privacy and /terms, so the local server does the same.
  const staticFile = clean === "/" ? null : (fileAt(clean) || (/^\/[a-z0-9-]+$/i.test(clean) ? fileAt(`${clean}.html`) : null));
  if (staticFile) return { status: 200, file: staticFile };
  if (clean === "/") return { status: 200, file: fileAt("/index.html") };
  if (/^\/(players|trade|tape|start-sit|methodology|leagues|privacy|terms)\/$/.test(clean)) {
    return { status: 200, file: fileAt(clean.slice(0, -1) + ".html") };
  }
  if (isSpaPath(clean)) return { status: 200, file: fileAt("/leagues.html") };
  return { status: 404, file: fileAt("/404.html") };
}

async function sendResponse(res, response) {
  const headers = Object.fromEntries(response.headers.entries());
  res.writeHead(response.status, headers);
  res.end(Buffer.from(await response.arrayBuffer()));
}

export function createSiteServer(deps = {}) {
  const origin = deps.origin || `http://127.0.0.1:${port}`;
  const fns = {
    sitemap,
    "espn-league": espnLeague,
    market: createMarketHandler(),
    "trade-page": createSharePageHandler({ origin, ...deps }),
    "trade-card": createTradeCardHandler({ origin, ...deps }),
    "player-page": createPlayerPageHandler({ origin, ...deps }),
  };
  return http.createServer((req, res) => {
    let classified;
    try {
      classified = classifyRequest(new URL(req.url || "/", "http://127.0.0.1").pathname);
    } catch {
      classified = { status: 400, file: null };
    }
    if (classified.fn) {
      fns[classified.fn](new Request(new URL(req.url || "/", origin), { method: req.method }))
        .then((response) => sendResponse(res, response))
        .catch(() => {
          res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
          res.end("Function error");
        });
      return;
    }
    if (!classified.file) {
      res.writeHead(classified.status || 404, { "content-type": "text/plain; charset=utf-8" });
      res.end(classified.status === 400 ? "Bad request" : "Not found");
      return;
    }
    res.writeHead(classified.status, { "content-type": types[extname(classified.file)] || "application/octet-stream" });
    createReadStream(classified.file).pipe(res);
  });
}

const entry = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : "";
if (import.meta.url === entry) {
  const server = createSiteServer();
  server.listen(port, process.env.HOST || "127.0.0.1", () => {
    console.log(`desk http://127.0.0.1:${port}`);
  });
}
