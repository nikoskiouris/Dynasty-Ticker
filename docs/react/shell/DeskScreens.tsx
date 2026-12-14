import { LeagueConnection } from "./LeagueConnection";

function LeagueErrors() {
  return (
    <>
      <section id="league-missing" className="league-missing hidden" hidden>
        <h1 id="league-missing-title" tabIndex={-1}>
          We couldn't find that league
        </h1>
        <p role="alert">
          <span id="missing-league-reason" /> A league ID is the long number in your league's web
          address, for example sleeper.com/leagues/1313602197874814976.
        </p>
        <form id="missing-league-form" className="league-load-form">
          <label htmlFor="missing-league-id">Paste a league ID or link</label>
          <input id="missing-league-id" name="league" required autoComplete="off" aria-describedby="missing-league-error" />
          <p id="missing-league-error" className="field-error" hidden role="alert" />
          <button type="submit">Open</button>
        </form>
        <a href="/leagues" data-action="find-my-leagues">Find my leagues by username →</a>
      </section>

      <section id="sleeper-down" className="league-missing sleeper-down hidden" hidden>
        <h1 id="sleeper-down-title" tabIndex={-1}>
          Sleeper didn't answer.
        </h1>
        <p role="alert" id="sleeper-down-note" />
        <div className="league-missing-actions">
          <button type="button" id="sleeper-down-retry" className="league-missing-primary">
            Try again
          </button>
          <button
            type="button"
            id="sleeper-down-find"
            className="ghost-btn"
            data-action="find-my-leagues"
            data-idle-label="Find my leagues"
            aria-disabled="true"
            aria-busy="true"
            data-boot-loading="1"
          >
            Loading…
          </button>
        </div>
      </section>
    </>
  );
}

function PlayerTools() {
  return (
    <div id="trades-page" className="workspace-page app-page hidden" data-page="trades">
      <div className="room" data-room-panel="calculator">
        <section className="workspace-panel" id="calculator-section">
          <div id="calculator-shell" className="calculator-shell"></div>
        </section>
        <section className="workspace-panel" id="ranks-section">
          <div id="ranks-dashboard"></div>
          <dialog id="rank-asset-dialog" aria-labelledby="rank-asset-title">
            <h2 id="rank-asset-title" tabIndex={-1}></h2>
            <div data-rank-asset-content=""></div>
            <form method="dialog">
              <button className="ghost-btn">Close</button>
            </form>
          </dialog>
        </section>
      </div>
    </div>
  );
}

