import { priceHundredths } from "./price-units.js";
import { TREND_WINDOW_DAYS, valuesUpdatedStatus } from "./value-scale.js";
import {
  fetchHistoryRows, fetchHistorySnapshot, fetchValuationBundles, isCurrentValueBoard, pickValueBundle,
} from "./values.js";

const DAY_MS = 24 * 60 * 60 * 1000;

function isBoardPrice(value) {
  return Number.isFinite(value) && value >= 0 && value <= 100;
}

// Compare the current board with the closing prices on the earliest available
// UTC day in its trend window. Every player must have a price on both boards.
function comparisonWindow(bundle, snapshots, now) {
  if (!isCurrentValueBoard(bundle)) return null;
  const status = valuesUpdatedStatus(bundle.asOf, now);
  if (!status || status.stale || Date.parse(status.iso) > now.getTime()) return null;
  const toDate = status.iso.slice(0, 10);
  const midnight = Date.parse(toDate);
  const earliest = midnight - TREND_WINDOW_DAYS * DAY_MS;

  let baseline = null;
  let baselineDay = Infinity;
  let baselineTime = -Infinity;
  for (const snapshot of snapshots ?? []) {
    if (!isCurrentValueBoard(snapshot)) continue;
    const time = Date.parse(snapshot.asOf);
    if (!Number.isFinite(time) || time < earliest || time >= midnight) continue;
    const day = Math.floor(time / DAY_MS);
    if (day < baselineDay || (day === baselineDay && time > baselineTime)) {
      baseline = snapshot;
      baselineDay = day;
      baselineTime = time;
    }
  }
  return baseline ? { baseline, fromDate: new Date(baselineTime).toISOString().slice(0, 10), toDate } : null;
}

function rankedRisers(bundle, baseline, { fromDate, toDate }, limit) {
  if (!baseline?.sf) return null;
  const { values, nameMap } = pickValueBundle(bundle);
  const players = [];
  let hasComparison = false;
  for (const [assetId, value] of Object.entries(values)) {
    const before = baseline.sf[assetId];
    if (!/^player:\d+$/.test(assetId) || !isBoardPrice(value) || !isBoardPrice(before) || before === 0) continue;
    const name = typeof nameMap[assetId] === "string" && nameMap[assetId].trim();
    if (!name) continue;
    hasComparison = true;
    const gain = priceHundredths(value) - priceHundredths(before);
    if (gain <= 0) continue;
    const { position = "", team = "" } = bundle.players?.[assetId] ?? {};
    players.push({ playerId: assetId.slice(7), name, position, team, from: before, value, delta: gain / 100 });
  }
  players.sort((a, b) => b.delta - a.delta || a.name.localeCompare(b.name) || a.playerId.localeCompare(b.playerId));
  const top = players.slice(0, Math.max(0, limit));
  return hasComparison ? { fromDate, toDate, players: top } : null;
}

export async function fetchMarketRisers({ limit = 8, now = new Date() } = {}) {
  const [bundle, rows] = await Promise.all([
    fetchValuationBundles().catch(() => null), fetchHistoryRows(),
  ]);
  const window = comparisonWindow(bundle, rows, now);
  if (!window) return null;
  const baseline = await fetchHistorySnapshot(window.baseline);
  return rankedRisers(bundle, baseline, window, limit);
}
