// No browser SDK: send only the properties explicitly assembled here, after
// the first-party collector has checked origin, privacy headers, and bot limits.
import { createHmac, randomUUID } from "node:crypto";
import { ENGAGEMENT_EVENTS } from "../../docs/modules/analytics.js";
import { acceptSalt, cleanVisitorId } from "./traffic.js";

const INGEST_ORIGINS = new Map([
  ["us", "https://us.i.posthog.com"],
  ["eu", "https://eu.i.posthog.com"],
]);
const SITE = "https://dynastyticker.com";
const MAX_SESSION_AGE_MS = 25 * 60 * 60_000;
const CLOCK_SKEW_MS = 5 * 60_000;

export function productEvent(beacon, input, secret, now = Date.now()) {
  const browser = cleanVisitorId(input?.a);
  const session = cleanVisitorId(input?.s);
  const isView = beacon.event === "visit";
  if (!browser || !session || !secret || !(isView || ENGAGEMENT_EVENTS.includes(beacon.event))) return null;
  if (!isView && browser !== beacon.browserId) return null;

  // PostHog Web Analytics indexes sessions by a UUIDv7 timestamp that must
  // precede the first event. Leave a few minutes for client clock skew.
  const started = input?.st;
  if (!Number.isSafeInteger(started) || started <= CLOCK_SKEW_MS
    || started > now + CLOCK_SKEW_MS || started < now - MAX_SESSION_AGE_MS) return null;
  const time = (started - CLOCK_SKEW_MS).toString(16).padStart(12, "0");

  const keyed = (namespace, value) => createHmac("sha256", secret)
    .update(`dt-posthog:v1:${namespace}:${value}`).digest("hex").slice(0, 32);
  const sid = keyed("session", `${browser}:${session}`);
  const variant = (8 | (Number.parseInt(sid[16], 16) & 3)).toString(16);
  const sessionId = `${time.slice(0, 8)}-${time.slice(8)}-7${sid.slice(0, 3)}-${variant}${sid.slice(3, 6)}-${sid.slice(6, 18)}`;
  return {
    event: isView ? "$pageview" : beacon.event,
    distinct_id: keyed("browser", browser),
    properties: {
      $session_id: sessionId,
      $current_url: `${SITE}${beacon.page}`,
      $pathname: beacon.page,
      $host: "dynastyticker.com",
      $process_person_profile: false,
      $geoip_disable: true,
      dt_schema: "v1",
      ...(isView && beacon.channel && { dt_channel: beacon.channel }),
    },
  };
}

export function createPostHogCapture({
  token = process.env.POSTHOG_PROJECT_TOKEN,
  region = process.env.POSTHOG_REGION,
  secret = process.env.ANALYTICS_SALT,
} = {}) {
  const host = INGEST_ORIGINS.get(String(region || "").trim().toLowerCase());
  const apiKey = String(token || "").trim();
  const salt = acceptSalt(secret);
  if (!host || !/^phc_[a-zA-Z0-9_-]+$/.test(apiKey) || !salt) return undefined;

  return async (beacon, input, now) => {
    const event = productEvent(beacon, input, salt, now.getTime());
    if (!event) return;
    const response = await fetch(`${host}/i/v0/e`, {
      method: "POST",
      redirect: "error",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...event, api_key: apiKey, uuid: randomUUID(), timestamp: now.toISOString() }),
      signal: AbortSignal.timeout(900),
    });
    if (!response.ok) throw new Error("PostHog capture unavailable");
  };
}
