import { valueCalcVerdict } from "./value-calc.js";
import { roundPrice } from "./price-units.js";
import { formatNumber } from "./html.js";
import { draftMarketPrice, draftVerdictModel } from "./trade-draft.js";
import { FEWER_BETTER_LABEL, verdictCopy, verdictLineNamed } from "./verdict-copy.js";
import { formatGenericPickAssetLabel, snapshotPrices } from "./values.js";

// A shared trade is its own state, so no server storage: /t/<code>.
// Code v2: "2", format "s" (Superflex) or "q" (1QB), the 12-digit UTC price
// stamp (YYYYMMDDHHmm of player_values.json asOf), give ids, "~", get ids.
// v1 has no stamp and prices at today's board. The stamp is only a lookup key
// into docs/data/price-history/, so a link carries no verdict to forge.
// A player is its Sleeper id. A pick is p<yy>r<round><a|e|m|l>.
// No usernames, league ids, or roster ids ever go in a code.
export const SHARE_VERSION = "2";
export const PRICE_HISTORY_DIR = "data/price-history";
const STAMP = /^20\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])([01]\d|2[0-3])[0-5]\d$/;
export const SHARE_MAX_SIDE = 8;
export const SHARE_MAX_LENGTH = 220; // 8 twelve-digit ids a side fit

// Backward compatibility: old q codes open on the sole SF value set.
const CODE_FORMAT = Object.freeze({ s: "sf", q: "sf" });
export const LEGACY_FORMAT_NOTE = "Originally shared for 1QB. This trade uses current 12-team Superflex PPR football-model values.";
const BUCKET_CODE = Object.freeze({ any: "a", early: "e", mid: "m", late: "l" });
const CODE_BUCKET = Object.freeze({ a: "any", e: "early", m: "mid", l: "late" });
const PLAYER_ITEM = /^(?!0$)\d{1,12}$/;
const PICK_ITEM = /^p(\d{2})r([1-7])([aeml])$/;
const SHARE_CODE = /^[0-9a-z.~]+$/;

export function encodeShareAsset(assetId) {
  const id = String(assetId || "").trim();
  const player = /^player:((?!0$)\d{1,12})$/.exec(id);
  if (player) return player[1];
  // A league pick (pick:2027:r1:<rosterId>) is shared as the generic pick of that
  // round, so no roster id leaves the league.
  const pick = /^pick:20(\d{2}):r([1-7]):(any|early|mid|late|\d+)$/.exec(id);
  if (pick) return `p${pick[1]}r${pick[2]}${BUCKET_CODE[pick[3]] || "a"}`;
  return "";
}

// A league pick shares as the generic pick it was priced as in the league (a
// projected "mid 1st" shares as a mid 1st, not a plain 1st), so the recipient
// sees the same totals and % the sender saw. priced: Map uid -> { asset }.
export function shareAssetIdFor(item, priced) {
  const id = String(item?.assetId || "");
  if (!/^pick:\d{4}:r\d+:\d+$/.test(id)) return id;
  const valueId = String(priced?.get?.(String(item.uid))?.asset?.valueAssetId || "");
  return /^pick:\d{4}:r\d+:(?:any|early|mid|late)$/.test(valueId) ? valueId : id;
}

export function decodeShareAsset(item) {
  const text = String(item || "");
  if (PLAYER_ITEM.test(text)) return `player:${text}`;
  const pick = PICK_ITEM.exec(text);
  if (pick) return `pick:20${pick[1]}:r${pick[2]}:${CODE_BUCKET[pick[3]]}`;
  return "";
}

// asOf like "2026-10-14T19:17:17+00:00" becomes "202610141917" (UTC).
export function priceStamp(asOf) {
  const time = Date.parse(String(asOf || ""));
  if (!Number.isFinite(time)) return "";
  const stamp = new Date(time).toISOString().replace(/[^0-9]/g, "").slice(0, 12);
  return STAMP.test(stamp) ? stamp : "";
}

export function isPriceStamp(stamp) {
  return STAMP.test(String(stamp || ""));
}

