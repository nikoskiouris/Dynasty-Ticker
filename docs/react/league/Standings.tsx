import { LuckTip } from "./LuckTip";
import { countLabel } from "../../modules/html.js";
import { formatOddsPct as percentLabel, formatPoints } from "../../modules/standings.js";
import { TeamPicker, type TeamChoice, LeagueBack } from "./LeaguePicker";
import { ManagerAvatar, type Manager } from "./ManagerAvatar";

interface Standing {
  rosterId: string;
  name: string;
  teamName: string;
  recordLabel: string;
  rank: number;
  seed?: number;
  wins: number;
  losses: number;
  ties: number;
  gamesPlayed: number;
  expectedWins: number;
  headToHeadWins: number;
  pf: number;
  pa: number;
  luck: number;
  allPlayGames: number;
  allPlayRecord: string;
  streak?: { length: number; label: string; type: string };
}
interface Model {
  standings: Standing[];
  teams: Map<string, Standing>;
  divisions: { name: string; teams: Standing[] }[];
  divisionCount: number;
  seedType: number;
  season: string;
  startWeek: number;
  finalThroughWeek: number;
  regularSeasonComplete: boolean;
  seasonComplete: boolean;
  medianGames: boolean;
  playoffTeams: number;
}
interface Odds {
  rosterId: string;
  clinched: boolean;
  eliminated: boolean;
  playoffPct: number;
  titlePct: number;
  byePct: number;
  projectedWins: number;
}
interface Sim {
  byRosterId: Map<string, Odds>;
  iterations: number;
  remainingGameCount: number;
  byeCount: number;
  results: Odds[];
  titleOdds?: { rosterId: string; pct: number }[];
}
interface Props {
  model: Model;
  sim: Sim | null;
  myRosterId: string;
  standingsView: string;
  seasonLoadError: string;
  leagueId: string;
  bracket: { t1?: number; t2?: number; p?: number; w?: number }[];
  snapshot?: { champion?: { rosterId: string }; runnerUp?: { managerName: string } };
  managerForRosterId: (id: string) => Manager;
  leagueStatus: string;
  seasonType: string;
  multiWeek: boolean;
  teams: TeamChoice[];
  showMyTeam: boolean;
}
export function Standings({
  model,
  sim,
  myRosterId,
  standingsView,
  seasonLoadError,
  leagueId,
  bracket,
  snapshot,
  managerForRosterId,
  leagueStatus,
  seasonType,
  multiWeek,
  teams,
  showMyTeam,
}: Props) {
  const teamPicker = <TeamPicker teams={teams} controlId="standings-team-select" />;
  const avatar = (manager: Manager, size: "sm" | "lg") => <ManagerAvatar manager={manager} size={size} />;
  function renderTeamIdentity(
    rosterId: string,
    {
      size = "sm",
      showTeamName = true,
      extra = "",
    }: { size?: "sm" | "lg"; showTeamName?: boolean; extra?: string } = {},
  ) {
    const manager = managerForRosterId(rosterId);
    const isMe = String(rosterId) === myRosterId;
    const teamName = showTeamName ? manager.teamName || "" : "";
    const subtitle = [teamName, extra].filter(Boolean).join(" · ");
    return (
      <span className={`team-identity ${isMe ? "you" : ""}`}>
        {avatar(manager, size)}
        <span className="team-identity-copy">
          <strong>
            <span className="team-name">{manager.displayName}</span>
            {isMe ? <span className="you-chip">You</span> : ""}
          </strong>
          {subtitle ? <span>{subtitle}</span> : ""}
        </span>
      </span>
    );
  }

  function luckClass(luck: number) {
    if (!Number.isFinite(luck) || Math.abs(luck) < 0.5) return "";
    return luck > 0 ? "up" : "down";
  }

  // Luck in plain words (ticket 036), with real numbers.
  function luckLine(team: Standing) {
    const expected = Number(team?.expectedWins) || 0;
    const actual = Number(team?.headToHeadWins) || 0;
    return `Playing every team every week: ${expected.toFixed(1)} wins. Actual: ${actual}. Luck ${formatLuck(actual - expected)}.`;
  }

  function luckExplainer(model: Model) {
    const base =
      "Luck = actual wins minus the wins you'd have if you played every team every week. Above zero, your schedule helped.";
    const mine = myRosterId ? model.teams.get(String(myRosterId)) : null;
    if (!mine?.gamesPlayed) return base;
    const expected = Number(mine.expectedWins) || 0;
    const actual = Number(mine.headToHeadWins) || 0;
    return `If you'd played every team every week, you'd have ${expected.toFixed(1)} wins. You actually have ${actual}. Luck = ${actual} − ${expected.toFixed(1)} = ${formatLuck(actual - expected)}. Above zero means your schedule helped; below zero means it hurt.`;
  }

  function formatLuck(luck: number) {
    if (!Number.isFinite(luck)) return "—";
    return `${luck > 0 ? "+" : ""}${luck.toFixed(1)}`;
  }

  // ---------------------------------------------------------------------------
  function renderMyPlayoffStanding(model: Model, sim: Sim | null) {
    const team = model.teams.get(myRosterId);
    const heading = (
      <h2 id="my-playoff-heading" tabIndex={-1}>
        Am I in?
      </h2>
    );
    if (!team) {
      return (
        <section className="workspace-panel my-playoff-standing">
          {heading}
          {teamPicker}
        </section>
      );
    }

    const played = team.gamesPlayed > 0 || team.wins + team.losses + team.ties > 0;
    const odds = model.regularSeasonComplete ? null : sim?.byRosterId?.get(team.rosterId);
    let status;
    if (model.regularSeasonComplete) {
      // Commissioners can override seeds. Once the season ends, use the published field.

      const field = new Set(
        bracket
          .flatMap((match) => [match.t1, match.t2])
          .filter(Boolean)
          .map(String),
      );
      status = "Awaiting the playoff field";
      if (field.has(team.rosterId)) status = "Made the playoffs";
      else if (field.size === model.playoffTeams) status = "Missed the playoffs";
    } else if (odds?.clinched || odds?.eliminated) {
      status = odds.clinched ? "Playoff spot clinched" : "Eliminated";
    } else if (played) {
      status = team.seed ? "Currently in a playoff spot" : "Outside the playoff spots";
    } else {
      status = "No completed games yet";
    }
    const metrics = [];
    if (played)
      metrics.push(
        <div key={metrics.length}>
          <dt>Overall rank</dt>
          <dd>
            {team.rank} of {model.standings.length}
          </dd>
        </div>,
      );
    if (!model.regularSeasonComplete) {
      if (played)
        metrics.push(
          <div key={metrics.length}>
            <dt>Playoff seed</dt>
            <dd>{team.seed || "Outside field"}</dd>
          </div>,
        );
      metrics.push(
        <div key={metrics.length}>
          <dt>Playoff chance</dt>
          <dd>{odds ? percentLabel(odds.playoffPct) : "Unavailable"}</dd>
        </div>,
      );
    }
    return (
      <section className="workspace-panel my-playoff-standing">
        {heading}
        <p>
          <strong>{team.teamName || team.name}</strong>
          {played ? ` · ${team.recordLabel}` : ""}
        </p>
        <p>{status}</p>
        {metrics.length ? <dl>{metrics}</dl> : ""}
        {odds ? (
          <p className="muted small">Estimated from {sim!.iterations.toLocaleString()} season simulations.</p>
        ) : (
          ""
        )}
      </section>
    );
  }

  function renderStandingsPanel(model: Model, sim: Sim | null) {
    const hasGames = model.standings.some((team) => team.gamesPlayed > 0 || team.wins + team.losses > 0);
    const showDivisions = model.divisions.length > 1;
    const view = showDivisions && standingsView === "division" ? "division" : "overall";
    const divisionSeeds = model.divisionCount > 1 && model.seedType !== 2;
    const rankLabel = view === "division" ? "Division rank" : "Overall rank";
    const rowOpts = {
      rankLabel,
      playoffTeams: model.playoffTeams,
      hasGames: hasGames && !model.regularSeasonComplete,
    };
    const rows =
      view === "division"
        ? model.divisions.map((division) => (
            <div key={division.name} className="standings-division">
              <h4>{division.name}</h4>
              {division.teams.map((team, index) =>
                renderStandingsRow(team, sim, {
                  ...rowOpts,
                  showLine: false,
                  position: index + 1,
                  divisionLeader: index === 0,
                }),
              )}
            </div>
          ))
        : model.standings.map((team, index) =>
            renderStandingsRow(team, sim, {
              ...rowOpts,
              showLine:
                hasGames &&
                !divisionSeeds &&
                !model.regularSeasonComplete &&
                index === model.playoffTeams - 1 &&
                index < model.standings.length - 1,
              position: index + 1,
            }),
          );

    return (
      <section className="workspace-panel standings-panel">
        <div className="panel-heading">
          <div>
            <h2>
              {hasGames && model.finalThroughWeek > 0
                ? model.regularSeasonComplete
                  ? "Final regular season"
                  : `Through Week ${model.finalThroughWeek}`
                : "Season outlook"}
            </h2>
          </div>
          {showDivisions ? (
            <div className="segmented" role="group" aria-label="Standings view">
              <button
                type="button"
                className={view === "overall" ? "active" : ""}
                aria-pressed={view === "overall"}
                data-action="standings-view"
                data-view="overall"
              >
                Overall
              </button>
              <button
                type="button"
                className={view === "division" ? "active" : ""}
                aria-pressed={view === "division"}
                data-action="standings-view"
                data-view="division"
              >
                Divisions
              </button>
            </div>
          ) : (
            ""
          )}
        </div>
        {seasonLoadError ? <p role="status">{seasonLoadError}</p> : ""}
        {divisionSeeds ? (
          <p className="muted small">
            {model.seedType === 1
              ? "Division winners qualify automatically. Qualifiers are seeded by overall rank."
              : "Division winners take the top playoff seeds. Overall rank determines the remaining spots."}
          </p>
        ) : (
          ""
        )}
        <div className="standings-legend muted small">
          <span>
            Luck: real wins minus all-play expected wins. <LuckTip text={luckExplainer(model)} />
          </span>
          {model.medianGames ? <span>Includes weekly median games.</span> : ""}
        </div>
        {!hasGames ? <p className="standings-not-started">Standings begin after Week {model.startWeek || 1}.</p> : ""}
        <div className="standings-table" hidden={!hasGames}>
          <div className="standings-head">
            <span>{rankLabel}</span>
            <span>Team</span>
            <span>Record</span>
            <span className="col-pf">Points</span>
            <span className="col-pa">Pts against</span>
            <span className="col-streak">Streak</span>
            <span className="col-allplay">All-play</span>
            <span className="col-luck">Luck</span>
          </div>
          {rows}
        </div>
      </section>
    );
  }

  function renderStandingsRow(
    team: Standing,
    sim: Sim | null,
    {
      rankLabel,
      showLine,
      position,
      divisionLeader = false,
      playoffTeams = 6,
      hasGames = false,
    }: {
      rankLabel: string;
      showLine: boolean;
      position: number;
      divisionLeader?: boolean;
      playoffTeams?: number;
      hasGames?: boolean;
    },
  ) {
    const odds = sim?.byRosterId?.get(team.rosterId);
    const seed = team.seed;
    const badges = [];
    if (hasGames && seed && seed <= playoffTeams)
      badges.push(
        <span key={badges.length} className="seed-chip">
          Playoff seed {seed}
        </span>,
      );
    if (divisionLeader)
      badges.push(
        <span key={badges.length} className="mini-chip">
          Div lead
        </span>,
      );
    if (odds?.clinched)
      badges.push(
        <span key={badges.length} className="mini-chip green">
          Clinched
        </span>,
      );
    if (odds?.eliminated)
      badges.push(
        <span key={badges.length} className="mini-chip rose">
          Out
        </span>,
      );
    const streakLabel = team.streak?.length ? team.streak.label : "—";
    return (
      <div
        key={team.rosterId}
        className={`standings-row ${String(team.rosterId) === myRosterId ? "you" : ""} ${showLine ? "playoff-line" : ""}`}
        data-action="set-lens-teams"
        data-roster-id={team.rosterId}
        role="link"
        tabIndex={0}
        aria-label={`${team.name}, ${rankLabel} ${position}${hasGames && seed ? `, playoff seed ${seed}` : ""}, ${team.recordLabel}. Open team page`}
      >
        <span className="rank-number">{position}</span>
        <div className="standings-team">
          {renderTeamIdentity(team.rosterId, { showTeamName: false })}
          <span className="standings-badges">{badges}</span>
        </div>
        <span className="mono">{team.recordLabel}</span>
        <span className="mono col-pf">
          {team.gamesPlayed || team.wins + team.losses + team.ties ? formatPoints(team.pf) : "—"}
        </span>
        <span className="mono col-pa">
          {team.gamesPlayed || team.wins + team.losses + team.ties ? formatPoints(team.pa) : "—"}
        </span>
        <span
          className={`streak col-streak ${team.streak?.type === "W" ? "up" : team.streak?.type === "L" ? "down" : ""}`}
        >
          {streakLabel}
        </span>
        <span className="mono col-allplay">{team.allPlayGames ? team.allPlayRecord : "—"}</span>
        <span
          className={`mono luck col-luck ${luckClass(team.luck)}`}
          title={team.gamesPlayed ? luckLine(team) : undefined}
        >
          {team.gamesPlayed ? formatLuck(team.luck) : "—"}
        </span>
      </div>
    );
  }

  function renderPlayoffOddsPanel(model: Model, sim: Sim | null) {
    if (
      model.seasonComplete ||
      (model.regularSeasonComplete && bracket.some((game) => Number(game.p) === 1 && game.w != null))
    ) {
      const champion = snapshot?.champion;

      return (
        <section className="workspace-panel odds-panel">
          <div className="panel-heading">
            <div>
              <h2>Season complete</h2>
            </div>
          </div>
          <div className="champion-card">
            {champion ? (
              renderTeamIdentity(champion.rosterId, { size: "lg", extra: `${model.season} champion` })
            ) : (
              <p className="muted">Champion not published by Sleeper yet.</p>
            )}
            {snapshot?.runnerUp ? <p className="muted small">Runner-up: {snapshot.runnerUp.managerName}</p> : ""}
          </div>
        </section>
      );
    }
    if (model.regularSeasonComplete) {
      const bracketUrl = `https://sleeper.com/leagues/${encodeURIComponent(leagueId)}/playoffs`;
      const rows = sim?.titleOdds || [];
      return (
        <section className="workspace-panel odds-panel">
          <h2>Title odds</h2>
          {rows.length ? (
            <>
              {" "}
              <p className="muted small">
                Pregame estimates using Sleeper’s bracket and completed playoff results. Live scores are excluded.
              </p>
              <table className="league-history-table">
                <thead>
                  <tr>
                    <th scope="col">Team</th>
                    <th scope="col">Title chance</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.rosterId}>
                      <th scope="row">{renderTeamIdentity(row.rosterId)}</th>
                      <td>{percentLabel(row.pct)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>{" "}
            </>
          ) : (
            <p className="muted small">
              {Number(multiWeek)
                ? "Title estimates are unavailable for multi-week playoff rounds."
                : "Title estimates need a confirmed championship bracket and complete regular-season scores."}
            </p>
          )}
          <p>
            <a href={bracketUrl} target="_blank" rel="noopener noreferrer">
              Playoff bracket on Sleeper ↗
            </a>
          </p>
        </section>
      );
    }
    if (!sim) {
      // Before the draft or in the NFL offseason there is nothing to sync: the
      // schedule doesn't exist yet. "Still syncing" would promise odds soon.
      const noSchedule = ["pre_draft", "drafting"].includes(leagueStatus) || seasonType === "off";
      return (
        <section className="workspace-panel odds-panel">
          <div className="panel-heading">
            <div>
              <h2>Playoff odds</h2>
            </div>
            <p className="section-copy">
              {noSchedule
                ? "Awaiting the season schedule from Sleeper."
                : seasonLoadError
                  ? "Odds need a complete matchup schedule."
                  : "Matchups are still syncing from Sleeper."}
            </p>
          </div>
        </section>
      );
    }
    const rows = sim.results.slice().sort((a, b) => b.playoffPct - a.playoffPct || b.titlePct - a.titlePct);
    const copy = [
      `${model.playoffTeams} playoff spots`,
      `${countLabel(sim.remainingGameCount, "game")} left`,
      `${sim.iterations.toLocaleString()} simulations`,
    ]
      .filter(Boolean)
      .join(" · ");
    return (
      <section className="workspace-panel odds-panel">
        <div className="panel-heading stack">
          <div>
            <h2>Playoff odds</h2>
          </div>
          <p className="section-copy">{copy}</p>
        </div>
        <div className="odds-table">
          <div className="odds-head">
            <span>Team</span>
            <span>Playoffs</span>
            <span>Title</span>
            <span>Proj W</span>
          </div>
          {rows.map((row) => renderOddsRow(row, sim))}
        </div>
        {sim.byeCount > 0 ? (
          <p className="muted small">
            Top {sim.byeCount} seed{sim.byeCount === 1 ? "" : "s"} get a first-round bye.
          </p>
        ) : (
          ""
        )}
      </section>
    );
  }

  function renderOddsRow(row: Odds, sim: Sim) {
    const record = model.teams.get(row.rosterId)?.recordLabel;
    const flags = [];
    if (row.clinched)
      flags.push(
        <span key={flags.length} className="mini-chip green">
          Clinched
        </span>,
      );
    if (row.eliminated)
      flags.push(
        <span key={flags.length} className="mini-chip rose">
          Eliminated
        </span>,
      );
    if (!row.clinched && !row.eliminated && sim.byeCount > 0 && row.byePct >= 50)
      flags.push(
        <span key={flags.length} className="mini-chip">
          Bye {percentLabel(row.byePct)}
        </span>,
      );
    return (
      <div key={row.rosterId} className={`odds-row ${String(row.rosterId) === myRosterId ? "you" : ""}`}>
        <div className="odds-team">
          {renderTeamIdentity(row.rosterId, { showTeamName: false, extra: record ? `Record ${record}` : "" })}
          <span className="standings-badges">{flags}</span>
        </div>
        <div className="odds-meter">
          <div className="meter-track">
            <span style={{ width: `${Math.max(1, Math.min(100, row.playoffPct))}%` }} />
          </div>
          <strong>{percentLabel(row.playoffPct)}</strong>
        </div>
        <div className="odds-meter title">
          <div className="meter-track">
            <span style={{ width: `${Math.max(1, Math.min(100, row.titlePct))}%` }} />
          </div>
          <strong>{percentLabel(row.titlePct)}</strong>
        </div>
        <span className="mono">{row.projectedWins.toFixed(1)}</span>
      </div>
    );
  }

  // ---------------------------------------------------------------------------

  return (
    <>
      {showMyTeam && renderMyPlayoffStanding(model, sim)}
      {renderStandingsPanel(model, sim)}
      {renderPlayoffOddsPanel(model, sim)}
    </>
  );
}
export function StandingsPage({
  leagueId,
  name,
  status,
  savedNote,
  standings,
}: {
  leagueId: string;
  name: string;
  status: string;
  savedNote?: string;
  standings: Props | null;
}) {
  return (
    <>
      <LeagueBack leagueId={leagueId} />
      <h2>{name}</h2>
      <p className="muted small">{status}</p>
      {savedNote && (
        <p className="league-saved-note" role="status">
          {savedNote}
        </p>
      )}
      {standings ? <Standings {...standings} /> : <p role="status">Standings are loading from Sleeper…</p>}
    </>
  );
}
