import { LeagueSelect } from "./LeagueSelect";
import { useState, type ComponentProps } from "react";
import { type TeamChoice } from "./LeaguePicker";
import { ManagerAvatar, type Manager } from "./ManagerAvatar";
import { PlayerFace } from "../PlayerFace";
import { ValueTrend, ValuesFreshness, type ValueUpdate } from "../PlayerValue";
import { formatNumber } from "../../modules/html.js";
export function PowerDashboard({
  teams,
  status,
  loading,
  positions,
}: {
  teams?: TeamChoice[];
  status?: string;
  loading?: boolean;
  positions?: { position: string; percentile: number; rankLabel: string; label: string }[];
}) {
  if (teams?.length) return <button type="button" onClick={() => document.getElementById("league-switcher")?.click()}>Choose my team</button>;
  if (status)
    return (
      <p
        className={loading ? "power-loading muted" : "power-empty muted"}
        role="status"
        aria-busy={loading || undefined}
      >
        {loading && (
          <>
            <span className="name-skeleton" aria-hidden="true" />{" "}
          </>
        )}
        {status}
      </p>
    );
  return (
    <section className="power-lane">
      <div className="position-meter-list">
        {positions?.map((p) => (
          <details key={p.position}>
            <summary className="position-meter">
              <span className="position-meter-top">
                <strong>{p.position}</strong>
                <span>{p.rankLabel} <span aria-hidden="true">⌄</span></span>
              </span>
              <span className="meter-track" aria-hidden="true">
                <span style={{ width: `${Math.max(0, Math.min(100, Math.round(p.percentile * 100) || 0))}%` }} />
              </span>
            </summary>
            <p className="muted">{p.label}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
export function TeamHeader({
  leagueId,
  manager,
  record,
  rosterId,
  mine,
  teams,
  viewingOther,
}: {
  leagueId: string;
  manager?: Manager;
  record?: string;
  rosterId: string;
  mine: string;
  teams: TeamChoice[];
  viewingOther: boolean;
}) {
  return (
    <>
      {manager && (
        <>
          <div className="team-header-row">
            <ManagerAvatar manager={manager} />
            <div>
              <h2>{viewingOther && "Viewing "}{manager.teamName || manager.displayName || "Team"}</h2>
              <p className="muted small">
                {[manager.teamName ? manager.displayName : "", record].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>
          {teams.length > 1 && (
            <div className="room-toolbar">
              <label className="lens-picker">
                <span>Viewing</span>
                <LeagueSelect selectedValue={rosterId} data-change="lens-roster" aria-label="Choose a roster to view">
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                      {String(t.id) === mine ? " (you)" : ""}
                    </option>
                  ))}
                </LeagueSelect>
              </label>
              {viewingOther && (
                <button type="button" className="ghost-btn" data-action="lens-me">
                  Back to my team
                </button>
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}
function PlayerLink({ id, name }: { id: string; name: string }) {
  return /^player:\d+$/.test(id) ? (
    <button type="button" className="link-btn player-link" data-action="open-player" data-asset-id={id}>
      {name}
    </button>
  ) : (
    <>{name}</>
  );
}
export function TeamHighlights({ cards }: { cards: { playerId: string; name: string; title: string; why: string }[] }) {
  const [all, setAll] = useState(false);
  const visible = all ? cards : cards.slice(0, 4);
  return (
    <>
      {visible.map((card) => (
        <article className="team-superlative" key={card.title}>
          <span className="face-link" data-action="open-player" data-asset-id={`player:${card.playerId}`}>
            <PlayerFace playerId={card.playerId} name={card.name} size="md" />
          </span>
          <div>
            <p className="eyebrow">{card.title}</p>
            <h3>
              <PlayerLink id={`player:${card.playerId}`} name={card.name} />
            </h3>
            <p className="muted small">{card.why}</p>
          </div>
        </article>
      ))}
      {cards.length > 4 && (
        <button type="button" className="ghost-btn" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? "Show fewer" : `Show all ${cards.length}`}
        </button>
      )}
    </>
  );
}

interface Pick {
  id: string;
  name: string;
  season: string;
  hint: string;
  value: string;
}
function PickRows({ picks }: { picks: Pick[] }) {
  return (
    <>
      <h3 className="sheet-heading">Draft picks</h3>
      {picks.length ? (
        picks.map((p) => (
          <div className="sheet-row pick" key={p.id}>
            <span className="sheet-slot">{p.season}</span>
            <div className="sheet-player">
              <strong>{p.name}</strong>
              {p.hint && <span className="pick-value-hint">{p.hint}</span>}
            </div>
            <span className="sheet-value mono">{p.value}</span>
          </div>
        ))
      ) : (
        <p className="muted small">No draft picks owned.</p>
      )}
    </>
  );
}
interface DirectoryRow {
  id: string;
  name: string;
  position: string;
  team: string;
  value: string;
  gap: { name: boolean; position: boolean; team: boolean };
}
export function RosterDirectory({
  players,
  picks,
  loading,
  failed,
}: {
  players: DirectoryRow[];
  picks: Pick[] | null;
  loading: boolean;
  failed: boolean;
}) {
  const pending = (
    <span className="meta-pending" aria-hidden="true">
      …
    </span>
  );
  return (
    <>
      {failed && (
        <p className="muted small roster-names-note">
          Player names unavailable. Values are available.{" "}
          <button type="button" className="ghost-btn roster-names-retry" data-action="retry-player-metadata">
            Retry
          </button>
        </p>
      )}
      <div className="sheet-grid">
        <section className="sheet-column" aria-busy={loading || undefined}>
          <h3 className="sheet-heading">Roster</h3>
          {loading && <span className="sr-only">Loading player</span>}
          {failed && <span className="sr-only">Player details unavailable</span>}
          {players.length ? (
            players.map((p) => {
              const name = p.gap.name ? (failed ? "Details unavailable" : pending) : p.name;
              const position = p.gap.position ? (failed ? "" : pending) : p.position;
              const team = p.gap.team ? (failed ? "" : pending) : p.team;
              return (
                <div key={p.id} className={`sheet-row directory-row${loading ? " loading-row" : ""}`}>
                  <div className="sheet-player">
                    <PlayerFace playerId={p.id} name={p.gap.name ? "" : p.name} />
                    <strong>{name}</strong>
                    {(position || team) && (
                      <span>
                        {position}
                        {position && team ? " · " : ""}
                        {team}
                      </span>
                    )}
                  </div>
                  <span className="sheet-value mono">{p.value}</span>
                </div>
              );
            })
          ) : (
            <p className="muted small">No players on this roster.</p>
          )}
          {picks && <PickRows picks={picks} />}
        </section>
      </div>
    </>
  );
}

interface Player {
  id: string;
  assetId: string;
  slot: string;
  flagged: boolean;
  name: string;
  nickname?: string;
  meta: string;
  injury?: string;
  value: number;
  tier?: { label: string };
  trend: ComponentProps<typeof ValueTrend>["trend"];
  points?: string;
}
function RosterRow({ player: p }: { player: Player }) {
  const face = <PlayerFace playerId={p.id} name={p.name} />;
  return (
    <div className={`sheet-row${p.flagged ? " flagged" : ""}`} data-player-id={p.id}>
      <span className="sheet-slot">{p.slot}</span>
      <div className="sheet-player">
        {/^player:\d+$/.test(p.assetId) ? (
          <span className="face-link" data-action="open-player" data-asset-id={p.assetId}>
            {face}
          </span>
        ) : (
          face
        )}
        <strong>
          <PlayerLink id={p.assetId} name={p.name} />
          {p.nickname && (
            <>
              {" "}
              <em className="nickname">“{p.nickname}”</em>
            </>
          )}
        </strong>
        {(p.meta || p.injury) && (
          <span>
            {p.meta}
            {p.meta && p.injury && " · "}
            {p.injury && <span className="injury">{p.injury}</span>}
          </span>
        )}
      </div>
      <span className="sheet-metrics">
        <span className="dynasty-chip" title="Value">
          <small>Value</small>
          <strong className="mono">{formatNumber(p.value)}</strong>
          {p.tier && (
            <span className="value-tier">
              <span aria-hidden="true">{p.tier.label}</span>
              <span className="sr-only">Dynasty player value tier: {p.tier.label}</span>
            </span>
          )}
          <ValueTrend trend={p.trend} />
        </span>
        {p.points && (
          <span className="season-points" title="Fantasy points this season, final weeks only, on any team">
            {p.points} pts
          </span>
        )}
      </span>
    </div>
  );
}
export function RosterSheet({
  stats,
  freshness,
  caveat,
  groups,
  picks,
}: {
  stats: { label: string; value: string; note?: string }[];
  freshness: ValueUpdate;
  caveat?: string;
  groups: { position: string; players: Player[] }[];
  picks: Pick[] | null;
}) {
  const players = groups.flatMap(group => group.players);
  const starters = players.filter(player => player.slot === "Start");
  const bench = players.filter(player => player.slot !== "Start");
  const reserves = bench.some(player => player.slot !== "Bench");
  return (
    <>
      <p className="muted small">Badges show the lineup set in Sleeper.</p>
      <div className="sheet-grid">
        <section className="sheet-column">
          <h3 className="sheet-heading">Starters · {starters.length}</h3>
          {starters.map(player => <RosterRow key={player.id} player={player} />)}
          {!starters.length && <p className="muted">No starters set in Sleeper.</p>}
        </section>
        <section className="sheet-column">
          <h3 className="sheet-heading">{reserves ? "Bench and reserves" : "Bench"} · {bench.length}</h3>
          {bench.map(player => <RosterRow key={player.id} player={player} />)}
          {picks && <PickRows picks={picks} />}
        </section>
      </div>
      <h3 id="team-value" tabIndex={-1}>Roster value</h3>
      <div className="sheet-summary">
        {stats.map((s) => (
          <section className="power-stat" key={s.label}>
            <span>{s.label}</span>
            <strong>{s.value}</strong>
            {s.note && <small className="power-stat-rank">{s.note}</small>}
          </section>
        ))}
      </div>
      <ValuesFreshness status={freshness} />
      {caveat && <p className="muted small calc-market-caveat">{caveat}</p>}
    </>
  );
}
