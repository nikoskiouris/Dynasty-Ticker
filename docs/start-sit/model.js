import snapshot from "./weekly-snapshot.json";

// Game logs contain [regular-season week, standard fantasy points, receptions].
export const { season, lastWeek } = snapshot;
export const week = lastWeek + 1;
export const source = `nflverse · ${season} regular season, Weeks 1–${lastWeek}`;
export const sourceUrl =
  "https://github.com/nflverse/nflverse-data/releases/tag/stats_player";

const players = snapshot.players.map((player) => ({
  ...player,
  headshot: player.espnId
    ? `https://a.espncdn.com/i/headshots/nfl/players/full/${player.espnId}.png`
    : "",
}));

function percentile(sorted, fraction) {
  const index = fraction * (sorted.length - 1);
  const low = Math.floor(index);
  return sorted[low] + (sorted[Math.ceil(index)] - sorted[low]) * (index - low);
}

// Full-PPR weekly thresholds for a boom (at least) and a bust (below).
const benchmarks = {
  QB: { boomThreshold: 24, bustThreshold: 14 },
  RB: { boomThreshold: 18, bustThreshold: 8 },
  WR: { boomThreshold: 18, bustThreshold: 8 },
  TE: { boomThreshold: 15, bustThreshold: 5 },
};
const round = (value) => Math.round(value * 10) / 10;

function analyze(player, strategy = "balanced") {
  const points = player.logs.map(
    ([, standard, catches]) => Math.round((standard + catches) * 100) / 100,
  );
  const sorted = [...points].sort((a, b) => a - b);
  const floor = percentile(sorted, 0.2);
  const median = percentile(sorted, 0.5);
  const ceiling = percentile(sorted, 0.8);
  const mean = points.reduce((sum, value) => sum + value, 0) / points.length;
  const scores = {
    upside: 0.65 * ceiling + 0.35 * median,
    safe: 0.65 * floor + 0.35 * median,
    balanced: 0.25 * floor + 0.5 * median + 0.25 * ceiling,
  };
  const { boomThreshold, bustThreshold } = benchmarks[player.position];
  return {
    floor: round(floor),
    median: round(median),
    ceiling: round(ceiling),
    mean: round(mean),
    score: Math.round((scores[strategy] ?? scores.balanced) * 1000) / 1000,
    boom: Math.round(
      (100 * points.filter((value) => value >= boomThreshold).length) /
        points.length,
    ),
    bust: Math.round(
      (100 * points.filter((value) => value < bustThreshold).length) /
        points.length,
    ),
    boomThreshold,
    bustThreshold,
    games: points.length,
    points,
    weeks: player.logs.map(([week]) => week),
  };
}

export { players, analyze };
