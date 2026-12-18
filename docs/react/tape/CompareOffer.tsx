import { useRef, useState } from "react";
import { filterRankRows } from "../../modules/ranks.js";
import { formatNumber } from "../../modules/html.js";
import { SHARE_MAX_SIDE } from "../../modules/trade-share.js";
import type { RankRow } from "../rankings/types";
import { dealHref, type Tape } from "./sample";
import { Portrait } from "./Portrait";
import s from "./Tape.module.css";

export function readOffer(offer: string | null, asset: RankRow, tape: Tape) {
  const rows: RankRow[] = [];
  if (!offer || offer.length > 512) return rows;
  for (const id of offer.split(",")) {
    const row = tape.assets.get(id);
    if (!row || row.value <= 0 || row === asset || (row.kind === "player" && rows.includes(row))) return [];
    rows.push(row);
  }
  return rows;
}

export function CompareOffer({ tape, asset, rows, update, team }: {
  team: 1 | 2;
  tape: Tape; asset: RankRow; rows: RankRow[]; update: (rows: RankRow[]) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const matches: RankRow[] = query.trim() ? filterRankRows(Array.from(tape.assets.values()), { query })
    .filter(row => row.value > 0 && row.assetId !== asset.assetId && tape.assets.has(row.assetId)
      && (row.kind === "pick" || !rows.some(r => r.assetId === row.assetId))).slice(0, 5) : [];

  function add(row: RankRow) {
    update([...rows, row]);
    setQuery("");
    input.current?.focus();
  }
  return <div className={s.compare}>
    <div className={s.tools}>
      <button aria-expanded={editing} onClick={() => { setEditing(!editing); setQuery(""); }}>
        {editing ? "Done" : rows.length ? "Edit offer" : "+ Compare an offer"}
      </button>
      {rows.length > 0 && <>
        <button onClick={() => { update([]); setQuery(""); }}>Clear offer</button>
        <a href={dealHref(team === 2 ? [rows, [asset]] : [[asset], rows])}>Open in calculator →</a>
      </>}
    </div>
    {rows.length > 0 && <p>Team {team} receives {asset.name}. Team {3 - team} receives {rows.map(r => r.name).join(" + ")}.</p>}
    {editing && <div className={s.editor}>
      {rows.map((row, i) => <button className={s.chip} key={i} aria-label={"Remove " + row.name}
        onClick={() => update(rows.filter((_, j) => i !== j))}>{row.name} ×</button>)}
      {rows.length < SHARE_MAX_SIDE && <>
        <input id="tape-offer" autoFocus type="search" ref={input} value={query} onChange={e => setQuery(e.target.value)}
          aria-label={"Add to offer for " + asset.name} placeholder="Add a player or pick"
          onKeyDown={e => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing && matches.length) add(matches[0]);
            if (e.key === "Escape" && !query) setEditing(false);
          }} />
        {matches.map(row => <button className={s.piece} key={row.assetId} onClick={() => add(row)}>
          <Portrait row={row} /><span>{row.name}</span><small>{formatNumber(row.value)} ＋</small>
        </button>)}
        {query.trim() && !matches.length && <p role="status">No eligible matches. Try a last name or pick year.</p>}
      </>}
      <p>Current DT totals before roster-space credit. Picks use the whole round.</p>
    </div>}
  </div>;
}
