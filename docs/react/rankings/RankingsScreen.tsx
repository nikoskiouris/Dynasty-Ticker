import { tapeHref } from "../tape/links";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { formatNumber } from "../../modules/html.js";
import { pathForPlace } from "../../modules/history-route.js";
import { RANK_PAGE_SIZE, RANK_POSITIONS, rankCountMessage, rankPositionLabel } from "../../modules/ranks.js";
import { playerValueTrend, TREND_WINDOW_DAYS } from "../../modules/value-scale.js";
import { ValuesFreshness, ValueTrend } from "../PlayerValue";
import { PlayerFace } from "../PlayerFace";
import { renderInto } from "../render";
import { PlayerProfile, openRankLink } from "./PlayerProfile";
import { LatestAnalysis } from "../shell/AnalysisLinks";
import { MarketNote } from "./MarketNote";
import styles from "./Rankings.module.css";
import "../../rankings-watchlist.css";
import type { RankView, RankRow, RankingActions } from "./types";

interface ScreenProps {
  view: RankView;
  actions: RankingActions;
}

const sortOptions = [
  ["rank", "Highest value"],
  ["age-asc", "Youngest first"],
  ["age-desc", "Oldest first"],
  ["team", "Team A–Z"],
];

function RankToolbar({ view, actions }: ScreenProps) {
  const picks = view.position === "PICK";
  const watching = view.position === "WATCHLIST";
  const input = useRef<HTMLInputElement>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const initialQuery = useRef(view.query);
  const filterKey = JSON.stringify([view.position, view.query.trim().toLowerCase()]);
  const announcedFilter = useRef(filterKey);
  const [announcement, setAnnouncement] = useState("");
  const count = rankCountMessage(view);
  useEffect(() => {
    if (announcedFilter.current !== filterKey) {
      announcedFilter.current = filterKey;
      setAnnouncement(count);
    }
  }, [filterKey, count]);
  useLayoutEffect(() => {
    const bar = toolbar.current;
    const board = bar?.parentElement;
    if (!bar || !board) return;
    const measure = () => board.style.setProperty("--rank-toolbar-height", `${bar.offsetHeight}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      board.style.removeProperty("--rank-toolbar-height");
    };
  }, []);
  useLayoutEffect(() => {
    if (input.current && input.current.value !== view.query) input.current.value = view.query;
  }, [view.query, picks, watching]);
  return (
    <div ref={toolbar} className="ranks-toolbar" data-ranks-toolbar="">
      <div className="rank-tools">
        <div className="rank-asset-tabs" role="group" aria-label="Rankings view">
          <button type="button" onClick={() => actions.position()} aria-pressed={!picks && !watching}>
            Players
          </button>
          <button type="button" onClick={() => actions.position("PICK")} aria-pressed={picks}>
            Draft picks
          </button>
          <button type="button" data-watchlist-tab="" onClick={() => actions.position("WATCHLIST")} aria-pressed={watching}>
            Watchlist
          </button>
        </div>
        <label className="rank-search-label board-search-field">
          <input
            ref={input}
            id="rankings-search"
            className="ranks-search"
            type="search"
            aria-label="Search players, picks or an NFL team"
            defaultValue={initialQuery.current}
            placeholder={watching ? "Search watchlist" : picks ? "Search picks" : "Search players"}
            data-ranks-query=""
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            onChange={(event) => {
              if (!(event.nativeEvent as InputEvent).isComposing) actions.search(event.currentTarget.value);
            }}
            onCompositionEnd={(event) => actions.search(event.currentTarget.value)}
          />
        </label>
      </div>
      {!picks && (
        <div className={styles.filters}>
          {!watching && <label>
            <span>Position</span>
            <select id="rankings-position" value={view.position} onChange={(event) => actions.position(event.currentTarget.value)}>
              {RANK_POSITIONS.filter(position => position !== "PICK").map(position => (
                <option key={position} value={position}>{rankPositionLabel(position)}</option>
              ))}
            </select>
          </label>}
          <label>
            <span>Sort by</span>
            <select id="rankings-sort" value={view.sort} onChange={(event) => actions.sort(event.currentTarget.value)}>
              {sortOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
      )}
      <p className="sr-only" role="status" data-ranks-count="">
        {announcement}
      </p>
    </div>
  );
}

function SortHeader({ by, sort, actions }: { by: "rank" | "team"; sort: string; actions: RankingActions }) {
  const rank = by === "rank";
  const active = by === sort;
  const label = rank ? "Value / 100" : "Team";
  return (
    <th scope="col" aria-sort={active ? (rank ? "descending" : "ascending") : "none"}>
      <button
        type="button"
        className="rank-sort-btn"
        onClick={() => actions.sort(by)}
        aria-label={`Sort by ${label}, ${rank ? "highest value first" : "A to Z"}`}
      >
        {label}
        <span className="rank-sort-arrow" aria-hidden="true">
          {active && (rank ? " ↓" : " ↑")}
        </span>
      </button>
    </th>
  );
}

function AssetRow({ row, view, actions }: ScreenProps & { row: RankRow }) {
  const starPulse = useRef<Animation | undefined>(undefined);
  const pick = row.kind === "pick";
  const trend = !pick && row.value > 0 ? playerValueTrend(view.history, row.assetId, "sf") : null;
  const watched = view.watchlist.has(row.assetId);
  const owner = row.owner?.mine ? "On your team" : row.owner?.name;
  const more = [row.boardRank || row.position, !pick && Number.isFinite(row.age) ? `Age ${Number(row.age).toFixed(1)}` : ""]
    .filter(Boolean)
    .join(" · ");
  const name = (
    <span>
      <strong className={styles.playerName}>{row.name}</strong>
      {pick && (
        <>
          {" "}
          <small className="rank-add-hint" aria-hidden="true">
            View pick
          </small>
        </>
      )}
      {owner && <small className="rank-owner">{owner}</small>}
      {more && !pick && <small className={styles.playerMeta}>{more}</small>}
    </span>
  );
  const props = {
    className: "link-btn rank-name-link",
    "data-asset-id": row.assetId,
    "data-name": row.name,
    "data-kind": row.kind,
  };
  return (
    <tr>
      <td>{row.overallRank || "—"}</td>
      <th scope="row">
        {pick ? (
          <button
            {...props}
            type="button"
            onClick={() => actions.openTradeDialog(row.assetId, true)}
            aria-label={`View pick, ${row.name}`}
            aria-haspopup="dialog"
          >
            {name}
          </button>
        ) : (
          <a
            {...props}
            href={pathForPlace({ playerId: row.playerId, playerName: row.name, leagueId: view.leagueId })}
            data-action="rank-open"
            onClick={(event) => openRankLink(event, row, actions)}
          >
            <PlayerFace playerId={row.playerId} name={row.name} />
            {name}
          </a>
        )}
      </th>
      <td>{pick ? view.position === "WATCHLIST" ? "Pick" : row.round : row.position || "—"}</td>
      <td>{pick ? row.season : row.team || "FA"}</td>
      <td className="rank-table-value">
        {row.value > 0 ? formatNumber(row.value) : <span aria-label="Value unavailable">—</span>}
        {!pick && (
          <span className={styles.movement}>
            {trend && trend.first > 0 ? (
              <ValueTrend trend={trend} spark />
            ) : (
              <span title="A change needs two comparable player prices">No trend</span>
            )}
          </span>
        )}
      </td>
      <td className="rank-watch-cell">
        <button
          type="button"
          className="rank-watch"
          aria-label={`Watch ${row.name}`}
          aria-pressed={watched}
          title={watched ? `Remove ${row.name} from watchlist` : `Add ${row.name} to watchlist`}
          onClick={(event) => {
            starPulse.current?.cancel();
            actions.toggleWatch(row.assetId, event.detail === 0);
            if (!watched && window.matchMedia("(prefers-reduced-motion: no-preference)").matches) {
              starPulse.current = event.currentTarget.querySelector("svg")?.animate(
                [{ scale: "1" }, { scale: "1.12" }, { scale: "1" }],
                { duration: 160, easing: "ease-out" }
              );
            }
          }}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" focusable="false">
            <path d="m12 2.8 2.8 5.8 6.4.9-4.6 4.5 1.1 6.4-5.7-3-5.7 3 1.1-6.4-4.6-4.5 6.4-.9Z" />
          </svg>
        </button>
      </td>
    </tr>
  );
}

function RankTable({ view, actions }: ScreenProps) {
  const suggestion = view.suggestion;
  if (!view.rows.length)
    return (
      <p className="ranks-empty" role="status">
        {view.emptyLabel || "Nothing in this filter."}
        {suggestion && (
          <>
            {" "}Did you mean{" "}
            <a
              className={styles.suggestion}
              data-action="rank-open"
              data-asset-id={suggestion.assetId}
              href={pathForPlace({ playerId: suggestion.playerId, playerName: suggestion.name, leagueId: view.leagueId })}
              onClick={(event) => openRankLink(event, suggestion, actions)}
            >
              {suggestion.name}
            </a>?
          </>
        )}
      </p>
    );
  const picks = view.position === "PICK";
  const watching = view.position === "WATCHLIST";
  const noun = view.query.trim() || watching ? "result" : picks ? "draft pick" : "player";
  const count =
    view.total === 1
      ? `1 ${noun}`
      : `${view.start + 1}–${view.start + view.rows.length} of ${view.total} ${noun}s`;
  return (
    <>
      <div className="rankings-table-wrap">
        <table className="rankings-table">
          <caption className="sr-only">Dynasty values on a scale of 0 to 100</caption>
          <colgroup>
            {["rank", "name", "position", "team", "value", "watchlist"].map((col) => (
              <col key={col} className={`col-${col}`} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Rank</th>
              <th scope="col">{watching ? "Player / pick" : picks ? "Draft pick" : "Player"}</th>
              <th scope="col">{watching ? "Type" : picks ? "Rd." : "Pos."}</th>
              {watching ? <th scope="col">Team / year</th> : picks ? (
                <th scope="col">Year</th>
              ) : (
                <SortHeader by="team" sort={view.sort} actions={actions} />
              )}
              <SortHeader by="rank" sort={view.sort} actions={actions} />
              <th scope="col"><span className="sr-only">Watchlist</span></th>
            </tr>
          </thead>
          <tbody>
            {view.rows.map((row) => (
              <AssetRow key={row.assetId} row={row} view={view} actions={actions} />
            ))}
          </tbody>
        </table>
      </div>
      <nav className="rank-pager" aria-label="Rankings pages">
        <span role="status">{count}</span>
        <div>
          <button
            type="button"
            onClick={(event) => actions.page(view.start, event.detail === 0)}
            disabled={!view.start}
          >
            Previous
          </button>
          <button
            type="button"
            onClick={(event) => actions.page(view.start + 2 * RANK_PAGE_SIZE, event.detail === 0)}
            disabled={!view.hidden}
          >
            Next <span aria-hidden="true">→</span>
          </button>
        </div>
      </nav>
    </>
  );
}

function PlayerOwnership() {
  return (
    <div data-player-connect-slot="">
      <details className="player-ownership">
        <summary>League ownership</summary>
        <form className="player-connect" data-player-connect="">
          <input
            className="player-connect-user"
            name="username"
            aria-label="Sleeper username"
            placeholder="Sleeper username"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          <button type="submit">Connect my league</button>
        </form>
        <div className="player-league-list league-picker" data-player-league-list="" hidden />
      </details>
    </div>
  );
}

function RankingsScreen({ view, actions }: ScreenProps) {
  const showAnalysis = !view.card && !view.missing && view.position === "ALL" && !view.query.trim();
  if (view.failed)
    return (
      <div className="ranks" data-ranks-root="">
        <p className="muted" role="status">
          Couldn't load player values.{" "}
          <button type="button" className="ghost-btn" data-action="retry-values">
            Try again
          </button>
        </p>
      </div>
    );
  if (view.loading)
    return (
      <div className="ranks" data-ranks-root="" data-ranks-loading="">
        <p className="muted" role="status">
          <span className="football-loader" aria-hidden="true" />
          Loading player values…
        </p>
      </div>
    );
  return (
    <div className="ranks" data-ranks-root="">
      {!view.card && !view.missing && (
        <>
          <h2 className="sr-only" id="rankings-heading">Player rankings</h2>
          {showAnalysis && <LatestAnalysis />}
          <RankToolbar view={view} actions={actions} />
          {showAnalysis && (
            <button
              type="button"
              className={styles.analysisLink}
              onClick={() => {
                const note = document.getElementById("market-note");
                note?.focus({ preventScroll: true });
                note?.scrollIntoView();
              }}
            >
              What moved and why ↓
            </button>
          )}
          <details className="rank-options">
            <summary>How values work</summary>
            <p className="ranks-note muted">{view.note}</p>
            {view.position !== "PICK" && <p className="ranks-note muted">
              Arrows show the change between available player prices in the last {TREND_WINDOW_DAYS} days.
            </p>}
            <ValuesFreshness status={view.updated} />
            <a href="/methodology">Read our valuation methodology</a>
          </details>
        </>
      )}
      <div data-ranks-body="">
        {view.card ? (
          <PlayerProfile key={view.card.assetId} row={view.card} view={view} actions={actions} />
        ) : view.missing ? (
          <article className="player-detail" role="status">
            <button type="button" className="ghost-btn player-return" onClick={actions.returnToRankings}>
              Rankings
            </button>
            <h1>Player unavailable</h1>
            <p>Check the link or search the rankings.</p>
          </article>
        ) : (
          <RankTable view={view} actions={actions} />
        )}
      </div>
      {view.card && !view.leagueOpen && <PlayerOwnership />}
      {showAnalysis && <MarketNote />}
    </div>
  );
}

export function renderRankings(host: Element, props: ScreenProps) {
  renderInto(host, <RankingsScreen {...props} />);
}

type Side = { side: "left" | "right"; team: string; names: string[] };
type DialogView =
  | { kind: "pick"; chooseTeam: () => void }
  | { kind: "selected"; team: string }
  | { kind: "choose"; sides: Side[]; add: (side: Side["side"], keyboard: boolean) => void };

function AssetDialogContent({ row, view }: { row: RankRow; view: DialogView }) {
  if (view.kind === "selected")
    return (
      <>
        {view.team} already receives {row.name} in this draft.
      </>
    );
  if (view.kind === "pick") {
    const spread = row.spread?.map((slot) => `${slot.label} ${formatNumber(slot.value)}`).join(" · ");
    return (
      <>
        <p>
          Dynasty value <strong>{formatNumber(row.value)} / 100</strong>
        </p>
        {spread && <p>{spread}</p>}
        <a className="rank-tape-link" href={tapeHref(row.assetId.replace(/:(early|mid|late)$/, ":any"))}>
          View trades for this round →
        </a>
        <button type="button" onClick={view.chooseTeam}>
          Add to trade
        </button>
      </>
    );
  }
  return (
    <div className="rank-side-choices">
      {view.sides.map(({ side, team, names }) => (
        <button
          key={side}
          type="button"
          className="rank-side-choice"
          data-side={side}
          onClick={(event) => view.add(side, event.detail === 0)}
        >
          {team} receives<small>{names.join(" + ") || "No assets yet"}</small>
        </button>
      ))}
    </div>
  );
}

export function renderRankAssetDialog(host: Element, row: RankRow, view: DialogView) {
  renderInto(host, <AssetDialogContent row={row} view={view} />);
}
