import { formatNumber } from "./html.js";
import { verdictCopy } from "./verdict-copy.js";

// Both the editor and public view show receiving teams in the same order.
// A partial package can be compared only when each team gets a priced asset.
export function sharedPackages({ left, right, model }) {
  const packages = [
    { side: "right", rows: right, label: "Team 1 receives", total: model.compareGet },
    { side: "left", rows: left, label: "Team 2 receives", total: model.compareGive },
  ];
  const copy = verdictCopy(model.verdict);
  const missing = [...left, ...right].filter(row => row.unpriced).map(row => row.name);
  const excluded = missing.length ? `, excluding ${new Intl.ListFormat("en").format(missing)}` : "";
  if (!copy.tier) {
    return { packages, incomplete: true, leading: "", headline: "Add a priced player or pick on each side for a verdict." };
  }

  const high = formatNumber(Math.max(model.compareGive, model.compareGet));
  const low = formatNumber(Math.min(model.compareGive, model.compareGet));
  const overview = copy.side ? `${copy.detail} (${high} for ${low})`
    : model.compareGive === model.compareGet ? `Both teams give ${high}`
    : `Team 1 gives ${formatNumber(model.compareGive)} and Team 2 gives ${formatNumber(model.compareGet)}`;
  return {
    packages,
    incomplete: false,
    leading: copy.side === "Get" ? "right" : copy.side === "Give" ? "left" : "",
    headline: `${overview}${excluded}.`,
    balance: copy.side ? `Add about ${formatNumber(Math.abs(model.verdict.gap))} to what ${copy.giver} receives.` : "",
  };
}
