import { verdictCopy } from "./verdict-copy.js";

// Both sides can contain picks in the same round. Prefer an asset that
// distinguishes these packages while keeping the number of extras visible.
function packageLabel(rows, other) {
  const distinct = rows.filter(row => !other.some(piece => piece.assetId === row.assetId));
  const candidates = distinct.length ? distinct : rows;
  const lead = candidates.reduce((best, row) => !best || row.value > best.value ? row : best, null);
  if (!lead) return "No assets";
  return rows.length > 1 ? `${lead.name} + ${rows.length - 1} more` : lead.name;
}

export function sharedPackages({ left, right, model }) {
  const incomplete = left.some(row => row.unpriced) || right.some(row => row.unpriced);
  const packages = [
    { side: "right", rows: right, label: packageLabel(right, left), total: incomplete ? model.get : model.compareGet },
    { side: "left", rows: left, label: packageLabel(left, right), total: incomplete ? model.give : model.compareGive },
  ];
  const copy = verdictCopy(model.verdict);
  // Keep both receiving teams in the same columns on the editor and shared links.
  const leading = copy.side === "Get" ? packages[0] : packages[1];
  let headline;
  if (incomplete) headline = "Current verdict unavailable";
  else if (copy.tier === "even") headline = model.compareGive === model.compareGet ? "The packages are even" : "The packages are within 5%";
  else headline = copy.detail;
  return { packages, headline, incomplete, leading: !incomplete && copy.side ? leading.side : "" };
}
