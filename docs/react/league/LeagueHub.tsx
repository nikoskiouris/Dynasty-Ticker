import type { ReactNode, ComponentProps } from "react";
import { AlmanacMasthead, AlmanacStory } from "../almanac/Edition";
import { TeamPicker, type TeamChoice } from "./LeaguePicker";

interface Summary {
  id: string;
  format: string;
  story?: ComponentProps<typeof AlmanacStory>["story"];
  winner?: { name: string; season: string | number } | null;
  yearRange?: string | number;
  links: string[][];
}
interface Props {
  league?: { name: string; season: string; avatar?: string };
  summary: Summary | null;
  leagueId: string;
  loading: boolean;
  savedNote?: string;
  caveat?: string;
  myTeam?: string;
  myRosterId?: string;
  teams: TeamChoice[];
  offers: ReactNode;
}
export function LeagueHub({
  league,
  summary,
  leagueId,
  loading,
  savedNote,
  caveat,
  myTeam,
  myRosterId,
  teams,
  offers,
}: Props) {
  if (!league || !summary) return <p role="status">Loading league…</p>;
  const { id, format, story, winner, yearRange, links } = summary;
  const historyHref = `/l/${id}/history`;
  return (
    <div className="almanac-hub">
      <nav className="almanac-return" aria-label="League selection">
        <a href="/leagues">← My Leagues</a>
      </nav>
      <AlmanacMasthead
        leagueName={league.name || "League"}
        section="Sleeper league"
        edition={league.season || ""}
        subtitle={format}
        avatar={league.avatar}
      />
      {savedNote && (
        <p className="league-saved-note" role="status">
          {savedNote}
        </p>
      )}
      <div className="almanac-club">
        <header>
          <h2>League tools</h2>
          <TeamPicker {...{ myTeam, myRosterId, teams }} />
        </header>
        <nav className="almanac-club-links" aria-label="League pages">
          {links.map(([path, label, teaser]) => (
            <a key={path} href={`/l/${id}/${path}`}>
              <strong>{label}</strong>
              <span>{teaser}</span>
              <i aria-hidden="true">↗</i>
            </a>
          ))}
        </nav>
        <p className="league-format-note">{caveat || "Values use 12-team Superflex PPR dynasty scoring."}</p>
      </div>
      {offers}
      <section className="almanac-dispatches" aria-labelledby="hub-almanac-heading">
        <h2 id="hub-almanac-heading">League Almanac</h2>
        {story ? (
          <AlmanacStory story={story} leagueName={league.name} leagueId={leagueId} lead />
        ) : (
          <p className="almanac-empty" role={loading ? "status" : undefined}>
            {loading
              ? "Reading season results from Sleeper…"
              : "No headline yet from the available season results. Open the record book to explore this league’s history."}
          </p>
        )}
        <nav className="almanac-features" aria-label="Explore league history">
          <a href={historyHref}>
            <strong>Open the record book</strong>
            <span>{yearRange ? `${yearRange} · ` : ""}Champions, bad beats and season records</span>
            <i aria-hidden="true">→</i>
          </a>
          <a href={`${historyHref}#archive-rivalries`}>
            <strong>Settle a score</strong>
            <span>Compare two managers head to head</span>
            <i aria-hidden="true">→</i>
          </a>
        </nav>
        {winner && !["champion", "repeat-champion"].includes(story?.id || "") && (
          <p className="almanac-champ">
            <strong>{winner.season} champion</strong> {winner.name}
          </p>
        )}
      </section>
    </div>
  );
}
