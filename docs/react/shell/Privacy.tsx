export function Privacy() {
  return (
    <div className="legal-shell">
      <main className="legal-card legal-prose">
        <h1>Privacy policy</h1>
        <p className="muted">Effective December 8, 2026. Updates appear here.</p>
        <h2>Site data</h2>
        <p>
          We use Sleeper and ESPN data to show leagues and players. Your browser stores league data,
          preferences and trade drafts. Anyone with a shared trade link can view the offer. When a Sleeper
          username search opens a league, we keep the username, user ID, opening dates and count with no set
          expiry.
        </p>
        <p>
          Netlify processes URLs, IP addresses and browser information to host the site. We measure visits,
          referrals and tool use with browser and session IDs. When enabled, PostHog receives these IDs and
          usage events. Do Not Track and Global Privacy Control disable our browser analytics.
        </p>
        <h2>AI chat</h2>
        <p>
          Ask Dynasty Ticker uses your question, recent messages in this conversation and relevant public
          player or pick data to generate a reply. The chat identifies the provider above the question box.
          On the public site, OpenAI processes these messages, sometimes through Netlify’s AI Gateway.
          In a preview labeled “local,” the model runs on the preview server.
          The conversation stays in this tab until you start a new chat or reload the page. We request
          that OpenAI disable response storage. Its API data retention policies also apply.{" "}
          <a href="https://platform.openai.com/docs/guides/your-data">OpenAI API data controls</a>.
        </p>
        <h2>Advertising</h2>
        <p>
          Google receives your IP address and browser information when AdSense loads. Google and its{" "}
          <a href="https://support.google.com/adsense/answer/94149">ad partners</a> may read or set cookies
          and use web beacons to serve and measure ads based on visits to this and other sites.{" "}
          <a href="https://policies.google.com/technologies/partner-sites">How Google uses this data</a>.
        </p>
        <p>
          Opt out of personalized ads through <a href="https://myadcenter.google.com/">Google My Ad Center</a>{" "}
          or, for participating partners, <a href="https://optout.aboutads.info/">AdChoices</a>.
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
