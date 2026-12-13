import { type ReactNode } from "react";
import { leagueRecordBook, allTimeStandings, championsWall } from "../../modules/league-records.js";
import { formatNumber } from "../../modules/html.js";
import { formatPoints } from "../../modules/standings.js";
import type { Archive } from "./types";

const whole = (value: number) => (Number.isFinite(Number(value)) ? formatNumber(Number(value)) : "—");
const decimal = (value: number) => (Number.isFinite(Number(value)) ? Number(value).toFixed(2) : "—");
const recordLabels = {
  highWeek: "Highest weekly score",
  lowWeek: "Lowest weekly score",
  biggestWin: "Biggest blowout",
  closestWin: "Closest game",
  mostInLoss: "Most points in a loss",
  fewestInWin: "Fewest points in a win",
  highSeasonPF: "Most points in a season",
  bestSeasonRecord: "Best regular-season record",
  worstSeasonRecord: "Worst regular-season record",
  winStreak: "Longest winning streak",
  loseStreak: "Longest losing streak",
};

export function ScrollTable({
  label,
  headings,
  children,
  className = "",
}: {
  label: string;
  headings: ReactNode[];
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className="league-history-scroll" role="region" aria-label={label} tabIndex={0}>
      <table className={`league-history-table ${className}`.trim()}>
        <thead>
          <tr>
            {headings.map((title, index) => (
              <th key={index} scope="col">
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Champions({ archive }: { archive: Archive }) {
  const seasons = championsWall(archive);
  return (
    <section className="workspace-panel">
      <h2>Champions wall</h2>
      <ol className="league-history-season-list">
        {seasons.length ? (
          seasons.map((row: ReturnType<typeof championsWall>[number]) => (
            <li className="league-history-season" key={row.leagueId}>
              <h3>
                {row.season} {!row.completed && <span className="mini-chip">In progress</span>}
              </h3>
              <p className="almanac-champ">
                <span>Champion</span>
                <strong>{row.champion || (row.completed ? "Unconfirmed" : "Title up for grabs")}</strong>
              </p>
              <dl>
                {[
                  ["Runner-up", row.runnerUp],
                  ["Regular-season leader", row.regularLeader],
                  ["Points leader", row.pointsLeader],
                  ["Last place (regular season)", row.completed && row.lastPlace],
                  ["Consolation winner", row.consolationWinner],
                ].map(([label, value]) =>
                  value ? (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ) : null
                )}
              </dl>
            </li>
          ))
        ) : (
          <li>No seasons found.</li>
        )}
      </ol>
    </section>
  );
}

export function AllTime({ rows }: { rows: ReturnType<typeof allTimeStandings> }) {
  return (
    <section className="workspace-panel">
      <h2>All-time standings</h2>
      <p className="muted small">Luck is actual wins minus expected wins.</p>
      <p className="history-scroll-hint muted small">Swipe across to see more columns.</p>
      <ScrollTable
        label="All-time standings table"
        headings={[
          "Manager",
          "Seasons",
          "W-L-T",
          "Win %",
          "PF",
          "PA",
          "Playoffs",
          "Titles",
          "Finals",
          "Avg finish",
          "Luck",
        ]}
      >
        {rows.map((row) => (
          <tr key={row.key}>
            <th scope="row">{row.name}</th>
            <td>{whole(row.seasons)}</td>
            <td>
              {whole(row.wins)}–{whole(row.losses)}–{whole(row.ties)}
            </td>
            <td>{row.winPct == null ? "—" : `${decimal(row.winPct)}%`}</td>
            <td>{formatPoints(row.pf)}</td>
            <td>{formatPoints(row.pa)}</td>
            <td>{whole(row.playoffAppearances)}</td>
            <td>{whole(row.titles)}</td>
            <td>{whole(row.finals)}</td>
            <td>{row.avgFinish == null ? "—" : row.avgFinish.toFixed(1)}</td>
            <td>{row.luck == null ? "—" : `${row.luck > 0 ? "+" : ""}${row.luck.toFixed(1)}`}</td>
          </tr>
        ))}
      </ScrollTable>
    </section>
  );
}

type RecordEntry = {
  season: string;
  week?: number;
  weeks?: string;
  partial?: boolean;
  record?: string;
  value: number;
  team: string;
  opponent?: string;
};
export function Records({ archive }: { archive: Archive }) {
  const book = leagueRecordBook(archive);
  const records = book.records as Record<string, RecordEntry>;
  const entries = Object.entries(recordLabels).filter(([key]) => records[key]);
  return (
    <section className="workspace-panel">
      <h2>Record book</h2>
      {!entries.length ? (
        <p className="muted">No weekly matchup records from Sleeper.</p>
      ) : (
        <>
          <p className="muted small">
            {whole(book.gamesRead)} completed head-to-head {book.gamesRead === 1 ? "matchup" : "matchups"}{" "}
            across {whole(book.seasonsRead)} {book.seasonsRead === 1 ? "season" : "seasons"}. Excludes missing
            weeks.
          </p>
          <dl className="league-history-records">
            {entries.map(([key, label]) => {
              const item = records[key];
              const season = /^20\d\d$/.test(item.season) ? item.season : "";
              const week = Number(item.week);
              const where = [
                season,
                Number.isInteger(week) && week > 0 ? `Week ${week}` : item.weeks,
                item.partial && "so far",
              ]
                .filter(Boolean)
                .join(" · ");
              const value =
                key === "bestSeasonRecord" || key === "worstSeasonRecord"
                  ? `${decimal(item.value)}% (${item.record})`
                  : key === "winStreak" || key === "loseStreak"
                    ? `${whole(item.value)} game${item.value === 1 ? "" : "s"}`
                    : formatPoints(item.value);
              return (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>
                    <strong>{value}</strong>
                    <span>
                      {item.team}
                      {item.opponent && ` vs. ${item.opponent}`}
                    </span>
                    <span className="muted small">{where}</span>
                  </dd>
                </div>
              );
            })}
          </dl>
        </>
      )}
    </section>
  );
}

type Trend = {
  season: string;
  averageScore: number | null;
  parity: number | null;
  pointsSpread: number | null;
  trades: number;
  picksTraded: number;
  waivers: number;
  games: number;
  transactionsLoaded: boolean;
};
export function Trends({ rows }: { rows: Trend[] }) {
  const moves = (row: Trend, key: "trades" | "picksTraded" | "waivers") => {
    if (!row.transactionsLoaded || row[key] == null || !Number.isFinite(Number(row[key]))) return "—";
    const max = Math.max(1, ...rows.map((r) => Number(r[key]) || 0));
    const width = Math.max(2, Math.round((Number(row[key]) / max) * 100));
    return (
      <span className="trend-cell">
        {whole(row[key])}
        <span className="trend-bar" aria-hidden="true">
          <span style={{ width: `${width}%` }} />
        </span>
      </span>
    );
  };
  return (
    <section className="workspace-panel">
      <h2>League trends</h2>
      <p className="muted small">Higher parity means a closer league.</p>
      <ScrollTable
        label="Season statistics table"
        headings={[
          "Season",
          "Avg weekly score",
          "Parity",
          "Points spread",
          "Trades",
          "Picks traded",
          "Waiver & free-agent moves",
          "Games counted",
        ]}
      >
        {rows.map((row) => (
          <tr key={row.season}>
            <th scope="row">{row.season}</th>
            <td>{row.averageScore == null ? "—" : formatPoints(row.averageScore)}</td>
            <td>{row.parity == null ? "—" : whole(row.parity)}</td>
            <td>{row.pointsSpread == null ? "—" : formatPoints(row.pointsSpread)}</td>
            <td>{moves(row, "trades")}</td>
            <td>{moves(row, "picksTraded")}</td>
            <td>{moves(row, "waivers")}</td>
            <td>{whole(row.games)}</td>
          </tr>
        ))}
      </ScrollTable>
    </section>
  );
}
