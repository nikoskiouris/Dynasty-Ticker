import { mapInChunks, previousLeagueId, sleeperClient, sleeperLeaguePath } from "./sleeper.js";
import { buildFranchiseIndex } from "./franchise.js";
import { safeStorage } from "./safe-storage.js";
import { MAX_HISTORY_SEASONS } from "./constants.js";

export const ARCHIVE_TTL_MS = 6 * 60 * 60 * 1000;
const CACHE_VERSION = "dt-league-archive-v1";
const memory = new Map();
let databasePromise;

function abortError() {
  const error = new Error("League archive load cancelled");
  error.name = "AbortError";
  return error;
}

function checkSignal(signal) {
  if (signal?.aborted) throw abortError();
}

// Large weekly player-point maps belong in IndexedDB, not one localStorage blob.
function database() {
  if (databasePromise) return databasePromise;
  databasePromise = new Promise((resolve) => {
    if (!globalThis.indexedDB) return resolve(null);
    let request;
    try { request = globalThis.indexedDB.open(CACHE_VERSION, 1); } catch { return resolve(null); }
    request.onupgradeneeded = () => request.result.createObjectStore("resources");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
  return databasePromise;
}

async function readCache(key) {
  if (memory.has(key)) return memory.get(key);
  try {
    const db = await database();
    if (db) {
      const row = await new Promise((resolve) => {
        const request = db.transaction("resources").objectStore("resources").get(key);
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => resolve(null);
      });
      if (row) { memory.set(key, row); return row; }
    }
    const raw = safeStorage("localStorage")?.getItem(`${CACHE_VERSION}:${key}`);
    const row = raw ? JSON.parse(raw) : null;
    if (row) memory.set(key, row);
    return row;
  } catch { return null; }
}

async function writeCache(key, row) {
  memory.set(key, row);
  try {
    const db = await database();
    if (db) {
      await new Promise((resolve, reject) => {
        const transaction = db.transaction("resources", "readwrite");
        transaction.objectStore("resources").put(row, key);
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      });
      return true;
    }
  } catch { /* Try local storage when browser persistence is unavailable. */ }
  try {
    const storage = safeStorage("localStorage");
    if (!storage) return false;
    storage.setItem(`${CACHE_VERSION}:${key}`, JSON.stringify(row));
    return true;
  } catch { return false; }
}

// The desk's own league load keeps one saved copy per league (and the NFL
// week) so an outage after a first visit can still show the hub and history,
// labelled as saved.
export async function saveDeskSnapshot(key, data) {
  if (!key || data == null) return false;
  return writeCache(`desk:${key}`, { data, savedAt: Date.now() });
}

export async function readDeskSnapshot(key) {
  const row = key ? await readCache(`desk:${key}`) : null;
  return row?.data != null ? { data: row.data, savedAt: row.savedAt } : null;
}

function closedSeason(league, nflState) {
  if (league?.status === "complete") return true;
  const current = Number(nflState?.season || new Date().getUTCFullYear());
  return Number(league?.season) > 0 && Number(league.season) < current;
}

function seasonEntry(core, current) {
  return { ...core, leagueId: String(core.league.league_id), season: String(core.league.season), isCurrent: current };
}

export function archiveWeeks(league, nflState, { transactions = false } = {}) {
  const finished = closedSeason(league, nflState);
  const sameSeason = String(nflState?.season) === String(league?.season);
  // NFL week is the week in progress. Do not count partially played matchups.
  const through = finished ? 18 : sameSeason && nflState?.season_type === "regular"
    ? Math.max(0, Math.min(18, Number(nflState.week) - (transactions ? 0 : 1)))
    : sameSeason && nflState?.season_type === "post" ? 18 : 0;
  const first = transactions ? 0 : 1;
  return Array.from({ length: Math.max(0, through - first + 1) }, (_, index) => first + index);
}

export function dedupeArchiveTransactions(rows) {
  const found = new Map();
  for (const row of rows || []) {
    if (row?.status !== "complete" || !row.transaction_id) continue;
    found.set(String(row.transaction_id), row);
  }
  return [...found.values()].sort((a, b) => Number(b.status_updated || b.created || 0) - Number(a.status_updated || a.created || 0));
}

/**
 * Shared lazy archive. Scopes: core (hub), standings (current matchups),
 * recent (current + previous transactions), all (all matchups, moves and drafts),
 * trades:<season|all> (transactions plus draft outcomes needed by those trades).
 * A result is published only for the latest load; cancel aborts queued requests.
 */
export function createLeagueArchive({ client = sleeperClient, maxSeasons = MAX_HISTORY_SEASONS } = {}) {
  let epoch = 0;
  let controller = null;
  let snapshot = null;

  async function resource(path, { season = "", completed = false, refresh = false, signal, report, validate } = {}) {
    checkSignal(signal);
    const key = `${path}|${season}`;
    const cached = await readCache(key);
    if (!refresh && cached && (cached.completed || (!completed && Date.now() - cached.savedAt < ARCHIVE_TTL_MS))) {
      report?.({ cached: true, path });
      return cached.data;
    }
    try {
      const data = await client.apiGetWithRetry(path, { timeoutMs: 12000, retries: 1, signal });
      checkSignal(signal);
      if (validate && !validate(data)) throw new Error("Sleeper returned no usable data");
      const durable = await writeCache(key, { data, savedAt: Date.now(), completed, season });
      report?.({ path, durable });
      return data;
    } catch (error) {
      checkSignal(signal);
      if (cached) {
        report?.({ path, cached: true, stale: true, error: error.message });
        return cached.data;
      }
      throw error;
    }
  }

  async function core(leagueId, options = {}) {
    const league = await resource(sleeperLeaguePath(leagueId), {
      ...options, validate: (row) => Boolean(row?.league_id && row?.season),
    });
    const completed = closedSeason(league, options.nflState);
    const keys = { users: "users", rosters: "rosters", drafts: "drafts" };
    if (!options.tradeSeason) Object.assign(keys, { tradedPicks: "traded_picks", winnersBracket: "winners_bracket", losersBracket: "losers_bracket" });
    const result = { league, missingResources: [] };
    await mapInChunks(Object.entries(keys), 6, async ([key, suffix]) => {
      try {
        result[key] = await resource(sleeperLeaguePath(leagueId, suffix), {
          ...options, season: String(league.season), completed, validate: Array.isArray,
        });
      } catch (error) {
        checkSignal(options.signal);
        options.issue?.({ season: String(league.season), leagueId: String(leagueId), resource: key, message: `${league.season} ${key} unavailable from Sleeper` });
        if (key === "users" || key === "rosters") throw error;
        result.missingResources.push(key);
        result[key] = [];
      }
    }).then((settled) => {
      const failed = settled.find((row) => row.status === "rejected");
      if (failed) throw failed.reason;
    });
    checkSignal(options.signal);
    // Make the league lookup immutable too once its season is known complete.
    if (completed) await writeCache(`${sleeperLeaguePath(leagueId)}|`, { data: league, savedAt: Date.now(), completed: true });
    return result;
  }

  async function load(leagueId, { scope = "core", currentCore = null, preloadedSeasons = [], currentMatchups = null, nflState = null, refresh = false, onProgress, signal } = {}) {
    const tradeSeason = /^trades:(all|\d{4})$/.exec(scope)?.[1];
    const ownEpoch = ++epoch;
    controller?.abort();
    controller = new AbortController();
    const ownController = controller;
    const abort = () => ownController.abort();
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) abort();
    const result = { leagueId: String(leagueId), scope, seasons: [], matchups: {}, transactions: {}, drafts: {}, issues: [], savedData: false, stale: false, loadedAt: null };
    const issue = (row) => {
      if (!result.issues.some((previous) => previous.season === row.season && previous.resource === row.resource && previous.leagueId === row.leagueId)) result.issues.push(row);
    };
    const report = (row) => {
      checkSignal(ownController.signal);
      if (row.cached) result.savedData = true;
      if (row.stale) { result.stale = true; issue({ season: "", resource: row.path, message: "Sleeper unavailable: showing saved data", stale: true }); }
      if (row.durable === false) issue({ season: "", resource: "cache", message: "Browser storage unavailable: data is saved only for this visit" });
    };
    const options = { refresh, nflState, tradeSeason, signal: ownController.signal, issue, report };
    const readStage = (season, label, items, read) => {
      let loaded = 0;
      const total = items.length;
      const progress = () => onProgress?.({ season, loaded, total, message: `Reading ${season} ${label} · ${loaded} of ${total}` });
      if (total) progress();
      return mapInChunks(items, 6, async item => {
        checkSignal(ownController.signal);
        try {
          await read(item);
        } finally {
          // Announce a chunk at a time, including reads satisfied from the cache.
          loaded += 1;
          if (!ownController.signal.aborted && (loaded === total || loaded % 6 === 0)) progress();
        }
      });
    };
    try {
      if (!nflState && scope !== "core") {
        try { nflState = await resource("/state/nfl", { ...options, validate: (row) => Boolean(row?.season) }); }
        catch { issue({ season: "", resource: "nflState", message: "Current NFL week unavailable; current matchups have not been loaded" }); }
        options.nflState = nflState;
      }
      let id = String(leagueId);
      const visited = new Set();
      const limit = scope === "recent" ? 2 : maxSeasons;
      while (id && (tradeSeason || result.seasons.length < limit) && !visited.has(id)) {
        visited.add(id);
        try {
          // The desk provides this season and the last one. Discover the rest
          // here, re-reading any season whose optional data was incomplete.
          const existing = preloadedSeasons.find((entry) =>
            String(entry?.leagueId || entry?.league?.league_id) === id && entry?.league && !entry.missingResources?.length
          );
          const data = existing || (result.seasons.length === 0 && currentCore
            ? currentCore : await core(id, options));
          checkSignal(ownController.signal);
          const entry = seasonEntry(data, result.seasons.length === 0);
          result.seasons.push(entry);
          onProgress?.({ season: entry.season, loaded: result.seasons.length, total: tradeSeason ? null : limit, message: `Loading ${entry.season} season…` });
          id = previousLeagueId(data.league.previous_league_id);
        } catch (error) {
          checkSignal(ownController.signal);
          if (!result.seasons.length) throw error;
          const oldest = result.seasons.at(-1).season;
          issue({ season: "unknown", leagueId: id, resource: "season", message: `Showing records back through ${oldest}. Sleeper could not load earlier seasons.` });
          id = "";
          break;
        }
      }
      if (id && visited.has(id)) issue({ season: "", resource: "season", message: "Sleeper's linked seasons loop back to a league already shown." });
      if (id && !visited.has(id) && scope !== "recent") issue({ season: "", resource: "historyLimit", message: `Showing the most recent ${maxSeasons} seasons` });
      result.franchiseIndex = buildFranchiseIndex({ currentLeagueId: String(leagueId), currentRosters: result.seasons[0]?.rosters || [], historyEntries: result.seasons, users: result.seasons.flatMap((entry) => entry.users) });
      for (const [index, entry] of result.seasons.entries()) {
        checkSignal(ownController.signal);
        if (scope === "core") continue;
        const common = { ...options, season: entry.season, completed: closedSeason(entry.league, nflState), validate: Array.isArray };
        if (scope === "all" || scope === "standings" && entry.isCurrent) {
          const rows = {};
          await readStage(entry.season, "matchups", archiveWeeks(entry.league, nflState), async week => {
            const live = entry.isCurrent ? await currentMatchups : null;
            checkSignal(ownController.signal);
            if (live?.has(week)) {
              rows[week] = live.get(week);
              return;
            }
            try { rows[week] = await resource(sleeperLeaguePath(entry.leagueId, `matchups/${week}`), common); }
            catch { checkSignal(ownController.signal); issue({ season: entry.season, resource: `matchups/${week}`, message: `${entry.season} week ${week} matchups unavailable from Sleeper` }); }
          });
          result.matchups[entry.season] = rows;
        }
        if (scope === "all" || scope === "recent" && index < 2 || tradeSeason === "all" || tradeSeason === entry.season) {
          const moves = [];
          await readStage(entry.season, "moves", archiveWeeks(entry.league, nflState, { transactions: true }), async week => {
            try { moves.push(...await resource(sleeperLeaguePath(entry.leagueId, `transactions/${week}`), common)); }
            catch { checkSignal(ownController.signal); issue({ season: entry.season, resource: `transactions/${week}`, message: `${entry.season} week ${week} trades and waiver moves unavailable from Sleeper` }); }
          });
          result.transactions[entry.season] = dedupeArchiveTransactions(moves);
        }
      }
      // A pick in a 2022 deal might have been used in the 2024 draft.
      // Fetch those outcomes even when only the trade season was requested.
      const pickSeasons = new Set();
      if (tradeSeason) {
        for (const moves of Object.values(result.transactions)) {
          for (const move of moves) {
            if (move.type !== "trade") continue;
            for (const pick of move.draft_picks || []) pickSeasons.add(String(pick.season));
          }
        }
      }
      for (const [index, entry] of result.seasons.entries()) {
        if (scope === "all" || scope === "recent" && index < 2 || pickSeasons.has(entry.season)) {
          checkSignal(ownController.signal);
          const common = { ...options, season: entry.season, completed: closedSeason(entry.league, nflState), validate: Array.isArray };
          const drafts = [];
          await readStage(entry.season, "drafts", entry.drafts, async draft => {
            const draftId = String(draft.draft_id || "");
            if (!draftId) return;
            const path = `/draft/${encodeURIComponent(draftId)}`;
            const options = { ...common, completed: common.completed || draft.status === "complete" };
            // The draft list omits Sleeper's original slot-to-roster mapping.
            const [details, selections] = await Promise.allSettled([
              resource(path, { ...options, validate: (data) => String(data?.draft_id) === draftId }),
              resource(`${path}/picks`, options),
            ]);
            checkSignal(ownController.signal);
            drafts.push({ ...draft, ...details.value, picks: selections.value || [] });
            if (details.status === "rejected" || selections.status === "rejected") {
              issue({ season: entry.season, resource: `draft/${draftId}`, message: `${entry.season} draft ${draftId} data partly unavailable from Sleeper` });
            }
          });
          result.drafts[entry.season] = drafts;
        }
      }
      checkSignal(ownController.signal);
      if (ownEpoch !== epoch) throw abortError();
      result.loadedAt = new Date().toISOString();
      snapshot = result;
      onProgress?.({ loaded: result.seasons.length, total: result.seasons.length, done: true, message: result.stale ? "Showing saved league data" : result.savedData ? "League archive ready · includes saved data" : "League archive ready" });
      return result;
    } finally { signal?.removeEventListener("abort", abort); }
  }

  return {
    load, loadCore: core,
    cancel({ keepSnapshot = false } = {}) {
      epoch += 1;
      controller?.abort();
      if (!keepSnapshot) snapshot = null;
    },
    get snapshot() { return snapshot; },
  };
}

export const leagueArchive = createLeagueArchive();

// Manual QA helper (ticket 034): run __dtArchive() in the console to compare
// each season's counts with the Sleeper app.
export function archiveSummary(archive = leagueArchive.snapshot) {
  if (!archive) return null;
  return archive.seasons.map((entry) => {
    const moves = archive.transactions[entry.season];
    const weeks = archive.matchups[entry.season];
    return {
      season: entry.season,
      leagueId: entry.leagueId,
      weeks: weeks ? Object.keys(weeks).length : null,
      trades: moves ? moves.filter((row) => row.type === "trade").length : null,
      waiverMoves: moves ? moves.filter((row) => row.type === "waiver" || row.type === "free_agent").length : null,
      drafts: archive.drafts[entry.season]?.length ?? null,
      draftPicks: archive.drafts[entry.season]?.reduce((sum, draft) => sum + (draft.picks?.length || 0), 0) ?? null,
    };
  });
}
if (typeof window !== "undefined") window.__dtArchive = () => archiveSummary();
