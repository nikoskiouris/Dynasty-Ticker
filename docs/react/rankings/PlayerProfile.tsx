import { PlayerStudy } from "../shell/AnalysisLinks";
import { tapeHref } from "../tape/links";
import { useState, type MouseEvent } from "react";
import { PlayerComparisonPanel } from "./PlayerComparison";
import { pathForPlace } from "../../modules/history-route.js";
import { countLabel, formatNumber } from "../../modules/html.js";
import { playerAnalysis } from "../../modules/player-analysis.js";
import { playerValueTrend } from "../../modules/value-scale.js";
import { archivedWeek, ScoringRates } from "../ScoringRates";
import { PlayerFace } from "../PlayerFace";
import { ValuesFreshness, ValueTrend } from "../PlayerValue";
import type { PlayerCard, RankRow, RankView, RankingActions } from "./types";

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

function ValueBreakdown({ row, view }: { row: PlayerCard; view: RankView }) {
  const model = row.model;
  if (row.value <= 0 || model?.priceBasis !== "football" || !Number.isFinite(model.footballScore))
    return null;
  const rate = view.priceModel?.ratingReference?.pprPerPoint;
  const draft = model.factors?.draft;
  return (
    <details data-player-section="value">
      <summary>Value breakdown</summary>
      <Facts
        title="Dynasty value points"
        rows={[
          ["Rest of this season", model.factors?.lineup],
          ["Next two seasons · Production", model.factors?.future],
          ["Next two seasons · Draft position", draft || undefined],
        ]}
      />
      {Boolean(draft) && <p>Draft position carries less weight with each appearance.</p>}
      {Number.isFinite(model.footballSurplus) && (
        <p>
          {formatNumber(model.footballSurplus)} discounted PPR points above replacement.
          {rate && Number.isFinite(rate) ? ` Divide by ${rate} to get dynasty value, capped at 100.` : ""}
        </p>
      )}
    </details>
  );
}

function ScoringSources({ row, view }: { row: PlayerCard; view: RankView }) {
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
  const projection = model.projection || {};
  const { teamGames, gamesPlayed } = projection;
  const team = model.team || row.team;
  const totals: Fact[] = [
    ["Sleeper · Scored", projection.actualPpr],
    [`Sleeper · Last ${countLabel(projection.recentTeamGames, "team game")}`, projection.recentPpr],
    ["Dynasty Ticker · Remaining", projection.remainingPpr],
    ["Sleeper · Full-season input", projection.seasonPpr],
  ];
  if (projection.remainingGames && projection.remainingGames > 0) {
    totals.push([`${row.position} replacement · Remaining`, view.priceModel?.seasonReplacement?.[row.position]]);
  }
  const hasTotals = totals.some(([, value]) => Number.isFinite(value));
  if (!production && !career && !draftLine && !hasTotals)
    return null;
  return (
    <details data-player-section="production">
      <summary>Totals &amp; projection sources</summary>
      {hasTotals && <Facts title={`${season} · PPR totals`} rows={totals} />}
      {view.updated?.absolute && <p>Inputs retrieved {view.updated.absolute}.</p>}
      {view.actualSource && <p>Scoring · {view.actualSource}.</p>}
      {archivedWeek(projection, row.playerId, team, view.weekly) &&
        <p>Sleeper’s Week {projection.week} forecast was on file, but this player was outside the board’s lineup options at collection. Check Start/Sit for game status.</p>}
      <p>
        Season averages count appearances across teams. Recent and remaining averages count team games,
        including missed starts and excluding byes.
        {gamesPlayed != null && teamGames != null && gamesPlayed > teamGames &&
          ` He played ${gamesPlayed} games while ${team || "his current team"} played ${teamGames}. A trade can mean missing a bye.`}
      </p>
      {Boolean(projection.remainingGames) && <p>
        Dynasty Ticker uses scoring pace and any available Sleeper weekly projections.
        {Number.isInteger(projection.forwardGames) &&
          ` Sleeper covered ${projection.forwardGames} of ${projection.remainingGames} remaining team games at collection.`}
        {" "}<a href="/methodology#players">How we handle missing weeks and injuries</a>
      </p>}
      {Number.isFinite(projection.seasonPpr) && (
        <p>Sleeper’s full-season input has no issue date and can trail points already scored.</p>
      )}
      {production && <p>{production}</p>}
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
                ? `directory checked ${row.injuryStatusDate} UTC`
                : "directory date unavailable"}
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
        {comparison && <p className="player-pick-ref">{comparison}</p>}
        {firsts && (
          <p className="player-pick-spread">
            {row.pickRef?.season} first-round picks · {firsts}
          </p>
        )}
        <div className="player-price-meta">
          <span>12-team Superflex · Full PPR</span>
          <ValuesFreshness status={view.updated} />
        </div>
      </section>
      {row.model?.projection && <ScoringRates projection={row.model.projection} team={row.model.team || row.team}
        id={row.playerId} weekly={view.weekly} asOf={view.updated?.iso} />}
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
              Share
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
          Compare
        </button>
        <div className="player-tool-links">
          <button type="button" className="link-btn rank-tape-link" onClick={() => actions.addToStartSit(row.playerId)}>
            Add to Start/Sit →
          </button>
          <a className="rank-tape-link" href={tapeHref(row.assetId)}>Real Trades →</a>
        </div>
        <p className="player-share-status" role="status" aria-live="polite" />
      </div>
      <PlayerComparisonPanel open={comparing} row={row} view={view} actions={actions} />
      <div className="player-evidence">
        <ScoringSources row={row} view={view} />
        <ValueBreakdown row={row} view={view} />
      </div>
      {analysis && (
        <section className="player-analysis">
          <h2>Where the value comes from</h2>
          <p>{analysis.outlook}</p>
          {peer && (
            <p>
              Closest {row.position} by value ·{" "}
              <a
                href={pathForPlace({ playerId: peer.playerId, playerName: peer.name, leagueId: view.leagueId })}
                onClick={(event) => openRankLink(event, peer, actions)}
              >
                {peer.name}
              </a>{" "}
              ({formatNumber(peer.value)}). {analysis.comparison}
            </p>
          )}
          <PlayerStudy id={row.playerId} />
          <p className="analysis-source">
            {analysis.date && <><time dateTime={analysis.date}>{analysis.date}</time> UTC · </>}
            <a href="/methodology">How we value players</a>
          </p>
        </section>
      )}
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
