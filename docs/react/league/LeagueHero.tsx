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
  if (loading || !title) return null;
  return (
    <div className="league-context">
      <strong>{title}</strong>
      <span>{eyebrow} · {description}</span>
    </div>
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
