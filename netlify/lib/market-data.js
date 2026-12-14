// Daily player values without a production deploy.
//
// The refresh workflow builds and checks docs/data/player_values.json every day
// on develop, then publishes the same files to this Netlify Blobs store
// (scripts/publish_market_blobs.mjs). /data/player_values.json and
// /data/price-history/* are rewritten to the market function, which answers
// with whichever copy is newer: the one in the store, or the one bundled with
// the last release. A release never goes backwards, and a day with no publish
// still serves the release's files.
import { createHash } from "node:crypto";
import verifiedHistory from "../../docs/data/verified-archive-index.json" with { type: "json" };
import { readFile } from "node:fs/promises";
import { priceStamp } from "../../docs/modules/trade-share.js";
import { isCurrentValueBoard } from "../../docs/modules/values.js";
import { join } from "node:path";

// A new namespace prevents older deploys and daily jobs from mixing their
// prices and immutable share archives with the independent football model.
export const MARKET_STORE = "market-data-football";
export const RECEIPTS_FILE = "data/trade-receipts.json";
export const SLIM_FILE = "data/nfl_players_slim.json";
export const MARKET_TTL_MS = 5 * 60 * 1000;

// Only these files are served. Anything else is a 404.
const ALLOWED = /^data\/(?:trade-receipts\.json|player_values\.json|nfl_players_slim\.json|price-history\/(?:index|\d{12})\.json)$/;

export function isMarketFile(rel) {
  return ALLOWED.test(String(rel || ""));
}

export async function readBundledFile(rel) {
  for (const base of [process.cwd(), join(process.cwd(), "..")]) {
    try {
      return await readFile(join(base, "docs", rel), "utf8");
    } catch {
      // try the next place
    }
  }
  return null;
}

