export interface Archive {
  leagueId: string;
  seasons: Array<{ season: string; leagueId: string; league: { name: string; avatar?: string } }>;
  issues: Array<{ stale?: boolean; resource: string; message?: string }>;
}

export interface ArchiveMarket {
  valueNames: Record<string, string>;
  values: Record<string, number>;
  players: Record<string, { full_name?: string; first_name?: string; last_name?: string }>;
  peaks: { peaks?: Record<string, number>; since?: string } | null;
}
