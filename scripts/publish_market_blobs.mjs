#!/usr/bin/env node
// Publish today's checked player values to the live site without a deploy.
//
// Run by .github/workflows/refresh-player-values.yml after build_trade_values.py and
// check_market_files.py --fail-on-age pass. Writes the files the market
// function serves (netlify/lib/market-data.js): player_values.json, the price
// history index, and any dated snapshot the store does not have yet.
//
// --receipts-only publishes the dated Sleeper sample independently of prices.
// --check-only verifies the local files without credentials or network writes.
// --check-live ORIGIN compares the served board and its dated share snapshot.
// --archive-only preserves the release board's immutable share snapshot.
// MARKET_PUBLISH=off disables the daily update to live prices and their index.
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { getStore } from "@netlify/blobs";
import { MARKET_STORE, RECEIPTS_FILE, SLIM_FILE, isPublishableMarketFile, matchesVerifiedArchive, verifiedArchives } from "../netlify/lib/market-data.js";
import { priceStamp, snapshotPath } from "../docs/modules/trade-share.js";
import { PLAYER_VALUE_MODEL_VERSION } from "../docs/modules/values.js";

const ROOT = new URL("..", import.meta.url).pathname;

function validPrice(price) {
  return Number.isFinite(price) && price > 0 && price <= 100 && Math.round(price * 100) / 100 === price;
}

async function saveSnapshot(store, rel, text) {
  const { modified } = await store.set(rel, text, { onlyIfNew: true });
  if (!modified) {
    const existing = await store.get(rel, { type: "json", consistency: "strong" });
    if (!isDeepStrictEqual(existing, JSON.parse(text))) {
      throw new Error(`Archive ${rel} already belongs to different prices.`);
    }
  }
}

function sameDatedBoard(board, archive) {
  return archive?.modelVersion === board.modelVersion && archive.valueScale === board.valueScale &&
    archive.asOf === board.asOf && isDeepStrictEqual(archive.sf, board.sf);
}

async function checkLive(origin, release, releaseDirectory, releaseReceipts) {
  async function read(path) {
    const url = new URL(path, origin);
    url.searchParams.set("deploycheck", String(Date.now()));
    const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error(`${path} returned HTTP ${response.status}.`);
    if (path === "/" + RECEIPTS_FILE && !["bundled", "stored"].includes(response.headers.get("x-market-source"))) {
      throw new Error("The live receipt route did not reach the market function.");
    }
    return response.json();
  }
  const [board, directory, receipts] = await Promise.all([
    read("/data/player_values.json"), read("/" + SLIM_FILE), read("/" + RECEIPTS_FILE),
  ]);
  if (!isPublishableMarketFile(RECEIPTS_FILE, receipts) || Date.parse(receipts.asOf) < Date.parse(releaseReceipts.asOf) ||
      (receipts.asOf === releaseReceipts.asOf && !isDeepStrictEqual(receipts, releaseReceipts))) {
    throw new Error("The served trades differ from the release and have no newer observation.");
  }
  if (!isPublishableMarketFile(SLIM_FILE, directory) ||
      Date.parse(directory.generatedAt) < Date.parse(releaseDirectory.generatedAt) ||
      (directory.generatedAt === releaseDirectory.generatedAt && !isDeepStrictEqual(directory, releaseDirectory))) {
    throw new Error("The served Sleeper directory differs from the release and has no newer observation.");
  }
  const stamp = priceStamp(board.asOf);
  if (!isPublishableMarketFile("data/player_values.json", board) || !stamp || board.modelVersion !== release.modelVersion || board.valueScale !== release.valueScale ||
      Date.parse(board.asOf) < Date.parse(release.asOf) || Object.keys(board.sf || {}).length < 300 ||
      !Object.values(board.sf).every(validPrice) || (board.asOf === release.asOf && !sameDatedBoard(board, release))) {
    throw new Error("The served board does not match this release or a newer compatible daily refresh.");
  }
  if (!sameDatedBoard(board, await read(snapshotPath(stamp)))) {
    throw new Error(`Served archive ${stamp} differs from the served prices.`);
  }
  const firstVerified = verifiedArchives.values().next().value;
  const legacyResponse = await fetch(new URL(snapshotPath(firstVerified.stamp), origin), { signal: AbortSignal.timeout(12000) });
  if (!legacyResponse.ok || !matchesVerifiedArchive(firstVerified, await legacyResponse.text())) {
    throw new Error("The release is missing its reviewed historic share prices.");
  }
  console.log(`Verified live ${board.modelVersion}, ${Object.keys(board.sf).length} asset prices and archive ${stamp}.`);
}

async function publishNewer(store, rel, text, stamp) {
  const data = JSON.parse(text);
  if (!isPublishableMarketFile(rel, data)) throw new Error(`Invalid ${rel}.`);
  const previous = await store.getWithMetadata(rel, { type: "json", consistency: "strong" });
  if (previous && isPublishableMarketFile(rel, previous.data) && Date.parse(previous.data[stamp]) >= Date.parse(data[stamp])) return;
  const condition = previous ? { onlyIfMatch: previous.etag } : { onlyIfNew: true };
  const { modified } = await store.set(rel, text, condition);
  if (!modified) throw new Error(`Another publisher updated ${rel}. Retry this run.`);
}

