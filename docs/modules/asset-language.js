import { PLAYER_ALIASES } from "./player-aliases.js";
import { expandPickSlotQuery } from "./value-calc.js";

// The trade calculator and server-side chat resolve against the same asset names.
const NAME_SUFFIXES = new Set(["jr", "sr", "ii", "iii", "iv", "v"]);
const ROUND_WORDS = {
  "1st": 1, first: 1, "2nd": 2, second: 2, "3rd": 3, third: 3, "4th": 4, fourth: 4, "5th": 5, fifth: 5,
};
const BUCKET_WORDS = { early: "early", mid: "mid", middle: "mid", late: "late" };
const COUNT_WORDS = { a: 1, an: 1, one: 1, two: 2, both: 2, couple: 2, pair: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const PICK_FILLER = new Set(["round", "rounder", "rounders", "pick", "picks", "rookie", "draft", "in", "the", "of", "own", "s"]);

export function normalizePlayerName(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter((word) => word && !NAME_SUFFIXES.has(word))
    .join(" ");
}

function editDistance(a, b, cap = 3) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    let best = row[0];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      if (row[j] < best) best = row[j];
    }
    if (best > cap) return cap + 1;
    prev = row;
  }
  return prev[b.length];
}

export function indexPlayers(rows) {
  return rows
    .filter((row) => row?.assetType !== "pick" && row?.name)
    .map((row) => {
      const norm = normalizePlayerName(row.name);
      const toks = norm.split(" ").filter(Boolean);
      return { row, norm, toks, first: toks[0] || "", last: toks.slice(1).join(" "), lastTok: toks[toks.length - 1] || "" };
    })
    .filter((entry) => entry.norm);
}

function scorePlayer(query, qToks, entry) {
  if (query === entry.norm) return 100;
  if (entry.toks.length > 1 && (query === entry.last || query === entry.lastTok)) return 80;
  if (entry.toks.length > 1 && query === entry.first) return 60;
  const prefixAll = qToks.length > 0 && qToks.every((tok) => tok.length >= 2 && entry.toks.some((word) => word.startsWith(tok)));
  if (prefixAll && qToks.length >= 2) return 55;
  const longTypo = query.length >= 8 && editDistance(query, entry.norm, 2) <= 2;
  if (longTypo) return 50;
  if (prefixAll && query.length >= 4) return 45;
  if (qToks.length === 1 && query.length >= 5) {
    if (editDistance(query, entry.lastTok, 1) <= 1 || (entry.last && editDistance(query, entry.last, 1) <= 1)) return 40;
    if (editDistance(query, entry.first, 1) <= 1) return 30;
  }
  return 0;
}

// { match } when one player is clearly meant, { options } when the user must choose.
export function resolvePlayer(text, index, { ownerRosterId = null, preferRostered = false } = {}) {
  let query = normalizePlayerName(text);
  if (!query) return {};
  if (Object.hasOwn(PLAYER_ALIASES, query)) query = PLAYER_ALIASES[query];
  const qToks = query.split(" ");
  let best = 0;
  let hits = [];
  for (const entry of index) {
    const score = scorePlayer(query, qToks, entry);
    if (score > best) {
      best = score;
      hits = [entry];
    } else if (score && score === best) {
      hits.push(entry);
    }
  }
  if (!hits.length) return {};
  // One bare word ("Jefferson", "Chase") names a person, not a price. Every
  // player with that first or last name is a candidate, and two or more ask.
  const bareName = qToks.length === 1 && (best === 80 || best === 60);
  if (bareName) hits = index.filter((entry) => [80, 60].includes(scorePlayer(query, qToks, entry)));
  let rows = hits.map((entry) => entry.row);
  const narrow = (keep) => {
    const kept = rows.filter(keep);
    if (kept.length) rows = kept;
  };
  if (ownerRosterId != null) narrow((row) => String(row.ownerRosterId ?? "") === String(ownerRosterId));
  if (preferRostered) narrow((row) => row.ownerRosterId != null);
  rows = [...rows].sort((a, b) => (Number(b.value) || 0) - (Number(a.value) || 0));
  if (rows.length === 1) return { match: rows[0] };
  const top = Number(rows[0].value) || 0;
  const next = Number(rows[1].value) || 0;
  if (!bareName && top > 0 && top >= next * 2) return { match: rows[0] };
  return { options: rows.slice(0, 4) };
}

// Best name score any player gets for this text (0 when nobody fits).
export function bestNameScore(text, index) {
  let query = normalizePlayerName(text);
  if (!query) return 0;
  if (Object.hasOwn(PLAYER_ALIASES, query)) query = PLAYER_ALIASES[query];
  const qToks = query.split(" ");
  let best = 0;
  for (const entry of index) best = Math.max(best, scorePlayer(query, qToks, entry));
  return best;
}

export function parsePickPhrase(text, { season = new Date().getUTCFullYear() + 1 } = {}) {
  const words = expandPickSlotQuery(text).toLowerCase().replace(/'/g, "").split(/[^a-z0-9]+/).filter(Boolean);
  if (!words.length) return null;
  const pick = { season: null, round: null, bucket: "", count: 1 };
  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const plural = word.replace(/s$/, "");
    if (/^20\d{2}$/.test(word)) pick.season = Number(word);
    else if (/^\d{2}$/.test(word) && Number(word) >= 24 && Number(word) <= 40 && pick.round == null) pick.season = 2000 + Number(word);
    else if ((word === "next" || word === "this") && /^(?:year|years|yr|yrs)$/.test(words[i + 1] || "")) {
      pick.season = Number(season);
      i += 1;
    } else if (word === "future") pick.season = pick.season || Number(season) + 1;
    else if (BUCKET_WORDS[word]) pick.bucket = BUCKET_WORDS[word];
    else if (ROUND_WORDS[word] || ROUND_WORDS[plural]) pick.round = ROUND_WORDS[word] || ROUND_WORDS[plural];
    else if (word === "round" && /^\d$/.test(words[i + 1] || "")) {
      pick.round = Number(words[i + 1]);
      i += 1;
    } else if (/^r\d$/.test(word)) pick.round = Number(word.slice(1));
    else if (/^\d{1,2}$/.test(word) && pick.round == null) pick.count = Number(word);
    else if (COUNT_WORDS[word] != null && pick.round == null) pick.count = COUNT_WORDS[word];
    else if (!PICK_FILLER.has(word)) return null;
  }
  if (!pick.round || pick.round > 7 || pick.count < 1 || pick.count > 12) return null;
  pick.seasonGiven = Boolean(pick.season);
  if (!pick.season) pick.season = Number(season);
  return pick;
}

// Single players priced near a target. A price neighbor, not a prediction that
// anyone accepts.
export function priceNeighbors(catalog, target, { exclude = [], ownerRosterId = null, notOwnerRosterId = null, limit = 4 } = {}) {
  const goal = Number(target) || 0;
  if (goal <= 0) return [];
  const skip = new Set(exclude.map(String));
  return (catalog || [])
    .filter((row) => row.assetType !== "pick" && Number(row.value) > 0 && !skip.has(String(row.assetId)))
    .filter((row) => ownerRosterId == null || String(row.ownerRosterId ?? "") === String(ownerRosterId))
    .filter((row) => notOwnerRosterId == null || String(row.ownerRosterId ?? "") !== String(notOwnerRosterId))
    .filter((row) => row.value >= goal * 0.75 && row.value <= goal * 1.33)
    .sort((a, b) => Math.abs(a.value - goal) - Math.abs(b.value - goal))
    .slice(0, limit);
}
