// Build-only entry. The calculator and rankings render these same articles
// after boot, without shipping server rendering code to the browser.
import { renderToStaticMarkup } from "react-dom/server";
import { AnalysisLink, LatestAnalysis } from "./AnalysisLinks";
import { MarketNote } from "../rankings/MarketNote";
import { TradeExample } from "../trade/TradeExample";

export function publicPages() {
  return [
    {
      path: "/players",
      title: "Dynasty player rankings — 12-team Superflex PPR | Dynasty Ticker",
      description: "Compare player values based on projected lineup production. Learn how changes in rest-of-season projections move the dynasty rankings.",
      content: <>
        <h1>12-team Superflex PPR rankings</h1>
        <p>One point on our board represents about 3.61 discounted PPR points over a replacement starter. Two players with the same value can help at different times. Open <a href="/player/7547/amon-ra-st-brown">Amon-Ra St. Brown’s profile</a> to compare this season with the next two, or try a <a href="/trade">two-for-one trade</a>.</p>
        <LatestAnalysis />
        <MarketNote />
      </>,
    },
    {
      path: "/trade",
      title: "Dynasty trade calculator — 12-team Superflex PPR | Dynasty Ticker",
      description: "Compare both sides of a dynasty trade and see why a two-for-one deal can be even after the roster-space adjustment.",
      content: <><h1>Dynasty trade calculator</h1><TradeExample /></>,
    },
    {
      path: "/start-sit",
      title: "Weekly Start/Sit | Dynasty Ticker",
      description: "Compare weekly full-PPR estimates for your lineup and choose between upside and a safer floor. No league connection required.",
      content: <>
        <h1>Who should I start this week?</h1>
        <p>Add players who can fill the same lineup spot. Choose an outlook to give more weight to upside when you need a big week or to a safer floor when you’re favored.</p>
      </>,
    },
    {
      path: "/tape",
      title: "Trade Tape | Dynasty Ticker",
      description: "Look up completed Sleeper trades and compare the returns for a player or rookie pick at current dynasty values.",
      content: <>
        <h1>How to read Trade Tape</h1>
        <p>Look for completed Sleeper trades involving the same player or pick. Compare what the other side received and when the deal happened. A recent injury or a change in the starting lineup can make an older deal hard to repeat.</p>
        <p>Open the return in the <a href="/trade">calculator</a> to compare it at <a href="/methodology">today’s values</a>. The sample only covers some leagues, so use it to find offers worth discussing.</p>
        <AnalysisLink slug="reading-trade-tape">How to compare an offer with past returns</AnalysisLink>
      </>,
    },
  ].map(({ content, ...meta }) => ({ ...meta, html: renderToStaticMarkup(content) }));
}

export { editorialPages } from "./Editorial";
