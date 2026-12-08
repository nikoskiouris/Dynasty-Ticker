import { pathForPlace, sleeperIdFrom, tradeHref } from "../../docs/modules/history-route.js";

function shortPackage(assets) {
  const names = assets.slice(0, 2).map(asset => asset.name).join(" + ");
  return assets.length > 2 ? `${names} + ${assets.length - 2} more` : names;
}

function trade(label, give, get) {
  return { label, href: tradeHref(give.map(asset => asset.assetId), get.map(asset => asset.assetId)) };
}

// Only canonical tool results supply the assets and sides of each link. The
// model gets a short-lived identifier so it can select offers it discussed.
export function chatActionOptions(toolName, data) {
  if (data.error) return [];
  if (toolName === "evaluate_trade") {
    const { give, get } = data;
    return [
      trade(`Price ${shortPackage(give)} for ${shortPackage(get)}`, give, get),
      ...data.alternativeAdditions.map(({ addTo, asset }) => addTo === "give"
        ? trade(`Give ${asset.name} too`, [...give, asset], get)
        : trade(`Get ${asset.name} too`, give, [...get, asset])),
    ];
  }
  if (toolName === "find_trade_returns") {
    const { outgoing, comparablePlayers, comparablePackages } = data;
    const swaps = comparablePlayers.map(player => trade(`Get ${player.name}`, [outgoing], [player]));
    const packages = comparablePackages.map(({ incoming }) =>
      trade(`Get ${shortPackage(incoming)}`, [outgoing], incoming));
    const receipts = (data.completedTrades || []).filter(({ leagueId, transactionId, date }) =>
      /^\d+$/.test(leagueId) && /^\d+$/.test(transactionId) && /^\d{4}-\d{2}-\d{2}$/.test(date))
      .slice(0, 2)
      .map(({ leagueId, transactionId, date, incoming }) => ({
        label: `Completed trade · ${date} · ${shortPackage(incoming)}`,
        href: `/l/${leagueId}/trades?receipt=1#trade-${transactionId}`,
      }));
    return [...swaps, ...packages, ...receipts];
  }
  const assets = toolName === "lookup_assets" ? data.assets : data.top || [];
  return assets.filter(asset => sleeperIdFrom(asset.assetId)).map(asset => ({
    label: `${asset.name} profile`,
    href: pathForPlace({ playerId: asset.assetId, playerName: asset.name }),
  }));
}
