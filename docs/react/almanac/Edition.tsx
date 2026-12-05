import { leagueStories } from "../../modules/league-stories.js";
import type { Archive } from "./types";

type Story = {
  id: string;
  category: string;
  headline: string;
  stat: string;
  detail: string;
  source: string;
  section?: string;
  matchup?: string;
};

const chapterLabels: Record<string, string> = {
  champions: "Champions wall",
  rivalries: "Head to head",
  standings: "All-time standings",
  trends: "League trends",
  records: "Record book",
};

export function AlmanacStory({
  story,
  leagueName,
  leagueId,
  lead = false,
}: {
  story: Story;
  leagueName?: string;
  leagueId?: string;
  lead?: boolean;
}) {
  const [value, ...unit] = String(story.stat || "").split(" ");
  const matchup = story.matchup ? `?${new URLSearchParams({ matchup: story.matchup })}` : "";
  const chapter = story.section && chapterLabels[story.section];
  const receipt = [leagueName, story.headline, story.detail, story.source].filter(Boolean).join("\n");
  return (
    <article className={lead ? "almanac-story almanac-lead" : "almanac-story"}>
      <div className={value.length > 5 ? "almanac-figure almanac-long-figure" : "almanac-figure"}>
        <strong>{value}</strong>
        {unit.length > 0 && <span>{unit.join(" ")}</span>}
      </div>
      <div className="almanac-story-copy">
        <p className="almanac-category">{story.category}</p>
        <h3>{story.headline}</h3>
        <p className="almanac-story-detail">{story.detail}</p>
        <p className="almanac-source">{story.source}</p>
        <div className="almanac-actions">
          <button
            type="button"
            data-action="copy-almanac-receipt"
            data-almanac-receipt={receipt}
            data-receipt-chapter={story.section && `archive-${story.section}`}
            data-receipt-matchup={story.matchup}
          >
            Copy for the group chat
          </button>
          {leagueId && chapter && (
            <a href={`/l/${encodeURIComponent(leagueId)}/history${matchup}#archive-${story.section}`}>
              {chapter} <span aria-hidden="true">↗</span>
            </a>
          )}
          <span className="almanac-copy-status" role="status" />
        </div>
      </div>
    </article>
  );
}

export function AlmanacMasthead({
  leagueName,
  subtitle,
  edition,
  section = "League Almanac",
  avatar,
}: {
  leagueName: string;
  subtitle?: string;
  edition?: string | number;
  section?: string;
  avatar?: string;
}) {
  return (
    <header className="almanac-masthead">
      <div className="almanac-dateline">
        <span>{section}</span>
        <span>{edition}</span>
      </div>
      <div className="almanac-masthead-title">
        {avatar && (
          <img
            alt=""
            width={54}
            height={54}
            src={`https://sleepercdn.com/avatars/thumbs/${encodeURIComponent(avatar)}`}
          />
        )}
        <h2>{leagueName}</h2>
      </div>
      {subtitle && <p>{subtitle}</p>}
    </header>
  );
}

export function AlmanacEdition({
  archive,
  savedNote,
  caveat,
}: {
  archive: Archive;
  savedNote?: string;
  caveat?: string;
}) {
  const seasons = archive.seasons;
  const years = seasons.map((item) => Number(item.season)).filter(Number.isFinite);
  const range =
    years.length > 1
      ? `${Math.min(...years)}–${Math.max(...years)} · ${years.length} seasons`
      : years.length
        ? `${years[0]} season`
        : "No seasons loaded";
  const name = seasons[0]?.league?.name || "League";
  const [lead, ...more] = leagueStories(archive).filter((story) => story !== undefined);
  const storyCard = (story: Story) => (
    <AlmanacStory key={story.id} story={story} leagueName={name} leagueId={archive.leagueId} />
  );
  return (
    <>
      <AlmanacMasthead
        leagueName={name}
        subtitle={range}
        edition="Record book"
        avatar={seasons[0]?.league?.avatar}
      />
      {savedNote && (
        <p className="league-saved-note" role="status">
          {savedNote}
        </p>
      )}
      {lead ? (
        <AlmanacStory story={lead} leagueName={name} leagueId={archive.leagueId} lead />
      ) : (
        <p className="almanac-empty">
          No headline yet from the available results. You can browse the season records below.
        </p>
      )}
      {more.length > 0 && (
        <section className="almanac-dispatches" aria-label="More league stories">
          <h2>More from the league</h2>
          <div className="almanac-stories">{more.slice(0, 2).map(storyCard)}</div>
          {more.length > 2 && (
            <details className="almanac-more-stories">
              <summary>
                Read {more.length - 2} more {more.length === 3 ? "story" : "stories"}
              </summary>
              <div className="almanac-stories">{more.slice(2).map(storyCard)}</div>
            </details>
          )}
        </section>
      )}
      {caveat && <p className="muted small calc-market-caveat">{caveat}</p>}
    </>
  );
}
