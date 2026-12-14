import { ordinal } from "./standings.js";
import { formatPickSlotLabel } from "./draft-order.js";
import { normalizePriceHistory, stampsForWindow, TREND_WINDOW_DAYS } from "./value-scale.js";

export const PLAYER_VALUES_PATH = "./data/player_values.json";
export const NFL_PLAYERS_SLIM_PATH = "./data/nfl_players_slim.json";
export const PRICE_HISTORY_INDEX_PATH = "./data/price-history/index.json";
// Prefer meta.updatedAt when a bundle has it. Otherwise the file's asOf stamp.
export function valuationUpdatedAt(bundle) {
  const meta = bundle?.meta;
  const raw = (meta && typeof meta === "object" && meta.updatedAt) || bundle?.asOf || "";
  const text = String(raw || "").trim();
  if (!text) return "";
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return text;
  return date.toISOString().slice(0, 10);
}
export const PLAYER_VALUE_MODEL_VERSION = "dynasty-football-v1";

export function isCurrentValueBoard(payload) {
  return payload?.modelVersion === PLAYER_VALUE_MODEL_VERSION && payload.valueScale === 100;
}

// Only a reader that verified the original bytes against the archival manifest
// can mark a legacy snapshot. A JSON response cannot supply this marker.
const verifiedLegacyBoards = new WeakSet();
export function legacyValueSnapshot(board, row) {
  if (!row || row.valueScale !== 10000 || board?.asOf !== row.asOf || !board?.sf ||
      (board.modelVersion && board.modelVersion !== row.modelVersion)) return null;
  const snapshot = { ...board, modelVersion: row.modelVersion, valueScale: row.valueScale };
  verifiedLegacyBoards.add(snapshot);
  return snapshot;
}

export function snapshotPrices(snapshot) {
  if (!snapshot?.sf) return null;
  if (isCurrentValueBoard(snapshot)) return pickValueBundle(snapshot);
  if (!verifiedLegacyBoards.has(snapshot)) return null;
  const { values, nameMap } = pickValueBundle(snapshot);
  return {
    values: Object.fromEntries(Object.entries(values).map(([id, value]) => [id, value / 100])),
    nameMap, legacy: true,
  };
}

// Trend and peak comparisons use the same valuation model at both endpoints.
function comparableSnapshot(snapshot, row) {
  if (!isCurrentValueBoard(snapshot) || snapshot.asOf !== row.asOf) return null;
  if (!snapshot.sf || typeof snapshot.sf !== "object" || Array.isArray(snapshot.sf) || !Object.keys(snapshot.sf).length) return null;
  return { asOf: snapshot.asOf, stamp: row.stamp, modelVersion: snapshot.modelVersion, valueScale: snapshot.valueScale, sf: snapshot.sf };
}

// The NFL draft ends in late April. After that, this year's picks are players.
export function upcomingDraftSeason(now = new Date()) {
  const date = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();
  if (month > 3 || (month === 3 && day >= 26)) return year + 1;
  return year;
}

// Generic picks on the board are only years that can still be traded.
export function tradablePickSeason(nflState = null, now = new Date()) {
  const calendar = upcomingDraftSeason(now);
  const season = Number(nflState?.league_season ?? nflState?.season);
  const type = String(nflState?.season_type || "").toLowerCase();
  if (!Number.isFinite(season) || season < 2000) return calendar;
  if (type === "regular" || type === "post" || type === "pre") return Math.max(season + 1, calendar);
  return Math.max(season, calendar);
}

// Shared default so calls without a name map reuse one lookup cache entry.
const NO_NAMES = Object.freeze({});

export function parseCsvValues(csvText) {
  const rows = String(csvText || "").trim().split("\n");
  const values = {};
  const nameMap = {};
  for (let i = 1; i < rows.length; i += 1) {
    const [assetId, rawValue, ...rawNameParts] = rows[i].split(",");
    const value = Number(rawValue);
    const name = rawNameParts.join(",").trim();
    if (assetId && Number.isFinite(value)) {
      values[assetId] = value;
      if (name) nameMap[assetId] = name;
    }
  }
  return { values, nameMap };
}

