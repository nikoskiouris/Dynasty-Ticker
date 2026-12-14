import { reduceDraft } from "./draft-reducer.ts";
import { PLAYER_ALIASES } from "./player-aliases.js";
import { formatGenericPickAssetLabel, parsePickAssetId } from "./values.js";
import {
  expandPickSlotQuery,
  emptyValueCalcState,
  valueCalcHasAsset,
} from "./value-calc.js";

// Describe-a-trade box. Plain rules, no model: the sentence only names pieces and
// sides. Every price and verdict still comes from the calculator's own snapshot.

export const TRADE_TALK_MAX = 300;
export const TRADE_EXAMPLE = "Gibbs for Nabers + 2027 early 1st";

// Normalized nickname -> normalized full name.
export { PLAYER_ALIASES };

const NAME_SUFFIXES = new Set(["jr", "sr", "ii", "iii", "iv", "v"]);
const ROUND_WORDS = {
  "1st": 1, first: 1, "2nd": 2, second: 2, "3rd": 3, third: 3, "4th": 4, fourth: 4, "5th": 5, fifth: 5,
  "6th": 6, sixth: 6, "7th": 7, seventh: 7,
};
const BUCKET_WORDS = { early: "early", mid: "mid", middle: "mid", late: "late" };
const COUNT_WORDS = { a: 1, an: 1, one: 1, two: 2, both: 2, couple: 2, pair: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const PICK_FILLER = new Set(["round", "rounder", "rounders", "pick", "picks", "rookie", "draft", "in", "the", "of", "own", "s"]);
const PIECE_FILLER = /^(?:a|an|the|some|also|like|maybe|just|plus|and)\s+/;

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

function indexPlayers(rows) {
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
  if (PLAYER_ALIASES[query]) query = PLAYER_ALIASES[query];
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

function managerAliases(manager) {
  const out = new Set();
  [manager?.displayName, manager?.teamName].forEach((name) => {
    const flat = String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
    if (flat.length >= 3) out.add(flat);
    const first = String(name || "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)[0] || "";
    if (first.length >= 3) out.add(first);
  });
  return [...out];
}

export function findManager(word, managers = []) {
  const token = String(word || "").toLowerCase().replace(/^@/, "").replace(/[^a-z0-9]+/g, "");
  if (token.length < 3) return null;
  const hits = managers.filter((manager) => managerAliases(manager).some((alias) => (
    alias === token || (alias.startsWith(token) && token.length >= 4) || (token.startsWith(alias) && alias.length >= 4)
  )));
  return hits.length === 1 ? hits[0] : null;
}

function cleanText(text) {
  return String(text || "")
    .slice(0, TRADE_TALK_MAX)
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[“”]/g, "\"")
    .replace(/\s*(?:\+|&)\s*/g, " and ")
    // Match longer exchange arrows before their one-way suffixes.
    .replace(/\s*(?:<->|<=>|<>|->|=>|→|↔|⇄|⇆)\s*/g, " for ")
    // "Gibbs straight up for Bijan", "Gibbs for Bijan, even up": filler, not a
    // name. "Gibbs 1 for 1 Bijan" is a plain swap.
    .replace(/\s+(?:1|one)[ -]for[ -](?:1|one)\s+/g, " for ")
    .replace(/[,\s]+(?:straight[ -]up|straight|even[ -]up|1[ -]for[ -]1|one[ -]for[ -]one)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const ASK_TAIL = /(?:^|[\s,.;:!?-]+)(?:what do you think|what do u think|wdyt|thoughts|is (?:this|that|it) (?:fair|good|even|bad|a win|a fleece|a rip ?off|worth it)|should i (?:do|take|accept|make) (?:it|this|that)|would you (?:do|take|accept) (?:it|this|that)|good deal|fair|win or loss|who wins|who won|did i win|did i lose|did i get (?:fleeced|robbed|ripped off)|was (?:it|that|this) (?:fair|good|a win|bad)|good trade|bad trade|(?:a |an )?(?:good|bad|fair|great) (?:deal|trade|offer|move)|a (?:win|loss)|worth it|(?:which|who)(?: one)?(?:'s| is| would you take| should i take| do you take)?(?: worth)?(?: more| better| the better (?:side|deal|one))?)(?:\s+(?:for|to)\s+(?:me|us|you|him|her|them|my team|my side|both(?: sides| teams)?|either side))?\s*\??$/;
const LEAD_FILLER = /^(?:hey|so|ok|okay|yo|hmm|um|lol)[,!.\s]+|^(?:would you do|would you take|should i do|should i take|should i accept|should i|would you|is|how about|what about|what if|lets do|let's do|try|check|rate)\s+/;

function stripChatter(text) {
  let body = text;
  let asked = false;
  // "What is Bowers worth? Is that more or less than a 2027 first?" (first-visit
  // task 1): one comparison, said in two sentences. Keep the second half.
  const twoPart = body.match(/^what(?:'s| is)\s+(.+?)\s+worth\s*[?.!]*\s+(?:is|are)\s+(?:that|he|it|this|they|him)\s+(?:worth\s+)?(?:more|less)(?:\s+or\s+(?:more|less))?\s+than\s+(.+?)[?.!]*\s*$/);
  if (twoPart) return { body: `${twoPart[1]} worth more than ${twoPart[2]}`, asked: true };
  // "... for Puka. Is that a good deal for me?": a closing question sentence
  // asks for the verdict. It is not part of the trade.
  body = body.replace(/[.!?]+\s+(?:is|isn't|should|would|does|do|was|am|are|can|could|how)\b[^.!?]*[.!?]*\s*$/, () => {
    asked = true;
    return "";
  }).trim();
  for (let i = 0; i < 3; i += 1) {
    const next = body.replace(ASK_TAIL, "").trim();
    if (next === body) break;
    asked = true;
    body = next;
  }
  if (/\?\s*$/.test(body)) asked = true;
  body = body.replace(/[?!.]+$/g, "").trim();
  for (let i = 0; i < 3; i += 1) {
    const next = body.replace(LEAD_FILLER, "").trim();
    if (next === body) break;
    body = next;
  }
  return { body, asked };
}

// "from chris", "to chris", "with chris" name the other manager. Possessives are
// read per piece.
function pullPartner(text, managers, meRosterId) {
  let partner = null;
  let body = text.replace(/\b(?:from|to|with)\s+(@?[a-z0-9_.]+)(?:'s)?/g, (whole, word) => {
    const hit = findManager(word, managers);
    if (!hit || String(hit.rosterId) === String(meRosterId ?? "")) return whole;
    partner = hit;
    return " ";
  });
  // No league loaded: "from Chris" at the end still names a person, not a player.
  let unknown = "";
  // "replace Jeanty with Gibbs": "with" names the new piece, not a person.
  if (!partner && !managers.length && !/^(?:swap|replace|change|sub|switch)\b/.test(body)) {
    body = body.replace(/\s+(?:from|with)\s+(@?[a-z][a-z0-9_.]*)$/, (whole, word) => {
      if (PRONOUNS.has(word)) return whole;
      unknown = word.replace(/^@/, "");
      return "";
    });
  }
  return { body: body.replace(/\s+/g, " ").trim(), partner, unknown };
}

function splitPieces(text) {
  return String(text || "")
    .split(/\s*(?:,|;|\band\b|\bplus\b|\balong with\b|\bwith\b)\s*/)
    .map((piece) => piece.trim())
    .filter(Boolean);
}

// Best name score any player gets for this text (0 when nobody fits).
function bestNameScore(text, index) {
  let query = normalizePlayerName(text);
  if (!query) return 0;
  if (PLAYER_ALIASES[query]) query = PLAYER_ALIASES[query];
  const qToks = query.split(" ");
  let best = 0;
  for (const entry of index) best = Math.max(best, scorePlayer(query, qToks, entry));
  return best;
}

// "Mahomes Burrow", "Josh Allen Lamar Jackson": names typed with no comma or
// "and" between them. Only used when the whole piece names nobody. Each part
// must be a full, last or first name (score 60+), never a typo guess, so a
// real name is never cut in two. Longest first part wins.
const RUN_ON_MIN_SCORE = 60;
export function splitRunOnNames(text, index) {
  const toks = normalizePlayerName(text).split(" ").filter(Boolean);
  if (toks.length < 2 || toks.length > 8) return null;
  const solve = (start) => {
    const rest = toks.slice(start).join(" ");
    if (start > 0 && bestNameScore(rest, index) >= RUN_ON_MIN_SCORE) return [rest];
    for (let end = toks.length - 1; end > start; end -= 1) {
      const head = toks.slice(start, end).join(" ");
      if (bestNameScore(head, index) < RUN_ON_MIN_SCORE) continue;
      const tail = solve(end);
      if (tail) return [head, ...tail];
    }
    return null;
  };
  return solve(0);
}

// Owner words in front of a piece: "my", "his", "their", "chris's".
function pullOwner(piece, managers, meRosterId) {
  let text = piece.replace(PIECE_FILLER, "").trim();
  // "a 2nd from them", "a 1st from me": the owner said after the piece.
  const fromThem = text.match(/^(.+?)\s+(?:from|of)\s+(?:them|him|her|theirs|his)$/);
  if (fromThem) return { text: fromThem[1].replace(PIECE_FILLER, "").trim(), owner: "partner" };
  const fromMe = text.match(/^(.+?)\s+(?:from (?:me|us)|of mine|of ours)$/);
  if (fromMe) return { text: fromMe[1].replace(PIECE_FILLER, "").trim(), owner: "me" };
  const mine = text.match(/^(?:my|mine|our)\s+(.*)$/);
  if (mine) return { text: mine[1], owner: "me" };
  const theirs = text.match(/^(?:his|her|their|them|theirs)\s+(.*)$/);
  if (theirs) return { text: theirs[1], owner: "partner" };
  const named = text.match(/^(@?[a-z0-9_.]+)(?:'s|s'|')\s+(.*)$/);
  if (named) {
    const hit = findManager(named[1], managers);
    if (hit) {
      return String(hit.rosterId) === String(meRosterId ?? "")
        ? { text: named[2], owner: "me" }
        : { text: named[2], owner: "manager", manager: hit };
    }
  }
  return { text, owner: "" };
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
    else if (/^\d{1,2}(?:st|nd|rd|th)$/.test(plural) && plural === roundLabel(parseInt(plural, 10))) pick.round = parseInt(plural, 10);
    else if (word === "round" && /^\d{1,2}$/.test(words[i + 1] || "")) {
      pick.round = Number(words[i + 1]);
      i += 1;
    } else if (/^r\d{1,2}$/.test(word)) pick.round = Number(word.slice(1));
    else if (/^\d{1,2}$/.test(word) && pick.round == null) pick.count = Number(word);
    else if (COUNT_WORDS[word] != null && pick.round == null) pick.count = COUNT_WORDS[word];
    else if (!PICK_FILLER.has(word)) return null;
  }
  if (!pick.round || pick.count < 1 || pick.count > 12) return null;
  pick.seasonGiven = Boolean(pick.season);
  if (!pick.season) pick.season = Number(season);
  return pick;
}

function roundLabel(round) {
  return formatGenericPickAssetLabel(`pick:2000:r${round}:any`).replace(/^2000\s*/, "");
}

function pickLabel(pick) {
  return formatGenericPickAssetLabel(`pick:${pick.season}:r${pick.round}:${pick.bucket || "any"}`);
}

function genericPickAsset(pick, pickIds) {
  const base = `pick:${pick.season}:r${pick.round}`;
  const order = pick.bucket ? [pick.bucket, "any", "mid"] : ["any", "mid"];
  const id = order.map((bucket) => `${base}:${bucket}`).find((candidate) => pickIds.has(candidate));
  if (!id) return null;
  return { assetId: id, name: formatGenericPickAssetLabel(id), assetType: "pick" };
}

function managerName(managers, rosterId) {
  return managers.find((manager) => String(manager.rosterId) === String(rosterId))?.displayName || "";
}

function asDraftAsset(row) {
  const asset = { assetId: row.assetId, name: row.name, assetType: row.assetType === "pick" ? "pick" : "player" };
  if (row.leagueId) asset.leagueId = row.leagueId;
  return asset;
}

function resolvePick(pick, { side, ownerRosterId, ctx }) {
  const leaguePicks = ctx.catalog.filter((row) => row.assetType === "pick" && row.ownerRosterId != null
    && Number(row.season) === pick.season && Number(row.round) === pick.round);
  const seasonKnown = ctx.catalog.some((row) => row.assetType === "pick" && row.ownerRosterId != null && Number(row.season) === pick.season);
  if (ctx.connected && seasonKnown) {
    let rows = leaguePicks;
    // "Any team" stores an empty partner id: that is no team, not a team with no picks.
    const realId = (value) => (value == null || String(value).trim() === "" || !(Number(value) > 0) ? null : value);
    const wanted = realId(ownerRosterId) ?? realId(side === "left" ? ctx.meRosterId : ctx.partnerRosterId);
    if (wanted != null) {
      rows = rows.filter((row) => String(row.ownerRosterId) === String(wanted));
      if (!rows.length) {
        const who = String(wanted) === String(ctx.meRosterId) ? "You have" : `${managerName(ctx.managers, wanted) || "That team"} has`;
        return { reason: `${who} no ${pickLabel({ ...pick, bucket: "" })}.` };
      }
      rows = [...rows].sort((a, b) => Number(String(b.originalRosterId) === String(wanted)) - Number(String(a.originalRosterId) === String(wanted)));
      const picks = rows.slice(0, pick.count);
      // "Two 2nds" adds two. When the team holds fewer, the rest are generic
      // picks of that round at the published value, and the reply says so.
      if (picks.length < pick.count) {
        const generic = genericPickAsset(pick, ctx.pickIds);
        if (generic) {
          const missing = pick.count - picks.length;
          const who = String(wanted) === String(ctx.meRosterId) ? "You hold" : `${managerName(ctx.managers, wanted) || "That team"} holds`;
          return {
            picks: [...picks, ...Array.from({ length: missing }, () => generic)],
            note: `${who} ${picks.length} ${pickLabel({ ...pick, bucket: "" })}; the other ${missing === 1 ? "is" : "are"} priced as ${generic.name}.`,
          };
        }
      }
      return { picks };
    }
    rows = rows.filter((row) => String(row.ownerRosterId) !== String(ctx.meRosterId ?? ""));
    if (rows.length === 1 && pick.count === 1) return { picks: rows };
    // Several picks of a round with no owner named: take generic picks for the
    // count asked, never fewer.
    if (pick.count > 1) {
      const generic = genericPickAsset(pick, ctx.pickIds);
      if (generic) return { picks: Array.from({ length: pick.count }, () => generic) };
    }
    if (rows.length > 1) {
      return {
        options: rows.slice(0, 6).map((row) => ({ ...row, name: `${row.name} · ${managerName(ctx.managers, row.ownerRosterId) || "?"}` })),
        question: `Whose ${pickLabel({ ...pick, bucket: "" })}?`,
      };
    }
  }
  const generic = genericPickAsset(pick, ctx.pickIds);
  if (!generic) {
    // A season that already drafted has no picks left to trade.
    const next = Number(ctx?.season) || 0;
    if (next && Number(pick.season) < next) return { reason: `The ${pick.season} draft already happened. Try ${next}.` };
    // Keep explicit late picks in the draft without inventing a price.
    if (pick.round > 4) {
      return { picks: Array.from({ length: pick.count }, () => ({
        assetId: `pick:${pick.season}:r${pick.round}:${pick.bucket || "any"}`,
        name: pickLabel(pick), assetType: "pick",
      })) };
    }
    return { reason: `No price for ${pickLabel(pick)} picks yet.` };
  }
  const notes = [];
  if (ctx.connected && !seasonKnown) notes.push(`No ${pick.season} picks on rosters here, so ${generic.name} is a generic pick at its published value.`);
  // "2027 early 2nd": only some rounds have early/mid/late prices. Say so
  // instead of quietly dropping the word.
  if (pick.bucket && !generic.assetId.endsWith(`:${pick.bucket}`)) {
    notes.push(`There is no separate ${pick.bucket} price for a ${pickLabel({ ...pick, bucket: "" })}, so it is priced as ${generic.name}.`);
  }
  // "Three firsts" with no year: a team holds one 1st a year, and Sleeper
  // trades picks for the next three drafts, so read it as one per draft
  // (2027, 2028, 2029). "Three 2027 firsts" keeps the year typed.
  if (pick.count > 3 && !pick.seasonGiven) {
    return { reason: `Specify the draft years, for example “${pick.count} ${pick.season} ${roundLabel(pick.round)}s”.` };
  }
  if (pick.count > 1 && !pick.seasonGiven) {
    const spread = Array.from({ length: pick.count }, (_, i) => genericPickAsset({ ...pick, season: pick.season + i }, ctx.pickIds));
    if (spread.every(Boolean)) {
      notes.push(`One ${roundLabel(pick.round)} per draft. Type “${pick.count} ${pick.season} ${roundLabel(pick.round)}s” to keep them in one draft.`);
      return { picks: spread, note: notes.join(" ") };
    }
  }
  return { picks: Array.from({ length: pick.count }, () => generic), note: notes.join(" ") };
}

function ownerFor(owned, ctx, partner) {
  if (owned.owner === "me") return ctx.meRosterId;
  if (owned.owner === "manager") return owned.manager.rosterId;
  if (owned.owner === "partner") return partner?.rosterId ?? ctx.partnerRosterId ?? null;
  return null;
}

function sideForOwner(rosterId, ctx) {
  if (rosterId == null) return "";
  return String(rosterId) === String(ctx.meRosterId ?? "") ? "left" : "right";
}

// One piece of text -> assets to add (or a question / a miss).
function resolvePiece(raw, { side, ctx, partner, index }) {
  const owned = pullOwner(raw, ctx.managers, ctx.meRosterId);
  const ownerRosterId = ownerFor(owned, ctx, partner);
  const pieceSide = side || sideForOwner(ownerRosterId, ctx)
    || (owned.owner === "partner" ? "right" : owned.owner === "me" ? "left" : "");
  const pick = parsePickPhrase(owned.text, { season: ctx.season });
  if (pick) {
    const hit = resolvePick(pick, { side: pieceSide || ctx.defaultSide || "right", ownerRosterId, ctx });
    if (hit.reason) return { miss: { text: raw, reason: hit.reason } };
    if (hit.options) return { ask: { text: raw, side: pieceSide || ctx.defaultSide || "right", options: hit.options.map(asDraftAsset), question: hit.question } };
    return { adds: hit.picks.map((row) => ({ side: pieceSide || ctx.defaultSide || "right", asset: asDraftAsset(row) })), partner: owned.manager || null, note: hit.note || "" };
  }
  const found = resolvePlayer(owned.text, index, { ownerRosterId, preferRostered: ctx.connected });
  // "My Gibbs and Taylor for Allen": on the give side only one Taylor is mine,
  // so that is the one meant. Same for the get side and the partner's roster.
  if (found.options && ctx.connected && ctx.meRosterId != null && pieceSide && ownerRosterId == null) {
    const me = String(ctx.meRosterId);
    const partnerId = partner?.rosterId ?? ctx.partnerRosterId ?? null;
    const fits = found.options.filter((row) => {
      const owner = row.ownerRosterId == null ? "" : String(row.ownerRosterId);
      if (pieceSide === "left") return owner === me;
      if (partnerId != null) return owner === String(partnerId);
      return owner !== "" && owner !== me;
    });
    if (fits.length === 1) {
      return { adds: [{ side: pieceSide, asset: asDraftAsset(fits[0]) }], partner: owned.manager || null };
    }
  }
  if (found.options) {
    return { ask: { text: raw, side: pieceSide, options: found.options.map(asDraftAsset), question: `Which ${owned.text.replace(/\b\w/g, (c) => c.toUpperCase())}?` } };
  }
  if (!found.match) return { miss: { text: raw, reason: "" } };
  const row = found.match;
  const placed = pieceSide || sideForOwner(row.ownerRosterId, ctx) || "";
  return { adds: [{ side: placed, asset: asDraftAsset(row) }], partner: owned.manager || null };
}

// The one other team that owns everything on the get side.
function inferPartner(plan, ctx) {
  const owner = new Map(ctx.catalog.filter((row) => row.ownerRosterId != null).map((row) => [row.assetId, String(row.ownerRosterId)]));
  const teams = new Set(plan.adds
    .filter((add) => add.side === "right")
    .map((add) => owner.get(add.asset.assetId))
    .filter((who) => who && who !== String(ctx.meRosterId ?? "")));
  if (teams.size !== 1) return null;
  const id = [...teams][0];
  return ctx.managers.find((manager) => String(manager.rosterId) === id)?.rosterId ?? null;
}

const GET_LEAD = /\b(?:got offered|was offered|been offered|being offered|i'm offered|im offered|am offered|(?:they|he|she|someone|somebody)(?:\s+(?:(?:offered|offers|offer|would give|will give)(?:\s+(?:me|you|us))?|is offering|are offering)|(?:'s|s|'re|re) offering)|offered me|offers me|offering me|offer me|gives me|give me|giving me|i get|i'd get|id get|i receive|i'm getting|im getting|getting|receiving|receive|^offered|i'd buy|id buy|i buy|buy|buying|acquire|acquiring)\b\s*/;
const GIVE_LEAD = /^(?:[a-z0-9@_.,']+\s+){0,3}?(?:trade away|trading away|i traded|traded|i gave up|gave up|i gave|gave|i sold|sold|i give|i'd give|id give|i trade|i'm trading|im trading|trading|trade|swap|swapping|switch|deal|dealing|i offer|i offered|offering|offer|sell|selling|send|sending|give|giving|i do|do)\b\s*/;
const RIGHT_VERB = /^(?:add|adds|throw in|throws in|toss in|include|includes|give|gives|kick in|kicks in)\b\s*/;
const RIGHT_ADD = /^(?:(?:they|he|she|them)\s+(?:add|adds|throw in|throws in|toss in|include|includes|give|gives|kick in|kicks in)|ask for|ask them for|have them add|make them add|i want|i get|get|request|and they add)\b\s*/;
const GIVE_ADD = /^(?:i give|i'd give|id give|i'll give|ill give|i'm giving|im giving|give|giving|i send|i'd send|i'll send|send|sending|i trade|i'd trade|trade|trading|i offer|i'd offer|offer|offering)\b\s*/;
const PRONOUNS = new Set(["me", "him", "her", "them", "my", "his", "their", "us", "it"]);

// "2028 1st and 3rd", "my 2028 1st and 2nd": a pick listed right after a
// dated pick shares its year (and its "my"/"their"), as people mean it.
const PICK_OWNER_WORD = /^(?:my|their|his|her)\b/;
const PICK_ROUND_WORD = /\b(?:\d+(?:st|nd|rd|th)s?|firsts?|seconds?|thirds?|fourths?|fifths?|sixths?|sevenths?)\b/;
function carryPickYear(pieces, season) {
  let year = "";
  let owner = "";
  return pieces.map((piece) => {
    // "my 2028 1st", "zim8box's 2nd": read the pick past its owner word.
    if (!parsePickPhrase(piece.replace(/^(?:my|their|his|her|[a-z0-9@_.]+'s?)\s+/, ""), { season })) {
      year = "";
      owner = "";
      return piece;
    }
    const dated = piece.match(/\b20\d{2}\b/);
    if (dated) {
      year = dated[0];
      owner = (piece.match(PICK_OWNER_WORD) || [""])[0];
      return piece;
    }
    if (!year || /\b\d{2}\b|next year|this year|future/.test(piece) || !PICK_ROUND_WORD.test(piece)) return piece;
    const withYear = piece.replace(PICK_ROUND_WORD, (round) => `${year} ${round}`);
    return owner && !PICK_OWNER_WORD.test(withYear) ? `${owner} ${withYear.replace(/^(?:a|an|the)\s+/, "")}` : withYear;
  });
}

// Players first, so "Pickens and his 2nd" reads "his" as Pickens's team.
function piecesWithSide(text, side, ctx, partner, index) {
  const out = { adds: [], asks: [], misses: [], notes: [], partner: null };
  const pieces = carryPickYear(splitPieces(text), ctx.season).flatMap((piece) => {
    const owned = pullOwner(piece, ctx.managers, ctx.meRosterId);
    if (parsePickPhrase(owned.text, { season: ctx.season })) return [piece];
    const found = resolvePlayer(owned.text, index);
    if (found.match || found.options) return [piece];
    const names = splitRunOnNames(owned.text, index);
    if (!names) return [piece];
    // Keep the owner word ("my", "his", "chris's") on every name it covered.
    const at = piece.toLowerCase().lastIndexOf(owned.text.toLowerCase());
    const owner = owned.owner && at > 0 ? piece.slice(0, at) : "";
    return names.map((name) => `${owner}${name}`);
  });
  const isPick = (piece) => Boolean(parsePickPhrase(pullOwner(piece, ctx.managers, ctx.meRosterId).text, { season: ctx.season }));
  const hits = new Map();
  const run = (piece, i) => {
    const hit = resolvePiece(piece, { side, ctx, partner: partner || out.partner, index });
    hits.set(i, hit);
    if (hit.partner && !out.partner && !partner) out.partner = hit.partner;
  };
  pieces.forEach((piece, i) => { if (!isPick(piece)) run(piece, i); });
  if (!partner && !out.partner && ctx.connected && ctx.partnerRosterId == null) {
    const owner = inferPartner({ adds: [...hits.values()].flatMap((hit) => hit.adds || []).map((add) => ({ ...add, side: "right" })) }, ctx);
    if (owner != null) ctx.partnerRosterId = owner;
  }
  pieces.forEach((piece, i) => { if (isPick(piece)) run(piece, i); });
  pieces.forEach((_, i) => {
    const hit = hits.get(i);
    if (hit.miss) out.misses.push(hit.miss);
    if (hit.ask) out.asks.push(hit.ask);
    if (hit.adds) out.adds.push(...hit.adds);
    if (hit.note) out.notes.push(hit.note);
  });
  return out;
}

function findInDraft(text, draft, ctx) {
  const owned = pullOwner(text, ctx.managers, ctx.meRosterId);
  const sides = owned.owner === "me" ? ["left"] : owned.owner ? ["right"] : ["left", "right"];
  const items = sides.flatMap((side) => (draft?.[side] || []).map((item) => ({ ...item, side })));
  const pick = parsePickPhrase(owned.text, { season: ctx.season });
  if (pick) {
    const matches = items.filter((item) => {
      const meta = parsePickAssetId(item.assetId);
      if (!meta || Number(meta.round) !== pick.round) return false;
      if (pick.bucket && meta.bucket !== pick.bucket) return false;
      return !pick.seasonGiven || Number(meta.season) === pick.season;
    });
    if (matches.length > pick.count && matches.some((item) => item.side !== matches[0].side || item.assetId !== matches[0].assetId)) {
      const choices = [...new Set(matches.map((item) => `${item.name} (Team ${item.side === "right" ? 1 : 2})`))];
      return { matches: [], reason: `Several picks match (${choices.join(", ")}). Specify the pick or use its remove button.` };
    }
    return { matches: matches.slice(0, pick.count) };
  }
  const index = indexPlayers(items.map((item) => ({ ...item, value: 1 })));
  const found = resolvePlayer(owned.text, index);
  if (found.options) {
    return { matches: [], reason: `Try the full name, such as ${found.options.map((row) => row.name).join(" or ")}.` };
  }
  return { matches: found.match ? [found.match] : [] };
}

function blankPlan(intent) {
  return { intent, adds: [], removes: [], asks: [], misses: [], notes: [], partnerRosterId: null, replace: false, asked: false, shopSide: "" };
}

function absorb(plan, part) {
  plan.adds.push(...part.adds);
  plan.asks.push(...part.asks);
  plan.misses.push(...part.misses);
  plan.notes.push(...(part.notes || []));
  if (part.partner && plan.partnerRosterId == null) plan.partnerRosterId = part.partner.rosterId;
}

// A neutral "A for B" in a league: if B is mostly mine and A mostly theirs, the
// sentence was written get-first.
function ownershipFlip(plan, ctx) {
  if (!ctx.connected || ctx.meRosterId == null) return false;
  const owner = new Map(ctx.catalog.filter((row) => row.ownerRosterId != null).map((row) => [row.assetId, String(row.ownerRosterId)]));
  const me = String(ctx.meRosterId);
  let leftTheirs = 0;
  let rightMine = 0;
  plan.adds.forEach((add) => {
    const who = owner.get(add.asset.assetId);
    if (!who) return;
    if (add.side === "left" && who !== me) leftTheirs += 1;
    if (add.side === "right" && who === me) rightMine += 1;
  });
  return leftTheirs > 0 && rightMine > 0;
}

/**
 * Read one message. ctx:
 *   catalog   [{ assetId, name, assetType, value, ownerRosterId, originalRosterId, season, round, leagueId }]
 *   pickIds   Set of priced pick asset ids
 *   managers  [{ rosterId, displayName, teamName }]
 *   meRosterId, partnerRosterId, season, connected, draft
 */
export function parseTradeTalk(message, ctx = {}) {
  const context = {
    catalog: [],
    pickIds: new Set(),
    managers: [],
    meRosterId: null,
    partnerRosterId: null,
    season: new Date().getUTCFullYear() + 1,
    connected: false,
    draft: emptyValueCalcState(),
    ...ctx,
  };
  const index = indexPlayers(context.catalog);
  const { body: chatter, asked } = stripChatter(cleanText(message));
  let { body, partner, unknown } = pullPartner(chatter, context.managers, context.meRosterId);
  if (partner) context.partnerRosterId = partner.rosterId;
  const finish = (plan) => {
    plan.defaultSide = context.defaultSide === "left" ? "left" : "right";
    plan.asked = asked;
    plan.unknownPartner = unknown;
    if (partner && plan.partnerRosterId == null) plan.partnerRosterId = partner.rosterId;
    if (plan.partnerRosterId == null && context.connected && (plan.replace || ctx.partnerRosterId == null)) {
      plan.partnerRosterId = inferPartner(plan, context);
    }
    return plan;
  };

  // "Trade with zim8box", "with zim8box": pick the partner, keep the pieces.
  if (partner && (!body || /^(?:trade|trading|a trade|deal|a deal|talk|talking|negotiate|negotiating|start)$/.test(body))) {
    const plan = blankPlan("partner");
    plan.partnerName = partner.displayName || partner.teamName || "";
    return finish(plan);
  }
  if (!body) return finish(blankPlan(asked ? "verdict" : "empty"));
  if (/^(?:clear|reset|start over|new trade|empty)(?: it| the trade| everything| all| both sides)?$/.test(body)) return finish(blankPlan("clear"));
  if (/^(?:flip|swap|switch|reverse)(?: it| the trade| sides| the sides| them)?$/.test(body)) return finish(blankPlan("flip"));

  if (/\bpackages?\s+(?:for|around|with)\b|^(?:find|show|suggest)(?: me)? (?:an? |some )?offers? for\b/.test(body)) return finish(blankPlan("packages"));
  if (/\b(?:and|plus)(?:$|\s+(?:for|in exchange for|in return for)\b)/.test(body)) {
    const plan = blankPlan("trade");
    plan.misses.push({ text: "another asset", reason: "Finish the list after the plus sign or “and”." });
    return finish(plan);
  }

  // "Gibbs or Bijan?", "Gibbs vs Bijan", "who's better, Gibbs or Bijan": a
  // comparison is checked as a straight swap, so the verdict says which side is
  // worth more. Anything with "for" is already a trade.
  let compared = false;
  const cmp = !/\bfor\b/.test(body) && body.match(/^(?:(?:who(?:'s|s| is)|which(?: one)? is)\s+(?:better|worth more)[,:]?\s+|(?:would you\s+)?rather(?:\s+have)?\s+|compare\s+)?(.+?)\s+(?:or|vs\.?|versus)\s+(.+)$/);
  // "is Bowers worth a 2027 1st", "is Gibbs worth more than Bijan", "Bowers
  // worth more than a 1st?": the same comparison, said as a value question.
  const worth = !cmp && !/\bfor\b/.test(body) && (
    body.match(/^(?:(?:is|are)\s+)?(.+?)\s+(?:is\s+)?worth\s+(?:more than\s+|as much as\s+|less than\s+|about\s+)?(.+)$/)
  );
  const worthPair = worth && !/^(?:it|anything|something|much|a lot|that|this|keeping|holding|buying|selling)$/.test(worth[2].trim()) ? worth : null;
  if (worthPair && worthPair[1].trim() && worthPair[2].trim()) {
    body = `${worthPair[1].trim()} for ${worthPair[2].trim()}`;
    compared = true;
  } else if (cmp && cmp[1].trim() && cmp[2].trim()) {
    body = `${cmp[1].trim()} for ${cmp[2].trim()}`;
    compared = true;
  }

  // "Gibbs instead of Jeanty", "make it Gibbs instead of Jeanty", "instead of
  // Jeanty, Gibbs": the same as "replace Jeanty with Gibbs".
  const insteadAfter = body.match(/^(?:make it|use|try|do|go with|put in|add)?\s*(.+?)\s+instead of\s+(.+)$/);
  const insteadBefore = !insteadAfter && body.match(/^instead of\s+(.+?)\s*,\s*(?:make it|use|try|do|go with|put in|add)?\s*(.+)$/);
  if (insteadAfter) body = `replace ${insteadAfter[2]} with ${insteadAfter[1]}`;
  else if (insteadBefore) body = `replace ${insteadBefore[1]} with ${insteadBefore[2]}`;

  // "give Bijan get Gibbs", "I give up Bijan and get Gibbs", "I receive Gibbs,
  // give Bijan": the same trade as "I give Bijan for Gibbs".
  if (!/\bfor\b/.test(body)) {
    const giveGet = body.match(/^(?:i\s+)?(?:give up|give|send|trade away)\s+(.+?)\s*(?:,|;|\band\b)?\s+(?:i\s+)?(?:get back|get|receive)\s+(.+)$/);
    const getGive = body.match(/^(?:i\s+)?(?:get|receive)\s+(.+?)\s*(?:,|;|\band\b)?\s+(?:i\s+)?(?:give up|give|send)\s+(.+)$/);
    if (giveGet) body = `i give ${giveGet[1]} for ${giveGet[2]}`;
    else if (getGive) body = `i get ${getGive[1]} for ${getGive[2]}`;
  }

  // "swap Gibbs for Bijan" edits the draft. "Trade Gibbs for Bijan" (and
  // "should I trade Gibbs for Bijan?") is a whole trade, not a swap.
  const replace = body.match(/^(?:swap|replace|change|sub|switch)\s+(?:out\s+)?(.+?)\s+(?:for|with|to|into)\s+(.+)$/);
  const source = replace && findInDraft(replace[1], context.draft, context);
  if (source?.reason) {
    const plan = blankPlan("replace");
    plan.misses.push({ text: replace[1], reason: source.reason });
    return finish(plan);
  }
  if (source?.matches.length) {
    const plan = blankPlan("replace");
    const gone = source.matches;
    const replacement = piecesWithSide(replace[2], gone[0].side, context, partner, index);
    const duplicates = replacement.adds.filter(({ asset }) => valueCalcHasAsset(context.draft, asset)
      && !gone.some((item) => item.assetId === asset.assetId));
    if (replacement.misses.length || replacement.asks.length || duplicates.length) {
      plan.misses.push(...replacement.misses);
      for (const ask of replacement.asks) {
        plan.notes.push(`Specify a replacement: ${ask.options.map((row) => row.name).join(" or ")}.`);
      }
      if (duplicates.length) plan.notes.push(`${listNames(duplicates)} ${duplicates.length === 1 ? "is" : "are"} already in the trade.`);
      plan.notes.push("Your trade is unchanged.");
    } else {
      plan.removes.push(...gone.map((item) => ({ side: item.side, uid: item.uid, name: item.name })));
      absorb(plan, replacement);
    }
    return finish(plan);
  }
  // "Replace Nacua with Chase" when Nacua isn't in the trade: say that, rather
  // than "Didn't catch “replace nacua”". ("Swap/trade X for Y" with X not in
  // the trade is a new trade, handled below.)
  if (replace && /^(?:replace|change|sub)\b/.test(body)) {
    const plan = blankPlan("replace");
    plan.misses.push({ text: replace[1].trim(), reason: "Not in the trade." });
    return finish(plan);
  }

  const remove = body.match(/^(?:remove|drop|take out|take off|minus|scratch|cut|nix|delete|lose|get rid of|no|without|pull)\s+(.+)$/)
    || body.match(/^take\s+(.+?)\s+(?:out|off)$/);
  if (remove) {
    // "Remove everything" is a clear; Restore draft brings it back.
    if (/^(?:all|everything|it all|all of it|both sides|the whole (?:thing|trade))$/.test(remove[1].trim())) return finish(blankPlan("clear"));
    const plan = blankPlan("remove");
    // "Remove the picks", "drop my picks": every pick on that side, or on both.
    const allPicks = remove[1].trim().match(/^(?:(?:all|both|the|of|my|their|his|her)\s+)*picks$/);
    if (allPicks) {
      const whose = /\bmy\b/.test(remove[1]) ? "left" : /\b(?:their|his|her)\b/.test(remove[1]) ? "right" : "";
      const picks = ["left", "right"].filter((side) => !whose || side === whose)
        .flatMap((side) => (context.draft?.[side] || []).filter((item) => item.assetType === "pick" || String(item.assetId || "").startsWith("pick:")).map((item) => ({ side, uid: item.uid, name: item.name })));
      if (!picks.length) plan.misses.push({ text: remove[1].trim(), reason: "No picks in the trade." });
      plan.removes.push(...picks);
      return finish(plan);
    }
    splitPieces(remove[1]).forEach((piece) => {
      const { matches, reason } = findInDraft(piece, context.draft, context);
      if (!matches.length) plan.misses.push({ text: piece, reason: reason || "Not in the trade." });
      matches.forEach((item) => plan.removes.push({ side: item.side, uid: item.uid, name: item.name }));
    });
    return finish(plan);
  }

  const shop = body.match(/^(?:what|who)\s+(?:could|can|would|might|should|do)\s+i\s+(?:get|ask for|target|land)\s+(?:back\s+)?for\s+(.+)$/)
    || body.match(/^(?:shop|sell|move|price check|value of)\s+(?!.*\bfor\b)(.+)$/)
    || body.match(/^what(?:'s| is| are|s)\s+(.+?)\s+worth$/)
    // "How much is Gibbs worth", "Nabers value", "Gibbs worth?", "is Gibbs good".
    || body.match(/^how much (?:is|are)\s+(.+?)(?:\s+worth)?$/)
    || body.match(/^(?:value|price)(?:\s+(?:for|on))?\s+(.+)$/)
    || body.match(/^(.+?)\s+(?:value|price|worth)$/)
    || body.match(/^(?:is|are)\s+(.+?)\s+(?:good|any good|worth it|worth anything|valuable)$/)
    // The leading "is" may already be gone ("gibbs good"). Never a trade ("for").
    || body.match(/^(?!.*\bfor\b)(.+?)\s+(?:any good|good|valuable)$/);
  if (shop) {
    const plan = blankPlan("shop");
    absorb(plan, piecesWithSide(shop[1], "left", context, partner, index));
    plan.shopSide = "left";
    plan.replace = plan.adds.length > 0;
    return finish(plan);
  }

  // "Nabers", then "for Gibbs": the other half of the trade already started.
  // Adds to the empty side and keeps what is there.
  const forOnly = body.match(/^(?:for|in exchange for|in return for)\s+(.+)$/);
  if (forOnly) {
    const plan = blankPlan("add");
    const draft = context.draft || {};
    const side = draft.right?.length && !draft.left?.length ? "left" : "right";
    absorb(plan, piecesWithSide(forOnly[1], side, context, partner, index));
    return finish(plan);
  }

  const split = body.match(/^(.*?)\s+(?:for|in exchange for|in return for)\s+(.+)$/);
  if (split && split[1].trim()) {
    let first = split[1];
    let firstSide = "left";
    let lead = "";
    // "zim8box offers McConkey for my 1st": a named manager's offer is what I get.
    const namedOffer = first.match(/^([a-z0-9@_.']+)\s+(?:offers|offered|is offering|offering|gives|gave|will give|would give|sends|sent|proposes|proposed)\s+/);
    const offerer = namedOffer && findManager(namedOffer[1], context.managers);
    const getLead = offerer && String(offerer.rosterId) !== String(context.meRosterId ?? "")
      ? Object.assign([namedOffer[0].slice(namedOffer[1].length)], { index: namedOffer[1].length })
      : first.match(GET_LEAD);
    if (getLead) {
      lead = first.slice(0, getLead.index);
      first = first.slice(getLead.index + getLead[0].length);
      firstSide = "right";
    } else {
      const giveLead = first.match(GIVE_LEAD);
      if (giveLead && first.slice(giveLead[0].length).trim()) {
        lead = giveLead[0];
        first = first.slice(giveLead[0].length);
      }
    }
    let leadPartner = partner;
    lead.split(/\s+/).forEach((word) => {
      const hit = !leadPartner && findManager(word, context.managers);
      if (hit && String(hit.rosterId) !== String(context.meRosterId ?? "")) leadPartner = hit;
    });
    // A new trade: the old draft's partner no longer applies.
    context.partnerRosterId = leadPartner ? leadPartner.rosterId : null;
    const plan = blankPlan("trade");
    plan.replace = true;
    const second = firstSide === "left" ? "right" : "left";
    const a = piecesWithSide(first, firstSide, context, leadPartner, index);
    const b = piecesWithSide(split[2], second, context, leadPartner, index);
    absorb(plan, a);
    absorb(plan, b);
    if (leadPartner) plan.partnerRosterId = leadPartner.rosterId;
    // "London and a 2nd for Puka" with no "I give" / "they offer" and no league
    // to read ownership from: the sides are a guess. The reply offers a flip.
    // "Gibbs for my Bijan", "his Gibbs for Bijan": owner words say which
    // side is yours when no "I give" / "they offer" did.
    const owned = (text, re) => splitPieces(text).some((piece) => re.test(piece.replace(PIECE_FILLER, "").trim()));
    const MINE = /^(?:my|mine|our)\s/;
    const THEIRS = /^(?:his|her|their|them|theirs)\s/;
    const ownerFlip = !getLead && !lead
      && ((owned(split[2], MINE) && !owned(first, MINE)) || (owned(first, THEIRS) && !owned(split[2], THEIRS)));
    if (ownerFlip) {
      plan.adds = plan.adds.map((add) => ({ ...add, side: add.side === "left" ? "right" : "left" }));
      plan.asks = plan.asks.map((ask) => ({ ...ask, side: ask.side === "left" ? "right" : "left" }));
    }
    plan.sidesGuessed = !getLead && !lead && !context.connected && !ownerFlip
      && !owned(first, MINE) && !owned(split[2], THEIRS);
    if (!getLead && !lead && !ownerFlip && ownershipFlip(plan, context)) {
      plan.adds = plan.adds.map((add) => ({ ...add, side: add.side === "left" ? "right" : "left" }));
      plan.asks = plan.asks.map((ask) => ({ ...ask, side: ask.side === "left" ? "right" : "left" }));
    }
    if (compared && plan.adds.length >= 2) plan.notes.push("Checked as a straight swap, so the verdict says which side is worth more.");
    return finish(plan);
  }

  // The columns are "Team 1 receives" (right) and "Team 2 receives" (left), and
  // "Even it up" says "Team 2 needs …". Read the same names back: "team 2 gets
  // a 2028 2nd", "give team 1 Bijan", "add a 2nd to team 2".
  const teamSide = (n) => (String(n) === "1" ? "right" : "left");
  const teamLead = body.match(/^team\s*([12])\s+(?:gets?|receives?|needs?|adds?|takes?)\s+(.+)$/)
    || body.match(/^(?:give|send|add)\s+team\s*([12])\s+(.+)$/);
  const teamTail = !teamLead && body.match(/^(?:(?:add|give|send|throw in|toss in|include|put in|put)\s+)?(.+?)\s+(?:to|on|into)\s+team\s*([12])(?:'s)?(?:\s+side)?$/);
  if (teamLead || teamTail) {
    const plan = blankPlan("add");
    const n = teamLead ? teamLead[1] : teamTail[2];
    const pieces = teamLead ? teamLead[2] : teamTail[1];
    absorb(plan, piecesWithSide(pieces, teamSide(n), context, partner, index));
    return finish(plan);
  }

  const plan = blankPlan("add");
  let rest = body;
  let side = "";
  let subject = partner;
  const rightAdd = rest.match(RIGHT_ADD);
  const firstWord = rest.split(" ")[0];
  const named = findManager(firstWord, context.managers);
  if (named && String(named.rosterId) !== String(context.meRosterId ?? "") && RIGHT_VERB.test(rest.slice(firstWord.length).trim())) {
    side = "right";
    subject = named;
    context.partnerRosterId = named.rosterId;
    plan.partnerRosterId = named.rosterId;
    rest = rest.slice(firstWord.length).trim().replace(RIGHT_VERB, "");
  } else if (rightAdd) {
    side = "right";
    rest = rest.slice(rightAdd[0].length).trim();
  } else if (/^(?:give|send|offer)\s+me\b/.test(rest)) {
    // "Give me Puka" names what comes back.
    side = "right";
    rest = rest.replace(/^(?:give|send|offer)\s+me\b\s*/, "");
  } else if (GIVE_ADD.test(rest)) {
    // "Give Bijan", "I'd send a 2nd", "trade Pickens": my side, like "Bijan for ...".
    side = "left";
    rest = rest.replace(GIVE_ADD, "");
  } else {
    rest = rest.replace(/^(?:add|plus|also|and|throw in|toss in|include|put in|tack on|i add|i'll add|ill add|i throw in|put back|bring back|put|bring)\b\s*/, "");
  }
  // "add Puka back", "put Jeanty back", "add Nabers again": the last word is
  // filler, not part of the name ("running back" is a position, so it stays).
  const putBack = /^(?:put back|bring back|put|bring)\b/.test(body) || /\s(?:back in|back)$/.test(rest);
  if (!/\brunning back$/.test(rest)) rest = rest.replace(/\s+(?:back in|back|again|too|as well)$/, "");
  const tail = rest.match(/\s+(?:to|on|for)\s+(?:my|their|his|her|the)\s+(side|end|give side|get side)$/);
  if (tail) {
    side = /their|his|her|get/.test(tail[0]) ? "right" : "left";
    rest = rest.slice(0, tail.index);
  }
  absorb(plan, piecesWithSide(rest, side, context, subject, index));
  // "Put it back": a piece taken out earlier goes back in the column it left.
  if (putBack && !side) {
    const was = context.removedSides || {};
    plan.adds = plan.adds.map((add) => (was[add.asset?.assetId] === "left" || was[add.asset?.assetId] === "right")
      && (!add.side || add.side === (context.defaultSide || "right")) ? { ...add, side: was[add.asset.assetId] } : add);
  }
  if (!plan.adds.length && !plan.asks.length && asked && !plan.misses.length) return finish(blankPlan("verdict"));
  return finish(plan);
}

// Apply a plan to the draft. A piece with no side (no verb, no owner) goes
// where Enter in the search box puts one: plan.defaultSide, Team 1 receives
// unless the visitor switched the search to the other team.
export function applyTradeTalk(draft, plan) {
  const original = draft || emptyValueCalcState();
  let next = original;
  const added = [];
  const skipped = [];
  const removed = [];
  if (plan.intent === "clear") return { draft: reduceDraft(next, { type: "clear" }), added, skipped, removed };
  if (plan.intent === "flip") return { draft: reduceDraft(next, { type: "swap" }), added, skipped, removed };
  // Stage the entire edit. A miss, unresolved choice or repeated player in
  // a new offer must never commit only the pieces we happened to understand.
  const hold = (issue = "") => ({ draft: original, added: [], skipped: [], removed: [], held: true, issue });
  if (plan.intent === "packages") return hold("Offer suggestions aren’t available yet. To check an offer you already have, enter the players or picks on each side.");
  if (plan.misses.length || plan.asks.length) return hold();
  if (plan.intent === "trade" && !["left", "right"].every(side => plan.adds.some(add => add.side === side))) {
    return hold("Enter at least one player or pick on each side.");
  }
  if (plan.replace && plan.adds.length) {
    next = { ...reduceDraft(next, { type: "clear" }), partnerRosterId: null };
  }
  plan.removes.forEach((gone) => {
    const before = next;
    next = reduceDraft(next, { type: "remove", side: gone.side, uid: gone.uid });
    if (next !== before) removed.push(gone);
  });
  plan.adds.forEach((add) => {
    const side = add.side === "right" || add.side === "left" ? add.side : (plan.defaultSide === "left" ? "left" : "right");
    const updated = reduceDraft(next, { type: "add", side, asset: add.asset });
    if (updated === next) {
      skipped.push({ ...add, side });
      return;
    }
    next = updated;
    added.push({ ...add, side, uid: next[side].at(-1).uid });
  });
  if (skipped.length && (plan.replace || plan.removes.length || added.length)) {
    return hold(`Each player or owned pick can appear only once. Check ${listNames(skipped)}.`);
  }
  if (plan.partnerRosterId != null) next = { ...next, partnerRosterId: plan.partnerRosterId };
  return { draft: next, added, skipped, removed };
}

function listNames(items) {
  const counts = new Map();
  items.map((item) => item.asset?.name || item.name).filter(Boolean).forEach((name) => counts.set(name, (counts.get(name) || 0) + 1));
  const names = [...counts].map(([name, count]) => (count > 1 ? `${name} (x${count})` : name));
  if (names.length <= 2) return names.join(" and ");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

// "Marvin Harrison Jr." already ends the sentence; don't print "Jr..".
export function endSentence(text) {
  const line = String(text || "").trimEnd();
  return /[.!?]$/.test(line) ? line : `${line}.`;
}

// Plain lines for the reply bubble. The verdict line is added by the caller.
export function tradeTalkReply(plan, result, { giveLabel = "You give", getLabel = "You get" } = {}) {
  const lines = [];
  const bySide = (side) => result.added.filter((add) => add.side === side);
  if (plan.intent === "partner") lines.push(`Trading with ${plan.partnerName || "that team"}.`);
  if (result.held) {
    if (result.issue) lines.push(result.issue);
    if (result.draft?.left?.length || result.draft?.right?.length) lines.unshift("Your draft was kept.");
  }
  if (plan.intent === "empty") lines.push(`Describe a trade, like “${TRADE_EXAMPLE}”.`);
  if (plan.intent === "clear") lines.push("Trade cleared.");
  if (plan.intent === "flip") lines.push("Sides swapped.");
  if (result.removed.length) lines.push(endSentence(`Took out ${listNames(result.removed)}`));
  const give = bySide("left");
  const get = bySide("right");
  if (plan.intent === "trade" || plan.intent === "shop") {
    if (give.length) lines.push(endSentence(`${giveLabel}: ${listNames(give)}`));
    if (get.length) lines.push(endSentence(`${getLabel}: ${listNames(get)}`));
  } else {
    // "Added 2028 2nd to You give." read oddly; name the side as a label.
    if (give.length) lines.push(endSentence(`${giveLabel}: added ${listNames(give)}`));
    if (get.length) lines.push(endSentence(`${getLabel}: added ${listNames(get)}`));
  }
  (plan.notes || []).forEach((note) => lines.push(note));
  if (result.skipped.length) lines.push(`${listNames(result.skipped)} ${result.skipped.length === 1 ? "is" : "are"} already in the trade.`);
  plan.misses.forEach((miss) => {
    lines.push(miss.reason ? `“${miss.text}”: ${miss.reason}` : `No match for “${miss.text}”.`);
  });
  if (plan.misses.length && plan.asks.length) {
    plan.asks.forEach(ask => lines.push(`Specify “${ask.text}” using a full name: ${ask.options.map(row => row.name).join(" or ")}.`));
  }
  if (plan.misses.some(miss => !miss.reason)) lines.push(`Enter both sides, like “${TRADE_EXAMPLE}”.`);
  if (!lines.length && plan.intent !== "verdict" && !plan.asks.length) lines.push("Nothing changed.");
  return lines;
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
