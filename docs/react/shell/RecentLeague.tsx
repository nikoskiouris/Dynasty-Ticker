import { lastLeagueHref, readLastLeague } from "../../modules/last-league.js";
import { renderInto } from "../render";

export function renderLeagueRecent(root: ParentNode | null = document) {
  const host = root?.querySelector("#league-recent-host");
  if (!host) return;
  const last = readLastLeague();
  renderInto(
    host,
    last && (
      <div className="league-recent">
        <span>Last opened</span>
        <a href={lastLeagueHref(last)}>{last.leagueName || "Return to your league"}</a>
        <button type="button" className="link-btn" data-action="forget-last-league">
          Forget this league
        </button>
      </div>
    )
  );
}
