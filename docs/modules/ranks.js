import { editDistance, playerAliasName } from "./player-aliases.js";
import { tierForValue } from "./value-scale.js";
import { ordinal } from "./standings.js";
import { isInactivePlayerAsset, parsePickAssetId, upcomingDraftSeason } from "./values.js";
import { playerInitials, sleeperPlayerThumbUrl } from "./player-face.js";
import { playerAgeFromNfl } from "./player-notes.js";

export const RANK_WATCH_PREFIX = "dt:rank-watch:v1:";

export function readRankWatchlist(storage) {
  const ids = new Set();
  try {
    for (let i = 0; i < (storage?.length || 0); i++) {
      const key = storage.key(i);
      if (key?.startsWith(RANK_WATCH_PREFIX)) ids.add(key.slice(RANK_WATCH_PREFIX.length));
    }
  } catch { /* Rankings still works in memory when storage is blocked. */ }
  return ids;
}

export const RANK_PAGE_SIZE = 25;
export const RANK_POSITIONS = Object.freeze(["ALL", "QB", "RB", "WR", "TE", "PICK"]);
export const RANK_FORMATS = Object.freeze(["sf"]);
const SKILL_POSITIONS = new Set(["QB", "RB", "WR", "TE"]);
const PICK_BUCKET_TIE = { any: 0, mid: 1, late: 2, early: 3 };
const PICK_CLOSE_RATIO = 0.08;
const PICK_FAR_RATIO = 1.8;

export function rankFormatLabel(format) {
  return "12-team Superflex PPR dynasty";
}

