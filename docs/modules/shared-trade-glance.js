import { displayMore, verdictCopy } from "./verdict-copy.js";

function shortName(row) {
  if (!row.assetId.startsWith("player:") || /^Player \d+$/.test(row.name)) return row.name;
  // Keep compound surnames and suffixes together (St. Brown, Walker III).
  return row.name.split(" ").slice(1).join(" ") || row.name;
}

function packageLabel(rows, other, fallback) {
  const unique = rows.filter(row => !other.some(piece => piece.name === row.name));
  const lead = unique.sort((a, b) => b.value - a.value)[0];
  if (!lead) {
    if (rows.length !== other.length) {
      const kind = rows.every(row => row.assetId.startsWith("pick:")) ? "pick" : "asset";
      return `${rows.length}-${kind} side`;
    }
    // Equal-size packages of the same generic picks can differ in quantity.
    const count = (pieces, id) => pieces.filter(row => row.assetId === id).length;
    const extra = rows.find(row => count(rows, row.assetId) > count(other, row.assetId));
    return extra ? `Side with ${count(rows, extra.assetId)} × ${extra.name}` : fallback;
  }
  const short = shortName(lead);
  return `${other.some(row => shortName(row) === short) ? lead.name : short} side`;
}

export function sharedPackages({ left, right, model }) {
  const incomplete = left.some(row => row.unpriced) || right.some(row => row.unpriced);
  const packages = [
    { side: "left", rows: left, label: packageLabel(left, right, "Team 2 package"), total: incomplete ? model.give : model.compareGive },
    { side: "right", rows: right, label: packageLabel(right, left, "Team 1 package"), total: incomplete ? model.get : model.compareGet },
  ];
  const copy = verdictCopy(model.verdict);
  if (!incomplete && copy.tier !== "even") packages.sort((a, b) => b.total - a.total);
  let headline;
  if (incomplete) headline = "Current verdict unavailable";
  else if (copy.tier === "even") headline = model.compareGive === model.compareGet ? "The packages are even" : "The packages are within 5%";
  else if (copy.more == null || copy.more > 900) headline = `${packages[0].label} is worth over 10× as much`;
  else headline = `${packages[0].label} leads by ${displayMore(copy.more)}%`;
  return { packages, headline, incomplete, leading: !incomplete && copy.tier !== "even" ? packages[0].side : "" };
}
