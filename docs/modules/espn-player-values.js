// The board carries nflverse's exact ESPN/Sleeper ID pairs for priced players.
export function createEspnValueLookup(board) {
  const values = board?.sf?.values ?? board?.sf ?? {};
  const byEspn = new Map();
  for (const [asset, player] of Object.entries(board?.players ?? {})) {
    if (!player.espnId || !asset.startsWith("player:") || !Number.isFinite(values[asset])) continue;
    const id = String(player.espnId);
    // Refuse ambiguous IDs even if an older board supplied one twice.
    byEspn.set(id, byEspn.has(id) ? null : { playerId: asset.slice(7), value: values[asset] });
  }
  return espnId => byEspn.get(String(espnId)) ?? null;
}
