import { roundPrice } from "./price-units.js";
import { formatNumber, ownerPossessive } from "./html.js";
import { gradeTrade, tradeAssets } from "./trade-grade.js";
import { loadTradeDatePrices } from "./trade-date-price.js";
import { resolveRosterIdentity } from "./franchise.js";
import { parseAssetList, tradeHref } from "./history-route.js";
import { TIER_LABELS } from "./verdict-copy.js";

const text = (value) => String(value ?? "").trim();
const fullName = (raw) => text(raw?.full_name || [raw?.first_name, raw?.last_name].filter(Boolean).join(" "));
const playerLabel = (playerId, { valueNames = {}, players = {} } = {}) =>
  text(valueNames[`player:${playerId}`] || fullName(players[playerId]) || `Player ${playerId}`);
// "2026 1st (Burger King's pick)": a pick is named by its original team, not a roster number.
const pickLabel = (asset, context) => {
  const base = asset.name || asset.assetId;
  if (!asset.originalRosterId || !context.entry) return base;
  return `${base} (${ownerPossessive(rosterLabel(asset.originalRosterId, context.entry))} pick)`;
};
const assetLabel = (asset, context) => asset.kind === "player"
  ? playerLabel(asset.playerId, context)
  : asset.draftedPlayerId
    ? `${pickLabel(asset, context)} → ${playerLabel(asset.draftedPlayerId, context)} (drafted)`
    : pickLabel(asset, context);

// The calculator's column total says "incl. +31.89 extra" when the fewer,
// better pieces extra is counted; the grade uses the same total, so say so here
// too. Otherwise "Received 253.83" does not add up from the pieces listed.
function receivedExtra(side) {
  const extra = roundPrice(Number(side?.valueReceived) - Number(side?.listedReceived));
  return Number.isFinite(extra) && extra > 0 ? ` (incl. +${formatNumber(extra)} extra)` : "";
}

function rosterLabel(rosterId, entry) {
  const roster = (entry?.rosters || []).find((row) => text(row.roster_id) === text(rosterId));
  const user = (entry?.users || []).find((row) => text(row.user_id) === text(roster?.owner_id));
  return text(user?.metadata?.team_name || user?.display_name || user?.username || `Roster ${rosterId}`);
}

function priceLabel(value) {
  return Number.isFinite(value) ? formatNumber(value) : "Unavailable";
}

export function completedLeagueTrades(trades = []) {
  return (trades || [])
    .filter((trade) => trade?.type === "trade" && trade?.status === "complete")
    .slice()
    .sort((a, b) => Number(b.status_updated || b.created || 0) - Number(a.status_updated || a.created || 0));
}

const ORDINAL_WORDS = { first: "1st", second: "2nd", third: "3rd", fourth: "4th", fifth: "5th" };
function foldSearch(value) {
  return text(value).toLowerCase()
    .replace(/\b(first|second|third|fourth|fifth)s?\b/g, (word, base) => ORDINAL_WORDS[base])
    .replace(/[^a-z0-9]/g, "");
}

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});

function dateLabel(timestamp) {
  const date = new Date(Number(timestamp) || NaN);
  return Number.isFinite(date.getTime()) ? dateFormat.format(date) : "Date unavailable";
}

function managerFor(entry, rosterId, archive) {
  const roster = (entry.rosters || []).find((row) => text(row.roster_id) === text(rosterId));
  return resolveRosterIdentity(archive.franchiseIndex, {
    leagueId: entry.leagueId, rosterId, userId: roster?.owner_id,
  });
}

function selectedSeasons(archive, season) {
  return (archive?.seasons || []).filter((entry) => season === "all" || text(entry.season) === season);
}

// Search, sort and page changes reuse the same grade. A refreshed archive or
// price board can change a pick outcome or grade, even for an old transaction.
const gradeCache = new WeakMap();
function currentGrade(trade, context) {
  const { values, valueNames, archive } = context;
  const cached = gradeCache.get(trade);
  if (cached && cached.values === values && cached.valueNames === valueNames && cached.archive === archive) return cached.grade;
  const grade = gradeTrade(trade, { values, valueNames, archive });
  gradeCache.set(trade, { values, valueNames, archive, grade });
  return grade;
}

