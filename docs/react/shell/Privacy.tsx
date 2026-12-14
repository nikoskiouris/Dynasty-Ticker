export function Privacy() {
  return (
    <div className="legal-shell">
      <main className="legal-card legal-prose">
        <h1>Privacy policy</h1>
        <p className="muted">Effective December 2, 2026. Updates appear here.</p>
        <h2>Site data</h2>
        <p>
          We use Sleeper and ESPN data to show leagues and players. Your browser stores league data,
          preferences and trade drafts. Anyone with a shared trade link can view the offer. When a Sleeper
          username search opens a league, we record the username, user ID, opening dates and count at most
          once every 24 hours per username. We keep these records with no set expiry.
        </p>
        <p>
          Netlify processes URLs, IP addresses and browser information to host the site. We measure visits,
          referrals and tool use with browser and session IDs. When enabled, PostHog receives these IDs and
          usage events. Do Not Track and Global Privacy Control disable our browser analytics and prevent us
          from recording searched usernames.
        </p>
        <p>
          For access, correction or deletion,{" "}
          <a href="https://github.com/nikoskiouris/Dynasty-Ticker/issues">contact Dynasty Ticker</a>. Please
          leave personal details out of public issues.
        </p>
      </main>
      <footer className="legal-foot">
        <a href="/terms">Terms</a>
      </footer>
    </div>
  );
}
