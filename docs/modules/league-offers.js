import { escapeHtml, formatNumber } from "./html.js";
import { tradeHref } from "./history-route.js";
import { ordinal } from "./standings.js";
import { draftVerdictModel } from "./trade-draft.js";
import { isInactivePlayerAsset } from "./values.js";
import { displayMore, TIER_BANDS } from "./verdict-copy.js";

const POSITIONS = new Set(["QB", "RB", "WR", "TE"]);

export function offerAssets(roster, { values, players, allowPicks, leagueSeason }) {
  return (roster?.assets || []).flatMap(asset => {
    const pick = asset.assetType === "pick";
    const priceId = pick ? asset.valueAssetId : asset.assetId;
    const position = players?.[asset.assetId]?.position || asset.raw?.position;
    // A current draft may be in progress. Only suggest picks from future drafts
    // with a loaded ownership ledger, even when Sleeper returns partial data.
    if (pick && (!allowPicks || Number(asset.raw?.season) <= Number(leagueSeason))) return [];
    if (!pick && (!POSITIONS.has(position) || isInactivePlayerAsset(asset))) return [];
    const value = values?.[priceId];
    if (!(value > 0)) return [];
    return [{ id: asset.assetId, priceId, name: asset.name, value, position: pick ? "" : position }];
  }).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
}

// Use the same starter demand as the position ranks. Only count the change
// to the top players at the position, including the next player off the bench.
function starterChange(assets, position, demand, incoming, outgoing) {
  const room = assets.filter(a => a.position === position);
  const after = room.filter(a => !outgoing.includes(a)).concat(incoming.filter(a => a.position === position));
  after.sort((a, b) => b.value - a.value);
  const total = rows => rows.slice(0, demand).reduce((sum, row) => sum + row.value, 0);
  return total(after) - total(room);
}

function partnerOffer({ target, mine, theirs, partner, profile, context }) {
  const need = profile.positionSummaries.find(row => row.position === target.position);
  if (!need || (need.covered && need.rank <= context.totalTeams / 2)) return null;
  const demand = position => context.positionPools.get(position)?.demand || 0;
  const partnerGain = starterChange(theirs, target.position, demand(target.position), [target], []);
  if (partnerGain <= 0) return null;
  const candidates = theirs.filter(asset => asset.position !== target.position &&
    asset.value >= target.value * 0.1 && asset.value <= target.value * (1 + TIER_BANDS.edge / 100) &&
    (!asset.position || starterChange(mine, asset.position, demand(asset.position), [asset], []) > 0));
  let best = null;
  function consider(items) {
    const { verdict, adjustment } = draftVerdictModel([target.value], items.map(a => a.value));
    if (verdict.more > TIER_BANDS.edge) return;
    const positions = items.map(a => a.position).filter(Boolean);
    const partnerLoss = -positions.reduce((sum, pos) => sum + starterChange(theirs, pos, demand(pos), [], items), 0);
    if (partnerLoss > partnerGain) return;
    // Prefer a return that upgrades another position, then the tighter price.
    const upgrade = positions.length > 0;
    if (!best || Number(upgrade) > Number(best.upgrade) || (upgrade === best.upgrade && verdict.more < best.more)) {
      best = { partner: partner.manager.teamName || partner.manager.displayName, items, need, upgrade,
        more: verdict.more, sendTotal: verdict.left, receiveTotal: verdict.right, adjustment };
    }
  }
  for (const [i, asset] of candidates.entries()) {
    consider([asset]);
    for (const other of candidates.slice(i + 1)) {
      if (asset.position && asset.position === other.position) continue;
      consider([asset, other]);
    }
  }
  return best;
}

export function findLeagueOffers({ roster, target, rosters, board, prices }) {
  const mine = offerAssets(roster, prices);
  const found = [];
  for (const partner of rosters) {
    if (partner.rosterId === roster.rosterId || partner.manager.userId === "unknown") continue;
    const profile = board.profiles.find(entry => entry.rosterId === partner.rosterId);
    if (!profile) continue;
    const offer = partnerOffer({
      target, mine, theirs: offerAssets(partner, prices), partner, profile, context: board.context,
    });
    if (offer) found.push(offer);
  }
  return found.sort((a, b) => Number(b.upgrade) - Number(a.upgrade) || b.need.rank - a.need.rank || a.more - b.more).slice(0, 2);
}

function renderOfferPackage(label, items, total) {
  return `<div class="league-offer-package"><dt>${label}</dt>
    <dd><ul>${items.map(asset => `<li>${escapeHtml(asset.name)}</li>`).join("")}</ul>
    <span class="league-offer-total">Model total <strong>${formatNumber(total)}</strong></span></dd>
  </div>`;
}

export function renderLeagueOffers({ players, selected, offers, totalTeams, status }) {
  const card = offer => {
    const href = tradeHref([selected.priceId], offer.items.map(a => a.priceId));
    const positions = offer.items.map(a => a.position).filter(Boolean).join(" and ");
    const gap = offer.more <= TIER_BANDS.even ? "Within 5% on DT"
      : `${offer.receiveTotal > offer.sendTotal ? "You receive" : "They receive"} ${displayMore(offer.more)}% more value`;
    const credit = offer.adjustment ? `<p>Roster-space credit adds ${formatNumber(offer.adjustment.amount)} to what you ${offer.adjustment.side === "left" ? "send" : "get"}.</p>` : "";
    return `<article class="league-offer-card">
      <h3>${escapeHtml(offer.partner)}</h3>
      <p class="league-offer-gap">${gap}</p>
      <dl class="league-offer-packages">
        ${renderOfferPackage("You send", [selected], offer.sendTotal)}
        ${renderOfferPackage("You get", offer.items, offer.receiveTotal)}
      </dl>
      <div class="league-offer-actions">
        <a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">Edit offer <span aria-hidden="true">↗</span><span class="sr-only"> with ${escapeHtml(offer.partner)} in a new tab</span></a>
        <details><summary>Why this fits</summary><p>Their ${escapeHtml(selected.position)}s rank ${ordinal(offer.need.rank)} of ${totalTeams} by dynasty value. ${positions ? `You gain ${escapeHtml(positions)} starter value.` : "You add draft capital."}</p>${credit}</details>
      </div>
    </article>`;
  };
  return `<section class="league-offers" aria-labelledby="league-offers-heading">
    <h2 id="league-offers-heading">Trade offers</h2>
    ${status ? `<p>${escapeHtml(status)}</p>` :
      `<label for="league-offer-player">Find offers for</label>
      <select id="league-offer-player"><option value="">Choose a player</option>${players.map(a =>
        `<option value="${escapeHtml(a.id)}"${a.id === selected?.id ? " selected" : ""}>${escapeHtml(a.name)} · ${escapeHtml(a.position)}</option>`
      ).join("")}</select>
      ${selected ? `<div class="league-offer-list" aria-live="polite">${offers.length ? offers.map(card).join("") : "<p>No close offers from teams that could use this player.</p>"}</div>` : ""}`}
  </section>`;
}
