import {
  DEFAULT_ORIGINS,
  isAllowedWrite,
  isBot,
  clientIp,
  readJsonObject,
} from "./traffic.js";
import { createRateLimiter, privacyHeadersOn } from "./site-analytics.js";

export const SEARCHED_USERS_STORE = "desk-users";
export const SEARCHED_USERS_KEY = "searched-users.csv";
export const SEARCHED_USERS_COLUMNS = Object.freeze(["username", "user_id", "first_seen", "last_seen", "searches"]);
export const SEARCHED_USERS_HEADER = SEARCHED_USERS_COLUMNS.join(",");
export const SEARCHED_USERS_MAX_WRITE_RETRIES = 8;
// One CSV blob is rewritten on every save, so it has a ceiling.
export const SEARCHED_USERS_MAX_ROWS = 50000;
const SLEEPER_USER_URL = "https://api.sleeper.app/v1/user/";

// Only a real Sleeper account is saved, under the name Sleeper returns. A
// posted name that Sleeper does not know (or whose id does not match) is not.
export async function verifySleeperUser(username, userId = "", { fetchImpl = globalThis.fetch, timeoutMs = 4000 } = {}) {
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetchImpl(`${SLEEPER_USER_URL}${encodeURIComponent(username)}`, { signal: controller?.signal });
    if (!res?.ok) return null;
    const user = await res.json().catch(() => null);
    const name = cleanSleeperUsername(user?.username);
    const id = cleanSleeperUserId(user?.user_id);
    if (!name || !id || name !== username) return null;
    if (userId && userId !== id) return null;
    return { username: name, userId: id };
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// No commas, quotes, or spaces, and no leading = + - @, so a cell can never
// break the CSV or run as a spreadsheet formula.
const USERNAME_RE = /^[\p{L}\p{N}_][\p{L}\p{N}_.-]{0,39}$/u;
const USER_ID_RE = /^\d{1,32}$/;

export function cleanSleeperUsername(value) {
  const name = String(value ?? "").trim().toLowerCase();
  return USERNAME_RE.test(name) ? name : "";
}

export function cleanSleeperUserId(value) {
  const id = String(value ?? "").trim();
  return USER_ID_RE.test(id) ? id : "";
}

export function csvStamp(now = new Date()) {
  return now.toISOString().replace(/\.\d{3}Z$/, "Z");
}

function asCount(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) return 0;
  return Math.floor(number);
}

function cell(value) {
  return String(value ?? "").replaceAll('"', "").trim();
}

export function parseSearchedUsers(text) {
  const rows = [];
  const names = new Set();
  for (const line of String(text ?? "").replace(/^\uFEFF/, "").split(/\r?\n/)) {
    if (!line.trim() || line.trim().toLowerCase() === SEARCHED_USERS_HEADER) continue;
    const cells = line.split(",");
    const username = cell(cells[0]).toLowerCase();
    if (!username || names.has(username)) continue;
    names.add(username);
    rows.push({
      username,
      userId: cleanSleeperUserId(cell(cells[1])),
      firstSeen: cell(cells[2]),
      lastSeen: cell(cells[3]),
      searches: asCount(cell(cells[4])),
    });
  }
  return rows;
}

export function renderSearchedUsers(rows) {
  const lines = [SEARCHED_USERS_HEADER];
  for (const row of Array.isArray(rows) ? rows : []) {
    lines.push([row.username, row.userId, row.firstSeen, row.lastSeen, row.searches].join(","));
  }
  return `${lines.join("\n")}\n`;
}

export function applySearchedUser(text, { username, userId = "", now = new Date() } = {}) {
  const rows = parseSearchedUsers(text);
  const name = cleanSleeperUsername(username);
  if (!name) return renderSearchedUsers(rows);
  const id = cleanSleeperUserId(userId);
  const stamp = csvStamp(now);
  const row = rows.find((entry) => entry.username === name);
  if (row) {
    if (now.getTime() - Date.parse(row.lastSeen) < 24 * 60 * 60 * 1000) return text;
    row.lastSeen = stamp;
    row.searches += 1;
    if (!row.firstSeen) row.firstSeen = stamp;
    if (id) row.userId = id;
  } else {
    if (rows.length >= SEARCHED_USERS_MAX_ROWS) return null; // full: keep what is saved
    rows.push({ username: name, userId: id, firstSeen: stamp, lastSeen: stamp, searches: 1 });
  }
  const rendered = renderSearchedUsers(rows);
  const kept = new Set(parseSearchedUsers(rendered).map((row) => row.username));
  if (rows.some((row) => !kept.has(row.username))) {
    throw new Error("refusing to drop a saved username");
  }
  return rendered;
}

