// The published board can change without a site deploy. Use the same source
// and eligibility rules as player-page, including on the local server.
import { publishedPaths } from "../../content/manifest.js";
import { hasPlayerAnalysis } from "../../docs/modules/player-analysis.js";
import { playerMeta } from "../lib/player-share.js";
import { SITE_ORIGIN, escapeMarkup, loadValues } from "../lib/trade-share.js";

export default async function sitemap() {
  const board = await loadValues().catch(() => null);
  if (!board) return new Response("Prices unavailable", { status: 503, headers: { "retry-after": "300" } });
  return new Response(renderSitemap(board), {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=300",
    },
  });
}

// The bundled fallback and the daily function use identical canonical rules.
export function renderSitemap(board) {
  const pages = ["/players", "/trade", "/methodology", "/tape", "/start-sit", "/privacy", "/terms", ...publishedPaths];
  for (const [assetId, model] of Object.entries(board.players)) {
    const id = /^player:([1-9]\d{0,11})$/.exec(assetId)?.[1];
    if (!id || !hasPlayerAnalysis({ model, value: board.sf[assetId] })) continue;
    const meta = playerMeta(board, id);
    if (meta && !meta.path.endsWith("/")) pages.push(meta.path);
  }
  const entries = pages.map(path => `  <url><loc>${escapeMarkup(SITE_ORIGIN + path)}</loc></url>`);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    "</urlset>",
  ].join("\n");
}
