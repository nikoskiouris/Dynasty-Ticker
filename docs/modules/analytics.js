// Provider-agnostic, first-party analytics layer.
//
// Calls go to an adapter ({ pageview(route, context), event(name, props) }).
// The default adapter is a no-op. app.js switches in createBeaconAdapter(),
// which sends one small cookieless beacon per call to our own /api/collect
// (netlify/functions/collect.js). Any other adapter can be swapped in with
// setAnalyticsAdapter, and NOOP_ADAPTER turns it off again.
//
// Privacy rules enforced here, whatever the adapter is:
// - Opt out under Do Not Track, Global Privacy Control, localhost, Netlify
//   deploy previews / branch deploys, and automation (navigator.webdriver).
// - Routes are sent as templates (/l/:id, /player/:id, /t/:code). No query
//   string, league id, player id, share code or username leaves the page.
// - Only allowlisted event names and property keys go out, and every property
//   value must come from a fixed enum. No free text.
// - Each occurrence fires once: repeat renders of the same occurrence are dropped.

export const ANALYTICS_EVENTS = Object.freeze({
  landing_view: Object.freeze({}),
  trade_checked: Object.freeze({ mode: Object.freeze(["league", "public"]) }),
  share_tapped: Object.freeze({ method: Object.freeze(["webshare", "copy"]) }),
  t_opened: Object.freeze({ drift: Object.freeze(["yes", "no"]) }),
  league_connected: Object.freeze({}),
  player_profile_viewed: Object.freeze({}),
  counteroffer_started: Object.freeze({}),
  counteroffer_checked: Object.freeze({}),
  // Describe-a-trade box. The kind of message only, never the words typed.
  trade_described: Object.freeze({
    intent: Object.freeze(["trade", "add", "remove", "replace", "shop", "clear", "flip", "verdict", "empty"]),
  }),
});

export const ENGAGEMENT_EVENTS = Object.freeze(["trade_checked", "league_connected", "player_profile_viewed"]);
export const UTM_KEYS = Object.freeze(["utm_source", "utm_medium", "utm_campaign"]);
const UTM_VALUE = /^[a-z0-9][a-z0-9._-]{0,39}$/;

export const NOOP_ADAPTER = Object.freeze({
  pageview() {},
  event() {},
});

const TEST_ADAPTER_KEY = "__dtAnalyticsTestAdapter";

const FORCE_BEACON_KEY = "__dtAnalyticsForceBeacon";

let adapter = NOOP_ADAPTER;
let lastRoute = "";
let firstSent = false;
const lastOccurrence = new Map();

function isAdapter(value) {
  return Boolean(value) && typeof value.pageview === "function" && typeof value.event === "function";
}

export function setAnalyticsAdapter(next) {
  adapter = isAdapter(next) ? next : NOOP_ADAPTER;
}

export function resetAnalytics() {
  adapter = NOOP_ADAPTER;
  lastRoute = "";
  firstSent = false;
  lastOccurrence.clear();
}

export function isLocalHost(hostname = "") {
  const host = String(hostname || "").toLowerCase().replace(/^\[|\]$/g, "");
  return host === "localhost"
    || host.endsWith(".localhost")
    || host === "::1"
    || host === "0.0.0.0"
    || /^127\./.test(host)
    || host.endsWith(".local");
}

// deploy-preview-12--site.netlify.app, branch--site.netlify.app, <hash>--site.netlify.app
export function isPreviewHost(hostname = "") {
  const host = String(hostname || "").toLowerCase();
  return /--[a-z0-9-]+\.netlify\.app$/.test(host) || host.startsWith("deploy-preview-");
}

export function privacySignalOn(nav = globalThis.navigator, win = globalThis.window) {
  const dnt = nav?.doNotTrack ?? win?.doNotTrack ?? nav?.msDoNotTrack;
  if (dnt === "1" || dnt === "yes" || dnt === 1) return true;
  return nav?.globalPrivacyControl === true;
}

export function optOutReason({
  nav = globalThis.navigator,
  win = globalThis.window,
  location = globalThis.location,
} = {}) {
  if (privacySignalOn(nav, win)) return "privacy-signal";
  if (nav?.webdriver === true) return "automation";
  const host = location?.hostname || "";
  if (!host) return "no-host";
  if (isLocalHost(host)) return "localhost";
  if (isPreviewHost(host)) return "preview";
  return "";
}

// A test adapter is honoured only on a local host, so e2e can watch events
// without weakening the opt-outs anywhere real users are.
function testAdapter(win, location) {
  const candidate = win?.[TEST_ADAPTER_KEY];
  return isAdapter(candidate) && isLocalHost(location?.hostname) ? candidate : null;
}

