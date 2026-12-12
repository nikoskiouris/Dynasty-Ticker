import { renderInto } from "../render";
import { ConnectGate, GuestTeam } from "./LeaguePicker";

interface SeasonDetails {
  loading?: boolean;
  title?: string;
  eyebrow?: string;
  description?: string;
  avatar?: string;
}

function LeagueHero({ loading, title, eyebrow, description, avatar }: SeasonDetails) {
  return (
    <details className="league-season-details">
      <summary id="league-season-summary">{loading ? "Loading league…" : "Season details"}</summary>
      <div className="league-hero">
        <div className="league-avatar" id="league-avatar">
          {avatar ? (
            <img src={avatar} alt={`${title || "League"} logo`} loading="lazy" />
          ) : (
            <img
              className="league-mark"
              src="/brand/mark.svg"
              width="148"
              height="132"
              alt=""
              decoding="async"
            />
          )}
        </div>
        <div className="league-hero-copy">
          <span className="eyebrow" id="hero-eyebrow">
            {eyebrow ?? (loading ? "Sleeper" : "Sleeper dynasty league")}
          </span>
          <p id="hero-title">{title ?? (loading ? "Loading league…" : "Your Sleeper league")}</p>
          <p className="workspace-lede" id="hero-lede">
            {description}
          </p>
        </div>
      </div>
    </details>
  );
}

export function paintLeagueHero(host: Element, details: SeasonDetails) {
  renderInto(host, <LeagueHero {...details} />);
}

export function paintGuestTeam(host: Element) {
  renderInto(host, <GuestTeam />);
}

export function paintLeagueEmpty(host: Element, message: string, needsConnection: boolean) {
  renderInto(host, needsConnection ? <ConnectGate copy={message} /> : <p className="muted">{message}</p>);
}
