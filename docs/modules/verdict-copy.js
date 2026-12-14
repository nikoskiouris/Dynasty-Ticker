// The app, dated links, share text and OG cards use the same verdict.
// Classify before rounding so a 28.3% gap reads "Lopsided · 29% more".
import { roundPrice } from "./price-units.js";
import { percentMore, TIER_BANDS, tierForMore, valueCalcVerdict } from "./value-calc.js";
import { formatNumber } from "./html.js";

// Labels valueCalcVerdict gives when both sides are filled in.
const BOTH_SIDES = new Set(["Dead even", "Fair, leans Get", "Fair, leans Give", "Favors Get", "Favors Give", "Lopsided for Get", "Lopsided for Give"]);

// Upper bounds (inclusive) on the unrounded "% more". The sentence may ceil past them.
export { percentMore, TIER_BANDS, tierForMore };
const LABEL = Object.freeze({ even: "Even", edge: "Close", favors: "Unfair", lopsided: "Lopsided" });
// The fairness scale's words for each tier, for anything that names a tier.
export const TIER_LABELS = LABEL;

// The ⓘ explainer line for the tiers.
export const TIER_EXPLAINER = `Even: within ${TIER_BANDS.even}%. Close: up to ${TIER_BANDS.edge}%. Unfair: up to ${TIER_BANDS.favors}%. Lopsided: more than that.`;

// Shared labels for the best-player bonus on the side with the highest-valued asset.
export const FEWER_BETTER_LABEL = "Best-player bonus";
export const FEWER_BETTER_ADDEND = "in best-player bonus";
export const PRICE_FACTORS_LINE = "Connecting a league never changes a player's price.";
export const UNAVAILABLE_PRICE_LINE = "Unavailable means we do not have a price for that player or pick right now. Dynasty Ticker does not guess one.";
export const FEWER_BETTER_LINE = "The side receiving the highest-valued asset earns a bonus when the other side gets more value in supporting pieces.";

// side: "give" or "get", the side that has the best player and gets the extra.
// opts.pick: the best asset is a draft pick, so say "piece" instead of "player".
// opts.shared: a shared /t link, which talks about the Give side / Get side, not "you".
export function fewerBetterBody(amountText, side, bestName = "", { pick = false, shared = false } = {}) {
  const name = String(bestName || "").trim();
  const noun = pick ? "piece" : "player";
  const sideWord = side === "get" ? "get" : "give";
  const sideLabel = sideWord === "get" ? "Get side" : "Give side";
  let who;
  if (name && pick) who = `${/^the\s/i.test(name) ? name : `The ${name}`} is the best piece in this deal.`;
  else if (name) who = `${name} is the best player in this deal.`;
  else who = shared ? `The best ${noun} in this deal is on the ${sideLabel}.` : `The best ${noun} in this deal is on the ${sideWord} side.`;
  const what = shared ? `the ${sideLabel}` : `what you ${sideWord}`;
  return `${who} The other side receives more value in supporting pieces. This adds ${amountText} in best-player bonus to ${what}. Each asset keeps its listed value.`;
}

export function fewerBetterOffer(amountText, side) {
  return `Best-player bonus +${amountText} to ${side}.`;
}

const round1 = (value) => Math.round(value * 10) / 10;

// Whole percent. Round to nearest. For a verdict ({ band: true }, the default),
// step to ceil when that integer would belong to a lower tier, so the shown
// number never contradicts the tier. A limit is not a verdict: pass
// { band: false } for plain rounding. null stays null.
export function displayMore(more, { band = true } = {}) {
  if (more == null || !Number.isFinite(Number(more))) return null;
  const value = Number(more);
  const nearest = Math.round(value);
  if (!band) return nearest;
  const tier = tierForMore(value);
  if (tierForMore(nearest) === tier) return nearest;
  const up = Math.ceil(value);
  if (tierForMore(up) === tier) return up;
  return Math.floor(value);
}

// 10× the smaller side is 900% more. Anything past that, or a zero side, caps.
const TEN_X_MORE = 900;

function worthMorePhrase(name, more) {
  const amount = more == null || more > TEN_X_MORE ? "over 10x as much" : `${displayMore(more)}% more`;
  return `${name} ${amount}`;
}

// verdict: valueCalcVerdict(...) output ({ label, pct, gap, left, right }),
// where left/right are the credited Give/Get totals.
export function verdictCopy(verdict) {
  if (!BOTH_SIDES.has(String(verdict?.label || ""))) {
    const label = String(verdict?.label || "");
    return { tier: "", side: "", label, more: null, tierPct: 0, detail: "", pctText: "", line: label, tone: "", publicTone: "" };
  }
  const left = Number(verdict.left) || 0;
  const right = Number(verdict.right) || 0;
  const more = verdict.more === undefined ? percentMore(left, right) : verdict.more;
  const hit = { tier: tierForMore(more) };
  const side = right > left ? "Get" : left > right ? "Give" : "";
  // Give/left is what Team 1 sends. Get/right is what Team 2 sends.
  hit.label = LABEL[hit.tier];
  const giver = side === "Get" ? "Team 2" : "Team 1";
  const detail = hit.tier === "even"
    ? `within ${TIER_BANDS.even}%`
    : worthMorePhrase(`${giver} gives`, more);
  const tone = hit.tier === "even" || hit.tier === "edge" ? "fair" : side === "Get" ? "good" : "bad";
  return {
    tier: hit.tier,
    giver: side ? giver : "",
    side: hit.tier === "even" ? "" : side,
    label: hit.label,
    more,
    tierPct: Number(verdict.pct) || 0,
    detail,
    pctText: detail,
    line: `${hit.label} · ${detail}`,
    tone,
    publicTone: hit.tier === "even" || hit.tier === "edge" ? "fair" : "strong",
  };
}