function parse(text) {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

export function isPublishableMarketFile(rel, data) {
  if (!isMarketFile(rel) || !data) return false;
  if (rel === RECEIPTS_FILE) {
    const end = Date.parse(data.asOf);
    const ids = new Set();
    const assetId = /^(?:\d+|pick:20\d{2}:[1-9]\d?)$/;
    return Number.isFinite(end) && Array.isArray(data.trades) && data.trades.every(row => {
      if (!row || typeof row.transaction !== "string" || !/^\d+$/.test(row.transaction) || ids.has(row.transaction) ||
          typeof row.league !== "string" || !/^\d+$/.test(row.league) || !Number.isInteger(row.week) || row.week < 0 ||
          !Number.isSafeInteger(row.accepted) || row.accepted > end || row.accepted < end - 60 * 86400000 ||
          !Array.isArray(row.sides) || row.sides.length !== 2) return false;
      ids.add(row.transaction);
      return row.sides.every(side => Array.isArray(side) && side.length > 0 &&
        side.every(id => typeof id === "string" && assetId.test(id)));
    });
  }
  if (rel === SLIM_FILE) {
    const fields = data.fields;
    if (data.source !== "sleeper" || !priceStamp(data.generatedAt) || !Array.isArray(fields) ||
        !["full_name", "position", "team", "injury_status", "status"].every(key => fields.includes(key))) return false;
    const name = fields.indexOf("full_name");
    const injury = fields.indexOf("injury_status");
    const rows = Object.values(data.players || {});
    return rows.length >= 300 && rows.every(row =>
      Array.isArray(row) && typeof row[name] === "string" && typeof row[injury] === "string");
  }
  if (rel === "data/price-history/index.json") {
    return Array.isArray(data.snapshots) && data.snapshots.length > 0 &&
      data.snapshots.every(row => isCurrentValueBoard(row) && row.stamp && row.stamp === priceStamp(row.asOf));
  }
  if (!isCurrentValueBoard(data) || !data.sf || !Object.keys(data.sf).length || !priceStamp(data.asOf)) return false;
  if (rel === "data/player_values.json") {
    return data.meta?.price?.method === "football-surplus" && !Object.hasOwn(data, "marketQuotes") &&
      data.players && Object.keys(data.players).length > 0 && Object.entries(data.players).every(([id, player]) =>
        player?.priceBasis === "football" && player.footballScore === data.sf[id] && !Object.hasOwn(player, "marketScore"));
  }
  return rel === `data/price-history/${priceStamp(data.asOf)}.json` &&
    Object.keys(data).every(key => ["asOf", "modelVersion", "valueScale", "sf"].includes(key));
}

// Compare only files that belong to the current price model. In particular,
// a retired archive is unavailable even if its filename matches a valid stamp.
export function newerCopy(rel, bundledText, storedText) {
  return selectSource(rel, parse(bundledText), parse(storedText));
}

function selectSource(rel, bundled, stored) {
  if (!isPublishableMarketFile(rel, stored)) return isPublishableMarketFile(rel, bundled) ? "bundled" : null;
  if (!isPublishableMarketFile(rel, bundled)) return "stored";
  if (rel === RECEIPTS_FILE || rel === SLIM_FILE || rel === "data/player_values.json") {
    const key = (p) => Date.parse(p.generatedAt || p.asOf);
    return key(stored) > key(bundled) ? "stored" : "bundled";
  }
  if (rel === "data/price-history/index.json") {
    const newest = (p) => p.snapshots.map(row => row.stamp).sort().pop();
    return newest(stored) > newest(bundled) ? "stored" : "bundled";
  }
  return "bundled";
}

// Historic share links may use these reviewed files. They never enter the
// current-model trend index or come from a remote blob.
export const verifiedArchives = new Map(verifiedHistory.snapshots.map(row => [row.stamp, row]));

export function matchesVerifiedArchive(row, text) {
  if (typeof text !== "string" || !/^20\d{10}$/.test(row?.stamp || "")) return false;
  const data = parse(text);
  return typeof data?.asOf === "string" && data.asOf === row.asOf && priceStamp(data.asOf) === row.stamp &&
    createHash("sha256").update(text).digest("hex") === row.sha256;
}

// Report the age of the data in seconds, not the time since this instance read it.
function marketTimestamp(data) {
  if (Array.isArray(data.snapshots)) return data.snapshots.reduce((latest, row) => Math.max(latest, Date.parse(row.asOf)), 0);
  return Date.parse(data.asOf || data.generatedAt);
}

const cache = new Map();

export async function readMarketFile(rel, { store = null, now = Date.now(), readBundled = readBundledFile } = {}) {
  if (!isMarketFile(rel)) return null;
  const hit = cache.get(rel);
  if (hit && now - hit.at < MARKET_TTL_MS) return hit.value;
  const stamp = /^data\/price-history\/(\d{12})\.json$/.exec(rel)?.[1];
  const verified = verifiedArchives.get(stamp);
  if (verified) {
    const text = await readBundled(`data/verified-archives/${stamp}.json`);
    if (!matchesVerifiedArchive(verified, text)) return null;
    const value = { text, source: "verified", timestamp: Date.parse(verified.asOf), etag: `W/"${verified.sha256}"` };
    cache.set(rel, { at: now, value });
    return value;
  }
  // Keep a previously published board through a transient Blobs outage.
  const previousStored = hit?.value.source === "stored" ? hit.value.text : null;
  const [bundledText, storedText] = await Promise.all([
    readBundled(rel),
    store ? store.get(rel, { type: "text" }).catch(() => {
      console.warn("Market store read failed, using an available cached or bundled copy", rel);
      return previousStored;
    }) : previousStored,
  ]);
  const bundled = parse(bundledText);
  const stored = parse(storedText);
  const pick = selectSource(rel, bundled, stored);
  if (!pick) return null;
  const text = pick === "stored" ? storedText : bundledText;
  const etag = `W/"${createHash("sha256").update(text).digest("base64url")}"`;
  const timestamp = marketTimestamp(pick === "stored" ? stored : bundled);
  const value = { text, source: pick, timestamp, etag };
  cache.set(rel, { at: now, value });
  return value;
}

export function createMarketHandler({ getStore = () => null } = {}) {
  return async function marketHandler(req) {
    const url = new URL(req.url);
    // A Netlify rewrite hands the function the original request URL
    // (/data/player_values.json), not the rewrite target, so read the file
    // from the path. ?file= still works for a direct call.
    const fromPath = url.pathname.replace(/^\/+/, "");
    const publicPath = fromPath.startsWith("data/");
    const rel = publicPath
      ? fromPath
      : `data/${String(url.searchParams.get("file") || "").replace(/^\/+/, "")}`;
    if (!isMarketFile(rel)) return new Response("Not found", { status: 404 });
    let store = null;
    try {
      store = getStore();
    } catch {
      console.warn("Market store unavailable, using an available cached or bundled copy", rel);
    }
    const file = await readMarketFile(rel, { store });
    if (!file) return new Response("Not found", { status: 404 });
    const dated = /^data\/price-history\/\d{12}\.json$/.test(rel);
    const headers = {
      "content-type": "application/json; charset=utf-8",
      "netlify-vary": publicPath ? "query=v" : "query=file|v",
      "cache-control": dated ? "public, max-age=31536000, immutable" : "public, max-age=0, must-revalidate",
      "netlify-cdn-cache-control": dated
        ? "public, max-age=31536000, immutable, durable"
        : "public, max-age=300, stale-while-revalidate=60, durable",
      "x-market-source": file.source,
      "x-market-age": String(Math.max(0, Math.floor((Date.now() - file.timestamp) / 1000))),
      etag: file.etag,
    };
    const validators = (req.headers.get("if-none-match") || "").split(",").map(token => token.trim());
    const canRevalidate = req.method === "GET" || req.method === "HEAD";
    if (canRevalidate && validators.some(tag => tag === "*" || tag.replace(/^W\//, "") === file.etag.slice(2))) {
      return new Response(null, { status: 304, headers });
    }
    return new Response(req.method === "HEAD" ? null : file.text, { headers });
  };
}
