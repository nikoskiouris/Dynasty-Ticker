import { isMarketFile, MARKET_STORE, readBundledFile, readMarketFile, verifiedArchives } from "./market-data.js";
import { getStore as getBlobStore } from "@netlify/blobs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  LEGACY_FORMAT_NOTE,
  MISSING_BOARD_NOTE,
  cardVerdict,
  decodeTradeShare,
  isPriceStamp,
  priceStamp,
  sameVerdict,
  shareImagePath,
  sharePath,
  shareSummary,
  sharedSideTitle,
  snapshotPath,
  stampLabel,
} from "../../docs/modules/trade-share.js";
import { formatNumber } from "../../docs/modules/html.js";
import { isCurrentValueBoard, legacyValueSnapshot } from "../../docs/modules/values.js";
import { playersFromSlimFile } from "../../docs/modules/sleeper.js";
import { FEWER_BETTER_ADDEND } from "../../docs/modules/verdict-copy.js";

export const SHARE_NAMES_STORE = "share-names";
export const SHARE_NAMES_KEY = "sleeper-player-names-v1";
const NAMES_TTL_MS = 24 * 60 * 60 * 1000;
const VALUES_TTL_MS = 10 * 60 * 1000;
export const SITE_ORIGIN = "https://dynastyticker.com";
export const CARD_DESIGN = "c6";
export const PAGE_CACHE = "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400";
export const CARD_CACHE = "public, max-age=31536000, immutable";
export const PAGE_CSP = "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' https://sleepercdn.com https://*.sleepercdn.com; connect-src 'self' https://api.sleeper.app https://site.api.espn.com; form-action 'self'; frame-src 'none'";
export const SAFE_HEADERS = Object.freeze({ "x-content-type-options": "nosniff", "x-frame-options": "DENY" });

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

// Every string that lands in HTML or SVG goes through here, attributes included.
export function escapeMarkup(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}

export function codeFromPath(pathname, { suffix = "" } = {}) {
  const last = String(pathname || "").split("?")[0].replace(/\/+$/, "").split("/").pop() || "";
  let code = last;
  try {
    code = decodeURIComponent(last);
  } catch {
    return "";
  }
  if (suffix) {
    if (!code.endsWith(suffix)) return "";
    code = code.slice(0, -suffix.length);
  }
  return code;
}

// og:title and og:description use the card's own verdict and credited totals,
// so the text, the card and the % never disagree (H2 in review-164).
// today: the live board's summary when prices moved since the link was made.
// The preview then says both, in the same neutral words.
export function shareText(summary, { today = null, legacy = false, repriced = false, historicalPricesOnly = false } = {}) {
  const list = (rows) => rows.map(row => row.name).join(", ");
  const verdict = cardVerdict(summary);
  const fullTitle = `${list(summary.give)} for ${list(summary.get)}: ${verdict.line}`;
  // Long packages could lose half a percentage when cut at character 160.
  const title = fullTitle.length <= 160 ? fullTitle
    : `${sharedSideTitle(summary.give)} for ${sharedSideTitle(summary.get)}: ${summary.unpriced?.length ? verdict.text : verdict.line}`;
  const n = formatNumber;
  const side = (key, label) => {
    const credited = summary.credit?.side === key;
    const listed = key === "give" ? summary.giveTotal : summary.getTotal;
    const total = key === "give" ? summary.giveCredited : summary.getCredited;
    return credited ? `${label} ${n(listed)} + ${n(summary.credit.amount)} ${FEWER_BETTER_ADDEND} = ${n(total)}` : `${label} ${n(total)}`;
  };
  const verdictText = verdict.line;
  const historyNote = historicalPricesOnly
    ? "This verdict uses current football-model values. Open the trade to see the original individual values."
    : legacy ? LEGACY_FORMAT_NOTE : repriced ? MISSING_BOARD_NOTE : "";
  if (summary.unpriced?.length) {
    return {
      title,
      description: `${verdictText.replace(/^No verdict: /, "").replace(/^./, (c) => c.toUpperCase())} on Dynasty Ticker${summary.stamp ? ` as of ${stampLabel(summary.stamp, { year: true })}` : ""}, so there is no verdict.${historyNote ? ` ${historyNote}` : ""} Open it to check the rest free at Dynasty Ticker.`,
      alt: `${verdictText}.`,
    };
  }
  return {
    title,
    // Same names as the title and the app: the get side is what Team 1 receives.
    description: historyNote
      ? `${side("get", "Team 1 receives")} vs ${side("give", "Team 2 receives")}. ${historyNote} Check your own trade free at Dynasty Ticker.`
      : `${side("get", "Team 1 receives")} vs ${side("give", "Team 2 receives")}. Prices${summary.stamp ? ` as of ${stampLabel(summary.stamp, { year: true })}` : ""}, ${summary.formatLabel}.${today ? ` Today: ${cardVerdict(today).line}.` : ""} Check your own trade free at Dynasty Ticker.`,
    alt: `${verdictText}. Team 1 receives ${n(summary.getCredited)}, Team 2 receives ${n(summary.giveCredited)}.`,
  };
}

