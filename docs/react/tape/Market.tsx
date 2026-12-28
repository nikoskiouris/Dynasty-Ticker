import { useState } from "react";
import { formatNumber } from "../../modules/html.js";
import { playerPathname } from "../../modules/history-route.js";
import { roundPrice } from "../../modules/price-units.js";
import type { RankRow } from "../rankings/types";
import { dealHref, type Deal, type Tape } from "./sample";
import { CompareOffer, readOffer } from "./CompareOffer";
import { Portrait } from "./Portrait";
import s from "./Tape.module.css";

type Select = (row: RankRow) => void;
type Props = { team: 1 | 2; asset: RankRow; tape: Tape; offer: string | null; select: Select; updateOffer: (rows: RankRow[]) => void };
const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const names = (rows: RankRow[]) => rows.map(row => row.name).join(" + ");
const total = (rows: RankRow[]) => rows.every(row => row.value > 0)
  ? roundPrice(rows.reduce((sum, row) => sum + row.value, 0)) : null;

function orient(deals: Deal[], asset: RankRow) {
  const includes = (side: RankRow[]) => side.some(row => row.assetId === asset.assetId);
  return deals.filter(deal => deal.sides.some(includes)).map(deal => {
    const [a, b] = deal.sides;
    // A generic pick can appear on both sides. Never use that ambiguous
    // observation as a standalone sale of the round.
    const sides: Deal["sides"] = includes(a) ? [a, b] : [b, a];
    return { ...deal, sides, href: sides[0] === a ? deal.href : dealHref(sides), solo: sides[0].length === 1 && !includes(sides[1]) };
  });
}

function Side({ rows, team, asset, select, assets }: { rows: RankRow[]; team: 1 | 2; assets: Tape["assets"]; asset: RankRow; select: Select }) {
  const value = total(rows);
  return <div className={s.side}>
    <strong className={s.receiver}>Team {team} received</strong>
    {rows.map((row, i) => {
      const content = <><Portrait row={row}/><span>{row.name}</span><small>{row.value > 0 ? formatNumber(row.value) : "—"}</small></>;
      return row.assetId === asset.assetId || !assets.has(row.assetId)
        ? <div className={s.piece} key={i}>{content}</div>
        : <button className={s.piece} key={i} onClick={() => select(row)} title={"See trades for " + row.name}>{content}</button>;
    })}
    {rows.length > 1 && <div className={s.sum}>Total <strong>{value ? formatNumber(value) : "—"}</strong></div>}
  </div>;
}

function Receipt({ deal, asset, select, tape, team, pinned }: Pick<Props, "asset" | "select" | "tape" | "team"> & { deal: Deal; pinned: boolean }) {
  // Keep the selected asset first for chart math, but match the incoming offer in both the receipt and calculator.
  const sides: Deal["sides"] = team === 2 ? [deal.sides[1], deal.sides[0]] : deal.sides;
  const href = team === 2 ? dealHref(sides) : deal.href;
  return <article className={s.receipt} data-pinned={pinned}>
    <header>
      <a href={deal.source} target="_blank" rel="noopener noreferrer" title="View original league trade">
        {date.format(deal.accepted)} · Sleeper ↗
      </a>
      {href ? <a className={s.price} href={href} target="_blank" rel="noopener noreferrer">Open calculator ↗</a>
        : <span>Missing DT value</span>}
    </header>
    <div className={s.exchange}>
      <Side rows={sides[0]} team={1} select={select} asset={asset} assets={tape.assets}/>
      <svg aria-label="in exchange for" role="img" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M2 8h19l-5-5m6 13H3l5 5"/>
      </svg>
      <Side rows={sides[1]} team={2} select={select} asset={asset} assets={tape.assets}/>
    </div>
  </article>;
}

