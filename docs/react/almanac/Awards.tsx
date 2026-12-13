import { Fragment, useMemo } from "react";
import { PlayerLabel } from "../PlayerFace";
import { countLabel, formatNumber } from "../../modules/html.js";
import { roundPrice } from "../../modules/price-units.js";
import { formatPoints } from "../../modules/standings.js";
import { managerComposite } from "../../modules/league-manager-award.js";
import { drafterAwards } from "../../modules/league-drafter-awards.js";
import { traderAwards } from "../../modules/league-trader-awards.js";
import { lineupAwards } from "../../modules/league-lineup-awards.js";
import { waiverAwards } from "../../modules/league-waiver-awards.js";
import { managerTrophyCases } from "../../modules/league-trophies.js";
import { mostTradedPlayers, STAR_PEAK } from "../../modules/league-most-traded.js";
import { playerPathname } from "../../modules/history-route.js";
import { ScrollTable } from "./RecordTables";
import type { Archive, ArchiveMarket } from "./types";

type Props = ArchiveMarket & { archive: Archive };
const price = (value: number) => (Number.isFinite(value) ? formatNumber(roundPrice(value)) : "—");
const signed = (value: number | null) =>
  value != null && Number.isFinite(value)
    ? `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(2)}`
    : "—";

export function ManagerAwards({ archive, values, valueNames }: Props) {
  const award = useMemo(
    () => managerComposite(archive, { values, valueNames }),
    [archive, values, valueNames]
  );
  const line = (row: typeof award.best | null) =>
    row ? (
      <p>
        <strong>{row.name}</strong> · score {signed(row.score)} · results {signed(row.results)}, points{" "}
        {signed(row.points)}, roster building {signed(row.roster)}
      </p>
    ) : (
      <p className="muted">Requires two completed seasons.</p>
    );
  return (
    <section className="workspace-panel">
      <h2>
        Manager awards <span className="mini-chip">Heuristic</span>
      </h2>
      <p className="muted small">League average is 0. Minimum {award.minSeasons} completed seasons.</p>
      <details>
        <summary>Score weights</summary>
        <p>
          Results (wins, playoffs, titles) 50% · Points scored 20% · Roster building (trades, drafts, waivers)
          30%.
        </p>
      </details>
      <div className="league-history-awards">
        <div>
          <h3>Best manager</h3>
          {line(award.best)}
        </div>
        <div>
          <h3>Worst manager</h3>
          {line(award.worst)}
        </div>
      </div>
      {award.rows.length > 0 && (
        <details>
          <summary>Scores by manager</summary>
          <ScrollTable
            label="Manager score breakdown"
            headings={["Manager", "Score", "Results", "Points", "Roster building", "Roster parts used"]}
          >
            {award.rows.map((row) => (
              <tr key={row.key}>
                <th scope="row">{row.name}</th>
                <td>{signed(row.score)}</td>
                <td>{signed(row.results)}</td>
                <td>{signed(row.points)}</td>
                <td>{signed(row.roster)}</td>
                <td>{row.rosterBasis.join(", ") || "none"}</td>
              </tr>
            ))}
            {award.notEnough.map((row) => (
              <tr key={row.key}>
                <th scope="row">{row.name}</th>
                <td colSpan={5} className="muted">
                  Not enough history ({row.finished} of {award.minSeasons} finished seasons)
                </td>
              </tr>
            ))}
          </ScrollTable>
        </details>
      )}
    </section>
  );
}

