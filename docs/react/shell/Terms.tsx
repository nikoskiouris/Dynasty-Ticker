import { SiteFooter } from "./SiteFooter";

export function Terms() {
  return (
    <div className="legal-shell">
      <main className="legal-card legal-prose">
        <h1 id="values-and-odds">Terms and licenses</h1>
        <p className="muted">Dynasty Ticker · Updated <time dateTime="2026-12-16">December 16, 2026</time></p>
        <h2>Using the estimates</h2>
        <p>
          Our <a href="/methodology">model</a> estimates lineup value for 12-team Superflex PPR dynasty leagues.
          Projections can change, and a trade grade cannot predict another manager’s response. Check league
          rules, player availability and your own roster before acting on a recommendation.
        </p>
        <p>
          Anyone with a shared trade link can view the offer. Check the board date when you open one.
          If the original prices are unavailable, the calculator explains when it uses current values.
          See our <a href="/privacy">privacy policy</a> for how we handle league and visit data.
        </p>
        <h2>Football data and attribution</h2>
        <p>
          We use <a href="https://docs.sleeper.com/">Sleeper</a> for projections, player information,
          scores, league records and the completed transactions shown on <a href="/tape">Real Trades</a>.
          ESPN supplies league information for its fantasy leagues.
        </p>
        <p>
          We adapt historical statistics, rosters, draft records and schedules from{" "}
          <a href="https://github.com/nflverse/nflverse-data">nflverse</a>. Draft records credit{" "}
          <a href="https://www.pro-football-reference.com/draft/">Pro Football Reference</a> and
          schedules credit <a href="https://github.com/nflverse/nflverse-data/releases/tag/schedules">Lee Sharpe</a>.
          We match player identifiers, adjust for season length and calculate points above replacement
          to estimate player and pick values.
        </p>
        <h2>Licenses and reuse</h2>
        <p>
          The <a href="https://github.com/nflverse/nflverse-data/blob/main/LICENSE.md">nflverse data license</a>{" "}
          is <a href="https://creativecommons.org/licenses/by/4.0/">Creative Commons Attribution 4.0 International</a>.
          When sharing or adapting material under that license, credit the creators, link to the license
          and identify your changes. Check the terms for each separate source before reusing its material.
        </p>
        <p>
          The SIL Open Font License 1.1 covers our bundled fonts. See the notices for{" "}
          <a href="/fonts/OFL-dm-sans.txt">DM Sans</a>, <a href="/fonts/OFL-instrument-sans.txt">Instrument Sans</a>{" "}
          and <a href="/fonts/OFL-instrument-serif.txt">Instrument Serif</a>.
        </p>
        <h2>Independence and trademarks</h2>
        <p>
          Dynasty Ticker is independent. We have no affiliation with or endorsement from the NFL,
          its teams, Sleeper, ESPN or the data providers listed here. Team and product names identify
          the teams and services discussed. Their owners retain their rights in trademarks, logos and
          photographs. These notices grant no permission to reuse those assets.
        </p>
        <p>To report a credit or rights issue, see <a href="/contact">Contact</a>.</p>
      </main>
      <SiteFooter />
    </div>
  );
}
