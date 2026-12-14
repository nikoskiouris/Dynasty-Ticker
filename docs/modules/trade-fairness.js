import { formatNumber } from "./html.js";
import { roundPrice } from "./price-units.js";
import { TIER_BANDS, verdictCopy } from "./verdict-copy.js";

// Seven equal-width segments. The central band covers both directions
// of Even. Past Unfair the last segment approaches its edge asymptotically.
export function tradeFairness(verdict) {
  const copy = verdictCopy(verdict);
  const { even, edge, favors } = TIER_BANDS;
  const gap = copy.more ?? Infinity;
  const offset = gap <= even ? 0.5 * gap / even
    : gap <= edge ? 0.5 + (gap - even) / (edge - even)
    : gap <= favors ? 1.5 + (gap - edge) / (favors - edge)
    : 3.5 - favors / gap;
  const direction = Math.sign(verdict.left - verdict.right);
  return { position: 50 + direction * offset * 100 / 7, label: copy.line };
}

// Keep a long package readable while accounting for every point in the verdict.
export function tradeValueExplanation(model, give, get) {
  const describe = (rows, side) => {
    const sorted = rows.filter(row => !row.unpriced).sort((a, b) => b.value - a.value);
    const shown = sorted.length <= 3 ? sorted.length : 2;
    const parts = sorted.slice(0, shown).map(row => `${row.name} (${formatNumber(row.value)})`);
    const rest = sorted.slice(shown);
    if (rest.length) {
      const total = roundPrice(rest.reduce((sum, row) => sum + row.value, 0));
      parts.push(`${rest.length} other assets (${formatNumber(total)})`);
    }
    if (model.adjustment?.side === side) parts.push(`${formatNumber(model.adjustment.amount)} best-player bonus`);
    return parts.join(" + ");
  };
  const left = describe(give, "left");
  const right = describe(get, "right");
  const gap = roundPrice(model.compareGive - model.compareGet);
  if (!gap) return `${left} and ${right} total ${formatNumber(model.compareGive)} each.`;
  const [higher, lower] = gap > 0 ? [left, right] : [right, left];
  return `${higher} is ahead of ${lower} by ${formatNumber(Math.abs(gap))} ${Math.abs(gap) === 1 ? "point" : "points"}.`;
}
