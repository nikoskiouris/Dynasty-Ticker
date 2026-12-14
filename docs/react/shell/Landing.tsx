import { useEffect, useRef, useState } from "react";
import { formatNumber } from "../../modules/html.js";
import { playerPathname } from "../../modules/history-route.js";
import { lastLeagueHref, readLastLeague } from "../../modules/last-league.js";
import { roundPrice } from "../../modules/price-units.js";
import { TRADE_TALK_MAX } from "../../modules/trade-talk.js";
import { fetchHistoryRows, fetchHistorySnapshot } from "../../modules/values.js";
import { ValueWindow } from "../ValueWindow";
import type { RankRow } from "../rankings/types";

type Prices = Record<string, number>;
type Preview = { rows: RankRow[]; asOf: string; previous?: Prices; season?: number };
type Props = Preview & { navigate?: (href: string) => void; failed?: boolean };
const examples = ["Gibbs for Nabers + 2027 1st", "Josh Allen for Mahomes + 2028 1st"];

// Only compare a closing board from the requested day. Never call an
// arbitrary older or newer observation a two-week move.
export function twoWeeksBefore(asOf: string, rows: { asOf: string; stamp: string }[]) {
  const time = Date.parse(asOf);
  if (!Number.isFinite(time)) return;
  const day = new Date(time - 14 * 86400000).toISOString().slice(0, 10);
  return rows.filter(row => row.asOf?.startsWith(day)).sort((a, b) => b.stamp.localeCompare(a.stamp))[0];
}

function Delta({ row, previous }: { row: RankRow; previous?: Prices }) {
  const before = previous?.[row.assetId];
  if (before == null || !Number.isFinite(before)) return <><span aria-hidden="true">—</span><span className="sr-only">No comparison</span></>;
  const delta = roundPrice(row.value - before);
  if (!delta) return <>0</>;
  return <span className={delta > 0 ? "dt-up" : "dt-down"}>
    <span aria-hidden="true">{delta > 0 ? "↑" : "↓"}</span>
    <span className="sr-only">{delta > 0 ? "Up" : "Down"}</span> {formatNumber(Math.abs(delta))}
  </span>;
}

export function ValuePreview({ rows, asOf, previous }: Preview) {
  return (
    <table className="dt-preview">
      <caption>Values as of <time dateTime={asOf}>{new Date(asOf).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</time></caption>
      <thead><tr><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">Value</th><th scope="col">2 weeks</th></tr></thead>
      <tbody>
        {rows.map(row => <tr key={row.assetId}>
          <td>{row.overallRank}</td>
          <th scope="row"><a href={playerPathname(row.playerId, row.name)}>
            {row.name}<small>{row.position} · {row.team || "FA"}</small>
          </a></th>
          <td><strong>{formatNumber(row.value)}</strong></td>
          <td><Delta row={row} previous={previous} /></td>
        </tr>)}
      </tbody>
    </table>
  );
}

const features = [
  ["Trade offers for your roster", "See what other teams could give you for a player.", ""],
  ["Your team, ranked", "Find your strongest positions and gaps in your lineup.", "/team"],
  ["League Almanac", "Look up champions and records to copy for the group chat.", "/history"],
];

export function Landing({ rows, asOf, previous, season, navigate, failed }: Props) {
  const field = useRef<HTMLInputElement>(null);
  const recent = readLastLeague();
  const [prices, setPrices] = useState(previous);

  useEffect(() => {
    if (!asOf) return;
    let active = true;
    setPrices(undefined);
    async function loadComparison() {
      const row = twoWeeksBefore(asOf, await fetchHistoryRows() ?? []);
      const snapshot = row && await fetchHistorySnapshot(row);
      if (active) setPrices(snapshot?.sf);
    }
    void loadComparison();
    return () => { active = false; };
  }, [asOf]);

  return <div className="dt-home">
    {recent && <a className="dt-return" href={lastLeagueHref(recent)}>Back to {recent.leagueName || "your league"} →</a>}
    <section className="dt-intro" aria-labelledby="home-heading">
      <div>
        <p className="dt-eyebrow">Dynasty fantasy football · Sleeper</p>
        <h1 id="home-heading" tabIndex={-1}>Is your trade fair? What should you do next?</h1>
        <p>Values 0–100 for players and picks, rest of this season + next two.</p>
        <div className="dt-doors">
          <a href="/leagues">Connect your Sleeper league</a>
          <a href="/trade">Check a trade</a>
        </div>
      </div>
      <form action="/trade" method="get" onSubmit={event => {
        if (!navigate) return;
        event.preventDefault();
        const say = field.current?.value.trim();
        if (say) navigate("/trade?" + new URLSearchParams({ say }));
      }}>
        <label htmlFor="home-offer">Check a trade in plain words</label>
        <input ref={field} name="say" id="home-offer" placeholder={examples[0]} maxLength={TRADE_TALK_MAX} required pattern=".*\S.*" />
        <div className="dt-tries">
          {examples.map(example => <button key={example} type="button" onClick={() => {
            if (!field.current) return;
            field.current.value = example;
            field.current.focus();
          }}>Try: {example}</button>)}
        </div>
        <button type="submit">See the verdict</button>
      </form>
    </section>
    <section className="dt-features" aria-label="Explore your league">
      {features.map(([name, explanation, path]) =>
        <a key={name} href={recent?.provider === "sleeper" ? `/l/${recent.leagueId}${path}` : "/leagues"}>
          <h2>{name} <span aria-hidden="true">→</span></h2>
          <p>{explanation}</p>
        </a>)}
    </section>
    <section className="dt-top" aria-labelledby="top-values-heading">
      <div>
        <h2 id="top-values-heading">Top dynasty values</h2>
        <a href="/players">All rankings →</a>
      </div>
      <ValueWindow season={season} />
      {rows.length ? <ValuePreview rows={rows} asOf={asOf} previous={prices} />
        : <p role="status">{failed ? "Values are unavailable. Open rankings to try again." : "Loading player values…"}</p>}
    </section>
  </div>;
}