async function main() {
  const [mode = "--publish", origin, ...extra] = process.argv.slice(2);
  if (!["--publish", "--receipts-only", "--archive-only", "--check-only", "--check-live"].includes(mode) ||
      (mode === "--check-live") !== Boolean(origin) || extra.length) {
    throw new Error("Usage: publish_market_blobs.mjs [--receipts-only | --archive-only | --check-only | --check-live ORIGIN]");
  }
  if ((mode === "--publish" || mode === "--receipts-only") && String(process.env.MARKET_PUBLISH || "").toLowerCase() === "off") {
    console.log("MARKET_PUBLISH=off: not publishing.");
    return;
  }
  const read = (rel) => readFile(join(ROOT, "docs", rel), "utf8");
  if (mode === "--receipts-only") {
    const siteID = process.env.NETLIFY_SITE_ID;
    const token = process.env.NETLIFY_AUTH_TOKEN;
    if (!siteID || !token) throw new Error("NETLIFY_SITE_ID and NETLIFY_AUTH_TOKEN are required.");
    const store = getStore({ name: MARKET_STORE, siteID, token });
    await publishNewer(store, RECEIPTS_FILE, await read(RECEIPTS_FILE), "asOf");
    console.log("Published current Sleeper trade receipts.");
    return;
  }
  const values = await read("data/player_values.json");
  const parsed = JSON.parse(values);
  if (!isPublishableMarketFile("data/player_values.json", parsed)) throw new Error("Incompatible price board; not publishing.");
  if (!parsed.sf || Object.keys(parsed.sf).length < 300) throw new Error("player_values.json has too few prices; not publishing.");
  if (parsed.valueScale !== 100 || !Object.values(parsed.sf).every(validPrice)) {
    throw new Error("Prices must be on the 0–100 scale in hundredths.");
  }
  const directoryText = await read(SLIM_FILE);
  const directoryData = JSON.parse(directoryText);
  if (!isPublishableMarketFile(SLIM_FILE, directoryData)) throw new Error("Invalid dated Sleeper directory.");
  if (mode === "--check-live") return checkLive(origin, parsed, directoryData, JSON.parse(await read(RECEIPTS_FILE)));
  const index = await read("data/price-history/index.json");
  const history = JSON.parse(index);
  if (!isPublishableMarketFile("data/price-history/index.json", history)) {
    throw new Error("Price history contains an incompatible model or stamp.");
  }
  const stamp = priceStamp(parsed.asOf);
  const archivePath = `data/price-history/${stamp}.json`;
  const indexByStamp = new Map(history.snapshots.map(row => [row.stamp, row]));
  const snapshots = new Map();
  const directory = await readdir(join(ROOT, "docs/data/price-history"));
  for (const name of directory) {
    if (name === "index.json") continue;
    const rel = `data/price-history/${name}`;
    const text = await read(rel);
    const data = JSON.parse(text);
    if (!isPublishableMarketFile(rel, data) || indexByStamp.get(priceStamp(data.asOf))?.asOf !== data.asOf ||
        !Object.values(data.sf).every(validPrice)) {
      throw new Error(`Invalid or unindexed price archive: ${name}.`);
    }
    snapshots.set(rel, text);
  }
  if (history.snapshots.length !== snapshots.size || !snapshots.has(archivePath) ||
      !sameDatedBoard(parsed, JSON.parse(snapshots.get(archivePath)))) {
    throw new Error("Price history index, archive files and current board disagree.");
  }
  const verifiedNames = await readdir(join(ROOT, "docs/data/verified-archives"));
  if (!verifiedArchives.size || verifiedNames.length !== verifiedArchives.size) {
    throw new Error("The reviewed historic archive files disagree with the manifest.");
  }
  for (const name of verifiedNames) {
    const row = verifiedArchives.get(name.replace(/\.json$/, ""));
    if (!row || name !== `${row.stamp}.json` || !matchesVerifiedArchive(row, await read(`data/verified-archives/${name}`))) {
      throw new Error(`Unverified historic archive: ${name}.`);
    }
  }
  if (mode === "--check-only") {
    if (!isPublishableMarketFile(RECEIPTS_FILE, JSON.parse(await read(RECEIPTS_FILE)))) {
      throw new Error("Invalid bundled Sleeper trade receipts.");
    }
    console.log(`Validated ${PLAYER_VALUE_MODEL_VERSION} snapshot and ${snapshots.size} archive(s).`);
    return;
  }
  const siteID = process.env.NETLIFY_SITE_ID;
  const token = process.env.NETLIFY_AUTH_TOKEN;
  if (!siteID || !token) throw new Error("NETLIFY_SITE_ID and NETLIFY_AUTH_TOKEN are required.");

  const store = getStore({ name: MARKET_STORE, siteID, token });
  await saveSnapshot(store, archivePath, snapshots.get(archivePath));
  if (mode === "--archive-only") {
    console.log(`Preserved release archive ${stamp}.`);
    return;
  }
  const { blobs } = await store.list({ prefix: "data/price-history/" });
  const have = new Set(blobs.map((blob) => blob.key));

  // Snapshots first, then the index that lists them, then the prices.
  for (const [rel, text] of snapshots) {
    if (rel === archivePath || have.has(rel)) continue;
    await saveSnapshot(store, rel, text);
    console.log(`published ${rel}`);
  }
  // Directory observations refresh even when the price board is unchanged.
  await publishNewer(store, SLIM_FILE, directoryText, "generatedAt");
  await store.set("data/price-history/index.json", index);
  await store.set("data/player_values.json", values);
  console.log(`published data/player_values.json (asOf ${parsed.asOf}, generatedAt ${parsed.generatedAt})`);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
