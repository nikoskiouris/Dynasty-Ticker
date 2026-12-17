import { privateContact } from "../../../content/manifest.js";
import { SiteFooter } from "./SiteFooter";

export function Privacy() {
  return (
    <div className="legal-shell">
      <main className="legal-card legal-prose">
        <h1>Privacy policy</h1>
        <p className="muted">Dynasty Ticker · Effective <time dateTime="2026-12-02">December 2, 2026</time>. Updates appear here.</p>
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
        <h2>Privacy requests</h2>
        <p>
          For access, correction or deletion,{" "}
          {privateContact.status === "published" ? (
            <>email <a href={"mailto:" + privateContact.email}>{privateContact.email}</a></>
          ) : (
            <a href="/contact">contact Dynasty Ticker</a>
          )}. Please leave personal details out of public issues.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
