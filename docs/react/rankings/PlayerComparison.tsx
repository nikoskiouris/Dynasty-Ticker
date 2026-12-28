import { useState, type ReactNode } from "react";
import { formatNumber } from "../../modules/html.js";
import { pointsPerGame } from "../../modules/player-analysis.js";
import { filterRankRows } from "../../modules/ranks.js";
import { playerValueTrend } from "../../modules/value-scale.js";
import { PlayerFace } from "../PlayerFace";
import { archivedWeek, BoardDate } from "../ScoringRates";
import { ValueTrend } from "../PlayerValue";
import type { ComparisonPlayer, PlayerCard, RankView, RankingActions } from "./types";
import styles from "./PlayerComparison.module.css";

function Missing() {
  return (
    <>
      <span aria-hidden="true">—</span>
      <span className="sr-only">Unavailable</span>
    </>
  );
}

function numberCell(value?: number | null) {
  return typeof value === "number" && Number.isFinite(value) ? formatNumber(value) : <Missing />;
}

function PlayerColumn({ player, side }: { player: ComparisonPlayer; side: number }) {
  return (
    <th scope="col">
      <small>Team {side} receives</small>
      <PlayerFace playerId={player.playerId} name={player.name} />
      <span className={styles.playerName}>{player.name}</span>
      <small>{[player.position, player.team || "FA"].join(" · ")}</small>
    </th>
  );
}

function Matchup({
  first,
  second,
  view,
  startTrade,
  addToStartSit,
}: {
  first: ComparisonPlayer;
  second: ComparisonPlayer;
  view: RankView;
  startTrade: RankingActions["startComparisonTrade"];
  addToStartSit: RankingActions["addToStartSit"];
}) {
  const players = [first, second];
  // Compare the same season and week when rows are missing or dates differ.
  const periods = players.flatMap((player) => {
    const projection = player.model?.projection;
    return projection?.season ? [projection] : [];
  });
  const seasons = [...new Set(periods.map((projection) => projection.season!))].sort((a, b) => b - a);
  const metrics: { label: string; read: (player: ComparisonPlayer) => ReactNode }[] = [
    { label: "Dynasty value / 100", read: (player) => numberCell(player.value > 0 ? player.value : null) },
    {
      label: "Value trend",
      read: (player) => {
        const trend = player.value > 0 && playerValueTrend(view.history, player.assetId, "sf");
        return trend ? <ValueTrend trend={trend} spark showWindow /> : <Missing />;
      },
    },
    {
      label: "Overall rank",
      read: (player) => (player.overallRank ? `#${player.overallRank}` : <Missing />),
    },
  ];
  for (const season of seasons) {
    const weeks = [...new Set(periods.filter((p) => p.season === season && p.week).map((p) => p.week!))].sort(
      (a, b) => a - b
    );
    for (const week of weeks) {
      metrics.push({
        label: `Week ${week} · Sleeper proj.${seasons.length > 1 ? ` (${season})` : ""}`,
        read: (player) => {
          const p = player.model?.projection;
          if (p?.season !== season || p.week !== week) return <Missing />;
          return <>{numberCell(p.weekPpr)}{archivedWeek(p, player.playerId, player.model?.team || player.team, view.weekly)
            && <small> Archived</small>}</>;
        },
      });
    }
    metrics.push(
      {
        label: `${season} PPR per appearance`,
        read: (player) => {
          const p = player.model?.projection;
          return numberCell(p?.season === season ? pointsPerGame(p.actualPpr, p.gamesPlayed) : null);
        },
      },
      {
        label: `Remaining PPR per team game${seasons.length > 1 ? ` (${season})` : ""}`,
        read: (player) => {
          const p = player.model?.projection;
          return numberCell(p?.season === season ? pointsPerGame(p.remainingPpr, p.remainingGames) : null);
        },
      }
    );
  }
  const canTrade = first.value > 0 && second.value > 0;
  return (
    <>
      <table className={styles.metrics}>
        <caption className="sr-only">
          {first.name} compared with {second.name}
        </caption>
        <thead>
          <tr>
            <td aria-hidden="true" />
            <PlayerColumn player={first} side={1} />
            <PlayerColumn player={second} side={2} />
          </tr>
        </thead>
        <tbody>
          {metrics.map((metric) => (
            <tr key={metric.label}>
              <th scope="row">{metric.label}</th>
              {players.map((player) => (
                <td key={player.assetId}>{metric.read(player)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className={styles.note}>
        {seasons.length
          ? <>Sleeper scoring and weekly projections. DT forecasts remaining games. <BoardDate asOf={view.updated?.iso} /></>
          : "Scoring and projections are unavailable for both players."}
      </p>
      <button
        type="button"
        className={styles.trade}
        disabled={!canTrade}
        onClick={() => startTrade(first.assetId, second.assetId)}
      >
        Trade these players
      </button>
      <button type="button" className="ghost-btn" onClick={() => addToStartSit(first.playerId, second.playerId)}>
        Add both to Start/Sit
      </button>
      {!canTrade && <p className={styles.note}>Both players need a published value to price this trade.</p>}
    </>
  );
}

export function PlayerComparisonPanel({
  open,
  row,
  view,
  actions,
}: {
  open: boolean;
  row: PlayerCard;
  view: RankView;
  actions: RankingActions;
}) {
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  if (!open) return <section id="player-comparison" hidden />;
  const board = view.comparisonPlayers || [];
  const similar = row.neighbors
    .filter((player) => player.kind === "player" && player.value > 0)
    .sort((a, b) => Math.abs(row.value - a.value) - Math.abs(row.value - b.value));
  const selected = board.find((player) => player.assetId === (selectedId || similar[0]?.assetId));
  const searching = Boolean(query.trim());
  const choices: ComparisonPlayer[] = searching
    ? filterRankRows(board, { query })
        .filter((player) => player.assetId !== row.assetId)
        .slice(0, 8)
    : similar;
  return (
    <section id="player-comparison" aria-labelledby="player-comparison-title" className={styles.panel}>
      <h2 id="player-comparison-title">Player comparison</h2>
      <label className={styles.search}>
        Compare with
        <input
          name="compare-player"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          placeholder="Search rankings by player or team"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
      </label>
      <div
        className={styles.options}
        role="group"
        aria-label={searching ? "Matching players" : "Similar-value players"}
      >
        <small>{searching ? "Search results" : "Similar values"}</small>
        {choices.map((player) => (
          <button
            key={player.assetId}
            type="button"
            aria-pressed={selected?.assetId === player.assetId}
            onClick={() => setSelectedId(player.assetId)}
          >
            {player.name}
          </button>
        ))}
        {!choices.length && (
          <p role="status">
            {searching ? "No matching players." : "Search the rankings for a player to compare."}
          </p>
        )}
      </div>
      {selected && (
        <Matchup first={row} second={selected} view={view} startTrade={actions.startComparisonTrade} addToStartSit={actions.addToStartSit} />
      )}
    </section>
  );
}
