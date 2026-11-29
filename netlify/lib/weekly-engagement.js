// Keep a bounded ring of UTC-day buckets; a 168-hour window spans at most eight.
// Each entry is a keyed digest of a random browser ID and its latest event time.
import { createHmac } from "node:crypto";
import { acceptSalt, cleanVisitorId } from "./traffic.js";

const DAY_MS = 86_400_000;
const WINDOW_MS = 7 * DAY_MS;
const SLOTS = 8;
const MAX_PER_DAY = 20_000;
const DIGEST = /^[a-f0-9]{32}$/;
const slotKey = (day) => `engaged/slot/${day % SLOTS}`;

export function engagementKey(browserId, salt) {
  const id = cleanVisitorId(browserId);
  const secret = acceptSalt(salt);
  if (!id || !secret) return "";
  return createHmac("sha256", secret).update(`weekly-engagement:v1:${id}`).digest("hex").slice(0, 32);
}

export async function recordEngagement(store, key, at, retries) {
  const day = Math.floor(at / DAY_MS);
  const slot = slotKey(day);
  for (let i = 0; i < retries; i += 1) {
    const prior = await store.getWithMetadata(slot, { type: "json", consistency: "strong" });
    if (prior && !prior.etag) throw new Error("missing engagement etag");
    if (prior?.data?.day > day) return true; // Do not overwrite a newer reused slot.
    const current = prior?.data?.day === day ? prior.data : null;
    const seen = current?.seen || {};
    if ((seen[key] || 0) >= at) return true;
    const capped = current?.capped || (!(key in seen) && Object.keys(seen).length >= MAX_PER_DAY);
    if (!(key in seen) && capped && current?.capped) return true;
    const next = { day, seen: capped && !(key in seen) ? seen : { ...seen, [key]: at }, capped };
    const result = await store.setJSON(slot, next, prior ? { onlyIfMatch: prior.etag } : { onlyIfNew: true });
    if (result?.modified === true) return true;
  }
  return false;
}

export async function readWeeklyEngagement(store, at) {
  const start = at - WINDOW_MS;
  const first = Math.floor(start / DAY_MS);
  const last = Math.floor(at / DAY_MS);
  const days = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const buckets = await Promise.all(days.map((day) => store.get(slotKey(day), { type: "json", consistency: "strong" })));
  const unique = new Set();
  let capped = false;
  for (const [i, bucket] of buckets.entries()) {
    if (bucket?.day !== days[i]) continue;
    capped ||= bucket.capped === true;
    for (const [key, time] of Object.entries(bucket.seen || {})) {
      if (DIGEST.test(key) && typeof time === "number" && time >= start && time <= at) unique.add(key);
    }
  }
  return { activeBrowsers: unique.size, from: new Date(start).toISOString(), to: new Date(at).toISOString(), capped };
}