function jsonResponse(body, { status = 200, headers = {} } = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers,
    },
  });
}

async function readSearchedUsersSnapshot(store) {
  if (!store || typeof store.getWithMetadata !== "function") throw new Error("durable store unavailable");
  const snapshot = await store.getWithMetadata(SEARCHED_USERS_KEY, {
    type: "text",
    consistency: "strong",
  });
  if (!snapshot) return { text: "", etag: "", exists: false };
  return {
    text: typeof snapshot.data === "string" ? snapshot.data : "",
    etag: typeof snapshot.etag === "string" ? snapshot.etag : "",
    exists: true,
  };
}

async function writeSearchedUsersSnapshot(store, text, snapshot) {
  if (!store || typeof store.set !== "function") throw new Error("durable store unavailable");
  if (snapshot.exists && !snapshot.etag) throw new Error("missing etag for existing username list");
  const condition = snapshot.exists
    ? { onlyIfMatch: snapshot.etag }
    : { onlyIfNew: true };
  const result = await store.set(SEARCHED_USERS_KEY, text, condition);
  return result?.modified === true && typeof result?.etag === "string" && result.etag.length > 0;
}

export function createSearchedUserHandler({
  getStore,
  nowFn = () => new Date(),
  allowedOrigins = DEFAULT_ORIGINS,
  verifyUser = verifySleeperUser,
  rateLimit = createRateLimiter({ max: 20 }),
} = {}) {
  return async function searchedUserHandler(req, context) {
    // Write-only. The list is never served back over HTTP.
    if (req.method !== "POST") {
      return jsonResponse({ error: "method" }, { status: 405, headers: { allow: "POST" } });
    }

    if (!isAllowedWrite(req, allowedOrigins)) {
      return jsonResponse({ error: "forbidden" }, { status: 403 });
    }

    if (privacyHeadersOn(req)) return jsonResponse({ ok: true });
    if (isBot(req.headers.get("user-agent") || "")) {
      return jsonResponse({ ok: true, skipped: "bot" });
    }

    if (!rateLimit(clientIp(req, context))) return jsonResponse({ error: "limit" }, { status: 429 });
    const parsed = await readJsonObject(req, { maxBytes: 512 });
    if (!parsed.ok) return jsonResponse({ error: parsed.error }, { status: parsed.error === "size" ? 413 : 400 });
    const body = parsed.value;
    const posted = cleanSleeperUsername(body.username);
    if (!posted) return jsonResponse({ error: "username" }, { status: 400 });
    const verified = await verifyUser(posted, cleanSleeperUserId(body.userId));
    if (!verified) return jsonResponse({ ok: true, skipped: "unverified" });
    const { username, userId } = verified;

    let store;
    try {
      store = typeof getStore === "function" ? getStore() : null;
      if (!store) throw new Error("store unavailable");
    } catch {
      return jsonResponse({ error: "store", retryable: true }, { status: 503 });
    }

    const now = nowFn();
    for (let attempt = 0; attempt < SEARCHED_USERS_MAX_WRITE_RETRIES; attempt += 1) {
      let snapshot;
      try {
        snapshot = await readSearchedUsersSnapshot(store);
      } catch {
        return jsonResponse({ error: "store", retryable: true }, { status: 503 });
      }
      let next;
      try {
        next = applySearchedUser(snapshot.text, { username, userId, now });
        if (next === snapshot.text) return jsonResponse({ ok: true });
        if (next === null) return jsonResponse({ ok: true, skipped: "full" });
        if (await writeSearchedUsersSnapshot(store, next, snapshot)) return jsonResponse({ ok: true });
      } catch {
        return jsonResponse({ error: "store", retryable: true }, { status: 503 });
      }
    }

    return jsonResponse({ error: "conflict", retryable: true }, { status: 503 });
  };
}