export function TradeAwards({ archive, values, valueNames }: Props) {
  const awards = useMemo(() => traderAwards(archive, { values, valueNames }), [archive, values, valueNames]);
  const namedSide = (row: typeof awards.best) =>
    row ? (
      <>
        <strong>{row.name}</strong> · net {price(row.totalNet)} · {row.wins} positive of{" "}
        {countLabel(row.tradeCount, "graded trade")} ({row.winRate.toFixed(0)}%)
      </>
    ) : (
      <p className="muted">Too few fully priced trades.</p>
    );
  const single = (item: typeof awards.bestSingle) =>
    item ? (
      <a
        href={`/l/${encodeURIComponent(archive.leagueId)}/trades?season=${encodeURIComponent(item.season)}#trade-${encodeURIComponent(item.transactionId)}`}
      >
        {item.managerName} · {item.season} · {item.grade} · net {price(item.net)}
      </a>
    ) : (
      "Not enough fully priced historical trades"
    );
  return (
    <section className="workspace-panel">
      <h2>Trade awards · hindsight only</h2>
      <p className="muted small">
        Net is value received minus value sent at today's prices. Minimum {awards.minTrades} priced trades.
        Win rate breaks ties.
      </p>
      <dl className="league-history-records">
        <div>
          <dt>Highest cumulative net</dt>
          <dd>{namedSide(awards.best)}</dd>
        </div>
        <div>
          <dt>Lowest cumulative net</dt>
          <dd>{namedSide(awards.worst)}</dd>
        </div>
        <div>
          <dt>Best single value gain</dt>
          <dd>{single(awards.bestSingle)}</dd>
        </div>
        <div>
          <dt>Worst single value loss</dt>
          <dd>{single(awards.worstSingle)}</dd>
        </div>
      </dl>
      {awards.standings.length ? (
        <ScrollTable
          label="Trader hindsight rankings"
          headings={["Manager", "Graded trades", "Net value", "Positive net share"]}
        >
          {awards.standings.map((row) => (
            <tr key={row.managerKey}>
              <th scope="row">{row.name}</th>
              <td>{row.tradeCount}</td>
              <td>{row.eligible ? price(row.totalNet) : "Not enough trades"}</td>
              <td>{row.eligible ? `${row.winRate.toFixed(0)}%` : "—"}</td>
            </tr>
          ))}
        </ScrollTable>
      ) : (
        <p className="muted">No historical trades could be graded yet.</p>
      )}
      <p className="muted small">
        {countLabel(awards.tradesGraded, "trade")} graded · {awards.tradesSkipped} skipped for incomplete
        trades or missing prices, including FAAB.
      </p>
    </section>
  );
}

interface DraftExample {
  playerId: string;
  surplus: number;
}
interface DraftLeader {
  name: string;
  hits: DraftExample[];
  busts: DraftExample[];
  picks: number;
  averageSurplus: number;
}
export function DraftAwards({ archive, values, valueNames }: Props) {
  const awards = useMemo(() => drafterAwards(archive, values), [archive, values]);
  const leader = (row: DraftLeader | null, kind: "hits" | "busts") => {
    if (!row) return <p className="muted">Too few comparable draft picks.</p>;
    return (
      <>
        <p>
          <strong>{row.name}</strong> · {row.picks} comparable picks · {price(row.averageSurplus)} avg surplus
          today
        </p>
        {row[kind].length > 0 && (
          <p className="muted small">
            {row[kind].map((pick, index) => (
              <Fragment key={index}>
                {index > 0 && ", "}
                <PlayerLabel
                  name={valueNames[`player:${pick.playerId}`] || `Player ${pick.playerId}`}
                  playerId={pick.playerId}
                  size="xs"
                />{" "}
                ({pick.surplus > 0 ? "+" : ""}
                {price(pick.surplus)})
              </Fragment>
            ))}
          </p>
        )}
      </>
    );
  };
  return (
    <section className="workspace-panel">
      <h2>Draft awards · hindsight only</h2>
      <div className="league-history-awards">
        <div>
          <h3>Highest-value drafter</h3>
          {leader(awards.best, "hits")}
        </div>
        <div>
          <h3>Lowest-value drafter</h3>
          {leader(awards.worst, "busts")}
        </div>
      </div>
      <details>
        <summary>Draft scoring method</summary>
        <p className="muted small">{awards.method}</p>
        <p className="muted small">
          {awards.comparablePicks} graded · {awards.missingPrices} unpriced · {awards.tooEarly} too recent.
        </p>
      </details>
    </section>
  );
}

interface Pickup {
  playerId: string;
  managerName: string;
  season: string;
  startedPoints: number;
  currentRosterValue: number;
  starts: { season: string; week: number; points: number }[];
}
function WaiverPickup({ row, names }: { row: Pickup | null; names: Props["valueNames"] }) {
  if (!row) return <p className="muted">No pickup with complete records.</p>;
  return (
    <>
      <p>
        <strong>
          <PlayerLabel
            name={names[`player:${row.playerId}`] || `Player ${row.playerId}`}
            playerId={row.playerId}
            size="xs"
          />
        </strong>{" "}
        · {row.managerName} ({row.season}) · {formatPoints(row.startedPoints)} started points ·{" "}
        {price(row.currentRosterValue)} value still owned
      </p>
      {row.starts.length > 0 && (
        <p className="muted small">
          Started {countLabel(row.starts.length, "week")}, first{" "}
          {row.starts
            .slice(0, 2)
            .map((game) => `${game.season} W${game.week} (${formatPoints(game.points)} pts)`)
            .join(", ")}
        </p>
      )}
    </>
  );
}