export function verdictCopyFor(giveTotal, getTotal, counts = {}) {
  return verdictCopy(valueCalcVerdict(giveTotal, getTotal, counts));
}

// Advice scenarios use the receiving column as the subject instead.
export function verdictLineNamed(verdict, names = {}) {
  const copy = verdictCopy(verdict);
  const receiver = names[copy.side];
  if (!receiver) return copy.line;
  return `${copy.label} · ${worthMorePhrase(receiver, copy.more)}`;
}

// The even-up suggestion "closes" a trade when the shown % lands inside the
// two fair tiers (fair trade or fair, slight edge), and is offered only when
// the trade is outside "Fair trade".
export const EVEN_UP_OFFER_ABOVE = TIER_BANDS.even;
export const EVEN_UP_CLOSES_AT = TIER_BANDS.edge;

const countText = (value) => roundPrice(Math.abs(Number(value) || 0)).toLocaleString("en-US");

// Cold /t detail line: listed total, then the extra in best-player bonus.
// "Give 192.24 (118.11 + 74.13 in best-player bonus). Get 144.57."
export function creditedTotalsLine({ giveListed = 0, getListed = 0, stars = 0, starSide = "" } = {}) {
  const part = (name, listed, key) => {
    const extra = starSide === key && stars > 0 ? roundPrice(stars) : 0;
    return extra
      ? `${name} ${countText(listed + extra)} (${countText(listed)} + ${countText(extra)} ${FEWER_BETTER_ADDEND}).`
      : `${name} ${countText(listed)}.`;
  };
  return `${part("Give", Number(giveListed) || 0, "give")} ${part("Get", Number(getListed) || 0, "get")}`;
}

// Screen-reader label for a verdict bar, including any package credit.
export function barLabel(name, listed = 0, stars = 0) {
  const extra = roundPrice(stars);
  const total = (Number(listed) || 0) + extra;
  return extra > 0 ? `${name} ${countText(total)} including ${countText(extra)} ${FEWER_BETTER_ADDEND}` : `${name} ${countText(total)}`;
}

export const STAR_PREMIUM_KEY = FEWER_BETTER_LABEL;

// Trade-idea limits. Fairness settings are written on the old metric (gap /
// larger side, e.g. 20 or 24). An idea is filtered on the shown "% more" with
// that setting converted and snapped up to a band ceiling (5 / 14 / 28), so an
// idea never shows a verdict outside the band it was picked for. Past 28 the
// band is Lopsided and the converted number is the cap.
export function oldPctToMore(oldPct) {
  const p = Math.min(99, Math.max(0, Number(oldPct) || 0));
  return round1((p / (100 - p)) * 100);
}




// "Even it up" / "To make it fair". side names who adds: "You", "They", a
// manager's name, or "Give" / "Get" on a shared link. Every branch says who
// adds, including when no single pick closes the gap.
// afterLine: the verdict line after the closest pick, when it does not close.
export function evenUpCopy(choice, side, { afterLine = "" } = {}) {
  if (!choice) return "";
  const who = side === "Give" || side === "Get" ? `The ${side} side` : String(side || "They");
  const verb = who === "You" || who === "They" ? "add" : "adds";
  // A scored choice already counts the best-player bonus: when it
  // closes, name it and the verdict after, even if its price is far from the raw gap.
  if (choice.closes && Number.isFinite(Number(choice.pct))) {
    return `${who} ${verb} a ${choice.name} (${formatNumber(choice.value)}).${afterLine ? ` After that: ${afterLine}.` : ""}`;
  }
  // Cite a pick only when its price is close to the gap.
  const near = Number(choice.value) > 0 && Number(choice.gap) > 0
    && choice.value <= choice.gap * 1.5 && choice.value >= choice.gap * 0.67;
  if (choice.closes && !near) {
    return `${who} ${verb} about ${formatNumber(choice.gap)}. No single pick is close to that.`;
  }
  if (choice.closes) {
    return `${who} ${verb} about ${formatNumber(choice.gap)}, roughly a ${choice.name} (${formatNumber(choice.value)}).`;
  }
  const mid = /^(?:You|They|The) /.test(`${who} `) ? who.charAt(0).toLowerCase() + who.slice(1) : who;
  const closest = `No single pick closes this gap. Closest: ${mid} ${verb} a ${choice.name} (${formatNumber(choice.value)}).`;
  if (Number.isFinite(Number(choice.pct))) {
    return `${closest}${afterLine ? ` After that pick: ${afterLine}.` : ""}`;
  }
  const short = choice.value < choice.gap;
  const why = short
    ? `It covers ${formatNumber(choice.value)} of a ${formatNumber(choice.gap)} gap, so it does not close.`
    : `It is ${formatNumber(choice.value - choice.gap)} more than the ${formatNumber(choice.gap)} gap.`;
  return `${closest} ${why}`;
}

// Show a non-closing pick with its rescored verdict so the manager sees
// whether it helps and which team would receive more after adding it.
export function evenUpOptionsCopy(options, side, names) {
  const list = (options || []).filter((option) => option?.choice?.name);
  if (!list.length) return "";
  const closing = list.filter(({ choice }) => choice.closes)
    .map(({ kind, choice }) => kind === "pick" ? `a ${choice.name}` : choice.name);
  const lines = closing.length ? [`Add ${closing.join(" or ")} to ${side}.`] : [];
  for (const { choice } of list.filter(({ choice }) => !choice.closes)) {
    lines.push(`Adding a ${choice.name} to ${side} gets closer. ${verdictLineNamed(choice.verdict, names)}.`);
    if (choice.improves === false) lines.push("The original offer is at least as close.");
  }
  return lines.join(" ");
}
