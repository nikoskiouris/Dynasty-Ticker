import type { ValueUpdate } from "../PlayerValue";

export interface Projection {
  season?: number;
  seasonPpr?: number;
  week?: number;
  weekPpr?: number;
  remainingPpr?: number;
  remainingGames?: number;
  actualPpr?: number;
  gamesPlayed?: number;
  teamGames?: number;
  recentPpr?: number;
  recentTeamGames?: number;
  forwardGames?: number;
}

export interface WeeklyInputs {
  season: number;
  week: number;
  forwardShare: number;
  players: Record<string, { team: string; empiricalPpr: number }>;
}

interface PlayerModel {
  team?: string;
  experience?: number;
  projection?: Projection;
  draftPick?: number;
  factors?: { lineup?: number; future?: number; draft?: number };
  priceBasis?: string;
  footballScore?: number;
  footballSurplus?: number;
}

export interface RankRow {
  assetId: string;
  playerId: string;
  name: string;
  value: number;
  kind: "player" | "pick";
  position: string;
  team: string;
  age: number | null;
  boardRank: string;
  overallRank: number | null;
  owner?: { name: string; mine: boolean } | null;
  round?: number;
  season?: number;
  spread?: { label: string; value: number }[];
}

export interface ComparisonPlayer extends RankRow {
  model?: PlayerModel | null;
}

export interface PlayerCard extends ComparisonPlayer {
  raw?: { years_exp?: number; injury_status?: string } | null;
  draft?: { pick: number; year?: number; round?: number };
  injuryStatus?: string;
  injuryStatusDate?: string;
  production?: { lastLine?: string };
  note?: string;
  pickEqual?: { value: number; phrase: string } | null;
  pickRef?: RankRow | null;
  neighbors: RankRow[];
}

export interface RankView {
  rows: RankRow[];
  watchlist: ReadonlySet<string>;
  card?: PlayerCard | null;
  loading: boolean;
  failed: boolean;
  missing: boolean;
  emptyLabel: string;
  suggestion?: RankRow | null;
  query: string;
  sort: string;
  position: string;
  note: string;
  leagueOpen: boolean;
  leagueId: string;
  start: number;
  total: number;
  hidden: number;
  priceModel?: {
    seasonReplacement?: Record<string, number>;
    ratingReference?: { pprPerPoint?: number };
  } | null;
  history: unknown;
  comparisonPlayers?: ComparisonPlayer[];
  updated?: ValueUpdate | null;
  actualSource?: string;
  weekly?: WeeklyInputs;
}

export interface RankingActions {
  search(query: string): void;
  toggleWatch(assetId: string, keyboard: boolean): void;
  sort(sort: string): void;
  position(position?: string): void;
  page(shown: number, keyboard: boolean): void;
  openPlayer(assetId: string, link: HTMLAnchorElement): void;
  openTradeDialog(assetId: string, inspectPick?: boolean): void;
  startComparisonTrade(teamOnePlayerId: string, teamTwoPlayerId: string): void;
  addToStartSit(...ids: string[]): void;
  returnToRankings(): void;
  sharePlayer(button: HTMLButtonElement): void;
}
