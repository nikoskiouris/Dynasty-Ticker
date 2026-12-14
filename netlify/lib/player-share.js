// /player/<id>[/<slug>]: shell.html with that player’s valuation, title, description,
// canonical and og:/twitter: tags, so link previews (iMessage, Slack, Discord,
// X) and crawlers that skip JS see the player instead of the home page.
// The app sets the same title and canonical once it runs.
import { formatNumber as formatValue } from "../../docs/modules/html.js";
import { playerAnalysis } from "../../docs/modules/player-analysis.js";
import { valuationStamp } from "../../docs/modules/value-scale.js";
import { isPlayerRouteId, pathForPlace, playerSlug } from "../../docs/modules/history-route.js";
import { SECURITY_HEADERS } from "./security-headers.js";
import { PAGE_CACHE, PAGE_CDN_CACHE, SITE_ORIGIN, escapeMarkup, loadValues, markNoindex, readSiteFile } from "./trade-share.js";

// The raw id segment: "9488", "player:9488" or a pick ("pick:2027:r1:any").
export function routeIdFromPath(pathname) {
  const match = /^\/player\/([^/]+)(?:\/[^/]*)?\/?$/.exec(String(pathname || "").split("?")[0]);
  if (!match) return "";
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return "";
  }
}

function sleeperId(routeId) {
  const id = String(routeId || "").replace(/^player:/, "");
  return /^\d{1,12}$/.test(id) ? id : "";
}

// null when the values file has no price for this id.
export function playerMeta(payload, id) {
  const assetId = `player:${id}`;
  const name = String(payload?.names?.[assetId] || "").trim();
  const value = Number(payload?.sf?.[assetId]);
  if (!name || !(value > 0)) return null;
  const model = payload?.players?.[assetId] || {};
  const position = String(model.position || "").toUpperCase();
  const team = String(model.team || "").toUpperCase() || "FA";
  const tag = [position, team].filter(Boolean).join(", ");
  return {
    path: `/player/${id}/${playerSlug(name)}`,
    title: `${name} · Dynasty Ticker`,
    description: `${name}${tag ? ` (${tag})` : ""} dynasty value: ${formatValue(value)}/100 in 12-team Superflex · 1 point per catch. See the rank, why, the trend and similar values.`,
  };
}

export function injectPlayerMeta(html, meta, origin = SITE_ORIGIN) {
  const url = `${origin}${meta.path}`;
  const title = escapeMarkup(meta.title);
  const description = escapeMarkup(meta.description);
  const content = value => (_, start, end) => start + value + end;
  return String(html)
    .replace(/<title>[^<]*<\/title>/, () => `<title>${title}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, content(description))
    .replace(/(<meta property="og:title" content=")[^"]*(")/, content(title))
    .replace(/(<meta property="og:description" content=")[^"]*(")/, content(description))
    .replace(/(<meta property="og:url" content=")[^"]*(")/, content(escapeMarkup(url)))
    .replace(/(<meta name="twitter:title" content=")[^"]*(")/, content(title))
    .replace(/(<meta name="twitter:description" content=")[^"]*(")/, content(description))
    .replace(/(<link rel="canonical" href=")[^"]*(")/, content(escapeMarkup(url)));
}

// Supply the public profile before the interactive rankings mount. Both views
// use the same analysis and the same daily board, without league membership.
function playerPreview(payload, id) {
  const players = Object.entries(payload.players || {}).map(([assetId, model]) => ({
    assetId, playerId: assetId.slice("player:".length), position: model.position, model,
    name: payload.names[assetId], value: payload.sf[assetId],
  }));
  const row = players.find(p => p.assetId === `player:${id}`);
  if (!row) return "";
  const replacement = payload.meta?.price?.seasonReplacement?.[row.position];
  const analysis = playerAnalysis(row, players, replacement, valuationStamp(payload));
  if (!analysis) return "";
  const { date, peer, outlook, comparison } = analysis;
  const peerUrl = peer && pathForPlace({ playerId: peer.playerId, playerName: peer.name });
  const season = Number(payload.season) || new Date(payload.asOf).getUTCFullYear();
  const e = escapeMarkup;
  return `<article class="player-analysis">
    <h1>${e(row.name)}</h1>
    <p>${e(row.position)} · ${e(row.model.team || "FA")} · 12-team Superflex · 1 point per catch</p>
    <p><strong>Value (0–100) ${e(formatValue(row.value))}</strong></p>
    <p><a href="/methodology">Value window: rest of ${season} + ${season + 1}–${season + 2}</a></p>
    <h2>Where the value comes from</h2>
    <p>${e(outlook)}</p>
    ${peer ? `<p>The closest ${e(row.position)} by value is <a href="${e(peerUrl)}">${e(peer.name)}</a> (${e(formatValue(peer.value))}). ${e(comparison)}</p>` : ""}
    <p class="analysis-source">${date ? `<time datetime="${e(date)}">${e(date)}</time> · ` : ""}<a href="/methodology">How we value players</a></p>
  </article>`;
}

export function createPlayerPageHandler(deps = {}) {
  return async (req) => {
    const url = new URL(req.url);
    const publicPath = url.pathname.startsWith("/player/");
    const htmlHeaders = (cache) => ({
      ...SECURITY_HEADERS,
      "netlify-vary": publicPath ? "query=v" : "query=id|v",
      ...(cache === PAGE_CACHE && { "netlify-cdn-cache-control": PAGE_CDN_CACHE }),
      "content-type": "text/html; charset=utf-8",
      "cache-control": cache,
    });
    const origin = deps.origin || SITE_ORIGIN;
    const html = await (deps.readIndex || (() => readSiteFile("shell.html", origin)))();
    // A query string on a public player URL must not override the actual player.
    const routeId = publicPath ? routeIdFromPath(url.pathname) : url.searchParams.get("id") || "";
    const id = sleeperId(routeId);
    // A pick page (/player/pick:2027:r1:any): the plain page, the app titles it.
    if (!id && isPlayerRouteId(routeId)) return new Response(markNoindex(html), { status: 200, headers: htmlHeaders("public, max-age=0, must-revalidate") });
    const payload = id ? await (deps.loadValues || loadValues)(deps).catch(() => null) : null;
    // Preserve the in-app retry without indexing an empty profile during a data outage.
    if (id && !payload) return new Response(html, { status: 503, headers: htmlHeaders("no-store") });
    const meta = id ? playerMeta(payload, id) : null;
    // No price for this id: the app says "We can't find that player". 404 + noindex.
    if (!meta) {
      return new Response(markNoindex(html), { status: 404, headers: { ...htmlHeaders("public, max-age=300"), "x-robots-tag": "noindex" } });
    }
    const preview = playerPreview(payload, id);
    const page = injectPlayerMeta(html, meta, origin);
    const result = preview
      ? page.replace('<div id="public-preview"></div>', () => `<div id="public-preview">${preview}</div>`)
      : markNoindex(page);
    return new Response(result, { status: 200, headers: htmlHeaders(PAGE_CACHE) });
  };
}