// Swap the page's default social tags for the trade's. Bots read these without JS.
export function injectShareMeta(html, { summary, today = null, legacy = false, repriced = false, historicalPricesOnly = false, code, origin = SITE_ORIGIN, version = "" }) {
  const { title, description, alt } = shareText(summary, { today, legacy, repriced, historicalPricesOnly });
  const url = `${origin}${sharePath(code)}`;
  // The card URL is cached as immutable. The design suffix changes when the
  // card's look or wording changes, so links fetch the new card.
  const image = `${origin}${shareImagePath(code, `${version || ""}${CARD_DESIGN}`)}`;
  const tags = [
    `<meta property="og:title" content="${escapeMarkup(title)}" />`,
    `<meta property="og:description" content="${escapeMarkup(description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${escapeMarkup(url)}" />`,
    `<meta property="og:image" content="${escapeMarkup(image)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${escapeMarkup(alt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeMarkup(title)}" />`,
    `<meta name="twitter:description" content="${escapeMarkup(description)}" />`,
    `<meta name="twitter:image" content="${escapeMarkup(image)}" />`,
    `<link rel="canonical" href="${escapeMarkup(url)}" />`,
  ].join("\n    ");
  const stripped = String(html)
    .replace(/\s*<meta (?:property="og:[^"]*"|name="twitter:[^"]*")[^>]*>/g, "")
    .replace(/\s*<link rel="canonical"[^>]*>/g, "")
    .replace(/<title>[^<]*<\/title>/, `<title>${escapeMarkup(title)} | Dynasty Ticker</title>`)
    .replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${escapeMarkup(description)}" />`);
  return stripped.replace("</head>", `    ${tags}\n  </head>`);
}

let valuesCache = null;
let namesCache = null;

function marketStore() {
  try {
    return getBlobStore(MARKET_STORE);
  } catch {
    return null;
  }
}

export async function readSiteFile(rel, origin) {
  // Prices and dated snapshots: the same newest copy the app gets.
  if (isMarketFile(rel)) {
    const file = await readMarketFile(rel, { store: marketStore() });
    if (!file) throw new Error(`Unavailable price file: ${rel}`);
    return file.text;
  }
  for (const base of [process.cwd(), join(process.cwd(), "..")]) {
    try {
      return await readFile(join(base, "docs", rel), "utf8");
    } catch {
      // try the next place
    }
  }
  const res = await fetch(`${origin}/${rel}`);
  if (!res.ok) throw new Error(`${rel} ${res.status}`);
  return res.text();
}

export async function loadValues({ origin = SITE_ORIGIN, now = Date.now() } = {}) {
  if (valuesCache && now - valuesCache.at < VALUES_TTL_MS) return valuesCache.payload;
  const payload = JSON.parse(await readSiteFile("data/player_values.json", origin));
  if (!isCurrentValueBoard(payload)) throw new Error("Current dynasty values are unavailable.");
  valuesCache = { at: now, payload };
  return payload;
}

export function compactSleeperNames(players = {}) {
  const names = {};
  for (const [id, row] of Object.entries(players || {})) {
    if (!/^\d{1,12}$/.test(id)) continue;
    const name = String(row?.full_name || [row?.first_name, row?.last_name].filter(Boolean).join(" ")).trim();
    if (name) names[id] = name.slice(0, 40);
  }
  return names;
}

let bundledNames = null;

async function bundledPlayerNames() {
  if (!bundledNames) {
    const bundled = await readBundledFile("data/nfl_players_slim.json");
    bundledNames = bundled ? compactSleeperNames(playersFromSlimFile(JSON.parse(bundled))) : {};
  }
  return bundledNames;
}

// Sleeper asks for /players/nfl at most once a day. One fetch fills a blob
// that every function instance shares, so a traffic spike never fans out to Sleeper.
export async function loadPlayerNames({ store = null, fetchImpl = fetch, now = Date.now() } = {}) {
  if (namesCache && now - namesCache.at < NAMES_TTL_MS) return namesCache.names;
  if (store) {
    try {
      const hit = await store.get(SHARE_NAMES_KEY, { type: "json" });
      if (hit?.names && now - Number(hit.at || 0) < NAMES_TTL_MS) {
        namesCache = { at: Number(hit.at), names: hit.names };
        return hit.names;
      }
    } catch {
      // fall through to Sleeper
    }
  }
  try {
    const res = await fetchImpl("https://api.sleeper.app/v1/players/nfl", { signal: AbortSignal.timeout(3000) });
    if (!res.ok) throw new Error(`sleeper ${res.status}`);
    const names = compactSleeperNames(await res.json());
    namesCache = { at: now, names };
    if (store) await store.setJSON(SHARE_NAMES_KEY, { at: now, names }).catch(() => {});
    return names;
  } catch {
    if (namesCache) return namesCache.names;
    return bundledPlayerNames();
  }
}

