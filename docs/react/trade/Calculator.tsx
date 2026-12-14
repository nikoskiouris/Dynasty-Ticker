import styles from "./Calculator.module.css";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { formatNumber } from "../../modules/html.js";
import { PlayerFace } from "../PlayerFace";
import { ValueWindow } from "../ValueWindow";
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
  unpriced?: boolean;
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
  balance?: string;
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
  search: ComponentProps<typeof TradeSearch>;
  turn?: Turn;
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
  scale: { position: number; label: string } | null;
  slots: Slot[];
  counter: string;
  receipts: ReceiptProps;
  shared: null | { code: string; dated: boolean; notes: string[]; history: string[]; historicalDate: string };
  credit?: { side: Side; amount: number } | null;
}
export function BrokenShare() {
  return (
    <div className="share-broken" role="alert">
      <h1>This trade link is broken or expired</h1>
      <p>Ask the sender for a new link.</p>
      <a className="ghost-btn" href="/trade">
        Open Trade Calculator
      </a>
    </div>
  );
}
export function TradeLoading({ failed, kept }: { failed: boolean; kept: boolean }) {
  return (
    <div>
      <h1>Trade calculator</h1>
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
    </div>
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
function DraftPane({ side, team, tokens, total, extra, extraLabel, added }: Pane & { added?: Set<string> }) {
  const [showBonus, setShowBonus] = useState(false);
  const counted = tokens.filter(item => !item.unpriced).length;
  return (
    <section className={`calc-pane ${side === "left" ? "team-a" : "team-b"}`} data-draft-side={side}>
      <header className="calc-pane-head">
        <h2>{team} receives</h2>
        {total && (
          <strong className="trade-total">
            <span className="sr-only">Total </span>
            {total}
          </strong>
        )}
      </header>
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
            <span className="selected-token-price" data-unpriced={item.unpriced || undefined}>
              {item.price}
            </span>
            <button
              type="button"
              className="selected-token-remove"
              data-action="value-remove"
              data-side={side}
              data-uid={item.uid}
              aria-label={item.name || item.fallback ? `Remove ${item.name || item.fallback}` : "Remove"}
            >
              <span aria-hidden="true">×</span>
            </button>
          </span>
        ))}
      </div>
      {extra && (
        <div className="calc-pane-total">
          <p className="trade-adjustment">
            <button
              type="button"
              className="link-btn"
              aria-label={`Explain the ${extraLabel} for ${team}`}
              aria-expanded={showBonus}
              onClick={() => setShowBonus(!showBonus)}
            >
              {extraLabel} <span aria-hidden="true">ⓘ</span>
            </button>
            <span>+{extra}</span>
          </p>
          {showBonus && (
            <p className="muted">
              {team} gets the most valuable asset. The bonus accounts for the extra roster space
              for supporting pieces. Each asset keeps its listed value.
            </p>
          )}
        </div>
      )}
      {counted < tokens.length && (
        <p className={styles.counted}>
          {counted} of {tokens.length} counted.{" "}
          {tokens.filter(item => item.unpriced).map(item => item.name || item.fallback).join(", ")} not counted.
        </p>
      )}
      <button
        type="button"
        className="ghost-btn draft-add-focus"
        data-action="smart-focus"
        data-side={side}
        aria-label={`Add player or pick to ${team}`}
      >
        + Add player or pick
      </button>
    </section>
  );
}
function TalkLog({ turn, connected }: Pick<ScreenProps, "turn" | "connected">) {
  if (!turn) return null;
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
              Share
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
                Clear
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
    <div className={styles.scale} role="img" aria-label={`Trade fairness. ${scale.label}`}>
      <span>Team 1</span>
      <div className={styles.track}>
        <span className={styles.marker} style={{ left: `${scale.position}%` }} />
        {["Lopsided", "Unfair", "Close", "Even", "Close", "Unfair", "Lopsided"].map((label, i) => (
          <span key={i} data-band={label} />
        ))}
      </div>
      <span>Team 2</span>
    </div>
  );
}
function Details(props: ScreenProps) {
  const { shared, comparison, slots, counter, explanation, freshness } = props;
  return (
    <div className="shared-details">
      {comparison && <Receipts {...props.receipts} />}
      <Detail id="values" title="How the verdict works">
        <HowItWorks explanation={explanation} />
        {shared && <ValuesFreshness status={freshness} />}
      </Detail>
      <Detail id="picks" title="Change pick range">
        {slots.length > 0 &&
          slots.map((slot) => (
            <label className="pick-slot-control" key={slot.uid}>
              <span>{slot.label}</span>
              <select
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
        {counter && <p>{counter}</p>}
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
function HowItWorks({ explanation }: { explanation?: string }) {
  return (
    <>
      {explanation && <p>{explanation}</p>}
      <p>
        Values estimate production above a replacement starter through the next two seasons.
        Pick values reflect past draft results and a discount for waiting.
      </p>
      <p>
        When one team gets the best asset and the other gets more value in supporting pieces, the first
        team gets a best-player bonus of 10% of the smaller gap. The verdict compares the difference
        with the smaller adjusted total. <a href={methodology}>How values work</a>
      </p>
      <TradeExample />
    </>
  );
}

const bands: Record<string, string> = {
  Even: "within 5%",
  Close: "6–14%",
  Unfair: "15–28%",
  Lopsided: "29%+",
};

function VerdictSummary({ comparison, verdictLabel, shared, scale }: ScreenProps) {
  const card = useRef<HTMLDivElement>(null);
  const [pastVerdict, setPastVerdict] = useState(false);
  useEffect(() => {
    if (!card.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      setPastVerdict(!entry.isIntersecting && entry.boundingClientRect.bottom <= 0);
    });
    observer.observe(card.current);
    return () => observer.disconnect();
  }, []);
  if (!comparison) return null;
  const { incomplete, headline, balance } = comparison;
  return (
    <div ref={card} className={styles.verdict} data-band={shared || incomplete ? "Neutral" : verdictLabel}>
      <div role="status" aria-live="polite" aria-atomic="true">
        {!incomplete && (
          <span className={styles.band}>
            {verdictLabel} · {bands[verdictLabel]}
          </span>
        )}
        <p className={styles.headline}>{headline}</p>
      </div>
      {scale && <Scale scale={scale} />}
      {balance && <p className={styles.balance}>{balance}</p>}
      {pastVerdict && scale && (
        <div className={styles.sticky} aria-hidden="true">
          {scale.label}{comparison.packages.some(pkg => pkg.rows.some(row => row.unpriced)) && " · priced only"}
        </div>
      )}
    </div>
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
  const missingPick = comparison?.packages.some(pkg =>
    pkg.rows.some(row => row.unpriced && row.assetId.startsWith("pick:"))
  );
  if (shared && comparison) {
    return (
      <article className="shared-glance" data-code={shared.code}>
        <header className="shared-glance-head" id="value-calc-verdict">
          <h1 id="shared-trade-title">{shared.dated ? "Current trade value" : "Trade calculator"}</h1>
          <p className="shared-format">12 teams · Superflex · 1 point per catch</p>
          <ValueWindow />
          <VerdictSummary {...props} />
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
              aria-label={pkg.label}
            >
              <h2 className="shared-package-label">
                {pkg.label}
                {pkg.rows.some(row => !row.unpriced) && <strong>{formatNumber(pkg.total)}</strong>}
              </h2>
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
                    <span>{row.unpriced ? "Not counted" : formatNumber(row.value)}</span>
                  </li>
                ))}
                {props.credit?.side === pkg.side && (
                  <li className="shared-asset">
                    <span>Best-player bonus</span>
                    <span>+{formatNumber(props.credit.amount)}</span>
                  </li>
                )}
              </ul>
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
        <h1>Trade calculator</h1>
        <div className="draft-basis" id="draft-basis">
          <div className="draft-basis-row">
            <span className={styles.format}>PPR · Superflex</span>
            <p className="draft-format-fixed">12 teams · Value (0–100)</p>
            {props.legacy && (
              <p className="muted">1QB link · Repriced with the current Superflex football model.</p>
            )}
          </div>
        </div>
        <ValuesFreshness status={freshness} />
        <ValueWindow />
      </div>
      <TradeSearch {...props.search} showExamples={!props.hasAssets} />
      <div id="talk-log" className="talk-log" aria-live="polite">
        <TalkLog turn={props.turn} connected={props.connected} />
      </div>
      <div id="value-calc-verdict" className="editor-verdict">
        {comparison ? (
          <VerdictSummary {...props} />
        ) : props.hasAssets && (
          <p role="status">Add what you get back to see the verdict.</p>
        )}
        {props.incompleteMessage && <p role="status">{props.incompleteMessage}</p>}
        {!props.canShare && !props.oversized && missingPick && (
          <p>Dated links support picks through round 4. Copy the page address to share at current prices.</p>
        )}
      </div>
      <Actions {...props} />
      <div className={`calc-grid ${styles.grid}`}>
        {props.panes.map((pane) => (
          <DraftPane key={pane.side} {...pane} added={added} />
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
      <Details {...props} />
    </>
  );
}
