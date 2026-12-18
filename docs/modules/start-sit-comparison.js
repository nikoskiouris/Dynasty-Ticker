import { createSleeperClient } from "./sleeper.js";
import { weeklyUnavailable } from "./weekly-slate.js";

const statsClient = createSleeperClient({ baseUrl: "https://api.sleeper.app" });
const WINDOW = 8;
const MIN_GAMES = 3;

async function seasonScores(id, season, beforeWeek, signal) {
  const query = new URLSearchParams({ season: String(season), season_type: "regular", grouping: "week" });
  const path = `/stats/nfl/player/${encodeURIComponent(id)}?${query}`;
  let rows;
  try {
    rows = await statsClient.apiGetWithRetry(path, { signal, timeoutMs: 6500, retries: 1 });
  } catch (error) {
    if (error?.status === 404) return [];
    throw error;
  }
  if (!rows || typeof rows !== "object" || Array.isArray(rows)) throw new Error("Weekly scoring history is unavailable.");
  return Object.values(rows)
    .filter(row => row && String(row.player_id) === String(id) && row.category === "stat"
      && Number(row.season) === Number(season) && row.season_type === "regular"
      && Number.isInteger(row.week) && row.week >= 1 && row.week < beforeWeek
      && row.stats?.gp > 0 && (row.stats.pts_ppr == null || Number.isFinite(row.stats.pts_ppr)))
    .sort((a, b) => b.week - a.week)
    // Sleeper omits pts_ppr for some zero-point appearances. A bye or an
    // inactive game has no recorded appearance and never gets a synthetic zero.
    .map(row => row.stats.pts_ppr ?? 0);
}

export async function loadStartSitHistory(id, season, week, { signal } = {}) {
  const scores = week > 1 ? await seasonScores(id, season, week, signal) : [];
  if (scores.length < WINDOW) scores.push(...await seasonScores(id, Number(season) - 1, 19, signal));
  return scores.slice(0, WINDOW);
}

function percentile(sorted, fraction) {
  const index = (sorted.length - 1) * fraction;
  const lower = sorted[Math.floor(index)];
  return lower + (index % 1) * (sorted[Math.ceil(index)] - lower);
}

// The active-week blend in player-values/inseason.py. The weekly projection
// is refreshed with the slate. The board's weekPpr is also a Sleeper input,
// so it must never be added to a DT projection as independent evidence.
export function startSitForecast(row, model, slate, weekly) {
  const unavailable = weeklyUnavailable(row);
  if (unavailable) return { reason: unavailable };
  if (row.availability !== "available" || !Number.isFinite(Date.parse(row.kickoff))) {
    return { reason: "Availability unconfirmed" };
  }
  if (!Number.isFinite(row.points) || row.points <= 0) return { reason: "No positive weekly projection" };

  const period = weekly || model?.projection;
  if (!period || String(period.season) !== slate.season || period.week !== slate.week) {
    return { reason: "No current DT forecast" };
  }
  const forwardShare = weekly ? weekly.forwardShare : 0.75;
  const player = weekly ? weekly.players?.[row.id] : model;
  if (player?.team !== row.team) return { reason: "No current DT forecast" };
  let pace = player.empiricalPpr;
  if (!weekly) {
    // Earlier boards only publish the blended sum, rounded to a tenth.
    // Recover the pace only if every game had a direct forecast and the
    // entire Sleeper component can be removed before inserting this week.
    const p = model.projection;
    if (p.remainingGames > 0 && p.forwardGames === p.remainingGames && !p.backupGames
      && p.weekPpr > 0 && Number.isFinite(p.forwardPpr) && Number.isFinite(p.remainingPpr)) {
      const residual = p.remainingPpr - forwardShare * p.forwardPpr;
      if (residual >= -0.05) pace = Math.max(0, residual) / ((1 - forwardShare) * p.remainingGames);
    }
  }
  if (!Number.isFinite(pace) || pace < 0 || !Number.isFinite(forwardShare) || forwardShare < 0 || forwardShare >= 1) {
    return { reason: "DT scoring pace unavailable" };
  }
  return { projection: (1 - forwardShare) * pace + forwardShare * row.points };
}

const STRATEGIES = {
  underdog: { outcome: "ceiling", label: "ceiling" },
  even: { outcome: "typical", label: "median" },
  favored: { outcome: "floor", label: "floor" },
};

