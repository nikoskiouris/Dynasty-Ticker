// Build-only entry. The calculator and rankings render these same articles
// after boot, without shipping server rendering code to the browser.
import { renderToStaticMarkup } from "react-dom/server";
import { MarketNote } from "../rankings/MarketNote";
import { TradeExample } from "../trade/TradeExample";
import { Landing, ValuePreview } from "./Landing";
import { ValueWindow } from "../ValueWindow";
import type { RankRow } from "../rankings/types";
import { buildRankBoard } from "../../modules/ranks.js";
import { playerPathname } from "../../modules/history-route.js";
import { DEFAULT_TITLE, DEFAULT_DESCRIPTION, SITE_ORIGIN } from "../../modules/site.js";
export { twoWeeksBefore } from "./Landing";

type Board = {
  asOf: string;
  season: number;
  sf: Record<string, number>;
  names: Record<string, string>;
  players: Record<string, unknown>;
};

export function publicPages(board: Board, previous?: Board["sf"]) {
  const rows = buildRankBoard({ values: board.sf, names: board.names, modelPlayers: board.players })
    .filter(row => row.kind === "player" && row.value > 0).slice(0, 100) as RankRow[];
  const preview = { rows, asOf: board.asOf, season: board.season, previous };
  const list = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Player rankings",
    itemListElement: rows.map((row, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: row.name,
      url: SITE_ORIGIN + playerPathname(row.playerId, row.name),
    })),
  };
  return [
    {
      path: "/",
      title: DEFAULT_TITLE,
      description: DEFAULT_DESCRIPTION,
      content: <Landing {...preview} rows={rows.slice(0, 5)} />,
    },
    {
      path: "/players",
      title: "Dynasty player rankings · 12-team Superflex · Dynasty Ticker",
      description: "Compare player values based on projected lineup production. Learn how changes in rest-of-season projections move the dynasty rankings.",
      content: <>
        <h1>Player rankings</h1>
        <p>Value (0–100) · 12-team Superflex · 1 point per catch</p>
        <ValueWindow season={board.season} />
        <ValuePreview {...preview} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(list).replaceAll("<", "\\u003c") }} />
        <MarketNote />
      </>,
    },
    {
      path: "/trade",
      title: "Dynasty trade calculator · 12-team Superflex · Dynasty Ticker",
      description: "Compare both sides of a dynasty trade and see why a two-for-one deal can be even after the best-player bonus.",
      content: <><h1>Trade calculator</h1><ValueWindow season={board.season} /><TradeExample /></>,
    },
    {
      path: "/tape",
      title: "Trade Tape · Dynasty Ticker",
      description: "Look up completed Sleeper trades and compare the returns for a player or rookie pick at current dynasty values.",
      content: <>
        <h1>Trade Tape</h1>
        <h2>How to read Trade Tape</h2>
        <p>Look for completed Sleeper trades involving the same player or pick. Compare what the other side received and when the deal happened. A recent injury or a change in the starting lineup can make an older deal hard to repeat.</p>
        <p>Open the return in the <a href="/trade">calculator</a> to compare it at <a href="/methodology">today’s values</a>. The sample only covers some leagues, so use it to find offers worth discussing.</p>
      </>,
    },
  ].map(({ content, ...meta }) => ({ ...meta, html: renderToStaticMarkup(content) }));
}
