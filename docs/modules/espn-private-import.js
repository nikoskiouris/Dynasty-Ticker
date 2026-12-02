import { espnLeagueUrl, normalizeEspnLeague } from "./espn-normalize.js";

function importSnapshot(text, leagueId, season) {
  let raw;
  try {
    raw = JSON.parse(text.trim());
  } catch {
    throw new Error("Choose the JSON file saved from the ESPN league data link.");
  }
  const league = Array.isArray(raw) ? raw.find(row => row?.seasonId === season) : raw;
  if (Array.isArray(raw) && !league) {
    throw new Error(`The file does not include the ${season} season.`);
  }
  if (league?.messages || !league?.id) {
    throw new Error("The file contains no league details. Sign in to ESPN with a league member account and open the data link again.");
  }
  if (String(league.id) !== String(Number(leagueId)) || league.seasonId !== season || league.gameId !== 1) {
    throw new Error(`Choose the ESPN football file for league ${leagueId}, season ${season}.`);
  }
  if (!league.settings?.name || !Array.isArray(league.teams) ||
      (league.draftDetail?.drafted && !league.teams.some(team => Array.isArray(team?.roster?.entries)))) {
    throw new Error("The file is missing league or roster data. Save a fresh copy using the ESPN link.");
  }
  const params = { leagueId, season };
  const data = normalizeEspnLeague(league, params);
  const matchesByWeek = new Map();
  for (const week of data.weeks) {
    const matchups = week === data.week ? data.matchups : normalizeEspnLeague(league, { ...params, week }).matchups;
    if (matchups.length) matchesByWeek.set(week, matchups);
  }
  data.weeks = [...matchesByWeek.keys()];
  data.week = data.weeks.filter(week => week <= data.week).at(-1) ?? data.weeks[0] ?? data.week;
  data.matchups = matchesByWeek.get(data.week) || [];
  matchesByWeek.set(data.week, data.matchups);
  return { data, matchesByWeek };
}

export function renderEspnPrivateImport(container, { leagueId, season, onImport, signal }) {
  const now = new Date();
  const year = Number(season || (now.getUTCFullYear() - (now.getUTCMonth() < 2 ? 1 : 0)));
  const url = espnLeagueUrl(leagueId, year);
  container.innerHTML = `<section aria-label="Import a private ESPN league">
    <h2>Open a private league</h2>
    <p>Sign in to ESPN Fantasy in this browser. Then use your ESPN session to read the league directly into this tab.</p>
    <button type="button" data-espn-session>Open with my ESPN session</button>
    <p data-espn-import-status role="status"></p>
    <p>You can also <a data-espn-export target="_blank" rel="noopener noreferrer">open your league data on ESPN</a>. Save the JSON file using your browser’s Save command, then choose it here.</p>
    <label class="espn-select">ESPN league JSON file<input data-espn-file type="file" accept=".json,application/json"></label>
    <p class="espn-source">Private league data stays in this tab. Reloading clears the imported league.</p>
  </section>`;
  container.querySelector("[data-espn-export]").href = url.href;
  const input = container.querySelector("[data-espn-file]");
  const button = container.querySelector("[data-espn-session]");
  const status = container.querySelector("[data-espn-import-status]");

  async function load(read, message, fallback) {
    button.disabled = true;
    input.disabled = true;
    status.textContent = message;
    try {
      const text = await read();
      if (signal?.aborted || !container.contains(input)) return;
      const { data, matchesByWeek } = importSnapshot(text, leagueId, year);
      onImport(data, matchesByWeek);
    } catch (error) {
      status.textContent = error instanceof TypeError || error.name === "TimeoutError" ? fallback : error.message;
    } finally {
      input.value = "";
      input.disabled = false;
      button.disabled = false;
    }
  }

  input.addEventListener("change", () => {
    const file = input.files[0];
    if (file) void load(() => file.text(), "Reading the ESPN file…", "The file has an unexpected format. Save a fresh copy from ESPN.");
  }, { signal });

  button.addEventListener("click", () => {
    void load(async () => {
      const timeout = AbortSignal.timeout(12000);
      const response = await fetch(url, {
        credentials: "include", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer",
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
      if (response.status === 401 || response.status === 403) {
        throw new Error("ESPN could not confirm your league access from this tab. Sign in to ESPN with your league account, or use the JSON file below.");
      }
      if (!response.ok) throw new Error("ESPN could not open the league right now. Try again or use the JSON file below.");
      return response.text();
    }, "Reading the league from ESPN…", "This browser could not open the league directly. Open the league data on ESPN and use the JSON file below.");
  }, { signal });
}