function matchingTrades(context) {
  const { archive, season, team, query } = context;
  const search = text(query).toLowerCase();
  const want = foldSearch(search);
  const rows = [];
  const seen = new Set();
  for (const entry of selectedSeasons(archive, season)) {
    for (const trade of completedLeagueTrades(archive.transactions?.[entry.season])) {
      const transactionId = text(trade.transaction_id);
      if (transactionId && seen.has(transactionId)) continue;
      if (transactionId) seen.add(transactionId);
      const graded = currentGrade(trade, context);
      if (team && !graded.sides.some((side) => managerFor(entry, side.rosterId, archive).managerKey === team.key)) continue;
      const labels = { ...context, entry };
      if (search && !graded.sides.some((side) => [...side.received, ...side.sent].some((asset) =>
        (want && foldSearch(assetLabel(asset, labels)).includes(want)) || asset.assetId.toLowerCase().includes(search)))) continue;
      const gain = graded.available ? Math.max(...graded.sides.map((side) => side.net)) : null;
      rows.push({ entry, trade, graded, gain, date: Number(trade.status_updated || trade.created) || 0 });
    }
  }
  return rows.sort((a, b) => {
    if (context.sort === "gains" && a.gain !== b.gain) {
      if (a.gain === null) return 1;
      if (b.gain === null) return -1;
      return b.gain - a.gain;
    }
    return b.date - a.date || text(b.trade.transaction_id).localeCompare(text(a.trade.transaction_id));
  });
}

function calculatorLink(trade, sides) {
  if (sides.length !== 2 || sides.some((side) => !side.received.length)
    || (trade.waiver_budget || []).some((transfer) => Number(transfer.amount) > 0)) return "";
  const complete = tradeAssets(trade).assets.every((asset) =>
    asset.sender && asset.receiver && asset.sender !== asset.receiver);
  if (!complete) return "";
  // A spent pick opens as its drafted player; do not send an incomplete trade.
  const [get, give] = sides.map((side) => side.received.map((asset) => asset.pricedAs));
  const players = [...give, ...get].filter((assetId) => assetId?.startsWith("player:"));
  if (new Set(players).size !== players.length) return "";
  const representable = [give, get].every((ids) => parseAssetList(ids.join(",")).length === ids.length);
  return representable ? tradeHref(give, get) : "";
}

// Remember an explicit price lookup when a filter or background update redraws a card.
const dateGrades = new WeakMap();
function historicGrade(trade, entry) {
  const history = dateGrades.get(trade);
  if (!history) return null;
  const grade = history.grade;
  return {
    ...history, date: dateLabel(Date.parse(history.asOf)),
    sides: (grade?.sides || []).map(side => ({
      name: rosterLabel(side.rosterId, entry), grade: side.grade,
      received: grade.historicalPricesOnly ? priceLabel(side.listedReceived) : priceLabel(side.valueReceived) + receivedExtra(side),
      sent: priceLabel(grade.historicalPricesOnly ? side.listedSent : side.valueSent),
    })),
  };
}

export async function showTradeDateGrade(button, archive, redraw) {
  const id = button.dataset.tradeDate;
  const season = button.dataset.season;
  const entry = archive?.seasons?.find((row) => text(row.season) === season);
  const trade = archive?.transactions?.[season]?.find((row) => text(row.transaction_id) === id);
  if (!entry || !trade || dateGrades.get(trade)?.loading) return;
  dateGrades.set(trade, { loading: true });
  redraw();
  try {
    const { snapshot, reason } = await loadTradeDatePrices(trade);
    const grade = snapshot ? gradeTrade(trade, { basis: "at-time", history: [snapshot] }) : null;
    dateGrades.set(trade, { grade, reason: reason || grade?.reason, asOf: snapshot?.asOf || snapshot?.date });
  } catch {
    dateGrades.set(trade, { retry: true });
  }
  redraw();
}

// Keep the most valuable pieces visible even when a deal has a long list of throw-ins.
function receivedPreview(side, context) {
  const assets = [...side.received].sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
  const names = assets.slice(0, 2).map((asset) => {
    if (asset.kind === "player") return playerLabel(asset.playerId, context);
    return asset.draftedPlayerId ? `${asset.name} → ${playerLabel(asset.draftedPlayerId, context)}` : asset.name;
  });
  if (side.faabReceived && names.length < 2) names.push(`$${formatNumber(side.faabReceived)} FAAB`);
  const rest = assets.length + (side.faabReceived ? 1 : 0) - names.length;
  const summary = names.join(" + ") || "no recorded assets";
  return `${rosterLabel(side.rosterId, context.entry)} received ${summary}${rest ? ` (+${rest} more)` : ""}`;
}