interface Bar { id: string; label: string; value: number }
function ReturnChart({ asset, bars, selected, pin, offer }: {
  asset: RankRow; bars: Bar[]; selected: string; pin: (id: string) => void; offer: Bar | null;
}) {
  const [hover, setHover] = useState("");
  const peak = Math.max(asset.value, ...bars.map(bar => bar.value), offer?.value || 0);
  const height = (v: number) => (v * 88 / peak) + "%";
  const current = bars.find(bar => bar.id === (hover || selected));
  const below = bars.filter(bar => offer && bar.value < offer.value).length;
  const above = bars.filter(bar => offer && bar.value > offer.value).length;
  const premium = bars.filter(bar => bar.value > asset.value).length;
  const position = bars.findIndex(bar => bar.id === selected);
  function step(direction: number) {
    setHover("");
    const start = position < 0 && direction < 0 ? 0 : position;
    pin(bars[(start + direction + bars.length) % bars.length].id);
  }
  const points = offer ? [...bars, offer].sort((a, b) => a.value - b.value) : bars;
  return <>
    <div className={s.chartTitle}>
      <h3>What managers paid</h3>
      <span>{bars.length} priced solo {bars.length === 1 ? "trade" : "trades"}</span>
    </div>
    <div className={s.chart} role="group" aria-label="Returns by current DT value, lowest to highest">
      <div className={s.plot} data-labels={points.length <= 11} onMouseLeave={() => setHover("")}>
        {points.map(bar => {
          const style = { height: height(bar.value) };
          if (bar === offer) return <div key="offer" className={s.offerBar}><i style={style}><span>{formatNumber(bar.value)}</span></i></div>;
          return <button key={bar.id} className={s.bar} aria-label={bar.label + ", " + formatNumber(bar.value)}
            tabIndex={bar === bars[Math.max(0, position)] ? 0 : -1}
            onKeyDown={e => {
              if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
              e.preventDefault();
              const buttons = e.currentTarget.parentElement!.querySelectorAll("button");
              const next = (bars.indexOf(bar) + (e.key === "ArrowLeft" ? -1 : 1) + bars.length) % bars.length;
              buttons[next].focus();
              pin(bars[next].id);
            }}
            aria-pressed={bar.id === selected} data-lit={current === bar} data-above={bar.value >= asset.value}
            onMouseEnter={() => setHover(bar.id)} onFocus={() => setHover(bar.id)} onBlur={() => setHover("")}
            onClick={() => { setHover(""); pin(bar.id === selected ? "" : bar.id); }}>
            <i style={style}><span>{formatNumber(bar.value)}</span></i>
          </button>;
        })}
      </div>
      <div className={s.reference} style={{ bottom: height(asset.value) }}>
        <span>DT {formatNumber(asset.value)}</span>
      </div>
    </div>
    <div className={s.inspector}>
      <div className={s.readout} aria-live="polite">
        {current ? <><strong>{formatNumber(current.value)}</strong> {current.label}</>
          : <><strong>{formatNumber(bars[0].value)}{bars.length > 1 && " – " + formatNumber(bars[bars.length - 1].value)}</strong>
          <span>{premium} of {bars.length} above current DT value · Select a bar</span></>}
      </div>
      {bars.length > 1 && <div className={s.arrows}>
        <button onClick={() => step(-1)} aria-label="Previous return">←</button>
        <button onClick={() => step(1)} aria-label="Next return">→</button>
      </div>}
    </div>
    {offer && <div className={s.offer} role="status">
      <strong>Offer · {formatNumber(offer.value)}</strong> {offer.label}
      <p>{below} below this offer · {above} above · {bars.length - below - above} tied</p>
    </div>}
  </>;
}