function activeAdapter(env = {}) {
  const win = env.win ?? globalThis.window;
  const location = env.location ?? globalThis.location;
  const injected = testAdapter(win, location);
  if (injected) return injected;
  const reason = optOutReason({ ...env, win, location });
  // e2e can force the real adapter on a local host. DNT / GPC still win.
  const forced = win?.[FORCE_BEACON_KEY] === true && isLocalHost(location?.hostname)
    && (reason === "localhost" || reason === "automation");
  if (reason && !forced) return null;
  return adapter === NOOP_ADAPTER ? null : adapter;
}

const ROUTE_TEMPLATES = [
  [/^\/$/, "/"],
  [/^\/players\/?$/, "/players"],
  [/^\/trade\/?$/, "/trade"],
  [/^\/tape\/?$/, "/tape"],
  [/^\/start-sit\/?$/, "/start-sit"],
  [/^\/connect\/?$/, "/connect"],
  [/^\/leagues\/?$/, "/leagues"],
  [/^\/l\/[^/]+\/?$/, "/l/:id"],
  [/^\/l\/[^/]+\/(team|standings|trades|ideas|league|week|activity|history)\/?$/, "/l/:id/$1"],
  [/^\/player\/[^/]+(?:\/[^/]*)?\/?$/, "/player/:id"],
  [/^\/t\/[^/]+\/?$/, "/t/:code"],
];

