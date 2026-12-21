import { formatGenericPickAssetLabel, parsePickAssetId } from "./values.js";

const RECENT_MS = 60 * 86400000;
const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
let loadingSample;

function receiptId(id) {
  const pick = parsePickAssetId(id);
  return pick ? `pick:${pick.season}:${pick.round}` : id.replace(/^player:/, "");
}

export function receiptAssetId(id) {
  if (typeof id !== "string") return "";
  if (/^[1-9]\d{0,11}$/.test(id)) return `player:${id}`;
  const pick = /^pick:(20\d{2}):([1-9]\d?)$/.exec(id);
  return pick ? `pick:${pick[1]}:r${pick[2]}:any` : "";
}

export function isRecentReceipt(trade, now) {
  return Number.isFinite(trade?.accepted) && trade.accepted >= now - RECENT_MS && trade.accepted <= now;
}

// An exact asset can appear twice when a manager owns multiple picks in a round.
function compareSide(offer, actual) {
  const added = actual.slice();
  const shared = [];
  const missing = [];
  for (const id of offer) {
    const index = added.indexOf(id);
    if (index < 0) missing.push(id);
    else shared.push(...added.splice(index, 1));
  }
  return { shared, missing, added };
}

const isPlayer = id => !id.startsWith("pick:");
const exact = side => !side.missing.length && !side.added.length;

// Require the same package on one side, or overlap on both sides. For a
// substituted player/round, match the return's positions and round types.
// A throw-in alone never makes two unrelated blockbusters comparable.
function compareTrade(offer, sides, assetKind, price) {
  const diffs = sides.map((side, i) => compareSide(offer[i], side));
  const edits = diffs.reduce((n, side) => n + Math.max(side.missing.length, side.added.length), 0);
  if (edits > 2) return null;
  const playerOffer = offer.some(side => side.some(isPlayer));
  const sharedPlayers = diffs.flatMap(side => side.shared.filter(isPlayer));
  if (playerOffer && !sharedPlayers.length) return null;
  // A pick-for-pick swap has no evidence about players on either side.
  if (!playerOffer && sides.some(side => side.some(isPlayer))) return null;
  // A shared player exchanged in the opposite direction is a different offer.
  if (diffs.some((side, i) => side.missing.some(id => isPlayer(id) && sides[1 - i].includes(id)))) return null;
  const bilateral = diffs.every(side => side.shared.length);
  if (!bilateral && !diffs.some(side => exact(side) && side.shared.some(isPlayer))) return null;
  for (const [i, side] of diffs.entries()) {
    if (exact(side)) continue;
    // Today's DT prices screen out throw-ins and wildly different returns.
    // They are never shown as the historical transaction's price.
    const comparableValue = (a, b) => Math.min(a, b) > 0 && Math.max(a, b) <= 2 * Math.min(a, b);
    const total = ids => ids.reduce((sum, id) => sum + price(id), 0);
    if (!comparableValue(total(offer[i]), total(sides[i]))) return null;
    const [smaller, larger] = [side.missing, side.added].sort((a, b) => a.length - b.length);
    const choices = larger.slice().sort((a, b) => price(a) - price(b));
    for (const id of smaller.slice().sort((a, b) => price(a) - price(b))) {
      const kind = assetKind(id);
      const index = choices.findIndex(other => kind && kind === assetKind(other) && comparableValue(price(id), price(other)));
      if (index < 0) return null;
      choices.splice(index, 1);
    }
  }
  return { sides, diffs, edits, sharedPlayers: sharedPlayers.length };
}

function recentMatches(sample, offer, players, assetName, values) {
  const now = Date.now();
  const assetKind = id => isPlayer(id) ? players[`player:${id}`]?.position : id.split(":")[2];
  const price = id => values[receiptAssetId(id)];
  const matches = [];
  const playerIds = new Set(offer.flat().filter(isPlayer));
  for (const trade of sample.trades) {
    if (!isRecentReceipt(trade, now)) continue;
    if (playerIds.size && !trade.sides.some(side => side.some(id => playerIds.has(id)))) continue;
    if (trade.sides.some(side => side.some(id => !assetName(id)))) continue;
    // Both receipt directions are valid. Keep the closer one for display.
    const directions = [trade.sides, [trade.sides[1], trade.sides[0]]];
    const matched = directions.map(sides => compareTrade(offer, sides, assetKind, price))
      .filter(Boolean).sort((a, b) => a.edits - b.edits || b.sharedPlayers - a.sharedPlayers)[0];
    if (matched) matches.push({ trade, ...matched });
  }
  return matches.sort((a, b) => a.edits - b.edits || b.sharedPlayers - a.sharedPlayers || b.trade.accepted - a.trade.accepted);
}

function differenceNote(diffs, assetName) {
  const changed = diffs.filter(side => !exact(side));
  const list = ids => ids.map(assetName).join(" + ");
  if (!changed.length) return diffs.some(side => side.shared.some(id => !isPlayer(id)))
    ? "Matches by player, pick year and round." : "Same players on both sides.";
  if (changed.length === 2) return `In both deals: ${list(diffs.flatMap(side => side.shared))}.`;
  const { added, missing } = changed[0];
  if (!added.length) return `This deal left out ${list(missing)}.`;
  if (!missing.length) return `This deal added ${list(added)}.`;
  return `${list(added)} in place of ${list(missing)}.`;
}

export function receiptSource(trade) {
  return `/l/${encodeURIComponent(trade.league)}/trades?receipt=1#trade-${encodeURIComponent(trade.transaction)}`;
}

function receiptRow(match, assetName) {
  const { trade, sides, diffs } = match;
  const date = dateFormat.format(trade.accepted);
  const url = receiptSource(trade);
  const packages = sides.map(side => side.map(assetName).join(" + "));
  return { url, date, packages, note: differenceNote(diffs, assetName) };
}

export function loadSample() {
  if (!loadingSample) {
    loadingSample = fetch("/data/trade-receipts.json").then(async response => {
      if (!response.ok) throw new Error("Receipts unavailable");
      const sample = await response.json();
      if (!Array.isArray(sample.trades) || !Number.isFinite(Date.parse(sample.asOf))) throw new Error("Invalid trade sample");
      return sample;
    }).catch(error => { loadingSample = null; throw error; });
  }
  return loadingSample;
}

export async function tradeReceiptEvidence(offerIds, basis, players) {
  const offer = offerIds.map(side => side.map(receiptId));
  const sample = await loadSample();
  const assetName = id => isPlayer(id) ? basis.nameMap[`player:${id}`] : formatGenericPickAssetLabel(id);
  const matches = recentMatches(sample, offer, players, assetName, basis.values);
  const shown = matches.slice(0, 3);
  return {
    date: dateFormat.format(new Date(sample.asOf)),
    count: matches.length,
    picks: shown.some(match => match.sides.some(side => side.some(id => !isPlayer(id)))),
    rows: shown.map(match => receiptRow(match, assetName)),
  };
}
