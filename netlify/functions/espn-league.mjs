import { espnLeagueUrl, EspnLeagueError, normalizeEspnLeague } from "../../docs/modules/espn-normalize.js";
import { createRateLimiter } from "../lib/site-analytics.js";
import { clientIp } from "../lib/traffic.js";

const rateLimit = createRateLimiter({ max: 40 });

function failure(status, error, headers = {}) {
  return Response.json({ error }, { status, headers: { "cache-control": "no-store", ...headers } });
}

export default async function espnLeague(request, context) {
  if (request.method !== "GET") return failure(405, "Use GET to read an ESPN league.", { allow: "GET" });
  if (!rateLimit(clientIp(request, context))) return failure(429, "Too many league requests. Try again later.");
  const params = new URL(request.url).searchParams;
  const leagueId = params.get("leagueId") || "";
  if (!/^\d{1,10}$/.test(leagueId) || Number(leagueId) === 0) return failure(400, "Enter a numeric ESPN football league ID.");

  const now = new Date();
  const year = now.getUTCFullYear();
  const seasonText = params.get("season") ?? String(year - (now.getUTCMonth() < 2 ? 1 : 0));
  const season = Number(seasonText);
  if (!/^\d{4}$/.test(seasonText) || season < 2000 || season > year + 1) return failure(400, "Enter a valid football season.");
  const weekText = params.get("week");
  if (weekText !== null && !/^(?:[1-9]|1[0-8])$/.test(weekText)) return failure(400, "Choose a week from 1 through 18.");

  try {
    // Only read what ESPN returns anonymously. Never forward the caller's cookies.
    const response = await fetch(espnLeagueUrl(leagueId, season), { redirect: "error", signal: AbortSignal.timeout(12000) });
    if (response.status === 401 || response.status === 403) return failure(403, "ESPN requires a league member to view this league.");
    if (response.status === 404) return failure(404, `ESPN could not find this league for ${season}. Check the league ID and season.`);
    if (!response.ok) return failure(502, "ESPN could not load the league right now. Try again shortly.");
    const league = normalizeEspnLeague(await response.json(), { leagueId, season, week: weekText, publicOnly: true });
    return Response.json(league, { headers: { "cache-control": "public, max-age=30" } });
  } catch (error) {
    if (error instanceof EspnLeagueError) return failure(error.status, error.message);
    return failure(502, "ESPN could not load the league right now. Try again shortly.");
  }
}
