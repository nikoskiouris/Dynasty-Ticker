import { draftVerdictModel } from "./trade-draft.js";
import { isInactivePlayerAsset } from "./values.js";
import { TIER_BANDS } from "./verdict-copy.js";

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

const MAX_OFFERS = 4;
// Pick the closest prices first. Prefer a starter upgrade over picks on ties.
const fairestFirst = (a, b) => a.more - b.more || Number(b.upgrade) - Number(a.upgrade) || b.need.rank - a.need.rank;

function partnerOffers({ target, mine, theirs, partner, profile, context }) {
  const need = profile.positionSummaries.find(row => row.position === target.position);
  if (!need || (need.covered && need.rank <= context.totalTeams / 2)) return [];
  const demand = position => context.positionPools.get(position)?.demand || 0;
  const partnerGain = starterChange(theirs, target.position, demand(target.position), [target], []);
  if (partnerGain <= 0) return [];
  const candidates = theirs.filter(asset => asset.position !== target.position &&
    asset.value >= target.value * 0.1 && asset.value <= target.value * (1 + TIER_BANDS.edge / 100) &&
    (!asset.position || starterChange(mine, asset.position, demand(asset.position), [asset], []) > 0));
  const best = [];
  function consider(items) {
    const { give, get, verdict, adjustment } = draftVerdictModel([target.value], items.map(a => a.value));
    if (verdict.more == null || verdict.more > TIER_BANDS.edge) return;
    const positions = items.map(a => a.position).filter(Boolean);
    const partnerLoss = -positions.reduce((sum, pos) => sum + starterChange(theirs, pos, demand(pos), [], items), 0);
    if (partnerLoss > partnerGain) return;
    best.push({
      partner: partner.manager.teamName || partner.manager.displayName,
      send: [target], receive: items, give, get, adjustment, more: verdict.more,
      youGetMore: verdict.right > verdict.left, need, upgrade: positions.length > 0,
    });
    best.sort(fairestFirst);
    if (best.length > MAX_OFFERS) best.pop();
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
    found.push(...partnerOffers({
      target, mine, theirs: offerAssets(partner, prices), partner, profile, context: board.context,
    }));
  }
  return found.sort(fairestFirst).slice(0, MAX_OFFERS);
}
