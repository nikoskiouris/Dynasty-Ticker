import { mountEspnPage } from "../react/espn/EspnPage.tsx";
import { syncSiteNavigation } from "../react/shell/navigation";
import { writeLastLeague } from "./last-league.js";
import { createBeaconAdapter, pageview, setAnalyticsAdapter, track } from "./analytics.js";

export function openEspnLeague(host, params) {
  document.querySelector("#workspace-header").hidden = true;
  document.querySelector("#route-title").hidden = true;
  document.querySelector('[data-tool="leagues"]').setAttribute("aria-current", "page");
  document.title = "ESPN League · Dynasty Ticker";
  setAnalyticsAdapter(createBeaconAdapter());
  pageview("/leagues");
  mountEspnPage(host, {
    leagueId: params.get("espn") || "",
    season: params.get("season") || "",
    teamId: params.get("team") || "",
    teamName: new URLSearchParams(location.hash.slice(1)).get("teamName") || params.get("teamName") || "",
    onLoaded(data, { privateImport } = {}) {
      if (!privateImport) {
        document.title = `${data.name} · Dynasty Ticker`;
        writeLastLeague({ provider: "espn", leagueId: params.get("espn") || "", season: data.season, leagueName: data.name, rosterId: params.get("team") });
        syncSiteNavigation({ tool: "leagues" });
        track("league_connected");
      }
    },
  });
}