export function coerceValueMap(payload) {
  if (Array.isArray(payload)) {
    return payload.reduce((acc, item) => {
      if (item?.asset_id && Number.isFinite(item.value)) {
        acc.values[item.asset_id] = item.value;
        if (item.name) acc.nameMap[item.asset_id] = item.name;
      }
      return acc;
    }, { values: {}, nameMap: {} });
  }
  return {
    values: payload?.values && typeof payload.values === "object" ? payload.values : payload || {},
    nameMap: payload?.nameMap && typeof payload.nameMap === "object" ? payload.nameMap : {},
  };
}

// The value file names a whole-round pick "2027 Round 2". Everywhere else
// (Describe a trade, the panes, share text) it is "2027 2nd". One name.
export function plainPickNames(names = {}) {
  const out = { ...names };
  for (const assetId of Object.keys(out)) {
    if (/^pick:\d{4}:r\d+:(any|early|mid|middle|late)$/.test(assetId)) out[assetId] = formatGenericPickAssetLabel(assetId);
  }
  return out;
}

function nameMapFrom(source) {
  return source && typeof source === "object" && !Array.isArray(source) ? source : {};
}

function formatPayload(payload) {
  return payload && typeof payload === "object" ? payload : { values: {}, nameMap: {} };
}

export function pickValueBundle(payload, format) {
  if (!payload || typeof payload !== "object") return { values: {}, nameMap: {} };
  if (payload.sf) {
    const selected = formatPayload(payload.sf);
    const values = selected?.values && typeof selected.values === "object" ? selected.values : selected || {};
    return {
      values,
      nameMap: {
        ...nameMapFrom(payload.names),
        ...nameMapFrom(selected?.nameMap),
      },
    };
  }
  return coerceValueMap(payload);
}

export function playersFromValueSnapshot(playerMeta = {}, names = {}) {
  const out = {};
  const meta = playerMeta && typeof playerMeta === "object" ? playerMeta : {};
  const nameMap = names && typeof names === "object" ? names : {};
  Object.entries(meta).forEach(([assetId, row]) => {
    if (!String(assetId).startsWith("player:") || !row || typeof row !== "object") return;
    const id = assetId.slice("player:".length);
    if (!id) return;
    const record = { player_id: id };
    const name = String(nameMap[assetId] || "").trim();
    if (name) record.full_name = name;
    const position = String(row.position || "").trim().toUpperCase();
    if (position) {
      record.position = position;
      record.fantasy_positions = [position];
    }
    const team = String(row.team || "").trim();
    if (team) record.team = team;
    const age = Number(row.age);
    if (Number.isFinite(age) && age > 0) record.age = age;
    const years = Number(row.experience);
    if (row.experience != null && Number.isFinite(years) && years >= 0) record.years_exp = years;
    out[id] = record;
  });
  return out;
}

export function playerPositionForRaw(raw) {
  return (raw?.position || raw?.fantasy_positions?.[0] || "").toUpperCase();
}

export function playerPositionForAsset(asset) {
  return playerPositionForRaw(asset?.raw);
}

export function playerAgeForAsset(asset) {
  const age = Number(asset?.raw?.age);
  return Number.isFinite(age) ? age : null;
}

export function isInactivePlayerAsset(asset) {
  if (asset?.assetType !== "player") return false;
  if (asset.raw?.active === false) return true;
  const status = String(asset.raw?.status || "").trim().toLowerCase();
  if (["retired", "reserve_retired", "reserve/did_not_report", "did_not_report"].includes(status)) {
    return true;
  }
  const team = String(asset.raw?.team || "").trim().toUpperCase();
  // Sleeper marks injured reserve "Inactive" too (Lamar Jackson on IR). A
  // player still on an NFL team is hurt, not gone; he keeps his price and rank.
  if (status === "inactive" && (!team || team === "FA")) return true;
  if (!team || team === "FA") {
    const age = playerAgeForAsset(asset);
    if (Number.isFinite(age) && age >= 30) return true;
  }
  return false;
}

// Published firsts are three thirds of the round: slots 1-4 early, 5-8 mid,
// 9-12 late in a 12-team draft. Slot 1 is the earliest pick. No slot stays "any".
export function bucketForProjectedSlot(slot, teamCount) {
  const n = Number(slot);
  const total = Number(teamCount);
  if (!Number.isFinite(n) || !Number.isFinite(total) || n < 1 || total < 1 || n > total) return "any";
  const tierSize = Math.max(1, Math.floor(total / 3));
  if (n <= tierSize) return "early";
  if (n > total - tierSize) return "late";
  return "mid";
}

