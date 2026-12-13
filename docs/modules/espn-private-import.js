import { normalizeEspnLeague } from "./espn-normalize.js";

export class EspnAccessDenied extends Error {}

export function importSnapshot(text, leagueId, season) {
  let raw;
  try {
    raw = JSON.parse(text.trim());
  } catch {
    throw new Error("Open the ESPN data link and copy the entire page, or choose the file you saved from it.");
  }
  const denied = Array.isArray(raw?.details) && raw.details.some(detail => detail?.type === "AUTH_LEAGUE_NOT_VISIBLE");
  const denialMessage = Array.isArray(raw?.messages) && raw.messages.some(message =>
    typeof message === "string" && /not authorized to view this league/i.test(message));
  if (denied || denialMessage) {
    throw new EspnAccessDenied("ESPN denied access to this league.");
  }
  const league = Array.isArray(raw) ? raw.find(row => row?.seasonId === season) : raw;
  if (Array.isArray(raw) && !league) {
    throw new Error(`The file does not include the ${season} season.`);
  }
  if (league?.messages || !league?.id) {
    throw new Error("ESPN didn’t include your league. Sign in on the ESPN league page, then open the data link again and copy the new page.");
  }
  if (String(league.id) !== String(Number(leagueId)) || league.seasonId !== season || league.gameId !== 1) {
    throw new Error(`This is a different league or season. Open the ESPN data link above for league ${leagueId}, season ${season}.`);
  }
  if (!league.settings?.name || !Array.isArray(league.teams) ||
      (league.draftDetail?.drafted && !league.teams.some(team => Array.isArray(team?.roster?.entries)))) {
    throw new Error("The roster is missing. Open the ESPN data link above to get a fresh copy.");
  }
  const params = { leagueId, season };
  const data = normalizeEspnLeague(league, params);
  const matchesByWeek = new Map();
  for (const week of data.weeks) {
    const matchups = week === data.week ? data.matchups : normalizeEspnLeague(league, { ...params, week }).matchups;
    if (matchups.length) matchesByWeek.set(week, matchups);
  }
  data.weeks = [...matchesByWeek.keys()];
  data.week = data.weeks.filter(week => week <= data.week).at(-1) ?? data.weeks[0] ?? data.week;
  data.matchups = matchesByWeek.get(data.week) || [];
  matchesByWeek.set(data.week, data.matchups);
  return { data, matchesByWeek };
}
