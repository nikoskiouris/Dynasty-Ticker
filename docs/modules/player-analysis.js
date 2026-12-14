import { formatNumber as number } from "./html.js";

const points = value => `${number(value)} value ${value === 1 ? "point" : "points"}`;
const cents = value => Math.round(value * 100);

export function hasPlayerAnalysis(row) {
  const factors = row?.model?.factors;
  return row?.value > 0 && row.model?.priceBasis === "football" && factors
    && [factors.lineup, factors.future, factors.draft].every(n => Number.isFinite(n) && n >= 0)
    && cents(factors.lineup + factors.future + factors.draft) === cents(row.value);
}

function outlook(row, replacement) {
  const { name, model, position, value } = row;
  const { lineup, future, draft } = model.factors;
  const projection = model.projection?.remainingPpr;
  const lines = [];
  if (Number.isFinite(projection) && model.projection.remainingGames > 0) {
    const baseline = Number.isFinite(replacement)
      ? `, compared with ${number(Math.round(replacement * 10) / 10)} for a replacement ${position}`
      : "";
    lines.push(`We project ${number(projection)} fantasy points (1 point per catch) for ${name} over the rest of this season${baseline}.`);
  }
  if (lineup && (future || draft)) {
    lines.push(`Of the ${points(value)} for ${name}, this season contributes ${number(lineup)} and the next two seasons contribute ${number(future + draft)}.`);
  } else if (lineup) {
    lines.push(`The model attributes the full score of ${number(value)} to the projected lineup advantage this season.`);
  } else {
    lines.push(`The next two seasons account for the full score of ${number(value)}. The model gives ${name} no credit for a lineup advantage this season.`);
  }
  if (draft) {
    const pick = model.draftPick > 0 ? ` (pick ${model.draftPick})` : "";
    lines.push(`His NFL draft position${pick} accounts for ${points(draft)}. That estimate carries less weight as he plays more games.`);
  }
  return lines.join(" ");
}

// Work in hundredths, the units of the published allocations. A narrow price
// gap can disguise opposite advantages this season and in the two after it.
function compare(row, peer) {
  const [higher, lower] = row.value >= peer.value ? [row, peer] : [peer, row];
  const gap = cents(higher.value) - cents(lower.value);
  const now = cents(higher.model.factors.lineup) - cents(lower.model.factors.lineup);
  const later = gap - now;
  if (!gap && !now) {
    const first = row.model.projection?.remainingPpr;
    const second = peer.model.projection?.remainingPpr;
    if (Number.isFinite(first) && Number.isFinite(second) && first !== second) {
      return `They have the same dynasty value. For a short-term fill-in, compare their rest-of-season forecasts of ${number(first)} fantasy points for ${row.name} and ${number(second)} for ${peer.name}.`;
    }
    return "Both carry the same value this season and the same combined value over the next two.";
  }
  const lead = gap ? `${higher.name} leads by ${points(gap / 100)} overall.` : "Their overall values match.";
  if (now < 0 || later < 0) {
    const [first, second] = now < 0 ? [lower, higher] : [higher, lower];
    return `${lead} For a playoff push, ${first.name} has the edge this season by ${points(Math.abs(now) / 100)}. ${second.name} leads by ${number(Math.abs(later) / 100)} over the next two.`;
  }
  if (!now || !later) return `${lead} The entire difference comes from ${now ? "this season" : "the next two seasons"}.`;
  return `${lead} The gap is ${number(now / 100)} this season and ${number(later / 100)} across the next two seasons.`;
}

// The initial document and interactive rankings use this same board analysis.
export function playerAnalysis(row, players, replacement, stamp) {
  if (!hasPlayerAnalysis(row)) return null;
  const peers = players.filter(p => p.assetId !== row.assetId && p.position === row.position && hasPlayerAnalysis(p));
  const distance = p => Math.abs(cents(p.value) - cents(row.value));
  const peer = peers.sort((a, b) => distance(a) - distance(b) || a.assetId.localeCompare(b.assetId))[0];
  const date = new Date(stamp || "");
  return {
    date: Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : "",
    outlook: outlook(row, replacement),
    peer,
    comparison: peer ? compare(row, peer) : "",
  };
}