export function OperationsAwards({
  archive,
  values,
  players,
  valueNames,
  showLineup,
}: Props & { showLineup: boolean }) {
  const lineup = useMemo(
    () => (showLineup ? lineupAwards(archive, { players }) : null),
    [showLineup, archive, players]
  );
  const waiver = useMemo(() => waiverAwards(archive, { values }), [archive, values]);
  type Lineup = NonNullable<typeof lineup>["best"];
  function setter(row: Lineup, worst = false) {
    if (!row) return <p className="muted">Too few complete records.</p>;
    return (
      <p>
        <strong>{row.name}</strong> ·{" "}
        {Number.isFinite(Number(row.efficiency)) ? Number(row.efficiency).toFixed(1) + "%" : "—"} optimal ·{" "}
        {countLabel(row.weeks, "week")} · {countLabel(row.gamesLostToBench, "game")} lost to bench
        {worst &&
          ` · worst ${row.worstWeek?.season} W${row.worstWeek?.week}: ${formatPoints(row.worstWeek?.pointsLeft)} pts left`}
      </p>
    );
  }
  const manager = (row: typeof waiver.best) =>
    row ? (
      <p>
        <strong>{row.name}</strong> · {price(row.score)} score · {formatPoints(row.startedPoints)} started
        points · {countLabel(row.adds, "add")}
      </p>
    ) : (
      <p className="muted">Too few complete records.</p>
    );
  return (
    <section className="workspace-panel">
      <h2>
        Lineup and waiver awards <span className="mini-chip">Historical estimate</span>
      </h2>
      <div className="league-history-awards">
        {lineup ? (
          <>
            <div>
              <h3 data-lineup-award="best">Best lineup setter</h3>
              {setter(lineup.best)}
            </div>
            <div>
              <h3>Worst lineup setter</h3>
              {setter(lineup.worst, true)}
            </div>
          </>
        ) : (
          <div>
            <button type="button" data-action="compute-lineup-awards">
              Calculate lineup awards
            </button>
          </div>
        )}
        <div>
          <h3>Best waiver manager</h3>
          {manager(waiver.best)}
        </div>
        <div>
          <h3>Worst waiver manager</h3>
          {manager(waiver.worst)}
        </div>
        <div>
          <h3>Best waiver pickup</h3>
          <WaiverPickup row={waiver.bestPickup} names={valueNames} />
        </div>
        <div>
          <h3>FAAB efficiency</h3>
          <p className="muted small">
            {waiver.best?.faabPerStartedPoint != null
              ? `${waiver.best.name} · ${Number(waiver.best.faabPerStartedPoint).toFixed(2)} FAAB per started point · ${formatNumber(Math.round(Number(waiver.best.faabSpent)))} spent on ${countLabel(waiver.best.faabKnownAdds, "pickup")} · ${formatPoints(waiver.best.faabStartedPoints)} started points`
              : "FAAB per point unavailable for the leading manager."}
          </p>
        </div>
      </div>
      <details>
        <summary>Best pickup by manager</summary>
        <ul>
          {waiver.standings.map((row) => (
            <li key={row.key}>
              <strong>{row.name}</strong>:{" "}
              {row.bestPickup ? <WaiverPickup row={row.bestPickup} names={valueNames} /> : "No priced pickup"}
              {!row.eligible && (
                <span className="muted">
                  Not enough data ({row.adds} / {waiver.minAdds} adds)
                </span>
              )}
            </li>
          ))}
        </ul>
      </details>
      <details>
        <summary>Scoring rules and coverage</summary>
        {lineup && <p className="muted small">{lineup.method}</p>}
        <p className="muted small">{waiver.method}</p>
        <p className="muted small">
          {lineup &&
            `Lineups covered ${lineup.validWeeks} of ${lineup.examinedWeeks} team-weeks. ${lineup.unavailableWeeks} unavailable. `}
          Waivers: {waiver.evaluatedAdds} priced pickups ·{" "}
          {waiver.unpricedAdds + waiver.undatedAdds + waiver.invalidWeeks} skipped for missing data.
        </p>
      </details>
    </section>
  );
}

