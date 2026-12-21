import { DEFAULT_PAGE, DEFAULT_ROOMS } from "./constants.js";
import { decodeTradeShare } from "./trade-share.js";
import { isAssetLikePath } from "./asset-path.js";

export { ASSET_404_PREFIXES, isAssetLikePath } from "./asset-path.js";

// Every pathname is built from this prefix. Empty means the site root.
export const BASE = "";

// Boot home. Unknown paths and `/` open this view.
export const HOME_PLACE = Object.freeze({
  page: DEFAULT_PAGE,
  room: DEFAULT_ROOMS[DEFAULT_PAGE],
});

// One line per route. Add a future section by appending a line.
// :slug? is cosmetic. Closest current desk place is page + room.
export const ROUTES = Object.freeze([
  { name: "home", pattern: "/", page: "home", room: "home" },
  { name: "players", pattern: "/players", page: "trades", room: "calculator" },
  { name: "start-sit", pattern: "/start-sit", page: "start-sit", room: "comparison" },
  { name: "trade", pattern: "/trade", page: "trades", room: "calculator" },
  { name: "connect", pattern: "/connect", page: "leagues", room: "picker" },
  { name: "leagues", pattern: "/leagues", page: "leagues", room: "picker" },
  { name: "league", pattern: "/l/:leagueId", page: "league", room: "hub" },
  { name: "standings", pattern: "/l/:leagueId/standings", page: "league", room: "standings" },
  { name: "recentTrades", pattern: "/l/:leagueId/trades", page: "league", room: "trades" },
  { name: "history", pattern: "/l/:leagueId/history", page: "league", room: "history" },
  { name: "team", pattern: "/l/:leagueId/team", page: "league", room: "team" },
  { name: "ideas", pattern: "/l/:leagueId/ideas", page: "league", room: "hub" },
  { name: "player", pattern: "/player/:sleeperId/:slug?", page: "trades", room: "calculator" },
  // A shared trade. The code is the trade (see trade-share.js). It opens the
  // calculator and stays /t/<code> until the trade is edited.
  { name: "sharedTrade", pattern: "/t/:shareCode", page: "trades", room: "calculator" },
]);

const LEAGUE_ROOM_SEGMENT = Object.freeze({
  hub: "", standings: "standings", trades: "trades", history: "history",
  team: "team",
});

const ROUTE_ID = /^(?:\d{1,12}|player:\d+|pick:\d{4}:r\d+:(?:any|early|mid|late))$/;
// "0" is not a Sleeper player. Faces already skip it.
const SLEEPER_ID = /^(?!0$)\d{1,12}$/;
const LEAGUE_ID = /^\d{1,20}$/;
// A league pick is keyed by its original owner's roster id (pick:2028:r1:3).
// It rides in a /trade link with ?league= so a reload keeps it.
const ASSET_ID = /^(?:player:\d{1,12}|pick:\d{4}:r\d+:(?:any|early|mid|late|\d{1,3}))$/;

export function urlPath(...segments) {
  const base = String(BASE).replace(/\/+$/g, "");
  const tail = segments
    .flat()
    .map((part) => String(part ?? "").replace(/^\/+|\/+$/g, ""))
    .filter(Boolean);
  return tail.length ? `${base}/${tail.join("/")}` : `${base}/`;
}

export function isRankAssetId(value) {
  const token = String(value || "").trim();
  if (/^player:\d+$/.test(token)) return true;
  return /^pick:\d{4}:r\d+:(?:any|early|mid|late)$/.test(token);
}

export function isPlayerRouteId(value) {
  return ROUTE_ID.test(String(value || "").trim());
}

