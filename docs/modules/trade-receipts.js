import { escapeHtml } from "./html.js";
import { formatGenericPickAssetLabel, parsePickAssetId } from "./values.js";

const RECENT_MS = 60 * 86400000;
const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
let loadingSample;
const rendered = new WeakMap();

function receiptId(id) {
  const pick = parsePickAssetId(id);
  return pick ? `pick:${pick.season}:${pick.round}` : id.replace(/^player:/, "");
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
  const price = id => {
    if (isPlayer(id)) return values[`player:${id}`];
    const [, year, round] = id.split(":");
    return values[`pick:${year}:r${round}:any`];
  };
  const matches = [];
  const playerIds = new Set(offer.flat().filter(isPlayer));
  for (const trade of sample.trades) {
    if (trade.accepted < now - RECENT_MS || trade.accepted > now) continue;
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

function receiptRow(match, assetName) {
  const { trade, sides, diffs } = match;
  const date = dateFormat.format(trade.accepted);
  const url = `/l/${encodeURIComponent(trade.league)}/trades?receipt=1#trade-${encodeURIComponent(trade.transaction)}`;
  const packages = sides.map(side => side.map(id => escapeHtml(assetName(id))).join(" + "));
  return `<article class="receipt-row">
    <a class="receipt-date" href="${url}" target="_blank" rel="noopener noreferrer" aria-label="View trade from ${date} in a new tab">${date} ↗</a>
    <p><strong>${packages[0]}</strong> <span class="muted">for</span> <strong>${packages[1]}</strong></p>
    <p class="receipt-note">${escapeHtml(differenceNote(diffs, assetName))}</p></article>`;
}

function showReceipts(host, shared, status, body) {
  if (!shared) {
    host.innerHTML = `<h3>Comparable trades</h3>${body}`;
    return;
  }
  // Keep the same summary while the request settles, including focus and open state.
  if (!host.querySelector(".receipt-disclosure")) {
    host.innerHTML = `<details class="receipt-disclosure"><summary>Comparable trades <span class="receipt-count"></span></summary>
      <div class="receipt-evidence"></div></details>`;
  }
  host.querySelector(".receipt-count").textContent = status;
  host.querySelector(".receipt-evidence").innerHTML = body;
}

function showSample(host, shared, sample, offer, { nameMap, values }, players) {
  const assetName = id => isPlayer(id) ? nameMap[`player:${id}`] : formatGenericPickAssetLabel(id);
  const matches = recentMatches(sample, offer, players, assetName, values);
  const shown = matches.slice(0, 3);
  const date = dateFormat.format(new Date(sample.asOf));
  const picks = shown.some(match => match.sides.some(side => side.some(id => !isPlayer(id))));
  const rows = shown.map(match => receiptRow(match, assetName));
  const count = !matches.length ? "No matches" : `${matches.length} ${matches.length === 1 ? "match" : "matches"}`;
  const note = [!shared && rows.length === 1 && "One close match.", picks && "Pick slots unreported."].filter(Boolean).join(" ");
  let evidence = '<p class="receipt-empty">No close matches in the past 60 days.</p>';
  if (rows.length && shared) {
    evidence = rows.join("");
  } else if (rows.length) {
    evidence = rows[0];
    if (rows.length > 1) evidence += `<details><summary>${rows.length - 1} more ${rows.length === 2 ? "trade" : "trades"}</summary>${rows.slice(1).join("")}</details>`;
  }
  showReceipts(host, shared, count, `<p class="receipt-source">Sleeper · 12-team Superflex PPR · Through ${date}</p>
    ${shared && matches.length > shown.length ? '<p class="receipt-note">Three closest matches shown.</p>' : ""}
    ${evidence}${note ? `<p class="receipt-note">${note}</p>` : ""}`);
}

function loadSample() {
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

export async function updateTradeReceipts(host, view, players) {
  if (!host) return;
  const offer = [view.draft.left, view.draft.right].map(side => side.map(item => receiptId(item.assetId)));
  const key = JSON.stringify(offer);
  if (rendered.get(host) === key) return;
  rendered.set(host, key);
  if (offer.some(side => !side.length)) {
    host.replaceChildren();
    return;
  }
  const shared = Boolean(host.closest('[data-shared-view="1"]'));
  showReceipts(host, shared, "Loading…", '<p class="receipt-source" role="status">Loading trades…</p>');
  try {
    const sample = await loadSample();
    if (host.isConnected && rendered.get(host) === key) showSample(host, shared, sample, offer, view.basis, players);
  } catch {
    if (!host.isConnected || rendered.get(host) !== key) return;
    showReceipts(host, shared, "Unavailable", '<p class="receipt-empty">Trade sample unavailable. <button type="button" class="link-btn">Try again</button></p>');
    host.querySelector("button").addEventListener("click", () => {
      rendered.delete(host);
      void updateTradeReceipts(host, view, players);
    }, { once: true });
  }
}
