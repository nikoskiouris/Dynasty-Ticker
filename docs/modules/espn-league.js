import { renderAlmanacMasthead } from "./almanac-edition.js";
import { renderEspnPrivateImport } from "./espn-private-import.js";
import { createEspnValueLookup } from "./espn-player-values.js";
import { countLabel, escapeHtml as e, formatNumber } from "./html.js";
import { fetchValuationBundles, valuationUpdatedAt } from "./values.js";

const leagueReturn = '<nav class="almanac-return" aria-label="League selection"><a href="/leagues">← My Leagues</a></nav>';
const sections = ["Roster", "Matchups", "Standings"];

function options(items, selected) {
  return items.map(({ value, label }) =>
    `<option value="${e(value)}"${String(value) === String(selected) ? " selected" : ""}>${e(label)}</option>`
  ).join("");
}

function table(label, headings, rows) {
  return `<table class="espn-table" aria-label="${e(label)}"><thead><tr>${headings.map(text =>
    `<th scope="col">${text}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table>`;
}

function number(value) {
  return Number.isFinite(value) ? formatNumber(value) : "—";
}

function rosterDetails(team, lookup, asOf, boardFailed, privateImport) {
  if (!team.roster.length) return '<p>ESPN lists no players on this roster.</p>';
  const rows = team.roster.map(player => ({ player, price: lookup?.(player.id) }));
  rows.sort((a, b) => (b.price?.value ?? -1) - (a.price?.value ?? -1) || a.player.name.localeCompare(b.player.name));
  const priced = rows.filter(row => row.price != null);
  let note = "Loading dynasty values…";
  if (boardFailed) note = "Dynasty values are unavailable. ESPN roster data is still available.";
  if (lookup) {
    const total = priced.reduce((sum, row) => sum + row.price.value, 0);
    note = priced.length
      ? `<strong>${formatNumber(total)}</strong> in player value · ${priced.length} of ${rows.length} priced`
      : `No priced players on this roster.`;
  }
  return `<p class="espn-summary" role="status">${note}</p>
    <p class="espn-source">Current Dynasty Ticker values for 12-team Superflex PPR${asOf ? ` · ${e(asOf)}` : ""}.</p>
    ${table("Roster and dynasty values", ["Player", "Position", "Slot", "Value"], rows.map(({ player, price }) => {
      const linkTarget = privateImport ? ' target="_blank" rel="noopener noreferrer"' : "";
      const linkHint = privateImport ? ' <span class="sr-only">(opens in a new tab)</span>' : "";
      const name = price ? `<a href="/player/${encodeURIComponent(price.playerId)}"${linkTarget}>${e(player.name)}${linkHint}</a>` : e(player.name);
      return `<tr><th scope="row">${name}</th><td>${e(player.position || "—")}</td><td>${e(player.slot || "—")}</td>
        <td>${price ? number(price.value) : '<span aria-label="No value available">—</span>'}</td></tr>`;
    }))}`;
}

function standingsTable(teams) {
  if (!teams.length) return "<p>No standings are available for this league.</p>";
  const ordered = [...teams].sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity)
    || b.wins - a.wins || (b.pointsFor ?? 0) - (a.pointsFor ?? 0) || a.name.localeCompare(b.name));
  return table("ESPN standings", ["Rank", "Team", "Record", "Points for"], ordered.map(team =>
    `<tr><td>${number(team.rank)}</td><th scope="row">${e(team.name)}</th>
      <td>${number(team.wins)}–${number(team.losses)}${team.ties ? `–${number(team.ties)}` : ""}</td>
      <td>${number(team.pointsFor)}</td></tr>`));
}

function matchupList(matches, teams, week) {
  if (!matches.length) return `<p>ESPN lists no matchups for Week ${e(week)}.</p>`;
  const names = new Map(teams.map(team => [team.id, team.name]));
  const side = team => team
    ? `<span>${e(names.get(team.teamId) || "Team pending")}</span><b>${number(team.score)}</b>`
    : "<span>No opponent listed</span><b>—</b>";
  return `<ul class="espn-matchups" aria-label="Week ${e(week)} matchups">${matches.map(match =>
    `<li><div>${side(match.home)}</div><div>${side(match.away)}</div></li>`
  ).join("")}</ul>`;
}

async function fetchLeague(leagueId, season, week, signal) {
  const query = new URLSearchParams({ leagueId });
  if (season) query.set("season", season);
  if (week) query.set("week", week);
  const response = await fetch(`/.netlify/functions/espn-league?${query}`, { signal });
  const data = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(data?.teams)) {
    const error = new Error(data?.error || "ESPN league data is unavailable. Try again in a moment.");
    error.status = response.status;
    throw error;
  }
  return data;
}

// The league and the value board load independently so a pricing outage never hides ESPN data.
export function mountEspnLeague(container, { leagueId, season, teamId, teamName, onLoaded }) {
  const lifetime = new AbortController();
  let weekRequest;
  let data;
  let lookup;
  let asOf;
  let boardFailed = false;
  let section = "Roster";
  let selectedTeam;
  let missingTeam = false;
  let privateImport = false;
  let week;
  let matchesByWeek = new Map();

  const find = selector => container.querySelector(selector);
  const panel = () => find("[data-espn-panel]");

  function drawRoster() {
    const host = find("[data-espn-roster]");
    if (!host) return;
    const team = data.teams.find(row => String(row.id) === String(selectedTeam));
    if (team) host.innerHTML = rosterDetails(team, lookup, asOf, boardFailed, privateImport);
    else host.innerHTML = missingTeam
      ? "<p>ESPN didn’t list the requested team. Select a team to see its roster.</p>"
      : "<p>No teams are available.</p>";
  }

  async function drawWeek() {
    weekRequest?.abort();
    const host = find("[data-espn-scoreboard]");
    if (!host) return;
    if (privateImport && !matchesByWeek.has(week)) {
      host.innerHTML = "<p>This week is missing from the imported file.</p>";
      return;
    }
    if (!matchesByWeek.has(week)) {
      weekRequest = new AbortController();
      const signal = weekRequest.signal;
      host.innerHTML = '<p role="status">Loading matchups…</p>';
      try {
        const league = await fetchLeague(leagueId, data.season, week, signal);
        if (signal.aborted) return;
        matchesByWeek.set(week, league.matchups);
      } catch (err) {
        if (!signal.aborted) host.innerHTML = `<p role="alert">${e(err.message)}</p><button type="button" data-espn-retry-week>Try again</button>`;
        return;
      }
    }
    host.innerHTML = matchupList(matchesByWeek.get(week), data.teams, week);
  }

  function drawPanel() {
    weekRequest?.abort();
    for (const button of container.querySelectorAll("[data-espn-section]")) {
      button.setAttribute("aria-pressed", String(button.dataset.espnSection === section));
    }
    const host = panel();
    host.setAttribute("aria-label", section);
    if (section === "Roster") {
      const teams = data.teams.map(team => ({ value: team.id, label: team.name }));
      teams.sort((a, b) => a.label.localeCompare(b.label));
      if (!selectedTeam && !missingTeam) selectedTeam = teams[0]?.value;
      if (missingTeam) teams.unshift({ value: "", label: "Select team" });
      host.innerHTML = `${teams.length ? `<label class="espn-select">Team roster<select data-espn-team>${options(teams, selectedTeam)}</select></label>` : ""}<div data-espn-roster></div>`;
      drawRoster();
    } else if (section === "Matchups") {
      const weeks = data.weeks.map(value => ({ value, label: `Week ${value}` }));
      host.innerHTML = `${weeks.length ? `<label class="espn-select">Matchup week<select data-espn-week>${options(weeks, week)}</select></label>` : ""}
        <div data-espn-scoreboard></div>`;
      void drawWeek();
    } else {
      host.innerHTML = standingsTable(data.teams);
    }
  }

  function showLeague(league, importedWeeks) {
    if (lifetime.signal.aborted) return;
    data = league;
    privateImport = Boolean(importedWeeks);
    matchesByWeek = importedWeeks ?? new Map();
    const requestedName = String(teamName || "").trim().toLowerCase();
    const team = data.teams.find(row => String(row.id) === String(teamId))
      || data.teams.find(row => row.name.trim().toLowerCase() === requestedName);
    missingTeam = Boolean((requestedName || teamId) && !team);
    selectedTeam = team?.id ?? "";
    week = data.week;
    matchesByWeek.set(week, data.matchups);
    container.innerHTML = `<div class="almanac-hub espn-league">${leagueReturn}
      ${renderAlmanacMasthead({ leagueName: data.name, section: "ESPN Fantasy Football", edition: data.season,
        subtitle: [countLabel(data.teams.length, "team"), privateImport ? "Imported snapshot" : ""].filter(Boolean).join(" · ") })}
      <div class="espn-sections" role="group" aria-label="League views">${sections.map(label =>
        `<button type="button" data-espn-section="${label}">${label}</button>`).join("")}</div>
      <section data-espn-panel></section></div>`;
    drawPanel();
    onLoaded?.(data, { privateImport });
  }

  async function openLeague() {
    container.innerHTML = `${leagueReturn}<p role="status">Loading ESPN league…</p>`;
    let league;
    try {
      league = await fetchLeague(leagueId, season, null, lifetime.signal);
    } catch (err) {
      if (lifetime.signal.aborted) return;
      container.innerHTML = leagueReturn;
      if (err.status === 403) {
        const importHost = document.createElement("div");
        container.append(importHost);
        renderEspnPrivateImport(importHost, {
          leagueId, season, teamName, signal: lifetime.signal,
          onImport: (snapshot, weeks) => showLeague(snapshot, weeks),
        });
      } else {
        container.insertAdjacentHTML("beforeend", `<p role="alert">${e(err.message)}</p><button type="button" data-espn-retry>Try again</button>`);
      }
      return;
    }
    showLeague(league);
  }

  container.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.hasAttribute("data-espn-retry")) void openLeague();
    if (button.hasAttribute("data-espn-retry-week")) void drawWeek();
    if (button.dataset.espnSection && section !== button.dataset.espnSection) {
      section = button.dataset.espnSection;
      drawPanel();
    }
  }, { signal: lifetime.signal });

  container.addEventListener("change", ({ target }) => {
    if (target.matches("[data-espn-team]")) {
      selectedTeam = target.value;
      if (selectedTeam && missingTeam) {
        missingTeam = false;
        target.querySelector('option[value=""]')?.remove();
      }
      drawRoster();
    } else if (target.matches("[data-espn-week]")) {
      week = Number(target.value);
      void drawWeek();
    }
  }, { signal: lifetime.signal });

  void openLeague();
  fetchValuationBundles().then(board => {
    if (lifetime.signal.aborted) return;
    lookup = createEspnValueLookup(board);
    asOf = valuationUpdatedAt(board);
    drawRoster();
  }).catch(() => {
    if (lifetime.signal.aborted) return;
    boardFailed = true;
    drawRoster();
  });
  return () => {
    lifetime.abort();
    weekRequest?.abort();
  };
}