export function placeholderRoute(pathname = "/") {
  let path = String(pathname || "/").split(/[?#]/)[0] || "/";
  if (/^https?:\/\//i.test(path)) {
    try {
      path = new URL(path).pathname;
    } catch {
      return "/other";
    }
  }
  if (!path.startsWith("/")) path = `/${path}`;
  for (const [pattern, template] of ROUTE_TEMPLATES) {
    const hit = path.match(pattern);
    if (hit) return template.replace("$1", hit[1] || "");
  }
  return "/other";
}

export function campaignFrom(search = "") {
  const params = new URLSearchParams(String(search || "").replace(/^\?/, ""));
  const out = {};
  for (const key of UTM_KEYS) {
    const value = String(params.get(key) || "").trim().toLowerCase();
    if (UTM_VALUE.test(value)) out[key] = value;
  }
  return out;
}

export function referrerHost(referrer = "", ownHost = "") {
  try {
    const host = new URL(String(referrer || "")).hostname.toLowerCase().replace(/^www\./, "");
    const own = String(ownHost || "").toLowerCase().replace(/^www\./, "");
    return host && host !== own ? host : "";
  } catch {
    return "";
  }
}

export function cleanProps(name, props = {}) {
  const schema = ANALYTICS_EVENTS[name];
  if (!schema) return null;
  const out = {};
  for (const [key, allowed] of Object.entries(schema)) {
    const value = props?.[key];
    if (value === undefined) continue;
    if (!allowed.includes(value)) return null;
    out[key] = value;
  }
  return out;
}

// Returns true when the event was handed to an adapter.
// `once` is an occurrence key: the same key twice in a row for one event is dropped.
export function track(name, props = {}, { once = "", env = {} } = {}) {
  const clean = cleanProps(name, props);
  if (!clean) return false;
  if (once) {
    const key = String(once);
    if (lastOccurrence.get(name) === key) return false;
    lastOccurrence.set(name, key);
  }
  const sink = activeAdapter(env);
  if (!sink) return false;
  const location = env.location ?? globalThis.location;
  try {
    // Every event is tagged with the route template it happened on.
    sink.event(name, clean, { route: placeholderRoute(location?.pathname || "/") });
  } catch {
    // Analytics never breaks the desk.
  }
  return true;
}

// One pageview per route change. Replays of the same route are dropped.
// Returns true when a pageview went to an adapter. With no live adapter
// (opted out, or none set yet) nothing is recorded, so the route still counts
// as unreported and the next call can send it.
// The first pageview sent in a page load carries the UTM tags and referrer
// host (from the page itself unless passed in); later ones carry neither.
export function pageview(route = globalThis.location?.pathname || "/", {
  search,
  referrer,
  env = {},
} = {}) {
  const template = placeholderRoute(route);
  // The concrete path stays in memory. Dedupe rerenders, not two distinct
  // player or league pages that happen to have the same outbound template.
  const navigation = String(route || "/").split(/[?#]/, 1)[0].replace(/\/+$/, "") || "/";
  if (navigation === lastRoute) return false;
  const sink = activeAdapter(env);
  if (!sink) return false;
  lastRoute = navigation;
  const location = env.location ?? globalThis.location;
  const doc = env.doc ?? globalThis.document;
  const context = {};
  if (!firstSent) {
    Object.assign(context, campaignFrom(search ?? location?.search ?? ""));
    const host = referrerHost(referrer ?? doc?.referrer ?? "", location?.hostname);
    if (host) context.referrer = host;
  }
  firstSent = true;
  try {
    sink.pageview(template, context);
  } catch {
    // Analytics never breaks the desk.
  }
  return true;
}

// Hooks for #164 (shareable trade links). The /trade Share button calls
// trackShareTapped("webshare" | "copy") once per completed share (a cancelled
// sheet or a manual-copy fallback sends nothing), and the first /t/<code> verdict render
// after the archive lookup calls trackTradeLinkOpened({ drift }) once per open.
export function trackShareTapped(method) {
  return track("share_tapped", { method });
}

export function trackTradeLinkOpened({ drift = false } = {}) {
  return track("t_opened", { drift: drift ? "yes" : "no" });
}

// First-party beacon adapter. Payload: { e, p, r?, u?, props? } where p is the
// route template, r the referrer host (first pageview only) and u utm_source.
// Only qualifying engagement carries a random first-party browser ID.
const ENGAGEMENT_STORAGE_KEY = "dt-engagement-id-v1";
const ENGAGEMENT_OPTOUT_KEY = "dt-engagement-opt-out";
const BROWSER_ID_RE = /^[a-f0-9]{32}$/;
const SESSION_STORAGE_KEY = "dt-analytics-session-v1";
const SESSION_IDLE_MS = 30 * 60_000;
const SESSION_MAX_MS = 24 * 60 * 60_000;

function analyticsSession(now = Date.now()) {
  try {
    const storage = globalThis.localStorage;
    const previous = JSON.parse(storage.getItem(SESSION_STORAGE_KEY) || "null");
    const valid = previous && BROWSER_ID_RE.test(previous.id)
      && Number.isSafeInteger(previous.started) && Number.isSafeInteger(previous.last)
      && previous.started <= previous.last && previous.last <= now
      && now - previous.last < SESSION_IDLE_MS && now - previous.started < SESSION_MAX_MS;
    const id = valid ? previous.id : randomBrowserId();
    const started = valid ? previous.started : now;
    storage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ id, started, last: now }));
    return { id, started };
  } catch {
    return null;
  }
}

function randomBrowserId() {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function addProductIdentity(payload, browserId) {
  if (!browserId) return;
  const session = analyticsSession();
  if (session) Object.assign(payload, { a: browserId, s: session.id, st: session.started });
}

function engagementBrowserId() {
  try {
    const storage = globalThis.localStorage;
    if (!storage || storage.getItem(ENGAGEMENT_OPTOUT_KEY) === "1") return "";
    const current = storage.getItem(ENGAGEMENT_STORAGE_KEY);
    if (BROWSER_ID_RE.test(current || "")) return current;
    const id = randomBrowserId();
    storage.setItem(ENGAGEMENT_STORAGE_KEY, id);
    return id;
  } catch {
    return ""; // Don't count ephemeral IDs if persistent storage is unavailable.
  }
}
export const COLLECT_URL = "/api/collect";

export function createBeaconAdapter({
  nav = globalThis.navigator,
  url = COLLECT_URL,
  currentRoute = () => placeholderRoute(globalThis.location?.pathname || "/"),
} = {}) {
  if (typeof nav?.sendBeacon !== "function") return NOOP_ADAPTER;
  const send = (payload) => {
    try {
      nav.sendBeacon(url, new Blob([JSON.stringify(payload)], { type: "text/plain;charset=UTF-8" }));
    } catch {
      // Analytics never breaks the desk.
    }
  };
  return Object.freeze({
    pageview(template, context = {}) {
      const payload = { e: "visit", p: template };
      if (context.referrer) payload.r = context.referrer;
      if (context.utm_source) payload.u = context.utm_source;
      addProductIdentity(payload, engagementBrowserId());
      send(payload);
    },
    event(name, props = {}, context = {}) {
      const payload = { e: name, p: context.route || currentRoute() };
      if (props && Object.keys(props).length) payload.props = props;
      if (ENGAGEMENT_EVENTS.includes(name)) {
        const browserId = engagementBrowserId();
        if (browserId) payload.b = browserId;
        addProductIdentity(payload, browserId);
      }
      send(payload);
    },
  });
}