export function foldRankQuery(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function pickEqualLine(value, pick, best) {
  const price = Number(value);
  const pickValue = Number(pick?.value);
  const bestValue = Number(best?.value);
  if (!(price > 0)) return "";
  if (best?.phrase && bestValue > 0 && price > bestValue * (1 + PICK_CLOSE_RATIO)) {
    return `Worth more than a ${best.phrase}.`;
  }
  if (!pick?.phrase || !(pickValue > 0)) return "";
  const ratio = price / pickValue;
  if (ratio > PICK_FAR_RATIO || ratio < 1 / PICK_FAR_RATIO) return `Closest pick is a ${pick.phrase}.`;
  if (ratio >= 1 - PICK_CLOSE_RATIO && ratio <= 1 + PICK_CLOSE_RATIO) return `Worth about a ${pick.phrase}.`;
  if (ratio > 1) return `A step above a ${pick.phrase}.`;
  return `A step under a ${pick.phrase}.`;
}

export function ownerLine(owner, { leagueOpen = false, kind = "player" } = {}) {
  if (kind !== "player") return "";
  if (!leagueOpen) return "Connect your league to see who owns him.";
  if (owner?.mine) return "You have him.";
  if (owner?.name) return `${owner.name} has him.`;
  return "Nobody in this league has him.";
}

export function rankBoardNote({ format = "sf", leagueFormat = "", caveat = "" } = {}) {
  const scale = "Players and picks share a 0–100 scale. Player values reflect expected PPR production above replacement. Pick values reflect historical rookie outcomes.";
  return `${caveat || "Values are for 12-team Superflex, full PPR."} ${scale}`;
}

export function buildRankBoard({
  values = {},
  modelPlayers = {},
  names = {},
  nflPlayers = {},
  owners = {},
  noteFor = null,
  detailFor = null,
  minPickSeason = upcomingDraftSeason(),
} = {}) {
  const picks = collectRankPicks(values, minPickSeason);
  const pickById = new Map(picks.map((pick) => [pick.assetId, pick]));
  const bestPick = picks.reduce((best, pick) => (!best || pick.value > best.value ? pick : best), null);
  const players = [];

  for (const [assetId, rawValue] of Object.entries(values || {})) {
    if (!String(assetId).startsWith("player:")) continue;
    const value = Number(rawValue);
    // Keep every published player available through a direct link or search.
    if (!Number.isFinite(value) || value < 0) continue;
    const playerId = assetId.slice("player:".length);
    const raw = nflPlayers?.[playerId] || nflPlayers?.[String(playerId)] || null;
    const model = modelPlayers?.[assetId] || null;
    if (!model && raw && isInactivePlayerAsset({ assetType: "player", raw })) continue;
    // A published WR can also play DB, and a priced free agent can lack a team.
    // Directory enrichment must not change his board position or remove him.
    const position = String(model?.position || playerPosition(raw)).toUpperCase();
    if (position && !SKILL_POSITIONS.has(position)) continue;
    const name = playerName(assetId, names, raw);
    if (!name) continue;
    // The values file carries a decimal age (24.6); Sleeper's directory a whole
    // number. Prefer the values file so the table reads the same with or
    // without a league loaded.
    const modelAge = Number(model?.age);
    const age = Number.isFinite(modelAge) && modelAge > 0 ? modelAge : playerAgeFromNfl(raw);
    const team = String(raw?.team || model?.team || "").trim().toUpperCase();
    const pickEqual = closestPick(value, picks);
    players.push({
      assetId,
      playerId,
      kind: "player",
      name,
      value,
      position,
      team: team && team !== "FA" ? team : "",
      age: Number.isFinite(age) ? age : null,
      pickEqual,
      pickLine: pickEqualLine(value, pickEqual, bestPick),
      model,
      tier: tierForValue(value, values),
      raw,
      ...(typeof detailFor === "function" ? detailFor(playerId, raw) : {}),
      owner: owners?.[assetId] || null,
      // Sleeper's game status ("IR", "Out", "Questionable") for the player page.
      injuryStatus: String(raw?.injury_status || "").trim(),
      note: typeof noteFor === "function" ? String(noteFor(playerId, raw) || "") : "",
      photoUrl: sleeperPlayerThumbUrl(playerId),
      initials: playerInitials(name),
    });
  }

  const pickRows = picks
    .filter((pick) => pick.bucket === "any")
    .map((pick) => ({
      assetId: pick.assetId,
      playerId: "",
      kind: "pick",
      name: pick.phrase,
      value: pick.value,
      position: "PICK",
      team: "",
      age: null,
      pickEqual: null,
      pickLine: "",
      model: null,
      owner: null,
      note: "",
      photoUrl: "",
      initials: "Pick",
      spread: pickRoundSpread(pick, pickById),
      season: pick.season,
      round: pick.round,
    }));

  const rows = [...players, ...pickRows].sort(byRankValue);
  const positionCounts = Object.create(null);

  return rows.map((row, index) => {
    // A zero price ties with hundreds of others; a rank there means nothing.
    const ranked = Number(row.value) > 0;
    const positionRank = ranked && row.position
      ? (positionCounts[row.position] = (positionCounts[row.position] || 0) + 1)
      : null;
    return {
      ...row,
      positionRank,
      overallRank: ranked ? index + 1 : null,
      boardRank: positionRank ? `${row.position}${positionRank}` : "",
      listIndex: index,
    };
  });
}

// People type picks the way they say them: "2027 first", "1st round pick".
// Pick rows are named "2027 1st", so map ordinals and drop filler words.
const ORDINAL_WORDS = { first: "1st", second: "2nd", third: "3rd", fourth: "4th", fifth: "5th" };
export function pickQueryWords(value) {
  const text = String(value || "").toLowerCase()
    .replace(/\b(first|second|third|fourth|fifth)\b/g, (word) => ORDINAL_WORDS[word])
    .replace(/\b(?:round|rd)\s*([1-5])\b/g, (_, round) => ordinal(Number(round)))
    .replace(/[\u2018\u2019']\s*(\d\d)\b/g, "20$1"); // '27 -> 2027
  const round = text.match(/\b[1-5](?:st|nd|rd|th)\b/)?.[0];
  if (!round) return text;
  const year = text.match(/\b20\d\d\b/)?.[0];
  const bucket = text.match(/\b(early|mid|late)\b/)?.[0];
  // Keep an explicit slot qualifier: "late first in 2027" is priced
  // differently from an unspecified 2027 first.
  const remainder = text.replace(round, "").replace(year || "", "").replace(bucket || "", "")
    .replace(/\b(rounds?|rounders?|rd|picks?|draft|in|the)\b/g, "");
  return foldRankQuery(remainder) ? text : [year, bucket, round].filter(Boolean).join(" ");
}

export function filterRankRows(rows, { query = "", position = "ALL", watchlist = new Set() } = {}) {
  const want = foldRankQuery(pickQueryWords(query));
  const pos = String(position || "ALL").toUpperCase();
  // "jsn" also finds Jaxon Smith-Njigba, and still finds any name containing "jsn".
  const alias = foldRankQuery(playerAliasName(query));
  const list = Array.isArray(rows) ? rows : [];
  // "DET", "kc", "FA": a query that is exactly an NFL team code (or FA, no
  // team) also lists that team's players, beside any name that matches.
  const code = String(query || "").trim().toUpperCase();
  const teamCode = /^[A-Z]{2,3}$/.test(code)
    && (code === "FA" || list.some((row) => row.kind !== "pick" && String(row.team || "").toUpperCase() === code)) ? code : "";
  const onTeam = (row) => teamCode && row.kind !== "pick"
    && (teamCode === "FA" ? !row.team || String(row.team).toUpperCase() === "FA" : String(row.team || "").toUpperCase() === teamCode);
  // Bucket prices are scenarios for a round. Only include one when the
  // manager asks for that slot so it never changes the overall board ranks.
  const bucket = String(query).toLowerCase().match(/\b(early|mid|late)\b/)?.[0];
  const watching = pos === "WATCHLIST";
  let candidates = list;
  if (watching) {
    // Specific early/mid/late picks are searchable assets, too.
    candidates = list.flatMap(row => {
      const saved = watchlist.has(row.assetId) ? [row] : [];
      for (const slot of row.spread || []) {
        if (watchlist.has(slot.assetId)) saved.push({ ...row, ...slot, overallRank: null, boardRank: "" });
      }
      return saved;
    }).sort(byRankValue);
  } else if (bucket) {
    candidates = list.flatMap(row => {
      if (row.kind !== "pick") return [row];
      const slot = row.spread?.find(item => item.bucket === bucket);
      return slot ? [{ ...row, ...slot, overallRank: null, boardRank: "" }] : [];
    }).sort(byRankValue);
  }
  return candidates.filter((row) => {
    if (pos === "PICK" && row.kind !== "pick") return false;
    if (!watching && pos !== "ALL" && pos !== "PICK" && row.position !== pos) return false;
    if (want && !onTeam(row) && !foldRankQuery(row.name).includes(want) && !(alias && row.kind !== "pick" && foldRankQuery(row.name).includes(alias))) return false;
    if (row.kind === "pick") return true;
    return watching || Number(row.value) > 0 || Boolean(want);
  }).map((row, index) => ({ ...row, listRank: index + 1 }));
}

// Preserve a chosen position for player searches. Cross over to the other
// asset tab only when that is the only kind of match for the new query.
export function rankSearchShowsPicks(rows, query, showPicks) {
  if (!query.trim()) return showPicks;
  const matches = filterRankRows(rows, { query });
  if (matches.length && matches.every(row => row.kind === "pick")) return true;
  if (matches.length && matches.every(row => row.kind === "player")) return false;
  return showPicks;
}

export function sameMoney(rows, assetId, radius = 2) {
  const list = Array.isArray(rows) ? rows : [];
  const index = list.findIndex((row) => row?.assetId === assetId);
  if (index < 0) return [];
  const start = Math.max(0, index - radius);
  const end = Math.min(list.length, index + radius + 1);
  return list.slice(start, end).filter((row) => row.assetId !== assetId);
}

function nextFirstRow(rows) {
  const firsts = rows.filter((row) => /^pick:\d{4}:r1:any$/.test(String(row.assetId)) && Number(row.value) > 0);
  firsts.sort((a, b) => Number(String(a.assetId).split(":")[1]) - Number(String(b.assetId).split(":")[1]));
  return firsts[0] || null;
}

// Only offer a link on an empty result, with one unambiguous full name one edit away.
function suggestPlayer(rows, query, position) {
  const name = foldRankQuery(query);
  if (name.length < 7 || position === "WATCHLIST" || position === "PICK") return null;
  const near = rows.filter(row => row.kind === "player" && (position === "ALL" || row.position === position)
    && editDistance(name, foldRankQuery(row.name), 1) === 1);
  return near.length === 1 ? near[0] : null;
}

export function rankView({
  rows = [],
  query = "",
  position = "ALL",
  format = "sf",
  leagueFormat = "",
  selectedId = "",
  priceModel = null,
  caveat = "",
  leagueOpen = false,
  leagueId = "",
  loading = false,
  failed = false,
  leagueValueFor = null,
  shown = RANK_PAGE_SIZE,
  history = null,
  updated = null,
  sort = "rank",
  watchlist = new Set(),
} = {}) {
  const sortKey = position !== "PICK" && RANK_SORTS.includes(sort) ? sort : "rank";
  const filtered = filterRankRows(rows, { query, position, watchlist });
  const matches = position === "ALL" ? filtered.filter(row => row.kind === "player") : filtered;
  const visible = sortRankRows(matches, sortKey);
  const requestedStart = Math.max(0, (Number(shown) || RANK_PAGE_SIZE) - RANK_PAGE_SIZE);
  const lastStart = Math.max(0, Math.floor((visible.length - 1) / RANK_PAGE_SIZE) * RANK_PAGE_SIZE);
  const start = Math.min(requestedStart, lastStart);
  const selected = rows.find((row) => row.assetId === selectedId) || null;
  let card = null;
  if (selected) {
    const leagueValue = typeof leagueValueFor === "function" ? Number(leagueValueFor(selected)) : NaN;
    card = {
      ...selected,
      neighbors: sameMoney(rows.filter(row => row.kind === "player"), selected.assetId, 3),
      leagueValue: Number.isFinite(leagueValue) && leagueValue > 0 ? leagueValue : null,
      // The next draft's 1st, the yardstick dynasty managers price players in.
      pickRef: selected.kind === "player" ? nextFirstRow(rows) : null,
    };
  }
  let emptyLabel = "";
  if (!visible.length) {
    if (!rows.length) emptyLabel = "Player values did not load.";
    else if (position === "WATCHLIST") {
      emptyLabel = query.trim() ? "No watchlist entries match your search." : "Star a player or draft pick to add it to your watchlist.";
    } else {
      emptyLabel = query ? (position === "PICK" ? "No matching draft picks." : "No matching players.") : "Nothing in this filter.";
    }
  }
  return {
    loading: Boolean(loading),
    failed: Boolean(failed),
    query,
    position: position === "WATCHLIST" || RANK_POSITIONS.includes(position) ? position : "ALL",
    watchlist,
    format: "sf",
    note: rankBoardNote({ format, leagueFormat, caveat }),
    rows: visible.slice(start, start + RANK_PAGE_SIZE),
    total: visible.length,
    start,
    priceModel,
    hidden: Math.max(0, visible.length - start - RANK_PAGE_SIZE),
    card,
    // A /player/<id> link to a player we have no price for.
    missing: Boolean(selectedId) && !selected && rows.length > 0 && !loading,
    emptyLabel,
    suggestion: !visible.length && !selectedId ? suggestPlayer(rows, query, position) : null,
    leagueOpen: Boolean(leagueOpen),
    leagueId,
    history,
    updated: updated || null,
    sort: sortKey,
  };
}

// Rank (value) is the default order. Age and Team re-sort the filtered list;
// picks have neither, so they go last. Ties keep value order.
export const RANK_SORTS = Object.freeze(["rank", "age-asc", "age-desc", "team"]);
export function sortRankRows(rows, sort = "rank") {
  const list = Array.isArray(rows) ? rows : [];
  if (sort === "rank") return list;
  const age = (row) => (row.kind !== "pick" && Number.isFinite(Number(row.age)) && Number(row.age) > 0 ? Number(row.age) : null);
  const team = (row) => (row.kind === "pick" ? null : String(row.team || "FA"));
  const keyed = list.map((row, index) => ({ row, index }));
  keyed.sort((a, b) => {
    const x = sort === "team" ? team(a.row) : age(a.row);
    const y = sort === "team" ? team(b.row) : age(b.row);
    if (x == null || y == null) return (x == null) - (y == null) || a.index - b.index;
    const diff = sort === "team" ? String(x).localeCompare(String(y)) : sort === "age-desc" ? y - x : x - y;
    return diff || a.index - b.index;
  });
  return keyed.map(({ row }) => row);
}

// What a screen reader hears after a search or a position chip: the list
// changed under it, and only the count says how.
const RANK_POSITION_LABELS = {
  ALL: "All positions", QB: "Quarterbacks", RB: "Running backs",
  WR: "Wide receivers", TE: "Tight ends", PICK: "Draft picks",
};
export function rankPositionLabel(position) {
  return RANK_POSITION_LABELS[position] || position;
}
export function rankCountMessage(view) {
  if (!view || view.loading || view.failed) return "";
  const total = view.total;
  if (!total) return String(view.emptyLabel || "No results.");
  const where = view.position === "WATCHLIST" ? " on your watchlist" : view.position && view.position !== "ALL" ? ` among ${rankPositionLabel(view.position).toLowerCase()}` : "";
  const query = String(view.query || "").trim();
  return `${total} ${total === 1 ? "result" : "results"}${query ? ` for “${query}”` : ""}${where}.`;
}

// Role and age context in plain words: position rank and prime years left.
const PRIME_END = Object.freeze({ QB: 33, RB: 27, WR: 29, TE: 30 });
export function roleLine(row) {
  if (row?.kind !== "player") return "";
  const pos = String(row?.position || "").toUpperCase();
  const posRank = Number(row?.positionRank);
  const parts = [];
  if (pos && Number.isFinite(posRank) && posRank > 0) parts.push(posRank === 1 ? `Best ${pos} by value` : `${ordinal(posRank)}-best ${pos} by value`);
  const age = Number(row?.age);
  const end = PRIME_END[pos];
  if (end && Number.isFinite(age) && age > 0) {
    const left = Math.floor(end - age);
    parts.push(left >= 1 ? `about ${left} prime year${left === 1 ? "" : "s"} left at ${pos}` : `past the usual ${pos} prime`);
  }
  if (!parts.length) return "";
  const text = parts.join(", ");
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

function collectRankPicks(values, minSeason) {
  const floor = Number(minSeason);
  const picks = [];
  for (const [assetId, rawValue] of Object.entries(values || {})) {
    const meta = parsePickAssetId(assetId);
    const value = Number(rawValue);
    if (!meta || !Number.isFinite(value) || value <= 0) continue;
    if (Number.isFinite(floor) && Number(meta.season) < floor) continue;
    if (meta.round < 1) continue;
    picks.push({
      assetId,
      value,
      season: meta.season,
      round: meta.round,
      bucket: meta.bucket,
      phrase: pickPhrase(meta),
    });
  }
  return picks;
}

function closestPick(value, picks) {
  let best = null;
  let bestGap = Infinity;
  let bestTie = Infinity;
  for (const pick of picks) {
    const gap = Math.abs(pick.value - value);
    const tie = PICK_BUCKET_TIE[pick.bucket] ?? 9;
    if (gap < bestGap - 0.005 || (Math.abs(gap - bestGap) <= 0.005 && tie < bestTie)) {
      best = pick;
      bestGap = gap;
      bestTie = tie;
    }
  }
  return best;
}

function pickRoundSpread(pick, pickById) {
  return ["early", "mid", "late"].map((bucket) => {
    const hit = pickById.get(`pick:${pick.season}:r${pick.round}:${bucket}`);
    if (!hit) return null;
    const label = bucket.charAt(0).toUpperCase() + bucket.slice(1);
    return { bucket, label, value: hit.value, assetId: hit.assetId, name: hit.phrase };
  }).filter(Boolean);
}

function pickPhrase(meta) {
  const round = ordinal(meta.round);
  return meta.bucket === "any" ? `${meta.season} ${round}` : `${meta.season} ${meta.bucket} ${round}`;
}

function playerPosition(raw) {
  return String(raw?.position || raw?.fantasy_positions?.[0] || "").toUpperCase();
}

function playerName(assetId, names, raw) {
  const fromNfl = String(raw?.full_name || `${raw?.first_name || ""} ${raw?.last_name || ""}`).trim();
  return fromNfl || String(names?.[assetId] || "").trim();
}

function byRankValue(a, b) {
  return b.value - a.value || String(a.name).localeCompare(String(b.name));
}
