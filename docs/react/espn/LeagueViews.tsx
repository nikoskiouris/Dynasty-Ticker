import { useEffect, useState, type ReactNode } from "react";
import { countLabel, formatNumber } from "../../modules/html.js";
import { AlmanacMasthead } from "../almanac/Edition";
import {
  errorMessage,
  fetchLeague,
  type Board,
  type League,
  type MatchSide,
  type MatchesByWeek,
  type Team,
} from "./model";
import css from "./League.module.css";

const sections = ["Roster", "Matchups", "Standings"] as const;
function number(value: number | null) {
  return Number.isFinite(value) ? formatNumber(value) : "—";
}

function Table({ label, headings, children }: { label: string; headings: string[]; children: ReactNode }) {
  return (
    <table className={css.table} aria-label={label}>
      <thead>
        <tr>
          {headings.map((text) => (
            <th key={text} scope="col">
              {text}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

function Roster({ team, board, imported }: { team: Team; board: Board; imported: boolean }) {
  if (!team.roster.length) return <p>ESPN lists no players on this roster.</p>;
  const rows = team.roster.map((player) => ({ player, price: board.lookup?.(player.id) }));
  rows.sort(
    (a, b) => (b.price?.value ?? -1) - (a.price?.value ?? -1) || a.player.name.localeCompare(b.player.name)
  );
  const priced = rows.filter((row) => row.price != null);
  let note: ReactNode = "Loading dynasty values…";
  if (board.failed) note = "Dynasty values are unavailable. ESPN roster data is still available.";
  if (board.lookup) {
    const total = rows.reduce((sum, row) => sum + (row.price?.value ?? 0), 0);
    note = priced.length ? (
      <>
        <strong>{formatNumber(total)}</strong> in player value · {priced.length} of {rows.length} priced
      </>
    ) : (
      "No priced players on this roster."
    );
  }
  return (
    <>
      <p className={css.summary} role="status">
        {note}
      </p>
      <p className={css.source}>
        Current Dynasty Ticker values for 12-team Superflex · 1 point per catch{board.asOf && ` · ${board.asOf}`}.
      </p>
      <Table label="Roster and dynasty values" headings={["Player", "Position", "Slot", "Value"]}>
        {rows.map(({ player, price }) => (
          <tr key={player.id}>
            <th scope="row">
              {price ? (
                <a
                  href={`/player/${encodeURIComponent(price.playerId)}`}
                  target={imported ? "_blank" : undefined}
                  rel={imported ? "noopener noreferrer" : undefined}
                >
                  {player.name}
                  {imported && <span className="sr-only"> (opens in a new tab)</span>}
                </a>
              ) : (
                player.name
              )}
            </th>
            <td>{player.position || "—"}</td>
            <td>{player.slot || "—"}</td>
            <td>{price ? number(price.value) : <span aria-label="No value available">—</span>}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}

function Standings({ teams }: { teams: Team[] }) {
  if (!teams.length) return <p>No standings are available for this league.</p>;
  const ordered = [...teams].sort(
    (a, b) =>
      (a.rank ?? Infinity) - (b.rank ?? Infinity) ||
      b.wins - a.wins ||
      (b.pointsFor ?? 0) - (a.pointsFor ?? 0) ||
      a.name.localeCompare(b.name)
  );
  return (
    <Table label="ESPN standings" headings={["Rank", "Team", "Record", "Points for"]}>
      {ordered.map((team) => (
        <tr key={team.id}>
          <td>{number(team.rank)}</td>
          <th scope="row">{team.name}</th>
          <td>
            {number(team.wins)}–{number(team.losses)}
            {team.ties ? `–${number(team.ties)}` : ""}
          </td>
          <td>{number(team.pointsFor)}</td>
        </tr>
      ))}
    </Table>
  );
}

function Matchups({
  league,
  week,
  matchesByWeek,
  imported,
  onLoad,
}: {
  league: League;
  week: number;
  matchesByWeek: MatchesByWeek;
  imported: boolean;
  onLoad: (next: MatchesByWeek) => void;
}) {
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const matches = matchesByWeek.get(week);
  useEffect(() => {
    if (matches || imported) return;
    const request = new AbortController();
    setError("");
    fetchLeague(league.leagueId, String(league.season), request.signal, week)
      .then((data) => {
        if (!request.signal.aborted) onLoad(new Map(matchesByWeek).set(week, data.matchups));
      })
      .catch((err) => {
        if (!request.signal.aborted) setError(errorMessage(err));
      });
    return () => request.abort();
  }, [league, week, matches, matchesByWeek, imported, attempt, onLoad]);
  if (error)
    return (
      <>
        <p role="alert">{error}</p>
        <button type="button" data-espn-retry-week onClick={() => setAttempt((a) => a + 1)}>
          Try again
        </button>
      </>
    );
  if (!matches)
    return imported ? (
      <p>This week is missing from the imported file.</p>
    ) : (
      <p role="status">Loading matchups…</p>
    );
  if (!matches.length) return <p>ESPN lists no matchups for Week {week}.</p>;
  const names = new Map(league.teams.map((team) => [team.id, team.name]));
  const side = (team: MatchSide | null) => (
    <div>
      <span>{team ? names.get(team.teamId) || "Team pending" : "No opponent listed"}</span>
      <b>{number(team?.score ?? null)}</b>
    </div>
  );
  return (
    <ul className={css.matchups} aria-label={`Week ${week} matchups`}>
      {matches.map((match) => (
        <li key={match.id}>
          {side(match.home)}
          {side(match.away)}
        </li>
      ))}
    </ul>
  );
}

export function LeagueViews({
  league,
  importedWeeks,
  teamId,
  teamName,
  board,
  back,
}: {
  league: League;
  importedWeeks?: MatchesByWeek;
  teamId: string;
  teamName: string;
  board: Board;
  back: ReactNode;
}) {
  const [section, setSection] = useState<(typeof sections)[number]>("Roster");
  const ordered = [...league.teams].sort((a, b) => a.name.localeCompare(b.name));
  const [selectedTeam, setTeam] = useState(() => {
    const name = teamName.trim().toLowerCase();
    const requested =
      league.teams.find((team) => String(team.id) === teamId) ??
      league.teams.find((team) => team.name.trim().toLowerCase() === name);
    return requested?.id ?? (teamId || name ? undefined : ordered[0]?.id);
  });
  const [week, setWeek] = useState(league.week);
  const [matchesByWeek, setMatchesByWeek] = useState<MatchesByWeek>(() =>
    new Map(importedWeeks).set(league.week, league.matchups)
  );
  const team = league.teams.find((team) => team.id === selectedTeam);
  const imported = !!importedWeeks;
  const missingTeam = selectedTeam === undefined && !!(teamId || teamName.trim());
  return (
    <div className={`almanac-hub ${css.league}`}>
      {back}
      <AlmanacMasthead
        leagueName={league.name}
        section="ESPN Fantasy Football"
        edition={league.season}
        subtitle={[countLabel(league.teams.length, "team"), imported ? "Imported snapshot" : ""]
          .filter(Boolean)
          .join(" · ")}
      />
      <div className={css.sections} role="group" aria-label="League views">
        {sections.map((name) => (
          <button
            key={name}
            type="button"
            data-espn-section={name}
            aria-pressed={section === name}
            onClick={() => setSection(name)}
          >
            {name}
          </button>
        ))}
      </div>
      <section data-espn-panel aria-label={section}>
        {section === "Roster" && (
          <>
            {(ordered.length > 0 || missingTeam) && (
              <label className={css.select}>
                Team roster
                <select
                  data-espn-team
                  value={selectedTeam ?? ""}
                  onChange={(e) => setTeam(Number(e.target.value))}
                >
                  {missingTeam && <option value="">Select team</option>}
                  {ordered.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div data-espn-roster>
              {team ? (
                <Roster team={team} board={board} imported={imported} />
              ) : (
                <p>
                  {missingTeam
                    ? "ESPN didn’t list the requested team. Select a team to see its roster."
                    : "No teams are available."}
                </p>
              )}
            </div>
          </>
        )}
        {section === "Matchups" && (
          <>
            {league.weeks.length > 0 && (
              <label className={css.select}>
                Matchup week
                <select data-espn-week value={week} onChange={(e) => setWeek(Number(e.target.value))}>
                  {league.weeks.map((n) => (
                    <option key={n} value={n}>
                      Week {n}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div data-espn-scoreboard>
              <Matchups
                key={week}
                league={league}
                week={week}
                matchesByWeek={matchesByWeek}
                imported={imported}
                onLoad={setMatchesByWeek}
              />
            </div>
          </>
        )}
        {section === "Standings" && <Standings teams={league.teams} />}
      </section>
    </div>
  );
}
