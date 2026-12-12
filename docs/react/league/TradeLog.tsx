import { LeagueSelect } from "./LeagueSelect";
import { PlayerLabel } from "../PlayerFace";
import { LeagueBack } from "./LeaguePicker";

interface Party {
  id: string;
  name: string;
  winner: boolean;
  assets: { id?: string; player?: string; pick?: string }[];
  faab: string;
  received: string;
  sent: string;
  grade: string;
}
interface Historical {
  loading?: boolean;
  retry?: boolean;
  grade?: { historicalPricesOnly: boolean; available: boolean };
  reason?: string;
  date: string;
  sides: { name: string; grade?: string; received: string; sent: string }[];
}
interface Card {
  id: string;
  focused: boolean;
  title: string;
  date: string;
  season: string;
  preview: string[];
  parties: Party[];
  available: boolean;
  notes: string[];
  size: string;
  historic: Historical | null;
  calcHref: string;
}
function TradeDateGrade({ card }: { card: Card }) {
  const h = card.historic;
  const button = (label: string) => (
    <button type="button" className="link-btn" data-trade-date={card.id} data-season={card.season}>
      {label}
    </button>
  );
  if (!h) return button("Check grade at the time");
  if (h.loading) return <p className="muted small">Looking up prices from the trade date…</p>;
  if (h.retry) return <p className="muted small">Archived prices could not be loaded. {button("Retry")}</p>;
  if (h.grade?.historicalPricesOnly)
    return (
      <>
        <h4>Listed values at the time</h4>
        <p>
          Prices from {h.date} with original prices divided by 100 for display. {h.reason}
        </p>
        <ul>
          {h.sides.map((s, i) => (
            <li key={i}>
              {s.name} · received {s.received}, sent {s.sent}
            </li>
          ))}
        </ul>
      </>
    );
  if (!h.grade?.available) return <p className="muted small">Grade at the time unavailable. {h.reason}</p>;
  return (
    <>
      <h4>Grades at the time of the trade</h4>
      <p className="muted small">Prices from {h.date}.</p>
      <ul>
        {h.sides.map((s, i) => (
          <li key={i}>
            {s.name} · <strong>{s.grade}</strong> · received {s.received}, sent {s.sent}
          </li>
        ))}
      </ul>
    </>
  );
}

function TradeCard({ card }: { card: Card }) {
  return (
    <article className="workspace-panel trade-log-card" id={`trade-${card.id}`} tabIndex={-1}>
      <details open={card.focused || undefined}>
        <summary>
          <strong>{card.title}</strong> <span className="trade-log-date muted small">{card.date}</span>
          <span className="trade-log-preview small">
            {card.preview.length
              ? card.preview.map((label, i) => <span key={i}>{label} </span>)
              : "Incomplete transaction"}
          </span>
        </summary>
        <div className="trade-log-parties">
          {card.parties.map((s) => (
            <div className="trade-log-side" key={s.id}>
              <h3>
                {s.name} received
                {s.winner && (
                  <>
                    {" "}
                    <span className="mini-chip">Largest gain</span>
                  </>
                )}
              </h3>
              <p>
                {s.assets.map((a, i) => (
                  <span className="received-asset" key={i}>
                    {a.pick}
                    {a.pick && a.id && " → "}
                    {a.id && (
                      <button
                        type="button"
                        className="link-btn player-link"
                        data-action="open-player"
                        data-asset-id={`player:${a.id}`}
                      >
                        <PlayerLabel playerId={a.id} name={a.player} />
                      </button>
                    )}
                    {a.pick && a.id && " (drafted)"}
                  </span>
                ))}
                {s.faab && <span className="received-asset">{s.faab}</span>}
                {!s.assets.length && !s.faab && "No assets received"}
              </p>
              {card.available && (
                <p className="muted small">
                  Received {s.received} · Sent {s.sent} · Today’s grade <strong>{s.grade}</strong>
                </p>
              )}
            </div>
          ))}
        </div>
        <div className="trade-log-actions">
          <details className="trade-grade-details">
            <summary>
              {card.available ? "How today’s grade was calculated" : "Why today’s grade is unavailable"}
            </summary>
            {card.size && <p className="muted small">{card.size}</p>}
            {card.notes.map((n, i) => (
              <p key={i} className="muted small">
                {n}
              </p>
            ))}
          </details>
          <div data-trade-date-result="" data-season={card.season} aria-live="polite">
            <TradeDateGrade card={card} />
          </div>
          {card.calcHref && (
            <a href={card.calcHref} target="_blank" rel="noopener noreferrer">
              Open in calculator (new tab)
            </a>
          )}
        </div>
      </details>
    </article>
  );
}

interface View {
  leagueId: string;
  season: string;
  seasons: string[];
  sort: string;
  query: string;
  team: string;
  teams: [string, string][];
  caveat: string;
  notices: string[];
  loadingMessage?: string;
  missingTrade?: boolean;
  rows?: { status?: string; summary?: string; cards: Card[]; remaining: number };
}
export function TradeLog({ view }: { view: View }) {
  const { leagueId, season, seasons, sort, query, team, teams, caveat, notices, loadingMessage, rows } = view;
  return (
    <>
      {view.missingTrade && <p role="status">This trade was not found in the available season history.</p>}
      <LeagueBack leagueId={leagueId} />
      {caveat && <p className="muted small calc-market-caveat">{caveat}</p>}
      {!loadingMessage && (
        <>
          <p className="muted small">
            Trades are compared at today’s 12-team Superflex PPR prices. Open a trade to check its grade at the time.
          </p>
          {notices.map((n, i) => (
            <p role="status" key={i}>
              {n}
            </p>
          ))}
        </>
      )}
      <div className="trade-log-filters">
        <label htmlFor="league-trade-search">
          Player or pick
          <input id="league-trade-search" type="search" autoComplete="off" defaultValue={query} />
        </label>
        <label htmlFor="league-trade-season">
          Season
          <LeagueSelect id="league-trade-season" selectedValue={season}>
            <option value="all">All seasons</option>
            {seasons.map((y) => (
              <option value={y} key={y}>
                {y}
              </option>
            ))}
          </LeagueSelect>
        </label>
        <label htmlFor="league-trade-team">
          {season === "all" ? "Manager" : "Team"}
          <LeagueSelect id="league-trade-team" selectedValue={team}>
            <option value="">{season === "all" ? "All managers" : "All teams"}</option>
            {teams.map(([id, label]) => (
              <option value={id} key={id}>
                {label}
              </option>
            ))}
          </LeagueSelect>
        </label>
        <label htmlFor="league-trade-sort">
          Sort by
          <LeagueSelect id="league-trade-sort" selectedValue={sort}>
            <option value="newest">Newest first</option>
            <option value="gains">Biggest value gains</option>
          </LeagueSelect>
        </label>
      </div>
      <div id="league-trade-results" aria-live="polite">
        {loadingMessage || rows?.status ? (
          <p role="status">{loadingMessage || rows?.status}</p>
        ) : (
          <>
            <p className="muted small">{rows?.summary}</p>
            {rows?.cards.map((card) => (
              <TradeCard card={card} key={card.id} />
            ))}
            {(rows?.remaining || 0) > 0 && (
              <button type="button" data-show-more-trades="">
                Show more trades ({rows?.remaining} remaining)
              </button>
            )}
          </>
        )}
      </div>
    </>
  );
}
