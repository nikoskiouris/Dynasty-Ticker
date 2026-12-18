import { useEffect, useRef, useState } from "react";
import { PlayerFace } from "../PlayerFace";
import type { Asset, Side } from "../../modules/draft-reducer";

export interface SearchRow extends Asset {
  playerId: string;
  detail: string;
}
interface SearchProps {
  side: Side;
  team: string;
  empty: boolean;
  suggest(query: string): { rows: SearchRow[]; matches: number };
  onAdd(side: Side, asset: Asset): boolean;
}

export function TradeSearch({ side, team, empty, suggest, onAdd }: SearchProps) {
  const list = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  useEffect(() => {
    if (empty) setQuery("");
  }, [empty]);
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState("");
  const { rows, matches } = open ? suggest(query.trim()) : { rows: [], matches: 0 };
  const index = rows.findIndex((row) => row.assetId === activeId);
  const listId = `trade-options-${side}`;
  const dismiss = () => {
    setOpen(false);
    setActiveId("");
  };
  const add = (row: SearchRow, destination = side) => {
    if (onAdd(destination, row)) setQuery("");
    dismiss();
  };
  let status = "";
  if (open && rows.length)
    status = `${rows.length} ${rows.length === 1 ? "option" : "options"}. Enter adds to ${team}. Shift Enter adds to the other team.`;
  else if (open && matches) status = "Already in this trade.";
  else if (open && query.trim()) status = "No matching player or pick.";

  return (
    <div className="smart-trade-search">
      <span className="board-search-field">
        <input
          id={`trade-search-${side}`}
          type="search"
          role="combobox"
          aria-label={`Add player or pick to ${team}`}
          aria-autocomplete="list"
          aria-expanded={Boolean(rows.length)}
          aria-controls={listId}
          aria-activedescendant={index >= 0 ? `${listId}-${index}` : undefined}
          placeholder="Add player or pick"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          value={query}
          onFocus={() => setOpen(true)}
          onBlur={dismiss}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveId("");
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Escape") {
              if (rows.length) event.preventDefault();
              dismiss();
            } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
              event.preventDefault();
              const options = open ? rows : suggest(query.trim()).rows;
              setOpen(true);
              if (!options.length) return;
              const down = event.key === "ArrowDown";
              const next = index < 0
                ? down ? 0 : options.length - 1
                : (index + (down ? 1 : -1) + options.length) % options.length;
              setActiveId(options[next].assetId);
              requestAnimationFrame(() => list.current?.children[next]?.scrollIntoView({ block: "nearest" }));
            } else if (event.key === "Enter" && rows.length) {
              event.preventDefault();
              const opposite = side === "right" ? "left" : "right";
              add(rows[Math.max(index, 0)], event.shiftKey ? opposite : side);
            }
          }}
        />
      </span>
      <div ref={list} id={listId} className="smart-trade-list" role="listbox" aria-label={`${team} receives`} hidden={!rows.length}>
        {rows.map((row, i) => (
          <button
            key={row.assetId}
            id={`${listId}-${i}`}
            type="button"
            className="smart-trade-option"
            role="option"
            aria-selected={row.assetId === activeId}
            aria-label={`Add ${row.name} to ${team}, ${row.detail}`}
            tabIndex={-1}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => add(row)}
          >
            <PlayerFace playerId={row.playerId} name={row.name} size="sm" />
            <span className="smart-trade-name">
              {row.name} <small>{row.detail}</small>
            </span>
            <span className="smart-trade-add">+ {team}</span>
          </button>
        ))}
      </div>
      <span className={rows.length || !status ? "sr-only" : "trade-search-status"} role="status">
        {status}
      </span>
    </div>
  );
}
