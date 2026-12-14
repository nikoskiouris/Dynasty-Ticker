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
    const age = Number(players?.[asset.assetId]?.age ?? asset.raw?.age);
    return [{ id: asset.assetId, priceId, name: asset.name, value, age, position: pick ? "" : position }];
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

// Same search in either direction. Check starter fit from the buyer's
// perspective, but always calculate the totals and bonus in user order.
function partnerOffers({ target, seller, buyer, buying, partner, profile, context }) {
  const need = profile.positionSummaries.find(row => row.position === target.position);
  if (!need || (!buying && need.covered && need.rank <= context.totalTeams / 2)) return [];
  const demand = position => context.positionPools.get(position)?.demand || 0;
  const gain = starterChange(buyer, target.position, demand(target.position), [target], []);
  if (gain <= 0) return [];
  const candidates = buyer.filter(asset => asset.position !== target.position &&
    asset.value >= target.value * 0.1 && asset.value <= target.value * (1 + TIER_BANDS.edge / 100) &&
    (!asset.position || starterChange(seller, asset.position, demand(asset.position), [asset], []) > 0));
  const best = [];
  function consider(items) {
    const send = buying ? items : [target];
    const receive = buying ? [target] : items;
    const { give, get, verdict, adjustment } = draftVerdictModel(send.map(a => a.value), receive.map(a => a.value));
    if (verdict.more == null || verdict.more > TIER_BANDS.edge) return;
    const positions = items.map(a => a.position).filter(Boolean);
    const loss = -positions.reduce((sum, pos) => sum + starterChange(buyer, pos, demand(pos), [], items), 0);
    if (loss > gain) return;
    best.push({
      partner: partner.manager.teamName || partner.manager.displayName,
      send, receive, give, get, adjustment, more: verdict.more, buying,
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

// A spare player is above zero value, but outside the number of starters
// counted by the position rank. Never suggest shopping a team's only starter.
function depth(assets, position, context) {
  const demand = context.positionPools.get(position)?.demand;
  return demand ? assets.filter(asset => asset.position === position).slice(demand) : [];
}

export function findLeagueOffers({ roster, target, position, rosters, board, prices }) {
  const mine = offerAssets(roster, prices);
  const found = [];
  const buying = Boolean(position);
  const { context, profiles } = board;
  for (const partner of rosters) {
    if (partner.rosterId === roster.rosterId || partner.manager.userId === "unknown") continue;
    const profile = profiles.find(entry => entry.rosterId === (buying ? roster : partner).rosterId);
    if (!profile) continue;
    const theirs = offerAssets(partner, prices);
    const seller = buying ? theirs : mine;
    const buyer = buying ? mine : theirs;
    const targets = buying ? depth(theirs, position, context) : [target];
    for (const player of targets) {
      found.push(...partnerOffers({ target: player, seller, buyer, buying, partner, profile, context }));
    }
  }
  return found.sort(fairestFirst).slice(0, MAX_OFFERS);
}

export function nextRosterMove({ roster, players, board, starters }) {
  const profile = board.profiles.find(entry => entry.rosterId === roster.rosterId);
  if (!profile?.positionSummaries.length || board.context.totalTeams < 2) return null;
  const ranks = [...profile.positionSummaries].sort((a, b) => a.rank - b.rank);
  const weakest = ranks.at(-1);
  if (weakest.rank >= 8) {
    const strength = ranks.find(row => row.rank <= 3 && depth(players, row.position, board.context).length);
    const shop = strength && depth(players, strength.position, board.context)[0];
    return { weakest, strength, shop };
  }
  // Don't imply a complete lineup if there aren't enough starters to value,
  // or call someone the oldest when another starter's age is unavailable.
  if (ranks.some(row => !row.value)) return null;
  const lineup = starters.filter(id => id && id !== "0").map(id => players.find(p => p.id === `player:${id}`));
  const shop = lineup.every(p => p?.age > 0) ? lineup.sort((a, b) => b.age - a.age)[0] : null;
  return { shop };
}
