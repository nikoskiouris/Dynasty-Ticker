import * as Dialog from "@radix-ui/react-dialog";
import { renderInto } from "../render";
import { formatNumber, formatSignedNumber } from "../../modules/html.js";
import type { Side } from "../../modules/draft-reducer";

interface Projection {
  name: string;
  receiver: string;
  position: string;
  remainingGames: number;
  season: number;
  ppg: number;
  margin: number | null;
}
interface AdviceSection {
  id: string;
  title: string;
  lines: string[];
  note?: string;
  collapsed?: boolean;
  rows?: Projection[];
  action?: { assetId: string; name: string; side: Side; label: string };
}
function Projections({ rows }: { rows: Projection[] }) {
  return (
    <table className="advice-forecasts">
      <thead>
        <tr>
          <th scope="col">Player</th>
          <th scope="col">PPR/game</th>
          <th scope="col">Gap/game</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.name}>
            <th scope="row">
              {row.name}
              <small>
                {row.receiver} · {row.position} · {row.remainingGames}{" "}
                {row.remainingGames === 1 ? "game" : "games"} left in {row.season}
              </small>
            </th>
            <td>{formatNumber(row.ppg)}</td>
            <td>{row.margin == null ? "—" : formatSignedNumber(row.margin)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
function Advice({ sections }: { sections: AdviceSection[] }) {
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) closeTradeAdvice();
      }}
    >
      <Dialog.Overlay className="trade-advice-backdrop" />
      <Dialog.Content
        className="trade-advice-panel"
        aria-describedby={undefined}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          (returnFocus?.isConnected
            ? returnFocus
            : document.querySelector<HTMLElement>(".trade-advice-btn")
          )?.focus({ preventScroll: true });
          returnFocus = null;
        }}
      >
        <header>
          <Dialog.Title id="trade-advice-title">Trade advice</Dialog.Title>
          <Dialog.Close className="ghost-btn btn-sm" aria-label="Close trade advice">
            ✕
          </Dialog.Close>
        </header>
        {sections.map((section) => {
          const content = (
            <>
              {section.lines.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
              {Boolean(section.rows?.length) && <Projections rows={section.rows!} />}
              {section.action && (
                <button
                  type="button"
                  className="ghost-btn btn-sm"
                  data-action="trade-advice-apply"
                  data-side={section.action.side}
                  data-asset-id={section.action.assetId}
                  data-name={section.action.name}
                >
                  {section.action.label}
                </button>
              )}
              {section.note && <p className="muted small">{section.note}</p>}
            </>
          );
          return section.collapsed ? (
            <details className="trade-advice-section" key={section.id}>
              <summary>{section.title}</summary>
              {content}
            </details>
          ) : (
            <section className="trade-advice-section" data-advice={section.id} key={section.id}>
              <h3>{section.title}</h3>
              {content}
            </section>
          );
        })}
      </Dialog.Content>
    </Dialog.Root>
  );
}
let host: HTMLElement | null = null;
let returnFocus: HTMLElement | null = null;
let onBack: (() => void) | null = null;
export function tradeAdviceOpen() {
  return Boolean(host && !host.hidden);
}
export function openTradeAdvice(
  sections: AdviceSection[],
  { trigger = null }: { trigger?: HTMLElement | null } = {}
) {
  if (!host) {
    host = document.createElement("div");
    host.id = "trade-advice";
    host.className = "trade-advice";
    host.hidden = true;
    document.body.appendChild(host);
  }
  if (!tradeAdviceOpen()) {
    returnFocus = trigger;
    try {
      history.pushState({ ...history.state, tradeAdvice: true }, "", location.href);
    } catch {
      /* The close button still works. */
    }
  }
  host.hidden = false;
  renderInto(host, <Advice sections={sections} />);
}
function hide() {
  if (!host) return;
  renderInto(host, null);
  host.hidden = true;
}
export function closeTradeAdvice() {
  if (!tradeAdviceOpen()) return;
  if (history.state?.tradeAdvice) history.back();
  else hide();
}
export function onTradeAdviceBack(callback: () => void) {
  onBack = callback;
}

// A panel entry sits above the trade URL. Consume Back before the desk router.
window.addEventListener("popstate", (event) => {
  if (tradeAdviceOpen()) {
    event.stopImmediatePropagation();
    hide();
    onBack?.();
  } else if (event.state?.tradeAdvice) {
    event.stopImmediatePropagation();
    history.back();
  }
});
