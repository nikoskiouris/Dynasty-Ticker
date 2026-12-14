import { useCallback, useEffect, useState } from "react";
import { createEspnValueLookup } from "../../modules/espn-player-values.js";
import { fetchValuationBundles, valuationUpdatedAt } from "../../modules/values.js";
import { renderInto } from "../render";
import { LeagueViews } from "./LeagueViews";
import { PrivateImport } from "./PrivateImport";
import {
  LeagueRequestError,
  errorMessage,
  fetchLeague,
  type Board,
  type League,
  type MatchesByWeek,
} from "./model";

type PageState =
  | { status: "loading" }
  | { status: "private" }
  | { status: "failed"; message: string }
  | { status: "ready"; league: League; importedWeeks?: MatchesByWeek };

interface Props {
  leagueId: string;
  season: string;
  teamId: string;
  teamName: string;
  onLoaded: (data: League, details: { privateImport: boolean }) => void;
}

function EspnLeague({ leagueId, season, teamId, teamName, onLoaded }: Props) {
  const [page, setPage] = useState<PageState>({ status: "loading" });
  const [board, setBoard] = useState<Board>({});
  const [attempt, setAttempt] = useState(0);
  const showLeague = useCallback(
    (league: League, importedWeeks?: MatchesByWeek) => {
      setPage({ status: "ready", league, importedWeeks });
      onLoaded(league, { privateImport: !!importedWeeks });
    },
    [onLoaded]
  );

  useEffect(() => {
    const request = new AbortController();
    setPage({ status: "loading" });
    fetchLeague(leagueId, season, request.signal)
      .then((league) => {
        if (!request.signal.aborted) showLeague(league);
      })
      .catch((err) => {
        if (!request.signal.aborted)
          setPage(
            err instanceof LeagueRequestError && err.status === 403
              ? { status: "private" }
              : { status: "failed", message: errorMessage(err) }
          );
      });
    return () => request.abort();
  }, [leagueId, season, attempt, showLeague]);

  // ESPN rosters remain available when the independently loaded price board fails.
  useEffect(() => {
    let active = true;
    fetchValuationBundles()
      .then((bundle) => {
        if (active) setBoard({ lookup: createEspnValueLookup(bundle), asOf: valuationUpdatedAt(bundle) });
      })
      .catch(() => {
        if (active) setBoard({ failed: true });
      });
    return () => {
      active = false;
    };
  }, []);

  const back = (
    <nav className="almanac-return" aria-label="League selection">
      <a href="/leagues">← My Leagues</a>
    </nav>
  );
  if (page.status === "ready")
    return (
      <>
      <h1>{page.league.name}</h1>
      <LeagueViews
        league={page.league}
        importedWeeks={page.importedWeeks}
        board={board}
        teamId={teamId}
        teamName={teamName}
        back={back}
      />
      </>
    );
  return (
    <>
      {back}
      <h1>ESPN league</h1>
      {page.status === "loading" && <p role="status">Loading ESPN league…</p>}
      {page.status === "failed" && (
        <>
          <p role="alert">{page.message}</p>
          <button type="button" data-espn-retry onClick={() => setAttempt((a) => a + 1)}>
            Try again
          </button>
        </>
      )}
      {page.status === "private" && (
        <PrivateImport leagueId={leagueId} season={season} teamName={teamName} onImport={showLeague} />
      )}
    </>
  );
}

export function mountEspnPage(host: HTMLElement, props: Props) {
  renderInto(
    host,
    <div id="league-page" className="workspace-page app-page">
      <section className="room">
        <div data-espn-host>
          <EspnLeague
            key={JSON.stringify([props.leagueId, props.season, props.teamId, props.teamName])}
            {...props}
          />
        </div>
      </section>
    </div>
  );
}