function startSitProfile(player, history) {
  const { projection } = player;
  const scores = (history || []).slice(0, WINDOW).filter(Number.isFinite).sort((a, b) => a - b);
  const enough = scores.length >= MIN_GAMES;
  const range = {
    floor: enough ? percentile(scores, 0.2) : null,
    typical: enough ? percentile(scores, 0.5) : null,
    ceiling: enough ? percentile(scores, 0.8) : null,
  };
  // Give recent outcomes less say after a change in expected production.
  // A rookie with little history shouldn't erase the signal for everyone.
  const average = Math.max(0, scores.reduce((total, points) => total + points, 0) / (scores.length || 1));
  const alignment = (1 + Math.min(average, projection)) / (1 + Math.max(average, projection));
  const weight = enough ? 0.5 * scores.length / WINDOW * alignment : 0;
  return { ...player, ...range, games: scores.length, weight };
}

function explainCutoff(start, sit, outcome, label) {
  // Describe differences between the tenths displayed on the cards.
  const diff = key => Number(start[key].toFixed(1)) - Number(sit[key].toFixed(1));
  const edge = diff("projection");
  if (start[outcome] == null || sit[outcome] == null) {
    if (start[outcome] == null && sit[outcome] == null) {
      return `DT projects ${start.name} ${edge.toFixed(1)} points ahead of ${sit.name}. Neither has enough recent scores to adjust for risk.`;
    }
    const thin = start[outcome] == null ? start : sit;
    return `${start.name} leads ${sit.name} by ${diff("score").toFixed(1)} on matchup score. Only the DT projection is available for ${thin.name}.`;
  }
  const recent = diff(outcome);
  if (edge < 0 && recent > 0) {
    return `${start.name}’s higher recent ${label} outweighs ${sit.name}’s ${(-edge).toFixed(1)}-point DT projection edge.`;
  }
  if (recent < 0 && edge > 0) {
    return `${start.name}’s ${edge.toFixed(1)}-point DT projection edge outweighs ${sit.name}’s higher recent ${label}.`;
  }
  if (recent > 0) {
    return `${start.name} leads ${sit.name} by ${recent.toFixed(1)} on recent ${label}` +
      (edge > 0 ? " and has the higher DT projection." : ". The DT projections are even.");
  }
  return `Their recent ${label} is even. DT projects ${start.name} ${edge.toFixed(1)} points ahead of ${sit.name}.`;
}

// Rank options for interchangeable spots. Missing evidence is separate from
// an instruction to sit. Never break a displayed tie by pick order or name.
export function compareStartSit(players, history, strategy, spots) {
  const { outcome, label } = STRATEGIES[strategy];
  const profiles = players.filter(player => !player.reason)
    .map(player => startSitProfile(player, history[player.id]));
  // Use a common weight for comparable histories. A player trailing on
  // both the weekly estimate and the chosen outcome cannot win on sample size.
  const weight = Math.min(0.5, ...profiles.map(player => player.weight).filter(value => value > 0));
  const eligible = profiles.map(player => {
    const score = player.projection + weight * ((player[outcome] ?? player.projection) - player.projection);
    return { ...player, score };
  }).sort((a, b) => b.score - a.score);
  const pending = eligible.some(player => history[player.id] === undefined);
  const last = eligible[spots - 1];
  const next = eligible[spots];
  const close = next && last.score - next.score < 0.1;
  const ranked = eligible.map((player, i) => {
    const tied = close && Math.abs(player.score - last.score) < 0.1;
    const call = pending || players.length < 2 ? "" : tied ? "Tied" : i < spots ? "Start" : "Sit";
    return { ...player, call };
  });
  const starters = ranked.filter(player => player.call === "Start");
  let headline;
  let explanation;
  if (players.length < 2) {
    headline = "Add another player to compare";
  } else if (pending) {
    headline = "Checking recent game logs…";
  } else if (!eligible.length) {
    headline = "No confirmed options";
    explanation = "Check the status of each player or choose someone else.";
  } else {
    headline = starters.length ? "Start " + starters.map(player => player.name).join(", ") : "Too close to call";
    if (close) {
      const open = spots - starters.length;
      explanation = `Within a tenth of a point. Choose ${open} of the tied players.`;
    } else if (!next) {
      explanation = eligible.length === 1 ? "Only one player has a verified matchup and projection."
        : "Only these players have verified matchups and projections.";
      if (spots > eligible.length) explanation += " Add more players to fill every spot.";
    } else {
      explanation = (last.score - next.score < 0.5 ? "Close call. " : "") + explainCutoff(last, next, outcome, label);
    }
  }
  return { headline, explanation, label, outcome, ranked, pending };
}