export function Market({ asset, tape, team, offer, select, updateOffer }: Props) {
  const [mode, setMode] = useState("All");
  const [filter, setFilter] = useState("");
  const [limit, setLimit] = useState(6);
  const [selected, setSelected] = useState("");
  const deals = orient(tape.trades, asset);
  const solo = deals.filter(deal => deal.solo);
  const bars = solo.flatMap(({ id, sides, href }) => {
    const value = total(sides[1]);
    return href && value ? [{ id, label: names(sides[1]), value }] : [];
  }).sort((a, b) => a.value - b.value);
  const rows = readOffer(offer, asset, tape);
  const offerPoint = rows.length ? { id: "offer", label: names(rows), value: total(rows)! } : null;
  const tabs = [["All", deals.length], ["Solo", solo.length], ["Bundles", deals.length - solo.length]] as const;
  const visible = deals.filter(({ solo, sides }) => (mode === "All" || (mode === "Solo") === solo)
    && (!filter || sides[1].some(row => row.position === filter)));
  const pinned = visible.find(deal => deal.id === selected);
  const shown = pinned ? [pinned, ...visible.filter(deal => deal !== pinned)] : visible;
  function change(nextMode: string, nextFilter: string, id = "") {
    setMode(nextMode);
    setFilter(nextFilter);
    setSelected(id);
    setLimit(6);
  }
  return <>
    <section className={s.hero} aria-label={"Trades for " + asset.name}>
      <header>
        <Portrait row={asset} />
        <div>
          <h2>{asset.playerId
            ? <a href={playerPathname(asset.playerId, asset.name)}>{asset.name} <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M2 14 14 2M3 2h11v11" />
            </svg></a>
            : asset.name}</h2>
          <p>{asset.playerId ? [asset.boardRank || asset.position, asset.team].filter(Boolean).join(" · ") : "Rookie pick · Any slot"} · {deals.length} {deals.length === 1 ? "deal" : "deals"}</p>
        </div>
        <div className={s.value}>
          <strong>{asset.value > 0 ? formatNumber(asset.value) : "—"}</strong>
          <span>DT value</span>
        </div>
      </header>
      {bars.length > 0 ?
        <ReturnChart bars={bars} asset={asset} selected={selected} pin={id => change("All", "", id)} offer={offerPoint} />
        : <p className={s.empty}>{!deals.length ? "No trades for this asset in the sample."
          : "No fully priced solo trades to chart. See the completed deals below."}</p>}
      {offer !== null && (!offerPoint || !bars.length) && <p className={s.empty}>This offer can’t be compared with the available trades.</p>}
      {(bars.length > 0 || rows.length > 0) && <CompareOffer team={team} tape={tape} asset={asset} rows={rows} update={updateOffer} />}
    </section>
    {deals.length > 0 && <>
      <div className={s.controls}>
        <div className={s.tabs} role="group" aria-label="Selected asset traded alone or with other assets">
          {tabs.map(([label, count]) => <button key={label} aria-pressed={mode === label}
            onClick={() => change(label, filter)}>{label} <span>{count}</span></button>)}
        </div>
        <select id="tape-return-type" aria-label="Filter by assets in return" value={filter} onChange={e => change(mode, e.target.value)}>
          <option value="">All returns</option>
          {["QB", "RB", "WR", "TE", "PICK"].map(type =>
            <option value={type} key={type}>With {type === "PICK" ? "picks" : type}</option>)}
        </select>
      </div>
      <div className={s.meta} role="status">
        <span>{pinned ? "Selected trade" : filter ? visible.length + " matches" : "Newest first"} · Pick slots unknown</span>
        {pinned && <button onClick={() => setSelected("")}>Clear selection ×</button>}
        <span>DT values · {date.format(new Date(tape.boardDate))}</span>
      </div>
      {!shown.length && <p>No trades match these filters. <button onClick={() => change("All", "")}>Clear filters</button></p>}
      {shown.slice(0, limit).map(deal =>
        <Receipt key={deal.id} deal={deal} asset={asset} team={team} tape={tape} select={select} pinned={deal === pinned}/>)}
      {limit < shown.length && <button className={s.more} onClick={() => setLimit(limit + 10)}>Show more trades ({shown.length - limit} left)</button>}
    </>}
  </>;
}
