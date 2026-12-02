const FOOTBALL_API = "https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl";

export function espnLeagueUrl(leagueId, season) {
  const url = season < 2018
    ? new URL(`${FOOTBALL_API}/leagueHistory/${leagueId}?seasonId=${season}`)
    : new URL(`${FOOTBALL_API}/seasons/${season}/segments/0/leagues/${leagueId}`);
  for (const view of ["mTeam", "mRoster", "mSettings", "mMatchupScore", "mStandings"]) {
    url.searchParams.append("view", view);
  }
  return url;
}

const POSITIONS = { 1: "QB", 2: "RB", 3: "WR", 4: "TE", 5: "K", 7: "P", 9: "DT", 10: "DE", 11: "LB", 12: "CB", 13: "S", 14: "HC", 15: "TQB", 16: "D/ST" };
const SLOTS = [
  "QB", "TQB", "RB", "RB/WR", "WR", "WR/TE", "TE", "OP", "DT", "DE", "LB", "DL",
  "CB", "S", "DB", "DP", "D/ST", "K", "P", "HC", "Bench", "IR", null, "FLEX", "ER", "Rookie",
];

function normalizeTeam(team) {
  const record = team.record?.overall || {};
  const name = team.name || [team.location, team.nickname].filter(Boolean).join(" ") || `Team ${team.id}`;
  const roster = (team.roster?.entries || []).map((entry) => {
    const player = entry.playerPoolEntry?.player || {};
    const id = player.id ?? entry.playerId;
    return {
      id,
      name: player.fullName || [player.firstName, player.lastName].filter(Boolean).join(" ") || `Player ${id}`,
      position: POSITIONS[player.defaultPositionId] || "",
      slot: SLOTS[entry.lineupSlotId] || "",
    };
  });
  return {
    id: team.id, name, abbrev: team.abbrev || "",
    rank: team.rankCalculatedFinal > 0 ? team.rankCalculatedFinal : team.playoffSeed || null,
    wins: record.wins ?? 0, losses: record.losses ?? 0, ties: record.ties ?? 0,
    pointsFor: record.pointsFor ?? null, roster,
  };
}

function matchupSide(side, week, latest, multiWeek, decided) {
  if (!side?.teamId) return null;
  let score = null;
  if (week <= latest) {
    const weekly = side.pointsByScoringPeriod?.[week] ?? null;
    if (multiWeek) {
      // A playoff matchup's total can include points earned in another week.
      score = weekly;
    } else if (weekly !== null || decided) {
      score = side.totalPointsLive ?? side.totalPoints ?? weekly;
    }
  }
  return { teamId: side.teamId, score };
}

export class EspnLeagueError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Parse the same ESPN season export from the public API or a local JSON import.
export function normalizeEspnLeague(body, { leagueId, season, week: requestedWeek, publicOnly = false }) {
  const league = Array.isArray(body) ? body.find((item) => item?.seasonId === season) : body;
  if (!league || String(league.id) !== String(Number(leagueId)) || league.seasonId !== season || !Array.isArray(league.teams)) {
    throw new EspnLeagueError(502, "ESPN did not return the requested league data.");
  }
  if (publicOnly && league.settings?.isPublic === false && league.status?.isViewable === false) {
    throw new EspnLeagueError(403, "This ESPN league has public viewing turned off.");
  }

  const periods = league.settings?.scheduleSettings?.matchupPeriods || {};
  const schedule = league.schedule || [];
  const scoringWeeks = Object.values(periods).flat();
  const weeks = [...new Set(scoringWeeks.length ? scoringWeeks : schedule.map((match) => match.matchupPeriodId))]
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 18).sort((a, b) => a - b);
  const latest = league.status?.latestScoringPeriod ?? league.scoringPeriodId ?? 0;
  const week = requestedWeek == null ? (weeks.filter((n) => n <= latest).at(-1) ?? weeks[0] ?? 1) : Number(requestedWeek);
  if (requestedWeek != null && (!Number.isInteger(week) || week < 1 || week > 18 || (weeks.length && !weeks.includes(week)))) {
    throw new EspnLeagueError(400, "This week is outside the league schedule.");
  }

  const matchups = [];
  for (const match of schedule) {
    const matchupWeeks = periods[match.matchupPeriodId] ?? [match.matchupPeriodId];
    if (!matchupWeeks.includes(week)) continue;
    const decided = ["HOME", "AWAY", "TIE"].includes(match.winner);
    const side = (team) => matchupSide(team, week, latest, matchupWeeks.length > 1, decided);
    const home = side(match.home);
    const away = side(match.away);
    if (home || away) matchups.push({ id: match.id, home: home || away, away: home ? away : null });
  }

  return {
    leagueId: String(league.id), name: league.settings?.name || `ESPN league ${league.id}`, season, week, weeks,
    teams: league.teams.map(normalizeTeam), matchups,
  };
}