export function valuesVersion(payload) {
  return priceStamp(payload?.asOf);
}

// Current prices already carry player names. The slim bundled directory also
// covers most players who lost their price since the trade was shared.
async function missingPlayerNames(decoded, payload, deps) {
  const ids = [...decoded.give, ...decoded.get]
    .filter(assetId => assetId.startsWith("player:") && !payload.names?.[assetId])
    .map(assetId => assetId.slice("player:".length));
  if (!ids.length) return {};
  const names = await bundledPlayerNames();
  if (ids.every(id => names[id])) return names;
  return (deps.loadPlayerNames || loadPlayerNames)(deps);
}

const snapshotCache = new Map();

// The archived board for a stamp, or null. The stamp is checked before any
// read, so a tampered code can only miss, never reach another file.
export async function loadSnapshot(stamp, { origin = SITE_ORIGIN } = {}) {
  if (!isPriceStamp(stamp)) return null;
  if (snapshotCache.has(stamp)) return snapshotCache.get(stamp);
  let payload = null;
  try {
    payload = JSON.parse(await readSiteFile(snapshotPath(stamp).slice(1), origin));
    if (!payload?.sf || valuesVersion(payload) !== stamp) return null;
    const historical = verifiedArchives.get(stamp);
    if (historical) payload = legacyValueSnapshot(payload, historical);
  } catch {
    payload = null;
  }
  if (snapshotCache.size > 64) snapshotCache.clear();
  if (payload) snapshotCache.set(stamp, payload);
  return payload;
}

// shared: what the sharer saw (null when the code has no stamp or the archive
// lacks it). today: the live board. summary: shared when there is one.
export async function summaryForCode(code, deps = {}) {
  const decoded = decodeTradeShare(code);
  if (!decoded) return null;
  const [payload, snapshot] = await Promise.all([
    (deps.loadValues || loadValues)(deps),
    decoded.stamp && !decoded.legacyFormat ? (deps.loadSnapshot || loadSnapshot)(decoded.stamp, deps) : null,
  ]);
  const names = await missingPlayerNames(decoded, payload, deps);
  const today = shareSummary(decoded, payload, names);
  // 1QB codes were shared on prices we no longer publish; an SF snapshot from
  // that day is not what the sender saw.
  const shared = snapshot && !decoded.legacyFormat ? shareSummary(decoded, snapshot, names, payload) : null;
  const historicalPricesOnly = Boolean(shared?.historicalPricesOnly);
  const summary = historicalPricesOnly ? today : shared || today;
  return {
    decoded,
    shared,
    today,
    summary,
    same: shared && !historicalPricesOnly ? sameVerdict(shared, today) : true,
    historicalPricesOnly,
    legacy: Boolean(decoded.legacyFormat),
    repriced: Boolean(decoded.stamp && !shared && decoded.stamp !== valuesVersion(payload)),
    version: shared && !historicalPricesOnly ? decoded.stamp : valuesVersion(payload),
  };
}

export function markNoindex(html) {
  const page = String(html);
  if (/<meta name="robots"/.test(page)) return page.replace(/<meta name="robots"[^>]*>/, '<meta name="robots" content="noindex" />');
  return page.replace("</head>", '    <meta name="robots" content="noindex" />\n  </head>');
}

export function createSharePageHandler(deps = {}) {
  return async (req) => {
    const url = new URL(req.url);
    const origin = deps.origin || SITE_ORIGIN;
    const html = await (deps.readIndex || (() => readSiteFile("index.html", origin)))();
    const code = url.searchParams.get("code") || codeFromPath(url.pathname);
    // A code that does not decode is a broken link: 404, noindex, default tags.
    // The app still loads and shows "This trade link is broken or expired".
    if (!decodeTradeShare(code)) {
      return new Response(markNoindex(html), {
        status: 404,
        headers: {
          ...SAFE_HEADERS,
          "content-security-policy": PAGE_CSP,
          "content-type": "text/html; charset=utf-8",
          "x-robots-tag": "noindex",
          "cache-control": "public, max-age=300",
        },
      });
    }
    const hit = await summaryForCode(code, deps).catch(() => null);
    // A valid code whose lookup failed still opens the trade, with the default tags.
    const body = hit?.summary ? injectShareMeta(html, { summary: hit.summary, today: hit.same ? null : hit.today, legacy: hit.legacy, repriced: hit.repriced, historicalPricesOnly: hit.historicalPricesOnly, code, origin, version: hit.version }) : html;
    return new Response(body, {
      status: 200,
      headers: {
        ...SAFE_HEADERS,
        "content-security-policy": PAGE_CSP,
        "content-type": "text/html; charset=utf-8",
        "cache-control": hit?.summary ? PAGE_CACHE : "public, max-age=0, must-revalidate",
      },
    });
  };
}
