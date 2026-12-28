import { AnalysisLink } from "../shell/AnalysisLinks";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatNumber } from "../../modules/html.js";
import { filterRankRows, readRankWatchlist } from "../../modules/ranks.js";
import { safeStorage } from "../../modules/safe-storage.js";
import { Portrait } from "./Portrait";
import type { RankRow } from "../rankings/types";
import { loadTape, type Tape } from "./sample";
import { tapeHref } from "./links";
import { Market } from "./Market";
import s from "./Tape.module.css";

function sampleIndex({ assets, trades }: Tape) {
  const counts = new Map<string, number>();
  for (const { sides } of trades) {
    for (const id of new Set(sides.flat().map(row => row.assetId))) {
      counts.set(id, (counts.get(id) || 0) + 1);
    }
  }
  const rows = Array.from(assets.values()).sort((a, b) =>
    (counts.get(b.assetId) || 0) - (counts.get(a.assetId) || 0) || b.value - a.value);
  // Start with the most traded of the board's top 24 players.
  const leaders = new Set(Array.from(assets.values()).filter(row => row.kind === "player").slice(0, 24));
  const featured = rows.find(row => leaders.has(row) && counts.has(row.assetId)) || rows[0];
  return { counts, rows, featured };
}

type SelectAsset = (row: RankRow) => void;
type Index = ReturnType<typeof sampleIndex>;

