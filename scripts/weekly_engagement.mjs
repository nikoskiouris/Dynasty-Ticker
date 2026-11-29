#!/usr/bin/env node
// Read-only, operator-facing report. Never print the underlying browser digests.
import { getStore } from "@netlify/blobs";
import { COLLECT_STORE } from "../netlify/lib/site-analytics.js";
import { readWeeklyEngagement } from "../netlify/lib/weekly-engagement.js";

const siteID = process.env.NETLIFY_SITE_ID;
const token = process.env.NETLIFY_AUTH_TOKEN;
if (!siteID || !token) {
  console.error("Set NETLIFY_SITE_ID and NETLIFY_AUTH_TOKEN privately.");
  process.exit(1);
}

try {
  const store = getStore({ name: COLLECT_STORE, siteID, token });
  const report = await readWeeklyEngagement(store, Date.now());
  console.log(JSON.stringify(report, null, 2));
} catch {
  console.error("Could not read the weekly engagement report from Netlify Blobs.");
  process.exitCode = 1;
}
