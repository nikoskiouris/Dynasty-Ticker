import styles from "./Calculator.module.css";
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { formatNumber } from "../../modules/html.js";
import { PlayerFace } from "../PlayerFace";
import { ValuesFreshness } from "../PlayerValue";
import { TradeSearch } from "./TradeSearch";
import { TradeExample } from "./TradeExample";
import { Receipts, type ReceiptProps } from "./Receipts";
import type { Side } from "../../modules/draft-reducer";

const methodology = "/methodology";
type Freshness = ComponentProps<typeof ValuesFreshness>["status"];
interface Token {
  uid: string;
  assetId: string;
  name: string;
  fallback: string;
  meta: string;
  playerId: string;
  price: string;
}
interface Pane {
  side: Side;
  team: string;
  tokens: Token[];
  total: string;
  extra: string;
  extraLabel: string;
}
interface Chip {
  assetId: string;
  name: string;
  assetType: string;
  side: Side;
  label?: string;
  resolve?: boolean;
  value?: number;
  leagueId?: string;
}
interface Turn {
  sticky: boolean;
  lines: string[];
  connectLine?: string;
  groups: { title: string; chips: Chip[] }[];
}
interface Slot {
  side: Side;
  uid: string;
  assetId: string;
  label: string;
  ariaLabel: string;
  choices: { id: string; label: string }[];
}
interface Comparison {
  headline: string;
  incomplete: boolean;
  leading: Side | "";
  packages: {
    side: Side;
    label: string;
    total: number;
    rows: { assetId: string; name: string; value: number; unpriced?: boolean }[];
  }[];
}
interface Addition {
  uids: Set<string>;
  expiresAt: number;
}
interface ScreenProps {
  addition: Addition | null;
  freshness: Freshness;
  legacy: boolean;
  dropped: string;
  notice: string;
  search: Omit<ComponentProps<typeof TradeSearch>, "side" | "team">;
  offer: { maxLength: number; onTyping(): void };
  turn?: Turn | { preview: { side: Side; assets: string[] }[] };
  connected: boolean;
  panes: Pane[];
  ready: boolean;
  hasAssets: boolean;
  maxSide: number;
  oversized: boolean;
  canShare: boolean;
  comparison: Comparison | null;
  incompleteMessage: string;
  explanation: string;
  verdictLabel: string;
  scale: { stop: number; label: string } | null;
  slots: Slot[];
  counter: string;
  adjustment?: { side: Side; assetId: string; name: string } | null;
  receipts: ReceiptProps;
  shared: null | { code: string; dated: boolean; notes: string[]; history: string[]; historicalDate: string };
  credit?: { side: Side; amount: number } | null;
}
export function BrokenShare() {
  return (
    <div className="share-broken" role="alert">
      <h3>This trade link is broken or expired</h3>
      <p>Ask the sender for a new link.</p>
      <a className="ghost-btn" href="/trade">
        Open Trade Calculator
      </a>
    </div>
  );
}
export function TradeLoading({ failed, kept }: { failed: boolean; kept: boolean }) {
  return (
    <p className="muted" role="status">
      {failed ? (
        <>
          Couldn't load model values.{kept ? " Your trade is kept." : ""}{" "}
          <button type="button" className="ghost-btn" data-action="retry-values">
            Try again
          </button>
        </>
      ) : (
        <>
          <span className="football-loader" aria-hidden="true" />
          Loading model values…
        </>
      )}
    </p>
  );
}
function DraftNotice({ notice, compact = false }: { notice: string; compact?: boolean }) {
  return (
    notice && (
      <div className="draft-notice" role="status">
        <p>{compact ? "Previous trade saved." : notice}</p>
        <div className="draft-notice-actions">
          <button type="button" className="ghost-btn" data-action="draft-restore">
            Restore draft
          </button>
          <button type="button" className="ghost-btn" data-action="draft-dismiss">
            Keep new
          </button>
        </div>
      </div>
    )
  );
}
function DraftPane({
  side, team, tokens, total, extra, extraLabel, added, search,
}: Pane & { added?: Set<string>; search: ScreenProps["search"] }) {
  const received = tokens.some(item => added?.has(item.uid));
  return (
    <section className={`calc-pane ${side === "left" ? "team-a" : "team-b"}`} data-draft-side={side} aria-label={`${team} receives`}>
      <header className="calc-pane-head">
        <div className="draft-pane-title">
          <h3>{team} receives</h3>
        </div>
        {tokens.length > 0 && <span className="draft-value-label">Value</span>}
      </header>
      <TradeSearch side={side} team={team} {...search} />
      <div className="calc-selected">
        {tokens.map((item) => (
          <span key={item.uid} className="selected-token" data-added={added?.has(item.uid) || undefined} data-uid={item.uid}>
            {(!item.playerId || !item.name) && <span className="token-face-blank" aria-hidden="true" />}
            {item.name || item.fallback ? (
              <span className={`selected-token-label${item.playerId && item.name ? " player-name" : ""}`}>
                {item.playerId && item.name && (
                  <PlayerFace playerId={item.playerId} name={item.name} size="sm" />
                )}
                {item.name && /^player:\d+$/.test(item.assetId) ? (
                  <button
                    type="button"
                    className="link-btn player-link player-name-text"
                    data-action="open-player"
                    data-asset-id={item.assetId}
                  >
                    {item.name}
                  </button>
                ) : (
                  <span className={item.playerId ? "player-name-text" : undefined}>
                    {item.name || item.fallback}
                  </span>
                )}
              </span>
            ) : (
              <span className="selected-token-label is-loading">
                <span className="name-skeleton" aria-hidden="true" />
                <span className="sr-only">Loading player name</span>
              </span>
            )}
            {item.meta && <span className="selected-token-meta">{item.meta}</span>}
            <span className="selected-token-price" title="Value">
              {item.price}
            </span>
            <button
              type="button"
              className="selected-token-remove"
              data-action="value-remove"
              data-side={side}
              data-uid={item.uid}
              aria-label={`Remove ${item.name || item.fallback || "asset"} from ${team}`}
            >
              <span aria-hidden="true">×</span>
            </button>
          </span>
        ))}
      </div>
      <div className="calc-pane-total">
        {extra && (
          <p className="trade-adjustment">
            <span>{extraLabel}</span>
            <span>+{extra}</span>
          </p>
        )}
        {total && (
          <p className="trade-total" data-added={received || undefined}>
            <span>{extra ? "Adjusted total" : "Total"}</span>
            <strong>{total}</strong>
          </p>
        )}
      </div>
    </section>
  );
}
function TalkLog({ turn, connected, hasAssets }: Pick<ScreenProps, "turn" | "connected" | "hasAssets">) {
  if (!turn) return null;
  if ("preview" in turn) {
    return (
      <section className="offer-preview" aria-label="Trade preview">
        <strong>{hasAssets ? "Preview · Applying replaces your current trade" : "Trade preview"}</strong>
        <div className="shared-packages">
          {turn.preview.map(({ side, assets }) => (
            <div key={side} className="shared-package" data-side={side}>
              <h3 className="shared-package-label">{teamName(side)} receives</h3>
              <ul className="shared-assets">
                {assets.map((name, i) => <li key={i} className="shared-asset">{name}</li>)}
              </ul>
            </div>
          ))}
        </div>
        <div className="calc-actions">
          <button type="button" className="ghost-btn" data-action="offer-swap">Swap preview</button>
          <button type="button" className="offer-apply" data-action="offer-apply">Apply trade</button>
        </div>
      </section>
    );
  }
  const lines = turn.sticky && turn.lines.length > 0;
  const connect = turn.connectLine && !connected;
  if (!lines && !connect && !turn.groups.length) return null;
  return (
    <div className="talk-turn">
      {lines && (
        <div className="talk-lines">
          {turn.lines.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>
      )}
      {connect && (
        <>
          <div className="talk-lines">
            <p>{turn.connectLine}</p>
          </div>
          <button type="button" className="talk-connect" data-action="draft-connect">
            Connect my league
          </button>
        </>
      )}
      {turn.groups.map((group, i) => (
        <div className="talk-choice" key={i} data-choice-index={i} role="group" aria-label={group.title}>
          <p className="talk-choice-title">{group.title}</p>
          <div className="talk-chips">
            {group.chips.map((chip, j) => (
              <button
                key={j}
                type="button"
                className="talk-chip"
                data-action={chip.resolve ? "talk-choose" : "talk-add"}
                data-side={chip.side}
                data-asset-id={chip.assetId}
                data-name={chip.name}
                data-kind={chip.assetType}
                data-league-id={chip.leagueId || undefined}
              >
                {chip.label || chip.name}
                {Boolean(chip.value) && (
                  <>
                    {" "}
                    <span className="talk-chip-value">{formatNumber(chip.value)}</span>
                  </>
                )}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
function Actions({ shared, hasAssets, ready, canShare, oversized, maxSide }: ScreenProps) {
  return (
    <div id="draft-actions" className="calc-actions">
      {hasAssets && (
        <>
          {shared && (
            <button type="button" className="shared-edit-btn" data-action="shared-edit">
              Make a counteroffer
            </button>
          )}
          {ready && !shared && (
            <button
              type="button"
              className="ghost-btn btn-sm trade-advice-btn"
              data-action="trade-advice-open"
            >
              Get trade advice
            </button>
          )}
          {canShare && (
            <button type="button" className="ghost-btn btn-sm calc-share" data-action="trade-share">
              Share trade
            </button>
          )}
          {shared ? (
            <a className="shared-new-link" href="/trade" data-action="shared-check-own">
              New trade
            </a>
          ) : (
            <>
              <button type="button" className="ghost-btn" data-action="draft-swap">
                Swap sides
              </button>
              <button type="button" className="ghost-btn" data-action="value-clear">
                Clear trade
              </button>
            </>
          )}
          {oversized && (
            <p className="muted small">
              Dated share links support up to {maxSide} assets per side. Copy the page address to share this
              offer at current prices.
            </p>
          )}
          <p className="calc-share-status" role="status" aria-live="polite" />
        </>
      )}
    </div>
  );
}
function Detail({ id, title, children }: { id: string; title: string; children?: ReactNode }) {
  return (
    <details hidden={!children} className="shared-detail" data-detail={id}>
      <summary>{title}</summary>
      <div className="shared-detail-body">{children}</div>
    </details>
  );
}
function Scale({ scale }: { scale: NonNullable<ScreenProps["scale"]> }) {
  return (
    <div
      className="trade-fairness-track"
      role="meter"
      aria-label="Trade fairness"
      aria-valuemin={0}
      aria-valuemax={6}
      aria-valuenow={scale.stop}
      aria-valuetext={scale.label}
    >
      <span
        className="trade-fairness-marker"
        style={{ left: `${(scale.stop / 6) * 100}%` }}
        aria-hidden="true"
      />
      {["Lopsided", "Unfair", "Close", "Even", "Close", "Unfair", "Lopsided"].map((label, i) => (
        <span
          key={i}
          className={`trade-fairness-stop${i === scale.stop ? " is-current" : ""}`}
          aria-hidden="true"
        >
          <span className="trade-scale-tier">{label}</span>
          {(i === 0 || i === 6) && (
            <>
              <abbr className="trade-scale-short" title="Lopsided">
                Lop.
              </abbr>
              <small>Team {i === 0 ? 1 : 2}</small>
            </>
          )}
        </span>
      ))}
    </div>
  );
}
function SharedBreakdown({ comparison, credit }: Pick<ScreenProps, "comparison" | "credit">) {
  return comparison?.packages.map((pkg) => (
    <section key={pkg.side} className="shared-math">
      <h3>{teamName(pkg.side)} receives</h3>
      <ul>
        {pkg.rows.map((row, i) => (
          <li key={i}>
            <span>{row.name}</span>
            <strong>{row.unpriced ? "Unavailable" : formatNumber(row.value)}</strong>
          </li>
        ))}
        {!comparison.incomplete && credit?.side === pkg.side && (
          <li>
            <span>Roster-space credit</span>
            <strong>+{formatNumber(credit.amount)}</strong>
          </li>
        )}
        <li>
          <span>Model total</span>
          <strong>{pkg.rows.some((row) => row.unpriced) ? "Unavailable" : formatNumber(pkg.total)}</strong>
        </li>
      </ul>
    </section>
  ));
}
function Details(props: ScreenProps) {
  const { shared, comparison, slots, counter, explanation, verdictLabel, scale, freshness, credit } = props;
  return (
    <div className={shared ? "shared-details" : "editor-details shared-details"} hidden={!comparison}>
      {comparison && <Receipts {...props.receipts} />}
      <Detail id="values" title={shared ? "Value breakdown" : "Verdict details"}>
        {shared ? (
          <>
            <SharedBreakdown comparison={comparison} credit={credit} />
            {credit && !comparison?.incomplete && (
              <p>
                The top asset earns a roster-space credit when the other package has more supporting value.
              </p>
            )}
            <ValuesFreshness status={freshness} />
            <a href={methodology}>Value methodology</a>
          </>
        ) : (
          explanation &&
          scale && (
            <>
              <p>
                <strong>{verdictLabel}</strong> · {explanation}
              </p>
              <Scale scale={scale} />
            </>
          )
        )}
      </Detail>
      <Detail id="picks" title="Change pick range">
        {slots.length > 0 &&
          slots.map((slot) => (
            <label className="pick-slot-control" key={slot.uid}>
              <span>{slot.label}</span>
              <select
                id={`pick-range-${slot.side}-${slot.uid}`}
                data-change="pick-slot"
                data-side={slot.side}
                data-uid={slot.uid}
                aria-label={slot.ariaLabel}
                defaultValue={slot.assetId}
                key={slot.assetId}
              >
                {slot.choices.map((choice) => (
                  <option key={choice.id} value={choice.id}>
                    {choice.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
      </Detail>
      <Detail id="counter" title="How to even it up">
        {counter && (
          <>
            <p>{counter}</p>
            {props.adjustment && (
              <button
                type="button"
                className="ghost-btn apply-adjustment"
                data-action="trade-advice-apply"
                data-side={props.adjustment.side}
                data-asset-id={props.adjustment.assetId}
                data-name={props.adjustment.name}
              >
                Add {props.adjustment.name} to {teamName(props.adjustment.side)}
              </button>
            )}
          </>
        )}
      </Detail>
      {shared && (
        <Detail id="history" title="Prices when shared">
          {shared.history.length > 0 &&
            shared.history.map((line, i) => (
              <p key={i}>
                {i === 0 && shared.historicalDate && (
                  <>
                    <strong>{shared.historicalDate}</strong> ·{" "}
                  </>
                )}
                {line}
              </p>
            ))}
        </Detail>
      )}
    </div>
  );
}
const teamName = (side: Side) => (side === "right" ? "Team 1" : "Team 2");

function VerdictSummary({
  comparison,
  label,
  shared,
  credit,
}: {
  comparison: Comparison;
  label: string;
  shared: ScreenProps["shared"];
  credit: ScreenProps["credit"];
}) {
  const Heading = shared ? "h1" : "h3";
  return (
    <>
      {shared && <p className="shared-model-label">{shared.dated ? "Current DT trade value" : "DT trade value"}</p>}
      <Heading id={shared ? "shared-trade-title" : undefined} className={styles.verdictTitle}>
        {comparison.incomplete ? (
          comparison.headline
        ) : (
          <>
            {label} trade <span className={styles.margin}>{comparison.headline}</span>
          </>
        )}
      </Heading>
      <dl className={styles.totals} aria-label="Trade value totals">
        {comparison.packages.map((pkg) => {
          const missing = pkg.rows.some((row) => row.unpriced);
          const adjustment = !comparison.incomplete && credit?.side === pkg.side ? credit.amount : 0;
          return (
            <div key={pkg.side} data-side={pkg.side}>
              <dt>{teamName(pkg.side)} receives</dt>
              <dd className={styles.points}>{missing ? "Unavailable" : formatNumber(pkg.total)}</dd>
              <dd className={styles.sideLabel}>{pkg.label}</dd>
              {adjustment > 0 && (
                <dd className={styles.credit}>Incl. +{formatNumber(adjustment)} roster-space credit</dd>
              )}
            </div>
          );
        })}
      </dl>
    </>
  );
}

export function Calculator(props: ScreenProps) {
  const { shared, comparison, freshness, addition } = props;
  const [expiredAt, setExpiredAt] = useState(0);
  useEffect(() => {
    if (!addition) return;
    const remaining = Math.max(0, addition.expiresAt - performance.now());
    const timer = window.setTimeout(() => setExpiredAt(addition.expiresAt), remaining);
    return () => window.clearTimeout(timer);
  }, [addition]);
  const added = addition && addition.expiresAt > expiredAt ? addition.uids : undefined;
  const emptyPane = props.panes.find(pane => !pane.tokens.length);
  if (shared && comparison) {
    const max = Math.max(...comparison.packages.map((pkg) => pkg.total));
    return (
      <article className="shared-glance" data-code={shared.code}>
        <header className="shared-glance-head" id="value-calc-verdict">
          <VerdictSummary
            comparison={comparison}
            label={props.verdictLabel}
            shared={shared}
            credit={props.credit}
          />
          <p className="shared-format">12-team Superflex · Full PPR</p>
          <div className="shared-price-notes">
            {shared.notes.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </header>
        <div className="shared-packages">
          {comparison.packages.map((pkg) => (
            <section
              key={pkg.side}
              className="shared-package"
              data-side={pkg.side}
              data-leading={pkg.side === comparison.leading}
              aria-label={`${teamName(pkg.side)} receives ${pkg.label}`}
            >
              <h2 className="shared-package-label">{teamName(pkg.side)} receives</h2>
              <ul className="shared-assets">
                {pkg.rows.map((row, j) => (
                  <li className="shared-asset" key={j}>
                    {row.assetId.startsWith("player:") ? (
                      <button
                        type="button"
                        className="link-btn player-link"
                        data-action="open-player"
                        data-asset-id={row.assetId}
                      >
                        {row.name}
                      </button>
                    ) : (
                      row.name
                    )}
                  </li>
                ))}
              </ul>
              {!comparison.incomplete && max > 0 && (
                <div className="shared-meter" aria-hidden="true">
                  <span style={{ width: `${(pkg.total / max) * 100}%` }} />
                </div>
              )}
            </section>
          ))}
        </div>
        <Actions {...props} />
        <div id="draft-notice">
          <DraftNotice notice={props.notice} compact />
        </div>
        <Details {...props} />
      </article>
    );
  }
  return (
    <>
      <div className="panel-heading calc-heading">
        <h2>Trade Calculator</h2>
        <div className="draft-basis" id="draft-basis">
          <div className="draft-basis-row">
            <p className="draft-format-fixed">12-team Superflex · Full PPR</p>
            {props.legacy && (
              <p className="muted">1QB link · Repriced with the current Superflex football model.</p>
            )}
          </div>
        </div>
        <ValuesFreshness status={freshness} />
      </div>
      <div id="value-calc-verdict" className="editor-verdict">
        {comparison ? (
          <>
            <VerdictSummary
              comparison={comparison}
              label={props.verdictLabel}
              shared={null}
              credit={props.credit}
            />
            {props.incompleteMessage && <p>{props.incompleteMessage}</p>}
          </>
        ) : (
          props.incompleteMessage ||
          (props.hasAssets && emptyPane && (
            <div role="status">
              <button type="button" className={styles.complete}
                onClick={() => document.getElementById(`trade-search-${emptyPane.side}`)?.focus()}>
                Add to {emptyPane.team} for a verdict ↓
              </button>
            </div>
          ))
        )}
      </div>
      <details className="shared-detail quick-offer">
        <summary>Type a trade</summary>
        <form className="talk-form" data-trade-talk="">
          <label id="trade-talk-label" htmlFor="trade-talk-input">
            “Gibbs for Nabers” sends Nabers to Team 1. Type “undo” to go back.
          </label>
          <div className="talk-row">
            <input
              id="trade-talk-input"
              aria-label="One-line trade or command"
              aria-describedby="trade-talk-label"
              name="say"
              type="text"
              placeholder="Gibbs for Nabers"
              maxLength={props.offer.maxLength}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              onInput={props.offer.onTyping}
            />
            <button type="submit" className="talk-send">Check offer</button>
          </div>
        </form>
        <div id="talk-log" className="talk-log" aria-live="polite">
          <TalkLog turn={props.turn} connected={props.connected} hasAssets={props.hasAssets} />
        </div>
      </details>
      <p id="talk-toast" className="sr-only" role="status" hidden />
      <div className={`calc-grid ${styles.grid}`}>
        {props.panes.map((pane) => (
          <DraftPane key={pane.side} {...pane} search={props.search} added={added} />
        ))}
      </div>
      <div id="draft-notice">
        {props.dropped && (
          <div className="share-broken" role="alert">
            <p>{props.dropped}</p>
          </div>
        )}
        <DraftNotice notice={props.notice} />
      </div>
      <Actions {...props} />
      <Details {...props} />
      {!props.hasAssets && (
        <details className="shared-detail">
          <summary>Example trade · Gibbs for two running backs</summary>
          <TradeExample />
        </details>
      )}
      <details className="shared-trade-about">
        <summary>How values work</summary>
        <p>
          Each asset is worth up to 100 points. Player values estimate production above a replacement starter through the next two seasons. Rookie
          pick values estimate the return from past draft classes with a discount for waiting.{" "}
          <a href={methodology}>Data sources and methodology</a>
        </p>
        <p>
          When one team gets the best asset and the other gets more value in supporting pieces, the first team
          gets a roster-space credit. It equals 10% of the smaller of those two value gaps.
        </p>
      </details>
    </>
  );
}