function Directory({ index, selected, select }: { index: Index; selected?: RankRow; select: SelectAsset }) {
  const [tab, setTab] = useState(selected?.kind === "pick" ? "Picks" : "Players");
  const readStars = () => readRankWatchlist(safeStorage("localStorage"));
  const [stars, setStars] = useState(readStars);
  useEffect(() => {
    const refresh = () => setStars(readStars());
    window.addEventListener("storage", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [limit, setLimit] = useState(20);
  const search = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const { rows, counts } = index;
  const matches: RankRow[] = query.trim()
    ? filterRankRows(rows, { query: query.replace(/\b(early|mid|late)\b/gi, "") })
    : rows.filter(row => tab === "Watchlist" ? stars.has(row.assetId) : row.kind === (tab === "Picks" ? "pick" : "player") && counts.has(row.assetId));
  function change(text: string) {
    setQuery(text);
    setLimit(20);
    results.current?.scrollTo(0, 0);
  }
  function choose(row: RankRow) {
    setOpen(false);
    change("");
    if (tab !== "Watchlist" || !stars.has(row.assetId)) setTab(row.kind === "pick" ? "Picks" : "Players");
    select(row);
  }
  return (
    <aside className={s.directory} data-open={open} aria-label="Find trades">
      <div className={s.search}>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" fill="none" strokeWidth="1.7">
          <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>
        </svg>
        <input id="tape-asset" ref={search} type="search" placeholder="Player or pick" aria-label="Search players or picks"
          value={query} onFocus={() => setOpen(true)} onChange={e => { change(e.target.value); setOpen(true); }}
          onKeyDown={e => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Enter" && query.trim() && matches.length) choose(matches[0]);
            if (e.key === "Escape") { setOpen(false); change(""); search.current?.blur(); }
          }} />
        <button type="button" aria-expanded={open} onClick={() => { change(""); setOpen(!open); }}>
          {open ? "Close" : "Browse"}
        </button>
      </div>
      <div className={s.menu}>
        {!query.trim() && <div className={s.tabs}>
          {["Players", "Picks", "Watchlist"].map(label =>
            <button key={label} aria-pressed={tab === label} onClick={() => { setTab(label); change(""); }}>{label}</button>)}
        </div>}
        <div className={s.columns}><span>{query.trim() ? "Results" : "Most traded"}</span><span>Deals</span></div>
        <div ref={results} className={s.results}>
          {matches.slice(0, limit).map(row => (
            <button className={s.item} key={row.assetId} aria-pressed={selected?.assetId === row.assetId} onClick={() => choose(row)}>
              <Portrait row={row} />
              <span><strong>{row.name}</strong><small>{row.kind === "pick" ? "Round " + row.round : [row.position, row.team].filter(Boolean).join(" · ")}</small></span>
              <b>{counts.get(row.assetId) || 0}</b>
            </button>
          ))}
          {!matches.length && <p role="status">{query.trim() ? "No matches. Try a last name or pick year."
            : tab === "Watchlist" ? <>Star a player or pick in <a href="/players">Rankings</a> to see their trades here.</> : "No recent trades."}</p>}
          {limit < matches.length && <button className={s.more} onClick={() => setLimit(limit + 20)}>Show more</button>}
        </div>
      </div>
    </aside>
  );
}

const fullDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

function Explorer({ tape }: { tape: Tape }) {
  const index = useMemo(() => sampleIndex(tape), [tape]);
  const [params, setParams] = useState(() => new URLSearchParams(location.search));
  const selected = tape.assets.get(params.get("asset") ?? index.featured.assetId);
  const team = params.get("team") === "2" ? 2 : 1;
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const back = () => setParams(new URLSearchParams(location.search));
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  useEffect(() => {
    document.title = [selected?.name, "Real Trades", "Dynasty Ticker"].filter(Boolean).join(" · ");
  }, [selected]);
  function select(row: RankRow) {
    const path = tapeHref(row.assetId);
    if (selected?.assetId !== row.assetId) history.pushState(null, "", path);
    setParams(new URLSearchParams(location.search));
    panel.current?.focus({ preventScroll: true });
    if ((panel.current?.getBoundingClientRect().top || 0) < 0) window.scrollTo({ top: 0, behavior: "instant" });
  }
  function updateOffer(rows: RankRow[]) {
    if (!selected) return;
    history.replaceState(null, "", tapeHref(selected.assetId, rows.map(row => row.assetId), team));
    setParams(new URLSearchParams(location.search));
  }
  return <>
    <header className={s.heading}>
      <div>
        <h1>Real Trades</h1>
        <p>{formatNumber(tape.trades.length)} completed Sleeper trades · 12-team Superflex PPR</p>
      </div>
      <div>
        <p>Sample through {fullDate.format(new Date(tape.asOf))}</p>
        <details>
          <summary>How it works</summary>
          <p>Two-team trades from {new Set(tape.trades.map(t => t.league)).size} dynasty leagues in the last 60 days. We omit trades involving FAAB or unidentified players. Pick slots are unknown. Each trade counts once per asset.</p>
          <p>Bars show what came back when the selected asset was traded alone. Totals use DT values from {fullDate.format(new Date(tape.boardDate))}, before roster-space credit. Only fully priced trades appear on the chart.</p>
          <p>These examples don’t set DT values or predict what a manager will accept.</p>
          <AnalysisLink slug="reading-trade-tape">How to compare an offer with past returns</AnalysisLink>
        </details>
      </div>
    </header>
    <div className={s.layout}>
      <Directory index={index} selected={selected} select={select} />
      <div className={s.panel} ref={panel} tabIndex={-1}>
        {selected
          ? <Market key={selected.assetId} updateOffer={updateOffer} team={team} tape={tape} asset={selected} offer={params.get("offer")} select={select} />
          : <p role="status">This asset isn’t on the current board. Search for a player or pick.</p>}
      </div>
    </div>
  </>;
}

export function TradeTape() {
  const [data, setData] = useState<Tape | "failed" | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    loadTape().then(result => { if (active) setData(result); }, () => { if (active) setData("failed"); });
    return () => { active = false; };
  }, [attempt]);
  return <div className={s.tape} data-trade-tape="">
    {!data ? <p role="status">Loading completed trades…</p> : data === "failed" ?
      <p role="alert">Couldn’t load trades or values. <button onClick={() => { setData(null); setAttempt(attempt + 1); }}>Try again</button></p>
      : <Explorer tape={data} />}
  </div>;
}
