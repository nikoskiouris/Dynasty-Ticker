import { createBeaconAdapter, pageview, setAnalyticsAdapter } from "../modules/analytics.js";
import { mountMarketTicker } from "./MarketTicker";
import { renderInto } from "./render";
import { TradeTape } from "./tape/TradeTape";

export function openTradeTape(host: HTMLDivElement) {
  document.title = "Real Trades | Dynasty Ticker";
  setAnalyticsAdapter(createBeaconAdapter());
  pageview("/tape");
  void mountMarketTicker();
  renderInto(host, <TradeTape />);
}
