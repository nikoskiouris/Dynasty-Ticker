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
        <p role="status">{error || progress || "Reading season records from Sleeper…"}</p>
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
  const chapters: Shelf[] = [
    [
      "Seasons & matchups",
      [
        ["champions", "Champions wall", <Champions archive={archive} />],
        ["rivalries", "Settle a score", <Rivalries archive={archive} />],
        ["records", "Record book", <Records archive={archive} />],
        ["standings", "All-time standings", standings.length > 0 && <AllTime rows={standings} />],
        ["trends", "League trends", trends.length > 0 && <Trends rows={trends} />],
      ],
    ],
    [
      "Managers",
      [
        [
          "trophies",
          "Manager trophy cases",
          profiles.length > 0 && (
            <TrophyCases profiles={profiles} players={props.players} valueNames={props.valueNames} />
          ),
        ],
        ["managers", "Manager awards", <ManagerAwards {...props} />],
      ],
    ],
    [
      "Roster moves",
      [
        ["traded", "Most traded players", <MostTraded {...props} />],
        ["traders", "Trade awards", <TradeAwards {...props} />],
        ["draft", "Draft awards", <DraftAwards {...props} />],
        ["operations", "Lineup and waiver awards", <OperationsAwards {...props} />],
      ],
    ],
  ];
  const issues = archive.issues || [];
  const missing = issues.some((issue) => !issue.stale && !["cache", "historyLimit"].includes(issue.resource));
  return (
    <div className="league-history-page" data-archive-league={archive.leagueId}>
      <nav className="almanac-navigation" aria-label="League archive">
        <LeagueBack leagueId={archive.leagueId} />
        <label className="history-jump">
          <span className="sr-only">Jump to chapter</span>
          <select id="history-jump" defaultValue="">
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
      <AlmanacEdition archive={archive} savedNote={savedNote} caveat={caveat} />
      {issues.length > 0 && (
        <details className="almanac-coverage">
          <summary>{missing ? "Some Sleeper records are unavailable" : "Archive coverage"}</summary>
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
