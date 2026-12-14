import { tapeHref } from "../tape/links";
import { useState, type MouseEvent } from "react";
import { PlayerComparisonPanel } from "./PlayerComparison";
import { pathForPlace } from "../../modules/history-route.js";
import { formatNumber } from "../../modules/html.js";
import { playerAnalysis } from "../../modules/player-analysis.js";
import { playerValueTrend } from "../../modules/value-scale.js";
import { PlayerFace } from "../PlayerFace";
import { ValueWindow } from "../ValueWindow";
import { ValuesFreshness, ValueTrend } from "../PlayerValue";
import type { PlayerCard, Projection, RankRow, RankView, RankingActions } from "./types";

type Fact = readonly [string, number | undefined];

function Facts({ title, rows }: { title?: string; rows: Fact[] }) {
  const available = rows.filter(([, value]) => Number.isFinite(value));
  if (!available.length) return null;
  return (
    <>
      {title && <h3>{title}</h3>}
      <dl className="player-detail-facts">
        {available.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{formatNumber(value)}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function projectionFacts(projection: Projection, replacement?: number) {
  const { season, remainingGames, gamesPlayed, recentTeamGames } = projection;
  const forecast: Fact[] = [];
  const sleeper: Fact[] = [];
  if (season) {
    const games = (n: number) => `${formatNumber(n)} ${n === 1 ? "game" : "games"}`;
    forecast.push([
      Number.isInteger(remainingGames) ? `Next ${games(remainingGames!)}` : "Rest of season",
      projection.remainingPpr,
    ]);
    forecast.push([
      "Replacement starter, rest of season",
      replacement == null ? undefined : Math.round(replacement * 10) / 10,
    ]);
    sleeper.push([
      `${season} scored${Number.isFinite(gamesPlayed) ? ` · ${games(gamesPlayed!)}` : ""}`,
      projection.actualPpr,
    ]);
    if (recentTeamGames && recentTeamGames > 0)
      sleeper.push([
        `Last ${recentTeamGames} team ${recentTeamGames === 1 ? "game" : "games"}`,
        projection.recentPpr,
      ]);
    if (projection.week) sleeper.push([`Week ${projection.week} projection`, projection.weekPpr]);
    sleeper.push([`${season} full-season projection`, projection.seasonPpr]);
  }
  return { forecast, sleeper };
}

function ValueBreakdown({ row, view }: { row: PlayerCard; view: RankView }) {
  const model = row.model;
  if (row.value <= 0 || model?.priceBasis !== "football" || !Number.isFinite(model.footballScore))
    return null;
  const rate = view.priceModel?.ratingReference?.pprPerPoint;
  return (
    <details data-player-section="value">
      <summary>Value breakdown</summary>
      <p>
        The model estimates points above a replacement starter through the next two seasons.
        {Number.isFinite(rate) &&
          ` One value point represents ${formatNumber(rate)} discounted fantasy points above replacement, up to a value of 100.`}{" "}
        <a href="/methodology">
          Data sources and methodology
        </a>
      </p>
      <Facts
        title="Points toward value"
        rows={[
          ["Rest-of-season production", model.factors?.lineup],
          ["Future production", model.factors?.future],
          ["Draft capital", model.factors?.draft],
        ]}
      />
      <Facts rows={[["Discounted fantasy points above replacement", model.footballSurplus]]} />
    </details>
  );
}

function StatsAndProjections({ row, view }: { row: PlayerCard; view: RankView }) {
  const model = row.model || {};
  const years = model.experience ?? row.raw?.years_exp;
  const season = Number(model.projection?.season);
  const draftYear =
    row.draft?.year ||
    (season && years != null && Number.isFinite(Number(years)) ? season - Number(years) : "");
  const pick = row.draft?.pick || model.draftPick;
  const draftLine =
    pick && pick > 0
      ? `${draftYear ? draftYear + " NFL draft" : "NFL draft"} · ${row.draft?.round ? `Round ${row.draft.round}, ` : ""}pick ${pick} overall`
      : "";
  const career =
    years == null
      ? ""
      : Number(years) === 0
        ? "Rookie"
        : `${years} ${Number(years) === 1 ? "year" : "years"} of experience`;
  const production = row.production?.lastLine || row.note;
  const { forecast, sleeper } = projectionFacts(
    model.projection || {},
    view.priceModel?.seasonReplacement?.[row.position]
  );
  if (
    !production &&
    !career &&
    !draftLine &&
    ![...forecast, ...sleeper].some(([, value]) => Number.isFinite(value))
  )
    return null;
  return (
    <details data-player-section="production">
      <summary>Stats &amp; projections</summary>
      {production && <p>{production}</p>}
      <Facts title="Model forecast · fantasy points" rows={forecast} />
      <Facts title="Sleeper · fantasy points" rows={sleeper} />
      {(career || draftLine) && <p>{[career, draftLine].filter(Boolean).join(" · ")}</p>}
    </details>
  );
}

function pickComparison(row: PlayerCard) {
  const pick = row.pickEqual;
  if (row.value <= 0 || !pick || pick.value <= 0) return "";
  const gap = Math.round((row.value - pick.value) * 100) / 100;
  const relation =
    gap === 0
      ? "Level with"
      : `${formatNumber(Math.abs(gap))} value ${Math.abs(gap) === 1 ? "point" : "points"} ${gap > 0 ? "above" : "below"}`;
  return `${relation} the ${pick.phrase} (${formatNumber(pick.value)}).`;
}

export function openRankLink(event: MouseEvent<HTMLAnchorElement>, row: RankRow, actions: RankingActions) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
  event.preventDefault();
  actions.openPlayer(row.assetId, event.currentTarget);
}

export function PlayerProfile({
  row,
  view,
  actions,
}: {
  row: PlayerCard;
  view: RankView;
  actions: RankingActions;
}) {
  const [comparing, setComparing] = useState(false);
  const injury = String(row.injuryStatus ?? row.raw?.injury_status ?? "").trim();
  const bio = [
    row.position,
    row.team || "FA",
    row.age && row.age > 0 ? `Age ${Number(row.age).toFixed(1)}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const priced = row.value > 0;
  const comparison = pickComparison(row);
  const analysis = playerAnalysis(
    row,
    view.comparisonPlayers || [],
    view.priceModel?.seasonReplacement?.[row.position],
    view.updated?.iso,
  );
  const peer = analysis?.peer;
  const firsts =
    priced && row.pickRef?.spread?.map((slot) => `${slot.label} ${formatNumber(slot.value)}`).join(" · ");
  const comparables = row.neighbors.filter((n) => n.kind === "player" && n.value > 0);
  const owner = row.owner?.mine
    ? "On your team"
    : row.owner?.name
      ? `Owned by ${row.owner.name}`
      : view.leagueOpen
        ? "Unrostered in your league"
        : "";
  return (
    <article className="player-detail" data-profile-id={row.assetId} aria-labelledby="player-detail-name">
      <div className="player-detail-top">
        <button type="button" className="ghost-btn player-return" onClick={actions.returnToRankings}>
          <span aria-hidden="true">←</span> Rankings
        </button>
      </div>
      <header className="player-detail-header">
        <PlayerFace playerId={row.playerId} name={row.name} size="md" />
        <div>
          <h1 id="player-detail-name">{row.name}</h1>
          <p>{bio}</p>
          {injury && (
            <p>
              Sleeper status · {injury} ·{" "}
              {row.injuryStatusDate
                ? `as of ${row.injuryStatusDate}`
                : "date unavailable"}
            </p>
          )}
          {owner && <p className="player-detail-owner">{owner}</p>}
        </div>
      </header>
      <section className="player-detail-value" aria-label="Dynasty player value">
        <span className="player-value-caption">Dynasty value</span>
        <strong>
          {priced ? (
            <>
              {formatNumber(row.value)}
              <small> / 100</small>
            </>
          ) : (
            "Unavailable"
          )}
        </strong>
        {priced && (
          <span>
            {[row.overallRank ? `#${row.overallRank} overall` : "", row.boardRank]
              .filter(Boolean)
              .join(" · ")}
          </span>
        )}
        {priced && <ValueTrend trend={playerValueTrend(view.history, row.assetId, "sf")} spark showWindow />}
        <p><ValueWindow season={row.model?.projection?.season} /></p>
        {comparison && <p className="player-pick-ref">{comparison}</p>}
        {firsts && (
          <p className="player-pick-spread">
            {row.pickRef?.season} first-round picks · {firsts}
          </p>
        )}
        <div className="player-price-meta">
          <span>12-team Superflex · 1 point per catch</span>
          <ValuesFreshness status={view.updated} />
        </div>
      </section>
      <div className="player-detail-actions">
        {priced && (
          <>
            <button
              type="button"
              className="player-trade-action"
              aria-haspopup="dialog"
              onClick={() => actions.openTradeDialog(row.assetId)}
            >
              Add to trade
            </button>
            <button
              type="button"
              className="ghost-btn player-share"
              onClick={(event) => actions.sharePlayer(event.currentTarget)}
              data-name={row.name}
              data-value={formatNumber(row.value)}
            >
              Share player
            </button>
          </>
        )}
        <button
          type="button"
          className="ghost-btn"
          aria-expanded={comparing}
          aria-controls="player-comparison"
          onClick={() => setComparing((open) => !open)}
        >
          Compare players
        </button>
        <a className="rank-tape-link" href={tapeHref(row.assetId)}>View real trades →</a>
        <p className="player-share-status" role="status" aria-live="polite" />
      </div>
      <PlayerComparisonPanel open={comparing} row={row} view={view} actions={actions} />
      {analysis && (
        <section className="player-analysis">
          <h2>Where the value comes from</h2>
          <p>{analysis.outlook}</p>
          {peer && (
            <p>
              The closest {row.position} by value is{" "}
              <a
                href={pathForPlace({ playerId: peer.playerId, playerName: peer.name, leagueId: view.leagueId })}
                onClick={(event) => openRankLink(event, peer, actions)}
              >
                {peer.name}
              </a>{" "}
              ({formatNumber(peer.value)}). {analysis.comparison}
            </p>
          )}
          <p className="analysis-source">
            {analysis.date && <><time dateTime={analysis.date}>{analysis.date}</time> UTC · </>}
            <a href="/methodology">How we value players</a>
          </p>
        </section>
      )}
      <div className="player-evidence">
        <ValueBreakdown row={row} view={view} />
        <StatsAndProjections row={row} view={view} />
      </div>
      {priced && comparables.length > 0 && (
        <section>
          <h2>Similar values</h2>
          <div className="player-comparables">
            {comparables.map((n) => (
              <a
                key={n.assetId}
                href={pathForPlace({ playerId: n.playerId, playerName: n.name, leagueId: view.leagueId })}
                className="ghost-btn"
                data-action="rank-open"
                data-asset-id={n.assetId}
                onClick={(event) => openRankLink(event, n, actions)}
              >
                <PlayerFace playerId={n.playerId} name={n.name} />
                <span>
                  {n.name}
                  <small>
                    {n.boardRank || n.position} · {formatNumber(n.value)}
                  </small>
                </span>
              </a>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
