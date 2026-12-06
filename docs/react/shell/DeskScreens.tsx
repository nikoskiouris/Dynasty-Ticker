import { LeagueConnection } from "./LeagueConnection";

function LeagueErrors() {
  return (
    <>
      <section id="league-missing" className="league-missing hidden" hidden>
        <h1 id="league-missing-title" tabIndex={-1}>
          League not found
        </h1>
        <div className="league-missing-actions">
          <button
            type="button"
            className="league-missing-primary"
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

      <section id="sleeper-down" className="league-missing sleeper-down hidden" hidden>
        <h1 id="sleeper-down-title" tabIndex={-1}>
          Couldn't reach Sleeper
        </h1>
        <div className="league-missing-actions">
          <button type="button" id="sleeper-down-retry" className="league-missing-primary">
            Retry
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
          <div className="panel-heading">
            <div>
              <p className="rank-format">12-team Superflex · Full PPR</p>
              <h2>Player <em>rankings</em></h2>
            </div>
            <p className="rank-date" data-rank-date=""></p>
          </div>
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
          Trade History
        </h1>
        <div id="league-trades-content">
          <p>Loading trade history…</p>
        </div>
      </section>
      <section className="room hidden" data-room-panel="history">
        <h1 id="league-history-heading" tabIndex={-1}>
          Historical Data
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
        <section
          id="team-start-sit"
          className="workspace-panel hidden"
          aria-labelledby="team-start-sit-heading"
        >
          <div className="panel-heading">
            <h2 id="team-start-sit-heading">Start/Sit</h2>
          </div>
          <div id="team-start-sit-content"></div>
        </section>
        <div id="start-dashboard" className="dashboard start-dashboard hidden"></div>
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
          className="workspace-panel hidden"
          id="team-superlatives-section"
          aria-labelledby="team-superlatives-heading"
        >
          <div className="panel-heading">
            <h2 id="team-superlatives-heading">Superlatives</h2>
          </div>
          <div id="team-superlatives" className="team-superlatives"></div>
        </section>
        <section className="workspace-panel hidden" id="roster-sheet-section">
          <div className="panel-heading">
            <h2 id="roster-sheet-heading">Roster</h2>
          </div>
          <div id="roster-sheet" className="roster-sheet"></div>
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
              <dt>Lineup</dt>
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
      <PlayerTools />
      <LeagueRooms />
      <LeagueDirectory />
    </>
  );
}
