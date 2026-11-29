import { priceRowForTrade } from "./trade-grade.js";
import { priceStamp, snapshotPath } from "./trade-share.js";
import { isCurrentValueBoard, legacyValueSnapshot, PRICE_HISTORY_INDEX_PATH } from "./values.js";

const INDEX_TTL_MS = 5 * 60 * 1000;
let indexRequest = null;
let indexExpires = 0;
const boards = new Map();

let legacyIndexRequest;
function loadLegacyIndex() {
  if (!legacyIndexRequest) {
    legacyIndexRequest = fetch("/data/verified-archive-index.json").then(async response => {
      if (!response.ok) throw new Error("Historical price manifest unavailable.");
      const index = await response.json();
      if (index.schemaVersion !== 1 || !Array.isArray(index.snapshots)) throw new Error("Invalid historical price manifest.");
      return index.snapshots;
    }).catch(error => {
      legacyIndexRequest = null;
      throw error;
    });
  }
  return legacyIndexRequest;
}

// Older files were written before their model version was always included.
// Verify the bytes, date and units before converting a trusted archived board.
export async function readDatedValueSnapshot(response, stamp) {
  if (!response?.ok) return null;
  const bytes = await response.arrayBuffer();
  const board = JSON.parse(new TextDecoder().decode(bytes));
  if (!board?.sf || priceStamp(board.asOf) !== stamp) return null;
  if (isCurrentValueBoard(board)) return board;
  const row = (await loadLegacyIndex()).find(entry => entry.stamp === stamp);
  if (!row) return null;
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  const digest = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
  return digest === row.sha256 ? legacyValueSnapshot(board, row) : null;
}

async function readIndex() {
  const response = await fetch(PRICE_HISTORY_INDEX_PATH, { cache: "no-cache" });
  if (!response.ok) throw new Error("Trade-date price index could not load.");
  const index = await response.json();
  if (index?.schemaVersion !== 1 || !Array.isArray(index.snapshots) || !index.snapshots.every(
    row => row?.stamp && row.stamp === priceStamp(row.asOf),
  )) throw new Error("Trade-date price index is unreadable.");
  return [...index.snapshots.filter(isCurrentValueBoard), ...await loadLegacyIndex()];
}

function getIndex() {
  if (!indexRequest || Date.now() >= indexExpires) {
    indexExpires = Date.now() + INDEX_TTL_MS;
    const request = readIndex().catch(error => {
      if (indexRequest === request) indexRequest = null;
      throw error;
    });
    indexRequest = request;
  }
  return indexRequest;
}

async function readBoard(row) {
  const response = await fetch(snapshotPath(row.stamp));
  if (response.status === 404) return { snapshot: null, reason: "The price board for that date is unavailable." };
  if (!response.ok) throw new Error("Trade-date prices could not load.");
  const snapshot = await readDatedValueSnapshot(response, row.stamp);
  if (!snapshot || snapshot.asOf !== row.asOf) return { snapshot: null, reason: "An authenticated price board is unavailable for that date." };
  return { snapshot, reason: "" };
}

export async function loadTradeDatePrices(trade) {
  if (!(Number(trade?.created) > 0)) return { snapshot: null, reason: "Trade date unavailable." };
  const row = priceRowForTrade(await getIndex(), trade);
  if (!row) return { snapshot: null, reason: "No archived price board in the seven days leading up to this trade." };
  if (!boards.has(row.stamp)) {
    const request = readBoard(row).then(result => {
      if (!result.snapshot) boards.delete(row.stamp);
      return result;
    }).catch(error => {
      boards.delete(row.stamp);
      throw error;
    });
    boards.set(row.stamp, request);
  }
  return boards.get(row.stamp);
}
