import { useLayoutEffect, useRef } from "react";
import { fetchMarketRisers } from "../modules/market-risers.js";
import { playerPathname } from "../modules/history-route.js";
import { formatNumber } from "../modules/html.js";
import { attachTickerPlayback } from "../modules/ticker-playback.js";
import { renderInto } from "./render";

type Feed = Awaited<ReturnType<typeof fetchMarketRisers>>;

function dateRange(from: string, to: string) {
  const withYear =
    from.slice(0, 4) !== to.slice(0, 4) || Number(to.slice(0, 4)) !== new Date().getUTCFullYear();
  const format = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: withYear ? "numeric" : undefined,
    timeZone: "UTC",
  });
  return format.formatRange(new Date(from), new Date(to));
}

function MarketTicker({ feed }: { feed?: Feed }) {
  const inner = useRef<HTMLDivElement>(null);
  const players = feed?.players ?? [];
  useLayoutEffect(() => {
    if (inner.current && feed?.players.length) return attachTickerPlayback(inner.current.parentElement);
  }, [feed]);
  return (
    <>
      <div ref={inner} className="market-ticker-inner">
        <div className="market-ticker-heading">
          <strong>Value risers</strong>
          <small data-ticker-dates="">{feed && dateRange(feed.fromDate, feed.toDate)}</small>
        </div>
        <div className="market-ticker-actions">
          <button type="button" data-ticker-pause="" aria-label="Pause ticker" hidden>
            <span className="ticker-icon" aria-hidden="true" />
          </button>
          <button
            type="button"
            data-ticker-board=""
            aria-expanded="false"
            aria-controls="market-risers-board"
            hidden={!players.length}
          >
            View all
          </button>
        </div>
        <div className="market-ticker-viewport">
          {players.length ? (
            <div className="market-ticker-track">
              {["before", "primary", "after"].map((lap) => (
                <div
                  key={lap}
                  className="market-ticker-lap"
                  aria-hidden={lap === "primary" ? undefined : true}
                >
                  {players.map((player) => (
                    <a
                      className="market-ticker-item"
                      key={player.playerId}
                      href={playerPathname(player.playerId, player.name)}
                      tabIndex={lap === "primary" ? undefined : -1}
                    >
                      <small>{player.position}</small>
                      <span>{player.name}</span>
                      <b>+{formatNumber(player.delta)} pts</b>
                    </a>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            <p className="market-ticker-status">
              {feed === undefined
                ? "Loading price changes…"
                : feed
                  ? "No player values rose over this period."
                  : "Comparable player prices are unavailable."}
            </p>
          )}
        </div>
      </div>
      <div id="market-risers-board" className="market-ticker-board" hidden>
        {players.length > 0 && (
          <div className="market-board-inner">
            <p>Largest gains in 12-team Superflex dynasty (1 point per catch) value, on a 0–100 scale.</p>
            <ol>
              {players.map((player, index) => (
                <li key={player.playerId}>
                  <a href={playerPathname(player.playerId, player.name)}>
                    <span className="market-rank">{index + 1}</span>
                    <span className="market-player">
                      <strong>{player.name}</strong>
                      <small>{[player.position, player.team].filter(Boolean).join(" · ")}</small>
                    </span>
                    <span className="market-prices">
                      {formatNumber(player.from)} <span aria-hidden="true">→</span>
                      <span className="sr-only">to</span> {formatNumber(player.value)}
                    </span>
                    <b className="market-gain">+{formatNumber(player.delta)} pts</b>
                  </a>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </>
  );
}

export async function mountMarketTicker() {
  const host = document.querySelector<HTMLElement>(".market-ticker");
  if (!host) return;
  host.hidden = false;
  renderInto(host, <MarketTicker />);
  const feed = await fetchMarketRisers().catch(() => null);
  renderInto(host, <MarketTicker feed={feed} />);
}
