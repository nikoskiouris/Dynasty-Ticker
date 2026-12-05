import { mountEspnLeague } from "./espn-league.js";
import { mountMarketTicker } from "./market-ticker.js";
import { writeLastLeague } from "./last-league.js";
import { createBeaconAdapter, pageview, setAnalyticsAdapter, track } from "./analytics.js";

export function openEspnLeague(host, params) {
  void mountMarketTicker();
  document.querySelector("#workspace-header").hidden = true;
  document.querySelector("#route-title").hidden = true;
  document.querySelector('[data-tool="leagues"]').setAttribute("aria-current", "page");
  document.title = "ESPN League | Dynasty Ticker";
  setAnalyticsAdapter(createBeaconAdapter());
  pageview("/leagues");
  host.innerHTML = '<div id="league-page" class="workspace-page app-page"><section class="room"><h1 class="sr-only">ESPN league</h1><div data-espn-host></div></section></div>';
  mountEspnLeague(host.querySelector("[data-espn-host]"), {
    leagueId: params.get("espn"),
    season: params.get("season"),
    teamId: params.get("team"),
    teamName: new URLSearchParams(location.hash.slice(1)).get("teamName") || params.get("teamName"),
    onLoaded(data, { privateImport } = {}) {
      if (!privateImport) {
        document.title = `${data.name} | Dynasty Ticker`;
        writeLastLeague({ provider: "espn", leagueId: params.get("espn"), season: data.season, leagueName: data.name, rosterId: params.get("team") });
        track("league_connected");
      }
    },
  });
}
