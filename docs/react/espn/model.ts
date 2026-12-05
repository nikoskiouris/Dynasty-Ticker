export interface Player {
  id: number;
  name: string;
  position: string;
  slot: string;
}

export interface Team {
  id: number;
  name: string;
  roster: Player[];
  rank: number | null;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number | null;
}

export interface MatchSide {
  teamId: number;
  score: number | null;
}

export interface Match {
  id: number;
  home: MatchSide | null;
  away: MatchSide | null;
}

export interface League {
  leagueId: string;
  name: string;
  season: number;
  week: number;
  weeks: number[];
  teams: Team[];
  matchups: Match[];
}

export type MatchesByWeek = Map<number, Match[]>;
export type PriceLookup = (espnId: number) => { playerId: string; value: number } | null;
export interface Board {
  lookup?: PriceLookup;
  asOf?: string;
  failed?: boolean;
}

export class LeagueRequestError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

export async function fetchLeague(
  leagueId: string,
  season: string,
  signal: AbortSignal,
  week?: number
): Promise<League> {
  const query = new URLSearchParams({ leagueId });
  if (season) query.set("season", season);
  if (week) query.set("week", String(week));
  const response = await fetch(`/.netlify/functions/espn-league?${query}`, { signal });
  const data = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(data?.teams)) {
    throw new LeagueRequestError(
      response.status,
      data?.error || "ESPN league data is unavailable. Try again in a moment."
    );
  }
  return data;
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "ESPN league data is unavailable. Try again in a moment.";
}
