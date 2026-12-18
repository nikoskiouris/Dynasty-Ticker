import { formatNumber as number } from "./html.js";

const points = value => `${number(value)} value ${value === 1 ? "point" : "points"}`;
const cents = value => Math.round(value * 100);

export function hasPlayerAnalysis(row) {
  const factors = row?.model?.factors;
  return row?.value > 0 && row.model?.priceBasis === "football" && factors
    && [factors.lineup, factors.future, factors.draft].every(n => Number.isFinite(n) && n >= 0)
    && cents(factors.lineup + factors.future + factors.draft) === cents(row.value);
}

// A season projection is a separate input. Its feed has no reliable count
// of appearances. Only average points over the matching recorded window.
export function pointsPerGame(total, games) {
  return Number.isFinite(total) && Number.isInteger(games) && games > 0 ? total / games : undefined;
}

function outlook(row, replacement) {
  const { model, position } = row;
  const { lineup, future, draft } = model.factors;
  const { remainingPpr, remainingGames } = model.projection || {};
  const forecast = pointsPerGame(remainingPpr, remainingGames);
  const lines = [];
  if (forecast !== undefined) {
    const baseline = pointsPerGame(replacement, remainingGames);
    const comparison = baseline !== undefined
      ? `, compared with ${number(baseline)} at ${position} replacement level`
      : "";
    lines.push(`We project ${number(forecast)} PPR points per remaining team game${comparison}.`);
  }
  const now = cents(lineup);
  const later = cents(future + draft);
  if (now === later) {
    lines.push("This season and the next two contribute equally to his value.");
  } else {
    const share = now && later ? "Most" : "All";
    lines.push(`${share} of his value comes from ${now > later ? "this season" : "the next two seasons"}.`);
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
    const [first, second] = [row, peer].map(({ model: { projection: p } }) =>
      pointsPerGame(p?.remainingPpr, p?.remainingGames));
    if (first !== undefined && second !== undefined && number(first) !== number(second)) {
      return `Same dynasty value. We project ${number(first)} PPR points per team game for ${row.name} and ${number(second)} for ${peer.name}.`;
    }
    return "Both carry the same value this season and the same combined value over the next two.";
  }
  const lead = gap ? `${higher.name} leads by ${points(gap / 100)} overall.` : "Their overall values match.";
  if (now < 0 || later < 0) {
    const [first, second] = now < 0 ? [lower, higher] : [higher, lower];
    return `${first.name} leads by ${points(Math.abs(now) / 100)} this season. ${second.name} leads by ${number(Math.abs(later) / 100)} over the next two.`;
  }
  if (!now || !later) return `${lead} The entire difference comes from ${now ? "this season" : "the next two seasons"}.`;
  return `${higher.name} leads by ${points(now / 100)} this season and ${number(later / 100)} over the next two.`;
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
