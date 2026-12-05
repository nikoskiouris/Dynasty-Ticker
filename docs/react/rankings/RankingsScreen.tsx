import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { formatNumber } from "../../modules/html.js";
import { pathForPlace } from "../../modules/history-route.js";
import { RANK_PAGE_SIZE, RANK_POSITIONS, rankCountMessage } from "../../modules/ranks.js";
import { PlayerFace } from "../PlayerFace";
import { renderInto } from "../render";
import { PlayerProfile, openRankLink } from "./PlayerProfile";
import styles from "./Rankings.module.css";
import type { RankView, RankRow, RankingActions } from "./types";

interface ScreenProps {
  view: RankView;
  actions: RankingActions;
}

const sortOptions = [
  ["rank", "Value"],
  ["age-asc", "Age · youngest first"],
  ["age-desc", "Age · oldest first"],
  ["team", "Team · A to Z"],
];

function RankToolbar({ view, actions }: ScreenProps) {
  const picks = view.position === "PICK";
  const input = useRef<HTMLInputElement>(null);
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
    if (input.current && input.current.value !== view.query) input.current.value = view.query;
  }, [view.query]);
  return (
    <div className="ranks-toolbar" data-ranks-toolbar="">
      <div className="rank-tools">
        <div className="rank-asset-tabs" role="group" aria-label="Asset type">
          <button type="button" onClick={() => actions.position()} aria-pressed={!picks}>
            Players
          </button>
          <button type="button" onClick={() => actions.position("PICK")} aria-pressed={picks}>
            Draft picks
          </button>
        </div>
        <label className="rank-search-label">
          <span aria-hidden="true" className={styles.searchIcon} />
          <input
            ref={input}
            className="ranks-search"
            type="search"
            aria-label="Search players, picks or an NFL team"
            defaultValue={initialQuery.current}
            placeholder="Search players or picks"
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
      <details className="rank-options">
        <summary>{picks ? "Value scale" : "Filters & sort"}</summary>
        <div className={styles.options}>
          <div className="ranks-filters" role="group" aria-label="Player position" hidden={picks}>
            {RANK_POSITIONS.filter((pos) => pos !== "PICK").map((pos) => (
              <button
                key={pos}
                type="button"
                className={`ranks-chip${view.position === pos ? " active" : ""}`}
                onClick={() => actions.position(pos)}
                aria-pressed={view.position === pos}
              >
                {pos === "ALL" ? "All positions" : pos}
              </button>
            ))}
          </div>
          <label className="rank-sort-label" hidden={picks}>
            Sort by{" "}
            <select value={view.sort} onChange={(event) => actions.sort(event.currentTarget.value)}>
              {sortOptions.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <p className="ranks-note muted">{view.note}</p>
        </div>
      </details>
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

function AssetRow({ row, leagueId, actions }: { row: RankRow; leagueId: string; actions: RankingActions }) {
  const pick = row.kind === "pick";
  const owner = row.owner?.mine ? "On your team" : row.owner?.name;
  const more = [row.boardRank, !pick && Number.isFinite(row.age) ? `Age ${Number(row.age).toFixed(1)}` : ""]
    .filter(Boolean)
    .join(" · ");
  const name = (
    <span>
      {row.name}
      {pick && (
        <>
          {" "}
          <small className="rank-add-hint" aria-hidden="true">
            View pick
          </small>
        </>
      )}
      {owner && <small className="rank-owner">{owner}</small>}
      {more && <small className="rank-more-info">{more}</small>}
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
            href={pathForPlace({ playerId: row.playerId, playerName: row.name, leagueId })}
            data-action="rank-open"
            onClick={(event) => openRankLink(event, row, actions)}
          >
            <PlayerFace playerId={row.playerId} name={row.name} />
            {name}
          </a>
        )}
      </th>
      <td>{pick ? row.round : row.position || "—"}</td>
      <td>{pick ? row.season : row.team || "FA"}</td>
      <td className="rank-table-value">
        {row.value > 0 ? formatNumber(row.value) : <span aria-label="Value unavailable">—</span>}
      </td>
    </tr>
  );
}

function RankTable({ view, actions }: ScreenProps) {
  if (!view.rows.length)
    return (
      <p className="ranks-empty" role="status">
        {view.emptyLabel || "Nothing in this filter."}
      </p>
    );
  const picks = view.position === "PICK";
  const noun = view.query.trim() ? "result" : picks ? "draft pick" : "player";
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
            {["rank", "name", "position", "team", "value"].map((col) => (
              <col key={col} className={`col-${col}`} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Rank</th>
              <th scope="col">{picks ? "Draft pick" : "Player"}</th>
              <th scope="col">{picks ? "Rd." : "Pos."}</th>
              {picks ? (
                <th scope="col">Year</th>
              ) : (
                <SortHeader by="team" sort={view.sort} actions={actions} />
              )}
              <SortHeader by="rank" sort={view.sort} actions={actions} />
            </tr>
          </thead>
          <tbody>
            {view.rows.map((row) => (
              <AssetRow key={row.assetId} row={row} leagueId={view.leagueId} actions={actions} />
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
      <RankToolbar view={view} actions={actions} />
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
          onClick={(event) => view.add(side, event.detail === 0)}
        >
          {team} receives<small>{names.join(" + ") || "Empty side"}</small>
        </button>
      ))}
    </div>
  );
}

export function renderRankAssetDialog(host: Element, row: RankRow, view: DialogView) {
  renderInto(host, <AssetDialogContent row={row} view={view} />);
}