function LeagueRooms() {
  return (
    <div
      id="league-page"
      className="workspace-page app-page hidden"
      role="region"
      aria-label="Sleeper league"
      data-page="league"
    >
      <p id="league-room-saved" role="status" className="league-saved-note" hidden />
      <section className="room hidden" data-room-panel="hub">
        <h1 id="league-hub-heading" tabIndex={-1}>
          My Leagues
        </h1>
        <div id="league-hub-content">
          <p>Loading your league…</p>
        </div>
      </section>
      <section className="room hidden" data-room-panel="standings">
        <h1 id="league-standings-heading" tabIndex={-1}>
          Standings
        </h1>
        <div id="league-standings-content">
          <p>Loading standings…</p>
        </div>
      </section>
      <section className="room hidden" data-room-panel="trades">
        <h1 id="league-trades-heading" tabIndex={-1}>
          Trades
        </h1>
        <div id="league-trades-content">
          <p>Loading trade history…</p>
        </div>
      </section>
      <section className="room hidden" data-room-panel="history">
        <h1 id="league-history-heading" tabIndex={-1}>
          League Almanac
        </h1>
        <div id="league-history-content">
          <p>Loading league history…</p>
        </div>
      </section>
      <div className="room" data-room-panel="team">
        <h1 id="league-team-heading" tabIndex={-1}>
          My Team
        </h1>
        <div id="team-header" className="team-header"></div>
        <nav className="team-jumps" aria-label="Team sections">
          <a href="#team-move">Next move</a>
          <a href="#power-heading">Ranks</a>
          <a href="#team-start-sit">Start/Sit</a>
          <a href="#roster-sheet-heading">Lineup</a>
          <a href="#team-value">Value</a>
          <a href="#team-superlatives-heading">Superlatives</a>
        </nav>
        <div id="team-move" tabIndex={-1}></div>
        <section className="workspace-panel" id="power-section">
          <div className="panel-heading">
            <h2 id="power-heading" tabIndex={-1}>
              Position ranks
            </h2>
          </div>
          <div id="power-dashboard" className="power-dashboard">
            <div className="empty-cta">
              <button
                type="button"
                data-action="find-my-leagues"
                data-idle-label="Connect my league"
                aria-disabled="true"
                aria-busy="true"
                data-boot-loading="1"
              >
                Loading…
              </button>
            </div>
          </div>
        </section>
        <section
          id="team-start-sit" tabIndex={-1}
          className="workspace-panel hidden"
          aria-labelledby="team-start-sit-heading"
        >
          <div className="panel-heading">
            <h2 id="team-start-sit-heading">Start/Sit</h2>
          </div>
          <div id="team-start-sit-content"></div>
        </section>
        <div id="start-dashboard" className="dashboard start-dashboard hidden"></div>
        <section className="workspace-panel hidden" id="roster-sheet-section">
          <div className="panel-heading">
            <h2 id="roster-sheet-heading" tabIndex={-1}>Roster</h2>
          </div>
          <div id="roster-sheet" className="roster-sheet"></div>
        </section>
        <section
          className="workspace-panel hidden"
          id="team-superlatives-section"
          aria-labelledby="team-superlatives-heading"
        >
          <div className="panel-heading">
            <h2 id="team-superlatives-heading" tabIndex={-1}>Superlatives</h2>
          </div>
          <div id="team-superlatives" className="team-superlatives"></div>
        </section>
        <div id="standings-dashboard" className="dashboard"></div>
      </div>
    </div>
  );
}

function LeagueDirectory() {
  return (
    <section
      id="leagues-page"
      className="workspace-page app-page hidden"
      data-page="leagues"
      aria-labelledby="leagues-heading"
      hidden
    >
      <header className="almanac-cover">
        <div className="almanac-cover-copy">
          <p className="almanac-cover-source">Sleeper &amp; ESPN fantasy football</p>
          <h1 id="leagues-heading" tabIndex={-1}>
            My <em>Leagues</em>
          </h1>
          <p className="almanac-cover-deck">
            Open a league to see roster values, weekly matchups, and standings.
          </p>
        </div>
      </header>
      <div className="almanac-entry">
        <section className="almanac-lookup" aria-labelledby="league-lookup-heading">
          <h2 id="league-lookup-heading">Open your league</h2>
          <div id="leagues-page-content">
            <LeagueConnection />
          </div>
        </section>
        <aside className="almanac-contents" aria-labelledby="league-contents-heading">
          <h2 id="league-contents-heading">Sleeper league tools</h2>
          <dl>
            <div>
              <dt>My Team</dt>
              <dd>Compare projected starters and bench players during the season.</dd>
            </div>
            <div>
              <dt>Standings</dt>
              <dd>See team records and playoff odds.</dd>
            </div>
            <div>
              <dt>Trades</dt>
              <dd>Review completed deals at today’s values.</dd>
            </div>
            <div>
              <dt>History</dt>
              <dd>Explore the League Almanac for champions, records, and rivalries.</dd>
            </div>
          </dl>
        </aside>
      </div>
    </section>
  );
}

export function DeskScreens() {
  return (
    <>
      <LeagueErrors />
      <div id="home-page" className="workspace-page app-page hidden" data-page="home" hidden />
      <div id="tape-page" className="workspace-page app-page hidden" data-page="tape" hidden />
      <PlayerTools />
      <LeagueRooms />
      <LeagueDirectory />
    </>
  );
}
