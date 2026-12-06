const id = (value) => String(value ?? "").trim();
const fullName = (raw) => String(raw?.full_name || [raw?.first_name, raw?.last_name].filter(Boolean).join(" ")).trim();

// A player counts once per completed trade he moved in, however many sides
// listed him. Draft picks and FAAB are not players and are not counted.
export const STAR_PEAK = 90;

/**
 * @param {object} archive
 * @param {{values?: object, valueNames?: Record<string, string>, players?: object,
 *   peaks?: {peaks?: Record<string, number>, since?: string} | null, limit?: number}} options
 */
export function mostTradedPlayers(archive = {}, { values = {}, valueNames = {}, players = {}, peaks = null, limit = 5 } = {}) {
  const counts = new Map();
  const seen = new Set();
  let tradesRead = 0;
  let seasonsRead = 0;
  for (const entry of archive.seasons || []) {
    const moves = archive.transactions?.[id(entry.season)];
    if (!Array.isArray(moves)) continue;
    seasonsRead += 1;
    for (const transaction of moves) {
      if (transaction?.type !== "trade" || transaction?.status !== "complete") continue;
      const tradeId = id(transaction.transaction_id) || `${id(entry.leagueId)}:${tradesRead}`;
      if (seen.has(tradeId)) continue;
      seen.add(tradeId);
      tradesRead += 1;
      const moved = new Set([...Object.keys(transaction.adds || {}), ...Object.keys(transaction.drops || {})]
        .map(id).filter((playerId) => /^\d+$/.test(playerId)));
      for (const playerId of moved) counts.set(playerId, (counts.get(playerId) || 0) + 1);
    }
  }
  const prices = values?.sf || values || {};
  const all = [...counts].map(([playerId, trades]) => {
    const value = Number(prices[`player:${playerId}`]);
    return {
      playerId, trades, value: Number.isFinite(value) && value > 0 ? value : null,
      name: id(valueNames[`player:${playerId}`]) || fullName(players[playerId]) || `Player ${playerId}`,
    };
  });
  const byName = (a, b) => a.name.localeCompare(b.name) || a.playerId.localeCompare(b.playerId);
  const rows = all.slice().sort((a, b) => b.trades - a.trades || byName(a, b)).slice(0, limit);
  // Stars: peak price of 90+ at any archived point, whether they were traded before, during or after it.
  const major = all.map((row) => ({ ...row, peak: Math.max(row.value || 0, Number(peaks?.peaks?.[`player:${row.playerId}`]) || 0) }))
    .filter((row) => row.peak >= STAR_PEAK)
    .sort((a, b) => b.trades - a.trades || b.peak - a.peak || byName(a, b)).slice(0, 10);
  const since = peaks?.since || "";
  return { rows, major, tradesRead, seasonsRead, since };
}
