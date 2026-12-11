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
    rows = await statsClient.apiGetWithRetry(path, { signal, timeoutMs: 12000 });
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

export function startSitProfile(row, history = [], now = Date.now()) {
  const scores = history.slice(0, WINDOW).filter(Number.isFinite).sort((a, b) => a - b);
  const projection = Number.isFinite(row?.points) ? row.points : null;
  const locked = Boolean(row?.locked || Date.parse(row?.kickoff) <= now);
  const unavailable = ["out", "bye", "inactive"].includes(row?.availability);
  const enoughGames = scores.length >= MIN_GAMES;
  const availabilityReason = weeklyUnavailable(row, now)
    || (projection === null || !Number.isFinite(Date.parse(row.kickoff)) ? "Weekly data unavailable" : null);
  const reason = availabilityReason || (!enoughGames ? "Fewer than three recorded appearances" : null);
  // If today's forecast departs sharply from this player's scoring history
  // (e.g. a starter moving to a backup role), give the projection more say.
  const average = scores.reduce((total, points) => total + points, 0) / (scores.length || 1);
  const past = Math.max(0, average);
  const current = Math.max(0, projection ?? 0);
  const alignment = (1 + Math.min(past, current)) / (1 + Math.max(past, current));
  return {
    id: row?.id, name: row?.name, projection, games: scores.length, locked, unavailable, availabilityReason, reason,
    floor: enoughGames ? percentile(scores, 0.2) : null,
    typical: enoughGames ? percentile(scores, 0.5) : null,
    ceiling: enoughGames ? percentile(scores, 0.8) : null,
    historyWeight: enoughGames ? 0.5 * scores.length / WINDOW * alignment : 0,
  };
}

const STRATEGIES = {
  underdog: { outcome: "ceiling", label: "ceiling", context: "With your team chasing upside" },
  even: { outcome: "typical", label: "median", context: "In a toss-up" },
  favored: { outcome: "floor", label: "floor", context: "With your team favored" },
};

export function compareStartSit(first, second, strategy) {
  if (!first || !second || first.id === second.id) {
    return { startId: null, explanation: "Choose two different players to compare." };
  }
  if (first.locked || second.locked) {
    const player = first.locked ? first : second;
    return { startId: null, explanation: `${player.name}’s game has started. Choose two players whose games are still ahead.` };
  }
  if (first.unavailable !== second.unavailable) {
    const [out, other] = first.unavailable ? [first, second] : [second, first];
    if (!other.availabilityReason) {
      return { startId: other.id, explanation: `${other.name} is the available option. ${out.name}: ${out.reason}.` };
    }
  }
  if (first.reason || second.reason) {
    const explanation = [first, second].filter(player => player.reason)
      .map(player => `${player.name}: ${player.reason}.`).join(" ");
    return { startId: null, explanation };
  }

  const { outcome, label, context } = STRATEGIES[strategy] || STRATEGIES.even;
  // Use the same mix for both players. A larger sample for one player must
  // never let him win if both his projection and his recent outcome are lower.
  const historyWeight = Math.min(first.historyWeight, second.historyWeight);
  const score = player => player.projection + historyWeight * (player[outcome] - player.projection);
  const difference = score(first) - score(second);
  if (Math.abs(difference) < 0.1) {
    return { startId: null, explanation: "Too close to call. The two matchup estimates are within a tenth of a PPR point." };
  }
  const [start, sit] = difference > 0 ? [first, second] : [second, first];
  // Explain the difference between the tenths the manager sees on the cards.
  const displayedGap = (a, b) => Number(a.toFixed(1)) - Number(b.toFixed(1));
  const outcomeGap = displayedGap(start[outcome], sit[outcome]);
  const projectionGap = displayedGap(start.projection, sit.projection);
  const points = gap => Math.abs(gap).toFixed(1);
  let explanation;
  if (projectionGap < 0) {
    explanation = `${start.name} has a recent ${label} ${points(outcomeGap)} points higher. ${context}, that outweighs ${sit.name}’s ${points(projectionGap)}-point edge in Sleeper’s projection.`;
  } else if (outcomeGap < 0) {
    explanation = `${sit.name} leads on recent ${label} by ${points(outcomeGap)} points. ${context}, ${start.name}’s ${points(projectionGap)}-point projection advantage still tips the call.`;
  } else if (outcomeGap > 0) {
    explanation = `${start.name} has the higher recent ${label} (${start[outcome].toFixed(1)} vs. ${sit[outcome].toFixed(1)} PPR)`;
    explanation += projectionGap > 0 ? ` and leads Sleeper’s projection by ${points(projectionGap)} points.` : ". Their weekly projections are essentially even.";
  } else {
    explanation = `Their recent ${label} is essentially even. ${start.name} has the higher weekly projection by ${points(projectionGap)} points.`;
  }
  if (Math.abs(difference) < 0.5) explanation += " The overall edge is under half a point.";
  return { startId: start.id, explanation };
}