function ownedPickSlot(asset) {
  const slot = Number(asset?.raw?.projectedDraftSlot ?? asset?.raw?.assignedDraftSlot);
  return Number.isFinite(slot) && slot > 0 ? slot : Number.POSITIVE_INFINITY;
}

// Highest getAssetValue first. A tie keeps the earlier projected slot, then
// the earlier round, then the nearer season. Name is only the last tiebreak.
export function compareOwnedPickValue(a, b) {
  const valueDiff = Number(b?.value) - Number(a?.value);
  if (valueDiff) return valueDiff;
  const slotDiff = ownedPickSlot(a?.asset) - ownedPickSlot(b?.asset);
  if (slotDiff) return slotDiff;
  const roundDiff = (Number(a?.asset?.raw?.round) || 99) - (Number(b?.asset?.raw?.round) || 99);
  if (roundDiff) return roundDiff;
  const seasonDiff = (Number(a?.asset?.raw?.season) || 9999) - (Number(b?.asset?.raw?.season) || 9999);
  if (seasonDiff) return seasonDiff;
  return String(a?.asset?.name || "").localeCompare(String(b?.asset?.name || ""));
}

export function chooseLeadPick(entries) {
  const rows = (Array.isArray(entries) ? entries : []).filter((entry) => (
    entry?.asset && Number.isFinite(Number(entry.value))
  ));
  rows.sort(compareOwnedPickValue);
  return rows[0]?.asset || null;
}

export function normalizePickBucket(bucket) {
  const normalized = String(bucket || "any").trim().toLowerCase();
  if (normalized === "middle") return "mid";
  return normalized || "any";
}

export function getPickBucketAliases(bucket) {
  const normalized = normalizePickBucket(bucket);
  if (normalized === "mid") return ["mid", "middle"];
  return [normalized];
}

export function formatPickBucketLabel(bucket) {
  return {
    early: "Early",
    mid: "Mid",
    late: "Late",
  }[normalizePickBucket(bucket)] || "";
}

export function parsePickRoundToken(token) {
  const normalized = String(token || "").trim().toLowerCase();
  if (!normalized) return null;
  if (/^r\d+$/.test(normalized)) return Number(normalized.slice(1));
  if (/^\d+$/.test(normalized)) return Number(normalized);
  if (/^\d+(st|nd|rd|th)$/.test(normalized)) return Number.parseInt(normalized, 10);
  return null;
}

export function parsePickAssetId(assetId) {
  if (!String(assetId || "").startsWith("pick:")) return null;
  const [, season, ...rest] = String(assetId).split(":");
  const roundToken = rest.find((part) => /^r\d+$/i.test(part) || /^\d+$/i.test(part) || /^(?:\d+)(?:st|nd|rd|th)$/i.test(part));
  const bucketToken = rest.find((part) => /^(any|early|mid|middle|late)$/i.test(part));
  const round = parsePickRoundToken(roundToken);
  if (!season || !Number.isFinite(round)) return null;
  return {
    season,
    round,
    bucket: normalizePickBucket(bucketToken || "any"),
  };
}

export function parsePickDescriptor(input) {
  const source = String(input || "").trim();
  if (!source) return null;
  const seasonMatch = source.match(/\b(20\d{2})\b/);
  const bucketMatch = source.match(/\b(early|mid|middle|late)\b/i);
  const roundMatch = source.match(/\b(\d+)(?:st|nd|rd|th)\b/i) || source.match(/\br(?:ound)?\s*(\d+)\b/i);
  const season = seasonMatch?.[1];
  const round = roundMatch ? Number(roundMatch[1]) : null;
  if (!season || !Number.isFinite(round)) return null;
  return {
    season,
    round,
    bucket: normalizePickBucket(bucketMatch?.[1] || "any"),
  };
}

// One label across prices, rankings, trade history and roster picks. A known
// or projected slot is more precise than the corresponding Early/Mid/Late tier.
export function formatPickLabel({ season, round, bucket, slot, rank, ownerName }) {
  const position = formatPickSlotLabel(round, slot);
  const tier = position ? "" : formatPickBucketLabel(bucket);
  const base = [season, tier, ordinal(round)].filter(Boolean).join(" ");
  const detail = position ? ` (${rank > 0 ? "projected " : ""}${position})` : "";
  return `${base}${detail}${ownerName ? ` via ${ownerName}` : ""}`;
}

