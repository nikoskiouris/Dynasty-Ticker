import { escapeHtml, formatNumber } from "./html.js";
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

export function renderSharedPackages({ packages, leading, incomplete }) {
  const max = Math.max(...packages.map(pkg => pkg.total));
  return packages.map(({ side, label, rows, total }, index) => {
    const missing = rows.some(row => row.unpriced);
    const assets = rows.map(row => {
      const name = escapeHtml(row.name);
      const player = row.assetId.startsWith("player:");
      return `<li class="shared-asset">${player ? `<button type="button" class="link-btn player-link" data-action="open-player" data-asset-id="${escapeHtml(row.assetId)}">${name}</button>` : name}</li>`;
    }).join("");
    return `<section class="shared-package" data-side="${side}" data-leading="${side === leading}" aria-label="${escapeHtml(label)}">
      <h2 class="shared-package-label">${index === 0 ? "One side gets" : "In return"}</h2>
      <ul class="shared-assets">${assets}</ul>
      <div class="shared-total"><span>Model total</span><strong>${missing ? "Unavailable" : formatNumber(total)}</strong></div>
      ${!incomplete && max > 0 ? `<div class="shared-meter" aria-hidden="true"><span style="width:${total / max * 100}%"></span></div>` : ""}
    </section>`;
  }).join("");
}

export function renderSharedBreakdown({ packages, incomplete }, model) {
  return packages.map(({ label, rows, total, side }) => {
    const pieces = rows.map(row => `<li><span>${escapeHtml(row.name)}</span><strong>${row.unpriced ? "Unavailable" : formatNumber(row.value)}</strong></li>`).join("");
    const credit = !incomplete && model.adjustment?.side === side ? model.adjustment.amount : 0;
    return `<section class="shared-math"><h3>${escapeHtml(label)}</h3><ul>${pieces}
      ${credit ? `<li><span>Roster-space credit</span><strong>+${formatNumber(credit)}</strong></li>` : ""}
      <li><span>Model total</span><strong>${rows.some(row => row.unpriced) ? "Unavailable" : formatNumber(total)}</strong></li>
    </ul></section>`;
  }).join("");
}
