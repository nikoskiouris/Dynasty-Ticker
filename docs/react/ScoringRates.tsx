import { formatNumber } from "../modules/html.js";
import { pointsPerGame } from "../modules/player-analysis.js";
import type { Projection, WeeklyInputs } from "./rankings/types";
import styles from "./ScoringRates.module.css";

// Sleeper can retain the week's forecast after kickoff. The board's weekly
// inputs only include players with an open game and usable DT pace at capture.
export function archivedWeek(p: Projection, id: string, team: string, weekly?: WeeklyInputs) {
  if (!weekly || !Number.isFinite(p.weekPpr)) return false;
  return p.season !== weekly.season || p.week !== weekly.week || weekly.players?.[id]?.team !== team;
}

const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
export function BoardDate({ asOf }: { asOf?: string }) {
  return asOf && Number.isFinite(Date.parse(asOf))
    ? <time dateTime={asOf}>Board · {date.format(new Date(asOf))}</time>
    : null;
}

// A missed game counts in a team window, but never as a player appearance.
export function ScoringRates({ projection: p, team, id, weekly, asOf }: {
  projection: Projection; team: string; id: string; weekly?: WeeklyInputs; asOf?: string;
}) {
  const scored = pointsPerGame(p.actualPpr, p.gamesPlayed);
  const recent = pointsPerGame(p.recentPpr, p.recentTeamGames);
  const remaining = pointsPerGame(p.remainingPpr, p.remainingGames);
  if (!p.season || ![scored, recent, remaining, p.weekPpr].some(Number.isFinite)) return null;
  const archived = archivedWeek(p, id, team, weekly);
  return (
    <section className={styles.scoring} aria-label={`${p.season} PPR points per game`}>
      <div className={styles.heading}>
        <strong>{p.season} · PPR per game</strong>
        <BoardDate asOf={asOf} />
      </div>
      <dl className={styles.rates}>
        <Rate title="Season" points={scored} basis={p.gamesPlayed ? `${p.gamesPlayed} played` : "Per game"} />
        {Boolean(p.recentTeamGames) &&
          <Rate title={`Last ${p.recentTeamGames}`} points={recent} basis={`${team || "Team"} ${p.recentTeamGames === 1 ? "game" : "games"}`} />}
        {Boolean(p.week) &&
          <Rate title={`Week ${p.week}`} points={p.weekPpr} basis={archived ? "Archived proj." : "Sleeper proj."} forecast={!archived} />}
        {Boolean(p.remainingGames) &&
          <Rate title={`Next ${p.remainingGames}`} points={remaining} basis="DT proj." forecast />}
      </dl>
    </section>
  );
}

function Rate({ title, basis, points, forecast }: {
  title: string; basis: string; points?: number; forecast?: boolean;
}) {
  return (
    <div data-forecast={forecast}>
      <dt>{title}</dt>
      <dd>{Number.isFinite(points) ? formatNumber(points) : <><span aria-hidden="true">—</span><span className="sr-only">Unavailable</span></>}</dd>
      <dd>{basis}</dd>
    </div>
  );
}
