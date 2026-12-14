import { useMemo, type ReactNode } from "react";
import { renderInto } from "../render";
import { allTimeStandings, leagueTrends } from "../../modules/league-records.js";
import { managerTrophyCases } from "../../modules/league-trophies.js";
import { AlmanacEdition } from "./Edition";
import { AllTime, Champions, Records, Trends } from "./RecordTables";
import { Rivalries } from "./Rivalries";
import { DraftAwards, ManagerAwards, MostTraded, OperationsAwards, TradeAwards, TrophyCases } from "./Awards";
import type { Archive, ArchiveMarket } from "./types";

type Props = ArchiveMarket & { archive: Archive; showLineup: boolean; savedNote: string; caveat: string };
type Loading = {
  leagueId: string;
  leagueName?: string;
  progress?: string;
  error?: string;
  champion?: { season: string; name: string };
};
type Chapter = [id: string, title: string, body: ReactNode];
type Shelf = [group: string, chapters: Chapter[]];

function LeagueBack({ leagueId }: { leagueId: string }) {
  return (
    <a className="league-back almanac-back" href={`/l/${encodeURIComponent(leagueId)}`}>
      <span aria-hidden="true">←</span> League home
    </a>
  );
}

function LoadingArchive({ leagueId, leagueName, progress, error, champion }: Loading) {
  return (
    <div className="league-history-page">
      <LeagueBack leagueId={leagueId} />
      <section className="almanac-loading" aria-label="Archive status">
        <h2>{leagueName || "League archive"}</h2>
        {champion && (
          <p className="almanac-loading-champ">
            <span>{champion.season} champion</span> {champion.name}
          </p>
        )}
        <p role={error ? "alert" : "status"}>{error || progress || "Reading season records from Sleeper…"}</p>
        {!error && <div className="archive-placeholder" aria-hidden="true"><div /><div /><div /></div>}
        {error && (
          <button type="button" data-action="retry-almanac">
            Try again
          </button>
        )}
      </section>
    </div>
  );
}

function LeagueHistory(props: Props) {
  const { archive, savedNote, caveat } = props;
  const standings = useMemo(() => allTimeStandings(archive), [archive]);
  const trends = useMemo(() => leagueTrends(archive), [archive]);
  const profiles = useMemo(() => managerTrophyCases(archive), [archive]);
  const issues = archive.issues || [];
  const unavailable = new Set(issues.filter(issue => !issue.stale).map(issue => issue.resource.split("/")[0]));
  const brackets = !unavailable.has("winnersBracket") && !unavailable.has("losersBracket");
  const games = !unavailable.has("nflState") && !unavailable.has("matchups");
  const moves = !unavailable.has("nflState") && !unavailable.has("transactions");
  const priced = Object.keys(props.values).length > 0;
  const peakData = Boolean(props.peaks?.since && Object.keys(props.peaks.peaks || {}).length);
  const drafts = priced && !unavailable.has("draft") && !unavailable.has("drafts");
  const shelves: Shelf[] = [
    [
      "Seasons & matchups",
      [
        ["champions", "Champions wall", brackets && <Champions archive={archive} />],
        ["rivalries", "Settle a score", games && brackets && <Rivalries archive={archive} />],
        ["records", "Record book", games && brackets && <Records archive={archive} />],
        ["standings", "All-time standings", games && brackets && standings.length > 0 && <AllTime rows={standings} />],
        ["trends", "League trends", games && moves && trends.length > 0 && <Trends rows={trends} />],
      ],
    ],
    [
      "Managers",
      [
        [
          "trophies",
          "Manager trophy cases",
          moves && games && brackets && profiles.length > 0 && (
            <TrophyCases profiles={profiles} players={props.players} valueNames={props.valueNames} />
          ),
        ],
        ["managers", "Manager awards", moves && games && brackets && drafts && <ManagerAwards {...props} />],
      ],
    ],
    [
      "Roster moves",
      [
        ["traded", "Most traded players", moves && priced && peakData && <MostTraded {...props} />],
        ["traders", "Trade awards", moves && drafts && <TradeAwards {...props} />],
        ["draft", "Draft awards", drafts && <DraftAwards {...props} />],
        ["operations", "Lineup and waiver awards", games && moves && priced && <OperationsAwards {...props} />],
      ],
    ],
  ];
  const chapters = shelves.filter(([, rows]) => rows.some(([, , body]) => body));
  const available = new Set(chapters.flatMap(([, rows]) => rows.filter(([, , body]) => body).map(([id]) => id)));
  const missing = issues.some((issue) => !issue.stale && !["cache", "historyLimit"].includes(issue.resource));
  return (
    <div className="league-history-page" data-archive-league={archive.leagueId}>
      <nav className="almanac-navigation" aria-label="League archive">
        <LeagueBack leagueId={archive.leagueId} />
        <label className="history-jump">
          <span className="sr-only">Jump to chapter</span>
          <select id="history-jump" defaultValue="" disabled={!chapters.length}>
            <option value="">Jump to chapter</option>
            {chapters.map(([group, rows]) => (
              <optgroup label={group} key={group}>
                {rows.map(
                  ([id, title, body]) =>
                    body && (
                      <option key={id} value={`archive-${id}`}>
                        {title}
                      </option>
                    )
                )}
              </optgroup>
            ))}
          </select>
        </label>
      </nav>
      <AlmanacEdition archive={archive} savedNote={savedNote} caveat={caveat} available={available} />
      {issues.length > 0 && (
        <details className="almanac-coverage">
          <summary>{missing ? "Some Sleeper records are unavailable" : "Archive coverage"}</summary>
          {missing && <p>Chapters that need missing records are hidden. <button type="button" data-action="retry-almanac">Try again</button></p>}
          <ul>
            {issues.map((issue, i) => (
              <li key={i}>{issue.message || "A Sleeper request failed"}</li>
            ))}
          </ul>
        </details>
      )}
      <section className="almanac-library" aria-labelledby="almanac-library-title">
        <div className="almanac-library-header">
          <h2 id="almanac-library-title">Inside the archive</h2>
          {!priced && <p role="status">Price-based chapters need player values.</p>}
          {moves && priced && !peakData && (
            <p role="status">{props.peaks ? "Historical values are unavailable for the most traded players. Reload to try again." : "Reading historical values…"}</p>
          )}
        </div>
        {chapters.map(([group, rows]) => (
          <section className="almanac-shelf" key={group}>
            <h3>{group}</h3>
            <div className="almanac-shelf-chapters">
              {rows.map(
                ([id, title, body]) =>
                  body && (
                    <details key={id} className="history-section almanac-chapter" id={`archive-${id}`}>
                      <summary>{title}</summary>
                      <div className="almanac-chapter-body">{body}</div>
                    </details>
                  )
              )}
            </div>
          </section>
        ))}
      </section>
    </div>
  );
}

export function mountLeagueHistory(host: Element, props: Props) {
  renderInto(host, <LeagueHistory key={props.archive.leagueId} {...props} />);
}
export function mountArchiveLoading(host: Element, props: Loading) {
  renderInto(host, <LoadingArchive {...props} />);
}
