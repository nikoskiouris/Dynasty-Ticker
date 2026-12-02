// Bare numbers belong to the provider named on the form. An ESPN football
// link also carries the season and team when pasted from a team page.
export function espnLeagueHref(raw, allowBareId = false) {
  const value = String(raw || "").trim();
  const validId = /^[1-9]\d{0,9}$/;
  let leagueId = value;
  const query = new URLSearchParams();
  if (!allowBareId || !validId.test(value)) {
    let url;
    try {
      url = new URL(value.includes("://") ? value : `https://${value}`);
    } catch {
      return "";
    }
    if (!["http:", "https:"].includes(url.protocol) || url.hostname !== "fantasy.espn.com"
        || !url.pathname.startsWith("/football/")) return "";
    leagueId = url.searchParams.get("leagueId") || "";
    if (!validId.test(leagueId)) return "";
    const season = url.searchParams.get("seasonId");
    const team = url.searchParams.get("teamId");
    if (season && /^\d{4}$/.test(season)) query.set("season", season);
    if (team && validId.test(team)) query.set("team", team);
  }
  const extra = query.toString();
  return `/leagues?espn=${leagueId}${extra ? "&" + extra : ""}`;
}
