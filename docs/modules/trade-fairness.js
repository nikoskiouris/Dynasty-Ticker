import { escapeHtml, formatNumber } from "./html.js";
import { roundPrice } from "./price-units.js";
import { displayMore, verdictCopy } from "./verdict-copy.js";

// The scale is a view of the canonical credited-total verdict, never another metric.
export function tradeFairness(verdict, { ready = true, team1 = "Team 1", team2 = "Team 2" } = {}) {
  const copy = verdictCopy(verdict);
  const distance = { even: 0, edge: 1, favors: 2, lopsided: 3 }[copy.tier] ?? 0;
  const stop = 3 + (copy.side === "Get" ? -distance : copy.side === "Give" ? distance : 0);
  const winner = copy.side === "Get" ? team1 : team2;
  const sentence = !ready ? "Add a player or pick to the other side to see the verdict." : copy.tier === "even" ? "Even · within 5%" : `${copy.label} · ${winner} receives ${copy.more == null || copy.more > 900 ? "over 10× as much" : `${displayMore(copy.more)}% more`}`;
  return { stop, sentence, label: ready ? `${copy.label}, ${copy.side ? `favors ${winner}` : "balanced"}` : sentence };
}

// Keep a long package readable while accounting for every point in the verdict.
export function tradeValueExplanation(model, give, get) {
  const describe = (rows, side) => {
    const sorted = [...rows].sort((a, b) => b.value - a.value);
    const shown = sorted.length <= 3 ? sorted.length : 2;
    const parts = sorted.slice(0, shown).map(row => `${row.name} (${formatNumber(row.value)})`);
    const rest = sorted.slice(shown);
    if (rest.length) {
      const total = roundPrice(rest.reduce((sum, row) => sum + row.value, 0));
      parts.push(`${rest.length} other assets (${formatNumber(total)})`);
    }
    if (model.adjustment?.side === side) parts.push(`${formatNumber(model.adjustment.amount)} roster-space credit`);
    return parts.join(" + ");
  };
  const left = describe(give, "left");
  const right = describe(get, "right");
  const gap = roundPrice(model.compareGive - model.compareGet);
  if (!gap) return `${left} and ${right} total ${formatNumber(model.compareGive)} each.`;
  const [higher, lower] = gap > 0 ? [left, right] : [right, left];
  return `DT has ${higher} ahead of ${lower} by ${formatNumber(Math.abs(gap))} ${Math.abs(gap) === 1 ? "point" : "points"}.`;
}

export function renderTradeFairness(verdict, options = {}) {
  const scale = tradeFairness(verdict, options);
  const [verdictLabel, explanation] = scale.sentence.split(" · ");
  return `<div class="trade-fairness${options.ready === false ? " is-empty" : ""}">
    <p class="trade-fairness-sentence">${explanation ? `<strong>${escapeHtml(verdictLabel)}</strong> · ${escapeHtml(explanation)}` : escapeHtml(verdictLabel)}</p>
  </div>`;
}

export function renderTradeScale(verdict, options = {}) {
  const scale = tradeFairness(verdict, options);
  const labels = ["Lopsided", "Unfair", "Close", "Even", "Close", "Unfair", "Lopsided"];
  const stop = (label, index) => {
    const team = index === 0 ? options.team1 || "Team 1" : index === 6 ? options.team2 || "Team 2" : "";
    return `<span class="trade-fairness-stop${index === scale.stop ? " is-current" : ""}" aria-hidden="true">
      <span class="trade-scale-tier">${label}</span>${team ? '<abbr class="trade-scale-short" title="Lopsided">Lop.</abbr>' : ""}${team ? `<small>${escapeHtml(team)}</small>` : ""}
    </span>`;
  };
  return `<div class="trade-fairness-track" role="meter" aria-label="Trade fairness" aria-valuemin="0" aria-valuemax="6" aria-valuenow="${scale.stop}" aria-valuetext="${escapeHtml(scale.label)}">
    <span class="trade-fairness-marker" style="left:${scale.stop / 6 * 100}%" aria-hidden="true"></span>
    ${labels.map(stop).join("")}
  </div>`;
}