export function formatGenericPickAssetLabel(assetId) {
  const meta = parsePickAssetId(assetId);
  return meta ? formatPickLabel(meta) : assetId;
}

export function resolvePickNameForCatalog(assetId, valueNameMap = {}) {
  if (valueNameMap[assetId]) return valueNameMap[assetId];
  return formatGenericPickAssetLabel(assetId);
}

export function buildPickValuationCatalog(values, valueNameMap = {}) {
  const catalog = [];
  Object.entries(values || {}).forEach(([assetId, value]) => {
    if (!Number.isFinite(value)) return;
    const pickMeta = parsePickAssetId(assetId) || parsePickDescriptor(valueNameMap[assetId] || assetId);
    if (!pickMeta) return;
    catalog.push({
      assetId,
      name: resolvePickNameForCatalog(assetId, valueNameMap),
      value,
      season: pickMeta.season,
      round: pickMeta.round,
      bucket: normalizePickBucket(pickMeta.bucket),
    });
  });
  return catalog;
}

export function getAssetPickBucket(asset) {
  if (asset?.assetType !== "pick") return "any";
  return normalizePickBucket(asset?.valueBucket || "any");
}

export function buildPickLookupMeta(asset) {
  if (asset?.assetType !== "pick") return null;
  const valueMeta = parsePickAssetId(asset.valueAssetId || "");
  if (valueMeta) return valueMeta;
  const assetMeta = parsePickAssetId(asset.assetId || "");
  if (assetMeta) {
    return {
      ...assetMeta,
      bucket: assetMeta.bucket === "any" ? getAssetPickBucket(asset) : assetMeta.bucket,
    };
  }
  const season = asset?.raw?.season != null ? String(asset.raw.season) : "";
  const round = Number(asset?.raw?.round);
  if (!season || !Number.isFinite(round)) return null;
  return {
    season,
    round,
    bucket: getAssetPickBucket(asset),
  };
}

export function buildPickValueLookupIds(asset) {
  const meta = buildPickLookupMeta(asset);
  if (!meta) return [];
  const ids = [];
  const seen = new Set();
  const push = (id) => {
    if (!id || seen.has(id)) return;
    seen.add(id);
    ids.push(id);
  };
  if (asset.valueAssetId) push(asset.valueAssetId);
  getPickBucketAliases(meta.bucket).forEach((bucket) => push(`pick:${meta.season}:r${meta.round}:${bucket}`));
  push(`pick:${meta.season}:r${meta.round}:any`);
  return ids;
}

const pickCatalogs = new WeakMap();

function cachedPickCatalog(values, valueNameMap) {
  if (!values || typeof values !== "object") return buildPickValuationCatalog(values, valueNameMap);
  const names = valueNameMap && typeof valueNameMap === "object" ? valueNameMap : NO_NAMES;
  let byNames = pickCatalogs.get(values);
  if (!byNames) {
    byNames = new WeakMap();
    pickCatalogs.set(values, byNames);
  }
  let catalog = byNames.get(names);
  if (!catalog) {
    catalog = buildPickValuationCatalog(values, names);
    byNames.set(names, catalog);
  }
  return catalog;
}

export function findPickCatalogValue(meta, values, valueNameMap = NO_NAMES, catalog = null) {
  if (!meta) return null;
  const list = Array.isArray(catalog) && catalog.length > 0
    ? catalog
    : cachedPickCatalog(values, valueNameMap);
  const desiredBuckets = [...getPickBucketAliases(meta.bucket), "any"];
  for (const bucket of desiredBuckets) {
    const exact = list.find((pick) =>
      pick.season === meta.season
      && pick.round === meta.round
      && pick.bucket === normalizePickBucket(bucket)
    );
    if (exact) return exact.value;
  }
  return null;
}

export function resolvePickAssetValue(asset, values, valueNameMap = NO_NAMES, catalog = null) {
  for (const candidateId of buildPickValueLookupIds(asset)) {
    if (Number.isFinite(values?.[candidateId])) return values[candidateId];
  }
  return findPickCatalogValue(buildPickLookupMeta(asset), values, valueNameMap, catalog);
}