function tradeCard(row, context, rank) {
  const { entry, trade, graded, gain, date } = row;
  const labels = { ...context, entry };
  let outcome = `Today’s grade unavailable · ${graded.reason}`;
  if (graded.available) {
    const leaders = graded.sides.filter((side) => side.net === gain).map((side) => rosterLabel(side.rosterId, entry));
    if (gain === 0) outcome = "Even at today’s values";
    else if (graded.sides.length === 2) outcome = `${leaders[0]} got ${priceLabel(gain)} more at today’s values`;
    else outcome = `Largest net gain at today’s values · ${leaders.join(" & ")} (+${priceLabel(gain)})`;
  }
  const rankLabel = context.sort === "gains" && graded.available ? `#${rank} · ` : "";
  const preview = graded.sides.map(side => receivedPreview(side, labels));
  const parties = graded.sides.map(side => ({
    id: side.rosterId, name: rosterLabel(side.rosterId,entry), winner: graded.available && graded.winnerRosterId === side.rosterId,
    assets: side.received.map(asset => {
      const id = asset.kind === "player" ? asset.playerId : asset.draftedPlayerId;
      return { id, player: id && playerLabel(id,labels), pick: asset.kind !== "player" && pickLabel(asset,labels) };
    }),
    faab: side.faabReceived ? '$' + formatNumber(side.faabReceived) + ' FAAB' : '',
    received: priceLabel(side.valueReceived) + receivedExtra(side), sent: priceLabel(side.valueSent), grade: side.grade,
  }));
  const calcHref = calculatorLink(trade, graded.sides);
  const tier = graded.available ? TIER_LABELS[graded.tier] || "Multi-team" : "Ungraded";
  const total = graded.available ? graded.sides.reduce((sum, side) => sum + side.listedReceived, 0) : null;
  const size = total === null ? "" : `${priceLabel(roundPrice(total))} swapped at today’s listed prices · ${tier}`;
  const seasonLabel = String(new Date(date).getUTCFullYear()) === text(entry.season) ? "" : ` · ${entry.season} season`;
  const id = text(trade.transaction_id);
  return { id, focused: context.focusTradeId === id, title: rankLabel + outcome, date: dateLabel(date) + seasonLabel,
    season: text(entry.season), preview, parties, available: graded.available, notes: graded.notes, size, historic: historicGrade(trade,entry), calcHref };
}

function tradeRows(context) {
  const {archive, season, sort, query, team, limit=50, focusTradeId} = context;
  const rows = matchingTrades(context);
  const entries = selectedSeasons(archive,season);
  if (!rows.length) {
    const partial = (archive.issues || []).some(issue => issue.resource?.startsWith("transactions/") && entries.some(entry => text(entry.season) === text(issue.season)));
    const status = query || team ? "No trades match these filters." : partial ? "No completed trades found in the available weeks."
      : `No completed trades in ${season === "all" ? "the available seasons" : season}.`;
    return { status, cards: [], remaining: 0 };
  }
  const graded = rows.filter(row => row.graded.available).length;
  const years = entries.map(entry => text(entry.season)).sort();
  const range = years.length > 1 ? `${years[0]}–${years.at(-1)}` : years[0];
  const pageSize = Math.max(limit,focusTradeId ? rows.findIndex(row => text(row.trade.transaction_id) === focusTradeId) + 1 : 0);
  return { summary: `${graded} of ${rows.length} ${rows.length === 1 ? "trade" : "trades"} graded · ${range}${sort === "gains" ? " · Ranked by the largest net value gained by one team." : ""}`,
    cards: rows.slice(0,pageSize).map((row,index)=>tradeCard(row,context,index+1)), remaining: Math.max(0,rows.length-pageSize) };
}

function teamFilter(archive, season, selected) {
  const teams = new Map();
  for (const entry of selectedSeasons(archive, season)) {
    for (const roster of entry.rosters || []) {
      const id = text(roster.roster_id);
      const { managerKey, managerName } = managerFor(entry, id, archive);
      if (!teams.has(managerKey)) teams.set(managerKey, season === "all" ? managerName : rosterLabel(id, entry));
    }
  }
  // Keep a departed manager selected so this season shows zero matches.
  if (selected && !teams.has(selected.key)) teams.set(selected.key, selected.label);
  return [...teams.entries()].sort(([, a], [, b]) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));
}

export function tradeLogView(context) {
  const { archive, season, seasons = [], sort, query, team, caveat, loadingMessage } = context;
  const issues = archive?.issues || [];
  const missingWeeks = issues.filter((issue) => issue.resource?.startsWith("transactions/") && (season === "all" || text(issue.season) === season));
  const notices = issues.filter((issue) => issue.resource === "nflState" ||
    (season === "all" && ["season", "historyLimit"].includes(issue.resource))).map((issue) => issue.message);
  if (missingWeeks.length) notices.push(`Sleeper did not return ${missingWeeks.length} ${missingWeeks.length === 1 ? "week" : "weeks"} of transactions. Some trades may be missing.`);
  if (archive?.stale) notices.push("Sleeper could not refresh some data. Showing saved results.");
  const rows = loadingMessage ? null : tradeRows(context);
  const missingTrade = Boolean(context.focusTradeId && rows && !rows.cards.some(card => card.id === context.focusTradeId));
  return { leagueId: archive?.leagueId, season, seasons, sort, query, team: team?.key || "", teams: teamFilter(archive, season, team),
    caveat, notices, loadingMessage, missingTrade, rows };
}
