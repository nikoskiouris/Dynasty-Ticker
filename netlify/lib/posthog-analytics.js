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

export function productEvent(beacon, input, secret) {
  const browser = cleanVisitorId(input?.a);
  const session = cleanVisitorId(input?.s);
  const isView = beacon.event === "visit";
  if (!browser || !session || !secret || !(isView || ENGAGEMENT_EVENTS.includes(beacon.event))) return null;
  if (!isView && browser !== beacon.browserId) return null;

  const keyed = (namespace, value) => createHmac("sha256", secret)
    .update(`dt-posthog:v1:${namespace}:${value}`).digest("hex").slice(0, 32);
  const sid = keyed("session", `${browser}:${session}`);
  const variant = (8 | (Number.parseInt(sid[16], 16) & 3)).toString(16);
  const sessionId = `${sid.slice(0, 8)}-${sid.slice(8, 12)}-4${sid.slice(13, 16)}-${variant}${sid.slice(17, 20)}-${sid.slice(20)}`;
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
    const event = productEvent(beacon, input, salt);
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
