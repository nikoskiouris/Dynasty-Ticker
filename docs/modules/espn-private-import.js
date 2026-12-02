import { espnLeagueUrl, normalizeEspnLeague } from "./espn-normalize.js";
import { copyTextToClipboard } from "./html.js";

class EspnAccessDenied extends Error {}

function addBrowserHelp(leagueLink, returnStep, signal) {
  leagueLink.insertAdjacentHTML("afterend", `<details data-espn-app-help>
    <summary>ESPN opens the app on my phone</summary>
    <ol>
      <li>Copy your league address below.</li>
      <li>Open a new tab in Safari or Chrome. Paste the address directly into the address bar and tap <strong>Go</strong>.</li>
      <li data-espn-browser-return></li>
    </ol>
    <button type="button" class="espn-connect-secondary" data-espn-copy-url>Copy league address</button>
    <label>League address<textarea data-espn-address readonly rows="2" spellcheck="false"></textarea></label>
    <p data-espn-address-status role="status"></p>
    <p>If the app still opens, you can open Dynasty Ticker and sign in to the ESPN Fantasy website on a computer.</p>
  </details>`);
  const help = leagueLink.nextElementSibling;
  help.querySelector("[data-espn-browser-return]").textContent = returnStep;
  const address = help.querySelector("[data-espn-address]");
  const status = help.querySelector("[data-espn-address-status]");
  address.value = leagueLink.href;
  help.querySelector("[data-espn-copy-url]").addEventListener("click", async () => {
    const copied = await copyTextToClipboard(leagueLink.href);
    if (signal?.aborted || !help.isConnected) return;
    if (copied) {
      status.textContent = "League address copied.";
    } else {
      address.focus();
      address.select();
      status.textContent = "The league address is selected. Choose Copy, then paste it into your browser’s address bar.";
    }
  }, { signal });
}

function importSnapshot(text, leagueId, season) {
  let raw;
  try {
    raw = JSON.parse(text.trim());
  } catch {
    throw new Error("Open the ESPN data link and copy the entire page, or choose the file you saved from it.");
  }
  const denied = Array.isArray(raw?.details) && raw.details.some(detail => detail?.type === "AUTH_LEAGUE_NOT_VISIBLE");
  const denialMessage = Array.isArray(raw?.messages) && raw.messages.some(message =>
    typeof message === "string" && /not authorized to view this league/i.test(message));
  if (denied || denialMessage) {
    throw new EspnAccessDenied("ESPN denied access to this league.");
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
    <p data-espn-instructions></p>
    <a data-espn-signin class="espn-connect-primary" target="_blank" rel="noopener noreferrer">Open my league on ESPN <span aria-hidden="true">↗</span></a>
    <button type="button" data-espn-session class="espn-connect-secondary">Connect league</button>
    <p role="status" data-espn-import-status></p>
    <details data-espn-backup>
      <summary>Check league access on ESPN</summary>
      <p>Open the data link in this browser. Check whether ESPN shows your league data or an authorization message.</p>
      <a data-espn-export class="espn-connect-primary" target="_blank" rel="noopener noreferrer">Check league data on ESPN ↗</a>
      <p>If ESPN says “not authorized,” stop here. That page contains no roster to copy or save.</p>
      <button data-espn-denied type="button" class="espn-connect-secondary">ESPN says “not authorized”</button>
      <details data-espn-visible>
        <summary>I can see my league data</summary>
        <p>Copy all the text from ESPN’s data page and paste it below. On a phone, touch and hold the text, then choose <strong>Select All</strong> and <strong>Copy</strong>.</p>
        <label for="espn-pasted-league">League data from ESPN</label>
        <textarea id="espn-pasted-league" rows="2" placeholder="Paste here" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
        <button data-espn-paste type="button" class="espn-connect-primary">Open pasted league</button>
        <details data-espn-file-help>
          <summary>Use a saved file instead</summary>
          <p>Choose the JSON file you saved from ESPN’s league data page.</p>
          <label>Choose your ESPN file <input data-espn-file type="file" accept=".json,.txt,application/json,text/plain"></label>
        </details>
        <p data-espn-backup-status role="status"></p>
        <p class="espn-source">Your league data stays in this tab and clears when you reload.</p>
      </details>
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
  addBrowserHelp(signIn, "Sign in on ESPN’s website. Once you see your team, return to this tab and tap Connect league.", signal);
  find("[data-espn-export]").href = dataUrl.href;
  const team = teamName || "your team";
  instructions.textContent = `Sign in on fantasy.espn.com in this browser. Come back to this tab once you see ${team}. The ESPN app has a separate sign-in.`;

  function showAccessDenied() {
    awaitingReturn = false;
    container.innerHTML = `<section class="espn-connect" aria-labelledby="espn-access-heading">
      <h2 id="espn-access-heading" tabindex="-1">ESPN denied access to this league</h2>
      <p data-espn-access-note></p>
      <a data-espn-official class="espn-connect-primary" target="_blank" rel="noopener noreferrer">View my league on ESPN ↗</a>
      <p>If your team is visible on the website and ESPN still says “not authorized” on the data page, private import is unavailable for this session.</p>
    </section>`;
    find("[data-espn-access-note]").textContent = `Sign in on fantasy.espn.com in this browser and confirm you can see ${team}. The ESPN app has a separate sign-in.`;
    const official = find("[data-espn-official]");
    official.href = leagueUrl.href;
    addBrowserHelp(official, "Sign in on ESPN’s website. If you just signed in and can see your team, return here and reload this tab to check access again.", signal);
    find("#espn-access-heading").focus();
  }
  find("[data-espn-denied]").addEventListener("click", showAccessDenied, { signal });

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
        status.textContent = "This tab couldn’t read the league. Check what ESPN shows on its data page below.";
        backup.open = true;
        signIn.className = "espn-connect-secondary";
      } else if (error instanceof EspnAccessDenied) {
        showAccessDenied();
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
