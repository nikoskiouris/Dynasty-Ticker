const SLEEPER_PLAYER_THUMB_BASE = "https://sleepercdn.com/content/nfl/players/thumb/";

export { SLEEPER_PLAYER_THUMB_BASE };

export function playerIdFromAssetId(assetId) {
  const value = String(assetId || "");
  return value.startsWith("player:") ? value.slice("player:".length) : "";
}

export function sleeperPlayerThumbUrl(playerId) {
  const id = String(playerId || "").trim().replace(/^player:/, "");
  // Sleeper also uses team codes for defenses. Only players have portraits.
  return /^[1-9]\d*$/.test(id) ? `${SLEEPER_PLAYER_THUMB_BASE}${id}.jpg` : "";
}

// "Kenneth Walker III" is KW and "Marvin Harrison Jr." is MH: a suffix is not a last name.
const NAME_SUFFIX = /^(?:jr|sr|ii|iii|iv|v)$/i;

export function playerInitials(name) {
  const words = String(name || "")
    .replaceAll(/['’.]/g, "")
    .split(/\s+/)
    .filter(Boolean);
  const named = words.filter((word, index) => index === 0 || !NAME_SUFFIX.test(word));
  const parts = named.length ? named : words;
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[parts.length - 1][0] || ""}`.toUpperCase();
}

export function facePlayerId(record) {
  if (record == null || record === "") return "";
  if (typeof record !== "object") {
    const id = String(record).replace(/^player:/, "").trim();
    return id && id !== "0" ? id : "";
  }
  if (record.assetType === "pick" || record.kind === "pick") return "";
  const direct = String(record.playerId || "").replace(/^player:/, "").trim();
  if (direct && direct !== "0") return direct;
  return playerIdFromAssetId(record.assetId);
}