export function normalizePlayerValueName(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function playerNameForAsset(asset) {
  return String(
    asset?.name
    || asset?.raw?.full_name
    || `${asset?.raw?.first_name || ""} ${asset?.raw?.last_name || ""}`
  ).trim();
}

// Every value lookup that misses by id falls back to a name match, so the name map is
// indexed once per map object. Maps are built whole and never edited after use.
const playerNameIndexes = new WeakMap();

function playerNameIndex(valueNameMap) {
  if (!valueNameMap || typeof valueNameMap !== "object") return null;
  const cached = playerNameIndexes.get(valueNameMap);
  if (cached) return cached;
  const index = new Map();
  for (const [assetId, label] of Object.entries(valueNameMap)) {
    if (!String(assetId).startsWith("player:")) continue;
    const key = normalizePlayerValueName(label);
    if (!key) continue;
    const assetIds = index.get(key);
    if (assetIds) assetIds.push(assetId);
    else index.set(key, [assetId]);
  }
  playerNameIndexes.set(valueNameMap, index);
  return index;
}

export function findMarketValueByPlayerName(name, values, valueNameMap = NO_NAMES) {
  const want = normalizePlayerValueName(name);
  if (!want) return null;
  const assetIds = playerNameIndex(valueNameMap)?.get(want);
  if (!assetIds) return null;
  let match = null;
  for (const assetId of assetIds) {
    const value = Number(values?.[assetId]);
    if (!Number.isFinite(value) || value <= 0) continue;
    if (match != null) return null;
    match = value;
  }
  return match;
}

const NON_OFFENSIVE_POSITIONS = new Set([
  "K", "PK", "P", "DEF", "DST", "D/ST",
  "DL", "DE", "DT", "NT", "LB", "ILB", "OLB", "MLB",
  "DB", "CB", "S", "FS", "SS", "EDGE", "IDP",
]);

function assetSkipsOffensiveNameMatch(asset) {
  const fantasy = Array.isArray(asset?.raw?.fantasy_positions) ? asset.raw.fantasy_positions : [];
  const positions = fantasy.length > 0 ? fantasy : [asset?.raw?.position].filter(Boolean);
  return positions.some((position) => NON_OFFENSIVE_POSITIONS.has(String(position || "").trim().toUpperCase()));
}

export function lookupMarketValue(asset, values, valueNameMap = NO_NAMES, catalog = null) {
  const exact = values?.[asset?.assetId];
  if (Number.isFinite(exact)) return { value: exact, estimated: exact === 0 };
  // A numeric Sleeper ID identifies one player, including an unpriced one.
  // Names can collide across NFL positions and draft classes.
  if (asset?.assetType !== "pick" && !/^player:\d+$/.test(asset?.assetId) && !assetSkipsOffensiveNameMatch(asset)) {
    const named = findMarketValueByPlayerName(playerNameForAsset(asset), values, valueNameMap);
    if (Number.isFinite(named)) return { value: named, estimated: false };
  }
  if (asset?.assetType === "pick") {
    const resolvedPickValue = resolvePickAssetValue(asset, values, valueNameMap, catalog);
    if (Number.isFinite(resolvedPickValue)) return { value: resolvedPickValue, estimated: false };
  }
  return { value: 0, estimated: true };
}

export function getAssetValue(asset, values, options = {}) {
  const {
    valueNameMap = NO_NAMES,
    pickCatalog = null,
  } = options;
  return lookupMarketValue(asset, values, valueNameMap, pickCatalog).value;
}

export function isEstimatedAsset(asset, values, options = {}) {
  const { valueNameMap = NO_NAMES, pickCatalog = null } = options;
  return lookupMarketValue(asset, values, valueNameMap, pickCatalog).estimated;
}

async function readJsonIfOk(fetchImpl, path) {
  try {
    const response = await fetchImpl(path);
    if (!response?.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

let valuationInflight = null;

export async function fetchValuationBundles(fetchImpl = globalThis.fetch) {
  if (fetchImpl === globalThis.fetch && valuationInflight) return valuationInflight;
  const job = loadValuationBundles(fetchImpl);
  if (fetchImpl !== globalThis.fetch) return job;
  valuationInflight = job.catch((err) => {
    valuationInflight = null;
    throw err;
  });
  return valuationInflight;
}

async function loadValuationBundles(fetchImpl) {
  let response = null;
  let payload = null;
  try {
    response = await fetchImpl(PLAYER_VALUES_PATH);
    if (response?.ok) payload = await response.json();
  } catch {
    payload = null;
  }
  if (!payload || typeof payload !== "object") {
    throw new Error("Independent player values did not load.");
  }
  if (!isCurrentValueBoard(payload)) {
    throw new Error(`Unsupported player-value model: ${payload.modelVersion || "missing"}`);
  }
  const sf = coerceValueMap(payload.sf || {});
  const names = plainPickNames(payload.names && typeof payload.names === "object"
    ? payload.names
    : sf.nameMap);
  const lastModified = response?.headers?.get?.("last-modified") || "";
  return {
    sf: { values: sf.values, nameMap: { ...names, ...sf.nameMap } },
    names,
    players: payload.players && typeof payload.players === "object" ? payload.players : {},
    meta: payload.meta && typeof payload.meta === "object" ? payload.meta : {},
    season: Number(payload.season),
    modelVersion: payload.modelVersion,
    valueScale: payload.valueScale,
    asOf: payload.asOf || "",
    generatedAt: payload.generatedAt || "",
    lastModified,
  };
}

// The ticker, ranking trends and league peaks share one archive per document.
// Release failed reads so a later visit to another tool can retry.
const historyReads = new Map();

function sharedHistoryRead(key, fetchImpl, load) {
  if (fetchImpl !== globalThis.fetch) return load();
  if (!historyReads.has(key)) {
    const pending = load().catch(() => null).then(result => {
      if (result == null) historyReads.delete(key);
      return result;
    });
    historyReads.set(key, pending);
  }
  return historyReads.get(key);
}

export function fetchHistoryRows(fetchImpl = globalThis.fetch) {
  return sharedHistoryRead(PRICE_HISTORY_INDEX_PATH, fetchImpl, async () => {
    const index = await readJsonIfOk(fetchImpl, PRICE_HISTORY_INDEX_PATH);
    if (!Array.isArray(index?.snapshots) || (index.schemaVersion != null && index.schemaVersion !== 1)) return null;
    return index.snapshots.filter(row => isCurrentValueBoard(row) && /^20\d{10}$/.test(row.stamp));
  });
}

export function fetchHistorySnapshot(row, fetchImpl = globalThis.fetch) {
  if (!isCurrentValueBoard(row) || !/^20\d{10}$/.test(row.stamp)) return Promise.resolve(null);
  return sharedHistoryRead(`${row.stamp}:${row.asOf}`, fetchImpl, async () => {
    const snapshot = await readJsonIfOk(fetchImpl, `./data/price-history/${row.stamp}.json`);
    return comparableSnapshot(snapshot, row);
  });
}

export async function fetchPriceHistory(fetchImpl = globalThis.fetch, { now = new Date(), days = TREND_WINDOW_DAYS } = {}) {
  const listed = await fetchHistoryRows(fetchImpl);
  if (!listed) return null;
  const needed = stampsForWindow(listed, { now, days });
  const rowsByStamp = new Map(listed.map(row => [row.stamp, row]));
  const loaded = await Promise.all(needed.map(row => fetchHistorySnapshot(rowsByStamp.get(row.stamp), fetchImpl)));
  const history = normalizePriceHistory(loaded.filter(Boolean));
  return history.snapshots.length ? history : null;
}

// Only prices on the current scale can be compared with the star threshold.
export async function fetchPeakValues(fetchImpl = globalThis.fetch) {
  const rows = await fetchHistoryRows(fetchImpl);
  if (!rows) return null;
  const snaps = await Promise.all(rows.map(row => fetchHistorySnapshot(row, fetchImpl)));
  const peaks = {};
  let since = "";
  for (const snap of snaps) {
    if (!snap?.sf) continue;
    const asOf = String(snap.asOf || "");
    if (asOf && (!since || asOf < since)) since = asOf;
    for (const [key, raw] of Object.entries(snap.sf)) {
      const value = Number(raw);
      if (key.startsWith("player:") && Number.isFinite(value) && value > (peaks[key] || 0)) peaks[key] = value;
    }
  }
  return since ? { since, peaks } : null;
}