export function snapshotPath(stamp) {
  return isPriceStamp(stamp) ? `/${PRICE_HISTORY_DIR}/${stamp}.json` : "";
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function stampLabel(stamp, { year = false } = {}) {
  if (!isPriceStamp(stamp)) return "";
  const text = `${MONTHS[Number(stamp.slice(4, 6)) - 1]} ${Number(stamp.slice(6, 8))}`;
  return year ? `${text}, ${stamp.slice(0, 4)}` : text;
}

export const MISSING_BOARD_NOTE = "The original board is unavailable. This trade uses current football-model values.";

// A shared link whose snapshot was pruned still opens today's board.
export function missingBoardNote(dateLabel) {
  const date = String(dateLabel || "").trim();
  if (!date) return "";
  return MISSING_BOARD_NOTE;
}

export function encodeTradeShare({ give = [], get = [], format = "sf", asOf = "" } = {}) {
  const side = (list) => (Array.isArray(list) ? list : []).map(encodeShareAsset);
  const left = side(give);
  const right = side(get);
  if (!left.length || !right.length) return "";
  if (left.length > SHARE_MAX_SIDE || right.length > SHARE_MAX_SIDE) return "";
  if ([...left, ...right].some((item) => !item)) return "";
  const stamp = priceStamp(asOf);
  const head = stamp ? `${SHARE_VERSION}s${stamp}` : `1s`;
  const code = `${head}${left.join(".")}~${right.join(".")}`;
  return code.length <= SHARE_MAX_LENGTH ? code : "";
}

export function decodeTradeShare(code) {
  const text = String(code ?? "");
  if (!text || text.length > SHARE_MAX_LENGTH || !SHARE_CODE.test(text)) return null;
  const version = text[0];
  if (version !== "1" && version !== "2") return null;
  const format = CODE_FORMAT[text[1]];
  if (!format) return null;
  let stamp = "";
  let body = text.slice(2);
  if (version === "2") {
    stamp = body.slice(0, 12);
    if (!isPriceStamp(stamp)) return null;
    body = body.slice(12);
  }
  const halves = body.split("~");
  if (halves.length !== 2) return null;
  const sides = halves.map((half) => half.split("."));
  if (sides.some((list) => !list.length || list.length > SHARE_MAX_SIDE)) return null;
  const [give, get] = sides.map((list) => list.map(decodeShareAsset));
  if ([...give, ...get].some((id) => !id)) return null;
  return { format, give, get, stamp, legacyFormat: text[1] === "q" };
}

export function sharedSideTitle(items, visible = 1) {
  const names = items.map(item => item.name).filter(Boolean);
  if (!names.length) return "nothing";
  const shown = names.slice(0, visible);
  if (shown.length < names.length) shown.push(`${names.length - shown.length} more`);
  return shown.join(" + ");
}

// Keep long packages readable while distinguishing packages with the same first pieces.
export function sharedReceivers(summary) {
  const get = sharedSideTitle(summary.get, 2);
  const give = sharedSideTitle(summary.give, 2);
  return {
    team1: `the ${get === give ? sharedSideTitle(summary.get, SHARE_MAX_SIDE) : get} side`,
    team2: `the ${get === give ? sharedSideTitle(summary.give, SHARE_MAX_SIDE) : give} side`,
  };
}

export function sharedVerdictLine(summary) {
  if (summary.historicalPricesOnly || summary.unpriced.length) return summary.label;
  const { team1, team2 } = sharedReceivers(summary);
  return verdictLineNamed(summary.verdict, { Get: `${team1} receives`, Give: `${team2} receives` });
}

export function sharePath(code) {
  return code ? `/t/${code}` : "";
}

export function shareImagePath(code, version = "") {
  if (!code) return "";
  const stamp = String(version || "").replace(/[^0-9A-Za-z]/g, "").slice(0, 20);
  return `/og/t/${code}.png${stamp ? `?v=${stamp}` : ""}`;
}

// Same prices and the same verdict math as the calculator, from the public board.
// Same verdict if the label and the gap match. Otherwise the page shows both.
export function sameVerdict(left, right) {
  return Boolean(left && right) && left.label === right.label && left.pct === right.pct;
}

// directory: a payload with players (positions) and names, for archived boards
// that carry prices only. Defaults to the board itself.
export function shareSummary(decoded, payload, playerNames = {}, directory = payload) {
  if (!decoded) return null;
  const bundle = snapshotPrices(payload);
  if (!bundle) return null;
  const values = bundle.values || {};
  const row = (assetId) => {
    const isPick = assetId.startsWith("pick:");
    const id = assetId.slice("player:".length);
    // "2027 1st", as the app, the talk box and the rankings say it. The values
    // file names it "2027 Round 1"; that is the fallback.
    const generic = isPick ? formatGenericPickAssetLabel(assetId) : "";
    const name = isPick
      ? (generic && generic !== assetId ? generic : (bundle.nameMap?.[assetId] || assetId))
      : (String(playerNames?.[id] || payload?.names?.[assetId] || directory?.names?.[assetId] || "").trim() || `Player ${id}`);
    // Share the calculator’s projected slot or its whole-round fallback for that draft.
    const pickPrice = isPick ? draftMarketPrice({ assetType: "pick", assetId }, { values, nameMap: bundle.nameMap || {} }) : null;
    const raw = isPick ? pickPrice.value : values[assetId];
    const value = Math.max(0, roundPrice(Number(raw) || 0));
    // No price at all (an old link, a player since dropped) is not a price of 0.
    const unpriced = pickPrice?.estimated || !(Number(raw) > 0);
    const position = isPick ? "PICK" : String((payload?.players || directory?.players)?.[assetId]?.position || "").toUpperCase().slice(0, 4);
    return { assetId, name: name.slice(0, 40), value, position, unpriced };
  };
  const give = decoded.give.map(row);
  const get = decoded.get.map(row);
  const stamp = priceStamp(payload?.asOf);
  if (bundle.legacy && (decoded.legacyFormat || stamp !== decoded.stamp)) return null;
  if (bundle.legacy && (give.length > 1 || get.length > 1)) {
    const total = rows => roundPrice(rows.reduce((sum, item) => sum + item.value, 0));
    return {
      historicalPricesOnly: true, sourceValueScale: 10000, stamp, give, get,
      giveTotal: total(give), getTotal: total(get),
      unpriced: [...give, ...get].filter(piece => piece.unpriced).map(piece => piece.name),
      label: "The original package adjustment is unavailable.",
    };
  }
  const model = draftVerdictModel(give.map(r => r.value), get.map(r => r.value));
  if (bundle.legacy) model.verdict = valueCalcVerdict(model.give, model.get, { roundToTenth: true });
  const credit = model.adjustment
    ? { amount: roundPrice(model.adjustment.amount), side: model.adjustment.side === "left" ? "give" : "get" }
    : null;
  const summary = {
    format: decoded.format,
    formatLabel: bundle.legacy ? "12-team Superflex PPR · archived prices ÷ 100" : "12-team Superflex PPR dynasty · 0–100 per asset",
    sourceValueScale: bundle.legacy ? 10000 : 100,
    valueScale: 100,
    give,
    get,
    giveTotal: model.give,
    getTotal: model.get,
    // Credited totals: the listed prices plus the extra in roster-space credit.
    // The gap, % and verdict all come from these, so the card's math adds up.
    giveCredited: model.compareGive,
    getCredited: model.compareGet,
    credit,
    gap: roundPrice(model.compareGet - model.compareGive),
    pct: model.verdict.pct,
    tone: model.verdict.tone,
    verdict: model.verdict,
    stamp,
    unpriced: [...give, ...get].filter((piece) => piece.unpriced).map((piece) => piece.name),
  };
  summary.label = neutralVerdict(summary);
  return summary;
}

const formatCount = (value) => formatNumber(Math.abs(Number(value) || 0));

// All wording comes from verdictCopy (verdict-copy.js), same as the app.
export function neutralVerdict(summary) {
  return summary ? cardVerdict(summary).line : "";
}

// "No verdict: Player 123 has no price". A missing price never becomes a 0
// that makes the other side look "worth over 10× as much".
export function unpricedLine(summary) {
  const names = Array.isArray(summary?.unpriced) ? summary.unpriced : [];
  if (!names.length) return "";
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
  return `No verdict: ${list} ${names.length > 1 ? "have" : "has"} no price`;
}

// text: the 48px tier; pctText: "Give side worth 15% more" / "within 5%";
// tone: fair | strong (public surfaces colour only the tier); side: Give | Get | "".
export function cardVerdict(summary) {
  const missing = unpricedLine(summary);
  if (missing) return { text: "No verdict", pctText: missing.replace(/^No verdict: /, ""), tone: "fair", side: "", line: missing };
  const copy = verdictCopy(summary?.verdict);
  return { text: copy.label, pctText: copy.pctText, tone: copy.publicTone || "fair", side: copy.side, line: copy.line };
}

// Forward a dated verdict only when the board matches the date in the URL.
export function shareMessage(decoded, current, archive) {
  const neutral = "View this trade on Dynasty Ticker.";
  if (!decoded || decoded.legacyFormat) return neutral;
  const board = decoded.stamp
    ? [archive, current].find((snapshot) => priceStamp(snapshot?.asOf) === decoded.stamp)
    : current;
  const summary = shareSummary(decoded, board, {}, current);
  if (!summary || summary.historicalPricesOnly) return neutral;
  const date = decoded.stamp ? `${stampLabel(decoded.stamp, { year: true })} · ` : "";
  return `${date}${sharedVerdictLine(summary)}.`;
}

// Label the credited amount on the side that received it.
export function creditLine(summary) {
  if (!summary?.credit?.amount) return "";
  return `${FEWER_BETTER_LABEL} +${formatCount(summary.credit.amount)}`;
}