type Profile = ReturnType<typeof managerTrophyCases>[number];
const seasonLabel = (result: Profile["bestSeason"]) =>
  result
    ? `${result.season} · ${result.wins}–${result.losses}${result.ties ? `–${result.ties}` : ""} · ${result.partial ? `#${result.finish ?? "?"} so far` : `regular-season finish #${result.finish ?? "?"}`}`
    : "Not enough completed games";

export function TrophyCases({
  profiles,
  players,
  valueNames,
}: { profiles: Profile[] } & Pick<Props, "players" | "valueNames">) {
  return (
    <section className="workspace-panel">
      <h2>Manager trophy cases</h2>
      <div className="league-trophy-list">
        {profiles.map((profile) => {
          const player = profile.mostFrequentRosterPlayer;
          const metadata = player && players[player.playerId];
          const name =
            player &&
            (valueNames[`player:${player.playerId}`] ||
              metadata?.full_name ||
              [metadata?.first_name, metadata?.last_name].filter(Boolean).join(" ").trim() ||
              `Player ${player.playerId}`);
          return (
            <details className="league-trophy-card" key={profile.key}>
              <summary>
                <strong>{profile.name}</strong> · {countLabel(profile.titles, "championship")}
              </summary>
              <dl>
                {profile.bestSeason && profile.bestSeason === profile.worstSeason ? (
                  <div>
                    <dt>Regular season</dt>
                    <dd>{seasonLabel(profile.bestSeason)}</dd>
                  </div>
                ) : (
                  <>
                    <div>
                      <dt>Best regular season</dt>
                      <dd>{seasonLabel(profile.bestSeason)}</dd>
                    </div>
                    <div>
                      <dt>Worst regular season</dt>
                      <dd>{seasonLabel(profile.worstSeason)}</dd>
                    </div>
                  </>
                )}
                {profile.currentSeason && (
                  <div>
                    <dt>This season</dt>
                    <dd>{seasonLabel(profile.currentSeason)}</dd>
                  </div>
                )}
                {profile.favoriteTradePartner && (
                  <div>
                    <dt>Most frequent trade partner</dt>
                    <dd>
                      {profile.favoriteTradePartner.managerName} · {profile.favoriteTradePartner.trades}{" "}
                      completed {profile.favoriteTradePartner.trades === 1 ? "trade" : "trades"}
                    </dd>
                  </div>
                )}
                {player && (
                  <div>
                    <dt>Most recurring season-end roster player</dt>
                    <dd>
                      <PlayerLabel name={name || ""} playerId={player.playerId} size="xs" /> ·{" "}
                      {countLabel(player.seasonAppearances, "season")}
                    </dd>
                  </div>
                )}
              </dl>
            </details>
          );
        })}
      </div>
    </section>
  );
}

export function MostTraded({ archive, ...market }: Props) {
  const { rows, major, tradesRead, seasonsRead, since } = mostTradedPlayers(archive, market);
  const item = (row: (typeof rows)[number], index: number) => {
    const href = playerPathname(row.playerId, row.name);
    const label = <PlayerLabel name={row.name} playerId={row.playerId} />;
    return (
      <li key={row.playerId}>
        <span className="league-most-traded-rank">{index + 1}</span>
        <span className="league-most-traded-name">
          {href ? (
            <a href={href} data-action="open-player" data-asset-id={`player:${row.playerId}`}>
              {label}
            </a>
          ) : (
            label
          )}
        </span>
        <span className="league-most-traded-count muted">{countLabel(row.trades, "trade")}</span>
      </li>
    );
  };
  return (
    <section className="workspace-panel">
      <h2>Most traded players</h2>
      {!seasonsRead ? (
        <p className="muted">Trades are not available from Sleeper for these seasons.</p>
      ) : !rows.length ? (
        <p className="muted">
          No completed trades with players in {countLabel(seasonsRead, "loaded season")}.
        </p>
      ) : (
        <>
          <p className="muted small">
            From {countLabel(tradesRead, "completed trade")} across {countLabel(seasonsRead, "loaded season")}
            .
          </p>
          <div className="league-most-traded-lists">
            <div>
              <h3>By times traded</h3>
              <ol className="league-most-traded">{rows.map(item)}</ol>
            </div>
            <div>
              <h3>Most traded stars</h3>
              <p className="muted small">
                Valued {STAR_PEAK}+ at some point
                {since &&
                  ` since ${new Date(since).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`}
                .
              </p>
              {major.length ? (
                <ol className="league-most-traded">{major.map(item)}</ol>
              ) : (
                <p className="muted">No traded player has reached the star threshold.</p>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
