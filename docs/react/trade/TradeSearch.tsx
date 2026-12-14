import { createRef, useImperativeHandle, useRef, useState } from "react";
import { PlayerFace } from "../PlayerFace";
import type { Side } from "../../modules/draft-reducer";

export interface SearchRow {
  assetId: string;
  assetType: "pick" | "player";
  name: string;
  leagueId?: string;
  playerId: string;
  detail: string;
}
interface SearchProps {
  placeholder: string;
  maxLength: number;
  receivingSide: Side;
  suggest(query: string): { rows: SearchRow[]; matches: number };
  onTyping(): void;
  showExamples?: boolean;
}
const team = (side: Side) => (side === "right" ? "Team 1" : "Team 2");
export const tradeSearch = createRef<{ refresh(): void; dismiss(): void }>();

export function TradeSearch({ placeholder, maxLength, receivingSide, suggest, onTyping, showExamples }: SearchProps) {
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState("");
  const { rows, matches } = open ? suggest(query) : { rows: [], matches: 0 };
  const index = rows.findIndex((row) => row.assetId === activeId);
  const opposite = receivingSide === "right" ? "left" : "right";
  const refresh = () => {
    const value = input.current?.value.trim() || "";
    if (value !== query) setActiveId("");
    setQuery(value);
    setOpen(true);
  };
  const dismiss = () => {
    setOpen(false);
    setActiveId("");
  };
  useImperativeHandle(tradeSearch, () => ({ refresh, dismiss }));
  let status = "";
  if (open && rows.length)
    status = `${rows.length} ${rows.length === 1 ? "option" : "options"}. Enter adds to ${team(receivingSide)}. Shift Enter adds to ${team(opposite)}.`;
  else if (open && matches) status = "Already in this trade.";
  else if (open && query) status = "No matching assets. Enter to interpret a whole trade.";

  return (
    <section className="talk-box smart-trade-search" aria-labelledby="trade-talk-label">
      <form
        className="talk-form"
        data-trade-talk=""
        noValidate
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) dismiss();
        }}
      >
        <label id="trade-talk-label" htmlFor="trade-talk-input">
          Search for a player or pick, or enter both sides of an offer
        </label>
        <div className="talk-row">
          <span className="board-search-field">
            <input
              ref={input}
              id="trade-talk-input"
              name="say"
              type="text"
              role="combobox"
              aria-autocomplete="list"
              aria-haspopup="grid"
              aria-expanded={Boolean(rows.length)}
              aria-controls="smart-trade-list"
              aria-activedescendant={index >= 0 ? `smart-option-${index}` : undefined}
              data-input="smart-trade"
              maxLength={maxLength}
              placeholder={placeholder}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              onFocus={refresh}
              onInput={(event) => {
                if (!(event.nativeEvent as InputEvent).isComposing) {
                  refresh();
                  onTyping();
                }
              }}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === "Escape") {
                  if (rows.length) event.preventDefault();
                  dismiss();
                } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                  event.preventDefault();
                  const options = open ? rows : suggest(input.current?.value.trim() || "").rows;
                  if (!open) refresh();
                  if (!options.length) return;
                  const down = event.key === "ArrowDown";
                  const next =
                    index < 0
                      ? down
                        ? 0
                        : options.length - 1
                      : (index + (down ? 1 : -1) + options.length) % options.length;
                  setActiveId(options[next].assetId);
                  requestAnimationFrame(() =>
                    list.current?.children[next]?.scrollIntoView({ block: "nearest" })
                  );
                } else if (
                  event.key === "Enter" &&
                  rows.length &&
                  !/\b(for|offered|receive|give|swap)\b/i.test(input.current?.value || "")
                ) {
                  event.preventDefault();
                  list.current?.children[Math.max(index, 0)]
                    ?.querySelector<HTMLButtonElement>(
                      `[data-side="${event.shiftKey ? opposite : receivingSide}"]`
                    )
                    ?.click();
                }
              }}
            />
          </span>
          <button type="submit" className="talk-send">
            Check
          </button>
        </div>
        <div
          ref={list}
          id="smart-trade-list"
          className="smart-trade-list"
          role="grid"
          aria-label="Matching players and picks"
          hidden={!rows.length}
        >
          {rows.map((row, i) => (
            <div
              key={row.assetId}
              id={`smart-option-${i}`}
              className="smart-trade-option"
              role="row"
              aria-selected={row.assetId === activeId}
            >
              <span role="gridcell">
                <PlayerFace playerId={row.playerId} name={row.name} size="sm" />
              </span>
              <span role="gridcell" className="smart-trade-name">
                {row.name} <small>{row.detail}</small>
              </span>
              {(["right", "left"] as const).map((side) => (
                <span key={side} role="gridcell">
                  <button
                    type="button"
                    className="calc-item smart-trade-add"
                    data-action="smart-add"
                    data-side={side}
                    data-asset-id={row.assetId}
                    data-name={row.name}
                    data-kind={row.assetType}
                    data-league-id={row.leagueId || undefined}
                    aria-label={`Add ${row.name} to ${team(side)}`}
                  >
                    → {team(side)}
                  </button>
                </span>
              ))}
            </div>
          ))}
        </div>
        <span
          id="smart-trade-count"
          className={rows.length || !matches ? "sr-only" : undefined}
          role="status"
          aria-live="polite"
        >
          {status}
        </span>
      </form>
      {showExamples && !query && (
        <div className="trade-examples">
          <p>Type an offer above, or add players to each side.</p>
          {["Gibbs for Nabers + 2027 1st", "Jared Goff for 2027 2nd"].map((offer) => (
            <button
              key={offer}
              type="button"
              className="ghost-btn"
              onClick={() => {
                if (!input.current) return;
                input.current.value = offer;
                input.current.form?.requestSubmit();
              }}
            >
              Try: {offer}
            </button>
          ))}
        </div>
      )}
      <p id="talk-toast" className="sr-only" role="status" hidden />
    </section>
  );
}
