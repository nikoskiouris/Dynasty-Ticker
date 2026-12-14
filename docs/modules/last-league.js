import { safeStorage } from "./safe-storage.js";

// The last league and team this browser opened, so a
// returning manager reopens it from home in one tap. Ticket 018.
export const LAST_LEAGUE_KEY = "dt:last-league:v1";
const LEAGUE_ID = /^\d{1,20}$/;
const MAX_TEXT = 80;

function cleanText(value) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, MAX_TEXT);
}

export function normalizeLastLeague(raw) {
  if (!raw || typeof raw !== "object") return null;
  const leagueId = String(raw.leagueId || "");
  if (!LEAGUE_ID.test(leagueId) || /^0+$/.test(leagueId)) return null;
  const roster = Number(raw.rosterId);
  return {
    leagueId,
    provider: raw.provider === "espn" ? "espn" : "sleeper",
    season: /^\d{4}$/.test(String(raw.season)) ? String(raw.season) : "",
    leagueName: cleanText(raw.leagueName),
    rosterId: Number.isInteger(roster) && roster > 0 ? roster : null,
    managerName: cleanText(raw.managerName),
  };
}

export function readLastLeague(storage = safeStorage("localStorage")) {
  try {
    const raw = storage?.getItem?.(LAST_LEAGUE_KEY);
    return raw ? normalizeLastLeague(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function writeLastLeague(entry, storage = safeStorage("localStorage")) {
  const row = normalizeLastLeague(entry);
  if (!row) return false;
  try {
    storage?.setItem?.(LAST_LEAGUE_KEY, JSON.stringify(row));
    return true;
  } catch {
    return false;
  }
}

export function forgetLastLeague(storage = safeStorage("localStorage")) {
  try {
    storage?.removeItem?.(LAST_LEAGUE_KEY);
  } catch {
    /* Blocked storage has nothing to forget. */
  }
}

export function lastLeagueHref(entry) {
  const row = normalizeLastLeague(entry);
  if (!row) return "";
  if (row.provider === "espn") return `/leagues?espn=${row.leagueId}${row.season ? "&season=" + row.season : ""}${row.rosterId ? "&team=" + row.rosterId : ""}`;
  return `/l/${row.leagueId}${row.rosterId ? `?me=${row.rosterId}` : ""}`;
}

// A Sleeper view link may change the roster on screen, never this device's identity.
const MY_TEAMS_KEY = "dt:me:v1";
function savedTeams(storage) {
  try {
    const rows = JSON.parse(storage?.getItem(MY_TEAMS_KEY) || "{}");
    return rows && typeof rows === "object" && !Array.isArray(rows) ? rows : {};
  } catch {
    return {};
  }
}

export function savedTeam(leagueId, storage = safeStorage("localStorage")) {
  const id = Number(savedTeams(storage)[leagueId]);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function rememberTeam(leagueId, rosterId, storage = safeStorage("localStorage")) {
  if (!LEAGUE_ID.test(leagueId)) return;
  const teams = savedTeams(storage);
  if (Number.isInteger(Number(rosterId)) && Number(rosterId) > 0) teams[leagueId] = Number(rosterId);
  else delete teams[leagueId];
  try {
    storage?.setItem(MY_TEAMS_KEY, JSON.stringify(teams));
  } catch {
    // The current selection remains available in memory.
  }
}
