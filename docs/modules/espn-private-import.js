import { espnLeagueUrl, normalizeEspnLeague } from "./espn-normalize.js";

function importSnapshot(text, leagueId, season) {
  let raw;
  try {
    raw = JSON.parse(text.trim());
  } catch {
    throw new Error("Open the ESPN data link and copy the entire page, or choose the file you saved from it.");
  }
  const league = Array.isArray(raw) ? raw.find(row => row?.seasonId === season) : raw;
  if (Array.isArray(raw) && !league) {
    throw new Error(`The file does not include the ${season} season.`);
  }
  if (league?.messages || !league?.id) {
    throw new Error("ESPN didn’t include your league. Sign in on the ESPN league page, then open the data link again and copy the new page.");
  }
  if (String(league.id) !== String(Number(leagueId)) || league.seasonId !== season || league.gameId !== 1) {
    throw new Error(`This is a different league or season. Open the ESPN data link above for league ${leagueId}, season ${season}.`);
  }
  if (!league.settings?.name || !Array.isArray(league.teams) ||
      (league.draftDetail?.drafted && !league.teams.some(team => Array.isArray(team?.roster?.entries)))) {
    throw new Error("The roster is missing. Open the ESPN data link above to get a fresh copy.");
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

export function renderEspnPrivateImport(container, { leagueId, season, teamName, onImport, signal }) {
  const now = new Date();
  const year = Number(season || (now.getUTCFullYear() - (now.getUTCMonth() < 2 ? 1 : 0)));
  const dataUrl = espnLeagueUrl(leagueId, year);
  const leagueUrl = new URL("https://fantasy.espn.com/football/league");
  leagueUrl.search = new URLSearchParams({ leagueId, seasonId: year });
  container.innerHTML = `<section class="espn-connect" aria-labelledby="espn-connect-heading">
    <h2 id="espn-connect-heading">Connect your private ESPN league</h2>
    <p data-espn-instructions>Sign in to ESPN in this browser. When you see your team, come back to this tab.</p>
    <a data-espn-signin class="espn-connect-primary" target="_blank" rel="noopener noreferrer">Open my league on ESPN <span aria-hidden="true">↗</span></a>
    <button type="button" data-espn-session class="espn-connect-secondary">Already signed in? Connect league</button>
    <p role="status" data-espn-import-status></p>
    <details data-espn-backup>
      <summary>Other ways to open this league</summary>
      <ol>
        <li><a data-espn-export target="_blank" rel="noopener noreferrer">Open league data on ESPN ↗</a></li>
        <li>Select all the text on that page and copy it. On a phone, touch and hold the text to find <strong>Select All</strong> and <strong>Copy</strong>.</li>
        <li>Come back here and paste it below.</li>
      </ol>
      <label for="espn-pasted-league">League data from ESPN</label>
      <textarea id="espn-pasted-league" rows="2" placeholder="Paste here" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
      <button data-espn-paste type="button" class="espn-connect-primary">Open pasted league</button>
      <details data-espn-file-help>
        <summary>Use a saved file instead</summary>
        <p>Save the ESPN data page as a JSON file. On iPhone, if you downloaded it, look in Files → Downloads.</p>
        <label>Choose your ESPN file <input data-espn-file type="file" accept=".json,.txt,application/json,text/plain"></label>
      </details>
      <p data-espn-backup-status role="status"></p>
      <p class="espn-source">Your league data stays in this tab and clears when you reload.</p>
    </details>
  </section>`;
  const find = selector => container.querySelector(selector);
  const instructions = find("[data-espn-instructions]");
  const signIn = find("[data-espn-signin]");
  const connect = find("[data-espn-session]");
  const status = find("[data-espn-import-status]");
  const backup = find("[data-espn-backup]");
  const paste = find("#espn-pasted-league");
  const openPasted = find("[data-espn-paste]");
  const file = find("[data-espn-file]");
  const backupStatus = find("[data-espn-backup-status]");
  let awaitingReturn = false;
  let busy = false;

  signIn.href = leagueUrl.href;
  find("[data-espn-export]").href = dataUrl.href;
  if (teamName) instructions.textContent = `Sign in to ESPN in this browser. When you see ${teamName}, come back to this tab.`;

  async function load(read, output, isSession = false) {
    if (busy) return;
    busy = true;
    connect.disabled = openPasted.disabled = file.disabled = true;
    output.textContent = isSession ? "Checking your ESPN league…" : "Opening your league…";
    try {
      const text = await read();
      if (signal?.aborted || !container.contains(connect)) return;
      const { data, matchesByWeek } = importSnapshot(text, leagueId, year);
      onImport(data, matchesByWeek);
    } catch (error) {
      if (signal?.aborted || !container.contains(connect)) return;
      if (isSession) {
        status.textContent = "ESPN couldn’t connect from this tab. If you can see your team on ESPN, copy your league data below.";
        backup.open = true;
        signIn.className = "espn-connect-secondary";
        find("[data-espn-export]").className = "espn-connect-primary";
        backup.querySelector("summary").textContent = "Copy your league from ESPN";
        connect.textContent = "Try connecting again";
      } else {
        output.textContent = error instanceof TypeError ? "Open the ESPN data link above and try a fresh copy." : error.message;
      }
    } finally {
      busy = false;
      connect.disabled = openPasted.disabled = file.disabled = false;
      file.value = "";
    }
  }

  function connectLeague() {
    awaitingReturn = false;
    void load(async () => {
      const response = await fetch(dataUrl, {
        credentials: "include", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer",
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(12000)]) : AbortSignal.timeout(12000),
      });
      if (!response.ok) throw new Error("ESPN league unavailable");
      return response.text();
    }, status, true);
  }

  signIn.addEventListener("click", () => {
    awaitingReturn = true;
    connect.textContent = "Connect my league";
    status.textContent = "When you return from ESPN, we’ll check your league.";
  }, { signal });
  function checkOnReturn() {
    if (awaitingReturn && !document.hidden && container.contains(connect)) connectLeague();
  }
  window.addEventListener("focus", checkOnReturn, { signal });
  document.addEventListener("visibilitychange", checkOnReturn, { signal });
  connect.addEventListener("click", connectLeague, { signal });
  file.addEventListener("change", () => {
    const selected = file.files[0];
    if (selected) void load(() => selected.text(), backupStatus);
  }, { signal });
  openPasted.addEventListener("click", () => {
    if (paste.value.trim()) void load(() => paste.value, backupStatus);
    else {
      backupStatus.textContent = "Paste the text you copied from ESPN here first.";
      paste.focus();
    }
  }, { signal });
}