export function playerSlug(name) {
  return String(name || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function sleeperIdFrom(value) {
  const id = String(value || "").trim().replace(/^player:/, "");
  return SLEEPER_ID.test(id) ? id : "";
}

export function routeIdFromAsset(assetId) {
  const id = String(assetId || "").trim();
  if (/^player:\d+$/.test(id)) return id.slice("player:".length);
  if (isRankAssetId(id)) return id;
  return "";
}

export function routeIdFromPlayer(playerId) {
  const id = String(playerId || "").trim().replace(/^player:/, "");
  return isPlayerRouteId(id) ? id : "";
}

export function assetIdFromRoute(routeId) {
  const id = String(routeId || "").trim();
  if (!isPlayerRouteId(id)) return "";
  if (SLEEPER_ID.test(id)) return `player:${id}`;
  return isRankAssetId(id) ? id : "";
}

function canonicalizeAssetToken(part) {
  const id = String(part || "").trim();
  if (ASSET_ID.test(id)) return id;
  if (/^(?!0$)\d{1,12}$/.test(id)) return `player:${id}`;
  return "";
}

export function parseAssetList(raw) {
  return String(raw || "")
    .split(",")
    .map(canonicalizeAssetToken)
    .filter(Boolean);
}

function publicTradeId(id) {
  return String(id || "").replace(/^player:/, "");
}

export function tradeHref(give = [], get = [], leagueId = "", { format = "" } = {}) {
  const giveIds = parseAssetList(Array.isArray(give) ? give.join(",") : give);
  const getIds = parseAssetList(Array.isArray(get) ? get.join(",") : get);
  const bits = [];
  if (giveIds.length) bits.push(`give=${giveIds.map(publicTradeId).join(",")}`);
  if (getIds.length) bits.push(`get=${getIds.map(publicTradeId).join(",")}`);
  if (LEAGUE_ID.test(String(leagueId || ""))) bits.push(`league=${String(leagueId)}`);
  // Legacy fmt parameters are accepted on read but never written: one SF price set.
  const query = bits.join("&");
  return `${urlPath("trade")}${query ? `?${query}` : ""}`;
}

export function playerPathname(routeId, name = "") {
  const id = sleeperIdFrom(routeId);
  if (!id) return "";
  const slug = playerSlug(name);
  return slug ? urlPath("player", id, slug) : urlPath("player", id);
}

function pathBits(pathname) {
  const raw = String(pathname || "").split("?")[0];
  const base = String(BASE).replace(/\/+$/g, "");
  let path = raw || "/";
  if (base) {
    if (path !== base && !path.startsWith(`${base}/`)) return null;
    path = path.slice(base.length) || "/";
  }
  return path.split("/").filter(Boolean);
}

function decodePart(value) {
  try {
    return decodeURIComponent(String(value || ""));
  } catch {
    return "";
  }
}

function patternScore(pattern) {
  const parts = String(pattern || "").split("/").filter(Boolean);
  const fixed = parts.filter((part) => !part.startsWith(":")).length;
  return fixed * 10 + parts.length;
}

function matchPattern(bits, pattern) {
  const parts = String(pattern || "").split("/").filter(Boolean);
  const params = {};
  let index = 0;
  for (const token of parts) {
    const optional = token.endsWith("?");
    const name = token.replace(/^\??:/, "").replace(/\?$/, "");
    if (token.startsWith(":")) {
      if (index >= bits.length) {
        if (optional) return params;
        return null;
      }
      params[name] = bits[index];
      index += 1;
      continue;
    }
    if (bits[index] !== token) return null;
    index += 1;
  }
  if (index !== bits.length) return null;
  return params;
}

function blankRoute(extra = {}) {
  return {
    name: "home",
    page: HOME_PLACE.page,
    room: HOME_PLACE.room,
    leagueId: "",
    playerId: "",
    slug: "",
    give: [],
    get: [],
    next: "",
    say: "",
    format: "",
    shareCode: "",
    badShare: false,
    badLeague: false,
    badLeagueId: "",
    unknown: false,
    legacy: "",
    ...extra,
  };
}

const ORDERED_ROUTES = Object.freeze(
  [...ROUTES].sort((left, right) => patternScore(right.pattern) - patternScore(left.pattern)),
);

export function matchRoute(pathname, search = "") {
  const bits = pathBits(pathname);
  if (!bits) return null;
  // /l and /l/ have no id. That is a missing league, not the generic 404.
  if (bits.length === 1 && bits[0] === "l") {
    return blankRoute({
      name: "league",
      page: "league",
      room: "team",
      badLeague: true,
      badLeagueId: "",
    });
  }
  const params = new URLSearchParams(String(search || "").replace(/^\?/, ""));
  for (const row of ORDERED_ROUTES) {
    const found = matchPattern(bits, row.pattern);
    if (!found) continue;
    const leagueId = found.leagueId ? decodePart(found.leagueId) : "";
    const playerId = found.sleeperId ? decodePart(found.sleeperId) : "";
    const slug = found.slug ? decodePart(found.slug) : "";
    if (found.leagueId && !LEAGUE_ID.test(leagueId)) {
      // Stay on /l/… A bad id is a missing league, not an unknown page.
      return blankRoute({
        name: "league",
        page: "league",
        room: "team",
        badLeague: true,
        badLeagueId: leagueId,
      });
    }
    if (found.sleeperId && !SLEEPER_ID.test(playerId)) return null;
    if (row.name === "sharedTrade") {
      const shareCode = decodePart(found.shareCode);
      const shared = decodeTradeShare(shareCode);
      // A broken link (garbage, cut short, too long, bad date or version) opens
      // the calculator with a "broken or expired" notice instead of going home.
      if (!shared) return blankRoute({ name: "trade", page: row.page, room: row.room, badShare: true });
      return blankRoute({
        name: "trade",
        page: row.page,
        room: row.room,
        give: shared.give,
        get: shared.get,
        format: "",
        legacyFormat: shared.format === "oneQb" ? "oneQb" : "",
        shareCode,
      });
    }
    return blankRoute({
      name: row.name,
      page: row.page,
      room: row.room,
      leagueId,
      playerId,
      slug,
      give: row.name === "trade" ? parseAssetList(params.get("give")) : [],
      get: row.name === "trade" ? parseAssetList(params.get("get")) : [],
      // "/trade?say=Gibbs for Nabers": a described trade. Read once, then the URL
      // becomes the usual give/get.
      say: row.name === "trade" ? String(params.get("say") || params.get("try") || "").trim().slice(0, 300) : "",
      legacyFormat: row.name === "trade" && String(params.get("fmt") || "").toLowerCase() === "1qb" ? "oneQb" : "",
      next: row.name === "connect" ? safeNext(params.get("next")) : "",
    });
  }
  // /l/<id>/<unknown room> is still that league. Open the team, not home.
  // A dotted last segment is a file (team.js) and stays unknown.
  if (bits.length === 3 && bits[0] === "l") {
    const leagueId = decodePart(bits[1]);
    const segment = decodePart(bits[2]);
    const candidate = `/l/${leagueId}/${segment}`;
    if (LEAGUE_ID.test(leagueId) && segment && !isAssetLikePath(candidate)) {
      return blankRoute({ name: "team", page: "league", room: "team", leagueId });
    }
  }
  return null;
}

// Same-site path only. Rejects connect loops and off-site targets.
export function safeNext(value) {
  const raw = String(value || "").trim();
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return "";
  let url;
  try {
    url = new URL(raw, "http://desk.local");
  } catch {
    return "";
  }
  if (url.origin !== "http://desk.local") return "";
  const hit = matchRoute(url.pathname, url.search);
  if (!hit || hit.name === "home" || hit.name === "connect") return "";
  if (hit.name === "player") return playerPathname(hit.playerId, hit.slug);
  if (hit.name === "trade") return tradeHref(hit.give, hit.get);
  if (hit.page === "leagues") return urlPath("leagues");
  if (hit.leagueId && hit.room === "hub") return urlPath("l", hit.leagueId);
  if (hit.leagueId && LEAGUE_ROOM_SEGMENT[hit.room]) return urlPath("l", hit.leagueId, LEAGUE_ROOM_SEGMENT[hit.room]);
  return "";
}

// Removed league rooms (This week, League, Activity) open that league's
// My team. Netlify 301s the same paths in docs/_redirects; this covers the SPA.
// Old addresses (ticket 043). Each lands on the closest page of the redesign.
const REMOVED_LEAGUE_ROOM = /^\/l\/(\d{1,20})\/(week|league|activity|ideas)\/?$/;
const REMOVED_ROOM_TARGET = Object.freeze({ week: "standings", league: "", activity: "trades", ideas: "" });
const LEGACY_TOKEN_TARGET = Object.freeze({
  players: "players", player: "players", value: "players", ktc: "players", ranks: "players", rank: "players",
  playervalues: "players", "player-values": "players",
  trade: "trade", trader: "trade", trades: "trade", calculator: "trade", calc: "trade", check: "trade",
  find: "trade", ideas: "trade", match: "trade", shop: "trade",
  history: "history", hall: "history", analytics: "history", archive: "history", records: "history",
  recordbook: "history", titles: "history", seasons: "history", awards: "history", recap: "history",
  week: "standings", matchups: "standings", now: "standings", standings: "standings", scores: "standings",
  scoreboard: "standings", odds: "standings", playoffs: "standings", luck: "standings",
  team: "team", teams: "team", myteam: "team", "my-team": "team", roster: "team", lineup: "team", league: "team",
});
const LEGACY_PARAMS = ["tab", "view", "league", "sample"];

// The new address for an old link, or "" when the link is already current.
// Covers /l/:id/<removed room>, /connect, ?sample=1, and `/?tab=…&view=…&league=…`.
export function legacyRedirect(pathname = "/", search = "") {
  const path = String(pathname || "/").split("?")[0] || "/";
  const params = new URLSearchParams(String(search || "").replace(/^\?/, ""));
  const keep = () => {
    const rest = new URLSearchParams(params);
    LEGACY_PARAMS.forEach((key) => rest.delete(key));
    const query = rest.toString();
    return query ? `?${query}` : "";
  };
  const room = REMOVED_LEAGUE_ROOM.exec(path);
  if (room) {
    const segment = REMOVED_ROOM_TARGET[room[2]];
    return `${segment ? urlPath("l", room[1], segment) : urlPath("l", room[1])}${keep()}`;
  }
  if (/^\/connect\/?$/.test(path)) return urlPath("leagues");
  if (params.has("sample")) {
    if (/^\/l\/\d{1,20}/.test(path)) return `${path}${keep()}`;
    if (path === "/") return `${urlPath("leagues")}${keep()}`;
  }
  if (path !== "/") return "";
  const token = [params.get("view"), params.get("tab")]
    .map((value) => String(value || "").trim().toLowerCase())
    .find((value) => LEGACY_TOKEN_TARGET[value]);
  const leagueId = String(params.get("league") || "").trim();
  const league = LEAGUE_ID.test(leagueId) ? leagueId : "";
  const homeTab = !token && league && /^home$/i.test(String(params.get("tab") || params.get("view") || "").trim());
  const target = homeTab ? "team" : LEGACY_TOKEN_TARGET[token];
  if (!target) return "";
  if (target === "players") return `${urlPath("players")}${keep()}`;
  if (target === "trade") return `${urlPath("trade")}${keep()}`;
  if (!league) return `${urlPath("leagues")}${keep()}`;
  return `${urlPath("l", league, target)}${keep()}`;
}

// /players?pos=te: the rankings' position filter, so the link opens the same
// list. "All" is the bare /players.
const RANK_POSITION_PARAMS = Object.freeze({ qb: "QB", rb: "RB", wr: "WR", te: "TE", pick: "PICK", picks: "PICK", watchlist: "WATCHLIST" });

export function rankPositionFromSearch(search = "") {
  const params = new URLSearchParams(String(search || "").replace(/^\?/, ""));
  return RANK_POSITION_PARAMS[String(params.get("pos") || "").trim().toLowerCase()] || "";
}

export function rankPositionQuery(position = "") {
  const key = String(position || "").toUpperCase();
  if (key === "PICK") return "?pos=picks";
  return Object.values(RANK_POSITION_PARAMS).includes(key) ? `?pos=${key.toLowerCase()}` : "";
}

// Legacy `?ranks=1` opens /players. Anything else unknown opens home.
export function resolveLocation(pathname = "/", search = "") {
  const [pathOnly, inline = ""] = String(pathname || "/").split("?");
  const params = new URLSearchParams(String(search || inline).replace(/^\?/, ""));
  if (params.get("ranks") === "1") {
    return blankRoute({ name: "players", page: "trades", room: "calculator", legacy: "ranks" });
  }
  // The sample league is gone (Nov 13, 2026). Old ?sample=1 links open League History.
  if (params.has("sample") && !/^\/l\/\d+/.test(pathOnly)) return blankRoute({ name: "leagues", page: "leagues", room: "picker", legacy: "sample" });
  const hit = matchRoute(pathOnly, search || inline) || blankRoute({ unknown: true });
  // Old player links were `?asset=<id>` on the page you were already on.
  const assetId = sleeperIdFrom(params.get("asset") || "");
  if (assetId && (hit.name === "home" || hit.name === "players" || hit.unknown)) {
    return blankRoute({ name: "player", page: "trades", room: "calculator", playerId: assetId, legacy: "asset" });
  }
  return hit;
}

// Keep a connected league on routes that do not already name it.
// Home (`/`) stays bare so a cold home visit does not reopen a league.
function rememberLeague(path, leagueId) {
  const id = String(leagueId || "");
  if (!path || path === urlPath() || !LEAGUE_ID.test(id)) return path;
  const leagueRoot = urlPath("l", id);
  if (path === leagueRoot || path.startsWith(`${leagueRoot}/`) || path.startsWith(`${leagueRoot}?`)) return path;
  const [pathname, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  if (params.get("league") === id) return path;
  params.set("league", id);
  const next = params.toString();
  return next ? `${pathname}?${next}` : pathname;
}

export function pathForPlace({
  page = "",
  room = "",
  tab = "",
  view = "",
  playerId = "",
  playerName = "",
  leagueId = "",
  give = [],
  get = [],
  shareCode = "",
  landing = false,
  playersBoard = false,
  format = "",
  lensRosterId = null,
  rankPosition = "",
} = {}) {
  const placePage = page || tab;
  const placeRoom = room || view;
  const sleeperId = sleeperIdFrom(playerId);
  let href = "";
  // An opened shared link keeps /t/<code> in the address bar while the trade is
  // unchanged, so copying the URL shares the same trade (and its date).
  if (!sleeperId && !playersBoard && placePage === "trades" && placeRoom === "calculator" && shareCode && decodeTradeShare(shareCode)) {
    return urlPath("t", shareCode);
  }
  const leagueSegment = placePage === "league" ? LEAGUE_ROOM_SEGMENT[placeRoom] : "";
  if (placePage === "home") return urlPath();
  if (placePage === "start-sit") return urlPath("start-sit");
  if (placePage === "leagues") return urlPath("leagues");
  if (placePage === "league" && placeRoom === "hub" && LEAGUE_ID.test(String(leagueId || ""))) return urlPath("l", leagueId);
  if (sleeperId) href = playerPathname(sleeperId, playerName);
  else if (placePage === "trades" && placeRoom === "calculator" && landing && !give.length && !get.length) href = urlPath();
  // Player Rankings is its own page: /players stays /players even with a saved
  // trade draft (the draft waits on /trade).
  else if (placePage === "trades" && placeRoom === "calculator" && playersBoard) href = `${urlPath("players")}${rankPositionQuery(rankPosition)}`;
  else if (placePage === "trades" && placeRoom === "calculator") href = tradeHref(give, get, leagueId, { format });
  else if (leagueSegment && LEAGUE_ID.test(String(leagueId || ""))) {
    href = urlPath("l", leagueId, leagueSegment);
    // Viewing another manager's team: the address names it, so reload and
    // shared links open the same team.
    const lens = Number(lensRosterId);
    if (placeRoom === "team" && Number.isFinite(lens) && lens > 0) href += `?team=${lens}`;
  }
  return rememberLeague(href, leagueId);
}

// The phone menu sits on top of a player card. Back closes that layer only.
export function topOverlay({
  rail = false,
  help = false,
  player = false,
  trade = false,
} = {}) {
  if (rail) return "rail";
  if (help) return "help";
  if (player) return "player";
  if (trade) return "trade";
  return "";
}

export function playerIdFromPathname(pathname) {
  const hit = matchRoute(pathname);
  return hit?.name === "player" ? hit.playerId : "";
}

// Documented Netlify rewrites: a fixed path or one :placeholder per segment.
// A placeholder matches any single segment, including "x.js". The route
// table still rejects a non-numeric player id, and the desk sends that home.
// A league id that is not numeric stays on /l/… and says the league was not found.
// Trailing-slash forms are their own rules so /players/ is not left to the 404 catch-all.
export const SPA_REWRITES = Object.freeze([
  "/player/:id",
  "/player/:id/:slug",
  "/l/:id",
  "/l/:id/:view",
  "/players",
  "/trade",
  "/tape",
  "/start-sit",
  "/connect",
  "/leagues",
  "/leagues/",
  "/players/",
  "/trade/",
  "/tape/",
  "/start-sit/",
  "/connect/",
  "/l/:id/",
  "/l/:id/:view/",
  "/player/:id/",
  "/player/:id/:slug/",
  "/l",
  "/l/",
]);

// /t/:code is served by the trade-page function so bots get the trade's
// og: and twitter: tags without JS. The page it returns is index.html.
export const SHARE_REWRITES = Object.freeze(["/t/:code", "/t/:code/"]);

function rewriteParts(pattern) {
  const raw = String(pattern || "");
  return {
    slash: raw.length > 1 && raw.endsWith("/"),
    bits: raw.split("/").filter(Boolean),
  };
}

export function isSpaPath(pathname) {
  const raw = String(pathname || "").split("?")[0];
  if (!raw.startsWith("/")) return false;
  if (isAssetLikePath(raw)) return false;
  const path = rewriteParts(raw);
  return [...SPA_REWRITES, ...SHARE_REWRITES].some((pattern) => {
    const rule = rewriteParts(pattern);
    if (rule.slash !== path.slash || rule.bits.length !== path.bits.length) return false;
    return rule.bits.every((part, index) => part.startsWith(":") || part === path.bits[index]);
  });
}


// Cold deep links have no pushed entry, so the header arrow goes home.
export function backTarget({ pushed = false } = {}) {
  return pushed ? "history" : "home";
}

export function buildHistoryPlace({
  tab = "",
  view = "",
  playerId = "",
  overlay = "",
  selectedTradeId = "",
  selectedTradeManagerKey = "",
  scrollY = 0,
  landing = false,
} = {}) {
  const routeId = isPlayerRouteId(playerId) ? String(playerId).trim() : "";
  return {
    tab: String(tab || ""),
    view: String(view || ""),
    playerId: routeId,
    overlay: String(overlay || ""),
    selectedTradeId: String(selectedTradeId || ""),
    selectedTradeManagerKey: String(selectedTradeManagerKey || ""),
    scrollY: Number(scrollY) || 0,
    landing: Boolean(landing),
  };
}

export function historyPlaceKey(place = {}) {
  const row = buildHistoryPlace(place);
  return [
    row.tab,
    row.view,
    row.playerId,
    row.overlay,
    row.selectedTradeId,
    row.selectedTradeManagerKey,
    row.landing ? "1" : "",
  ].join("|");
}

export function sameHistoryPlace(left, right) {
  return historyPlaceKey(left) === historyPlaceKey(right);
}

// Screen changes and overlay opens push. Filters and give/get edits replace.
export function decideHistoryWrite({ current, next, mode = "replace" } = {}) {
  if (mode === "silent") return "silent";
  if (mode === "push" && !sameHistoryPlace(current, next)) return "push";
  return "replace";
}

export function selectionFromLocation({
  pathname = "/",
  historyState = null,
  parsedAsset = "",
} = {}) {
  const fromPath = playerIdFromPathname(pathname);
  const fromState = isPlayerRouteId(historyState?.playerId)
    ? String(historyState.playerId).trim().replace(/^player:/, "")
    : "";
  const routeId = fromPath || fromState;
  const assetId = assetIdFromRoute(routeId);
  const overlay = String(historyState?.overlay || "");
  const tab = String(historyState?.tab || "");
  const view = String(historyState?.view || "");
  const sheet = Boolean(routeId) && (
    overlay === "help"
    || (!fromPath && overlay === "player" && tab === "league" && view === "team")
  );
  const rankAsset = assetId && !sheet
    ? assetId
    : (!routeId && isRankAssetId(parsedAsset) ? String(parsedAsset) : "");
  const sheetId = sheet ? routeId.replace(/^player:/, "") : "";
  return {
    rankAssetId: rankAsset,
    sheetPlayerId: isPlayerRouteId(sheetId) ? sheetId : "",
    helpOpen: overlay === "help",
    railOpen: overlay === "rail",
    playerOpen: Boolean(fromPath) && !sheet && overlay !== "rail",
  };
}
