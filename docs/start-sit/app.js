import {
  players,
  analyze,
  source,
  sourceUrl,
  season,
  lastWeek,
  week,
} from "./model.js";
const $ = (id) => document.getElementById(id);
const paths = {
  book: '<path d="M12 5c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Zm0 0v14"/>',
  users:
    '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2c0-5 12-5 12 0v2M16 5a3 3 0 0 1 0 6m2 3c3 .3 4 1.8 4 4v2"/>',
  swap: '<path d="M3 8h16l-4-4m6 12H5l4 4"/>',
  target:
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.1"/>',
  upside: '<path d="m2 17 6-6 4 4 9-10m-6 0h6v6"/>',
  safe: '<path d="m12 3 8 3v5c0 5-4 8-8 10-4-2-8-5-8-10V6z"/><path d="m8 11 3 3 5-5"/>',
  balanced:
    '<path d="M12 3v17m-5 0h10M3 6h18M6 6l-4 8h8L6 6Zm12 0-4 8h8l-4-8Z"/>',
  bolt: '<path d="m13 2-9 12h7l-1 8 10-13h-7z"/>',
  chart: '<path d="M3 4v16h18M8 15v-4m5 4V6m5 9v-6"/>',
  x: '<path d="m5 5 14 14M5 19 19 5"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v5m10-5v5M3 11h18"/>',
};
function icon(name) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' +
    paths[name] +
    "</svg>"
  );
}
document
  .querySelectorAll("[data-i]")
  .forEach((el) => (el.innerHTML = icon(el.dataset.i)));
const options = [
  ["upside", "Underdog", "Chase the ceiling"],
  ["balanced", "Even matchup", "Balance risk & reward"],
  ["safe", "Favorite", "Protect your floor"],
];
const teams = {
  ARI: "Arizona Cardinals",
  ATL: "Atlanta Falcons",
  BAL: "Baltimore Ravens",
  BUF: "Buffalo Bills",
  CAR: "Carolina Panthers",
  CHI: "Chicago Bears",
  CIN: "Cincinnati Bengals",
  CLE: "Cleveland Browns",
  DAL: "Dallas Cowboys",
  DEN: "Denver Broncos",
  DET: "Detroit Lions",
  GB: "Green Bay Packers",
  HOU: "Houston Texans",
  IND: "Indianapolis Colts",
  JAX: "Jacksonville Jaguars",
  KC: "Kansas City Chiefs",
  LA: "Los Angeles Rams",
  LAR: "Los Angeles Rams",
  LAC: "Los Angeles Chargers",
  LV: "Las Vegas Raiders",
  MIA: "Miami Dolphins",
  MIN: "Minnesota Vikings",
  NE: "New England Patriots",
  NO: "New Orleans Saints",
  NYG: "New York Giants",
  NYJ: "New York Jets",
  PHI: "Philadelphia Eagles",
  PIT: "Pittsburgh Steelers",
  SEA: "Seattle Seahawks",
  SF: "San Francisco 49ers",
  TB: "Tampa Bay Buccaneers",
  TEN: "Tennessee Titans",
  WAS: "Washington Commanders",
};
const preferred = ["Jameson Williams", "Darnell Mooney"]
  .map((name) => players.find((p) => p.name === name))
  .filter(Boolean);
let selected = [...new Set([...preferred, ...players])].slice(0, 2);
let mode = "upside";
try {
  const saved = JSON.parse(
    localStorage.getItem("dynasty-ticker.start-sit.selection"),
  );
  if (saved) {
    const pair = saved.ids.map((id) => players.find((p) => p.id === id));
    if (pair.length === 2 && pair.every(Boolean) && pair[0] !== pair[1])
      selected = pair;
    if (options.some(([id]) => id === saved.mode)) mode = saved.mode;
  }
} catch {}
$("snapshot-week").textContent = `Week ${week} · ${season} season`;
const localPhotos = {
  "Jameson Williams": new URL("./images/jameson-williams.png", import.meta.url)
    .href,
  "Darnell Mooney": new URL("./images/darnell-mooney.png", import.meta.url)
    .href,
};
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
function card(player, index, stats) {
  const slot = index === 0 ? "A" : "B";
  const [firstName, ...lastName] = player.name.split(" ");
  const image = localPhotos[player.name] || player.headshot;
  return `<article class="card ${slot.toLowerCase()}">
    <div class="portrait">
      <div class="field"></div>
      <span aria-hidden="true" class="jersey">${esc(player.jersey)}</span>
      ${image ? `<img alt="" src="${esc(image)}">` : ""}
      <div class="card-copy">
        <span class="slot">PLAYER ${slot}</span>
        <h3>${esc(firstName)}<span>${esc(lastName.join(" "))}</span></h3>
        <div class="meta"><b>${esc(player.position)}</b>${esc(teams[player.team] || player.team)}</div>
      </div>
    </div>
    <div class="card-bottom">
      <button class="change" data-change="${index}" aria-label="Change ${esc(player.name)}"><i>${icon("swap")}</i>Change player</button>
      <span class="avg"><strong>${stats.mean.toFixed(1)}</strong> avg pts</span>
    </div>
  </article>`;
}
function render() {
  const stats = selected.map((p) => analyze(p, mode));
  $("cards").innerHTML =
    selected.map((p, i) => card(p, i, stats[i])).join("") +
    '<span aria-hidden="true" class="versus">VS</span>';
  $("cards")
    .querySelectorAll("img")
    .forEach((im) => (im.onerror = () => (im.hidden = true)));
  document.querySelector(".strategies").innerHTML = options
    .map(
      ([id, name, description]) => `
      <button class="strat" data-mode="${id}" aria-pressed="${mode === id}">
        <span class="strat-icon"><i>${icon(id)}</i></span>
        <span><strong>${name}</strong><small>${description}</small></span>
        <span class="radio"></span>
      </button>`,
    )
    .join("");
  const byes = selected.map((p) => p.opponent === "BYE");
  let win = stats[1].score > stats[0].score ? 1 : 0;
  if (byes[0] !== byes[1]) win = byes[0] ? 1 : 0;
  const lose = 1 - win,
    player = selected[win],
    a = stats[win],
    b = stats[lose];
  const bothBye = byes.every(Boolean),
    tie = !byes.some(Boolean) && a.score === b.score;
  $("pick").textContent = bothBye
    ? "Sit both players"
    : tie
      ? "Too close to call"
      : "Start " + player.name;
  document.querySelector(".bench").hidden = bothBye || tie;
  $("bench-name").textContent = selected[lose].name;
  const factor =
    mode === "upside" ? "ceiling" : mode === "safe" ? "floor" : "median";
  const label =
    mode === "upside"
      ? "As the underdog, give extra weight to upside."
      : mode === "safe"
        ? "As the favorite, give extra weight to the floor."
        : "In an even matchup, give the most weight to the median.";
  const comparison =
    a[factor] > b[factor]
      ? `${player.name} has the higher ${factor} (${a[factor].toFixed(1)} points versus ${b[factor].toFixed(1)} for ${selected[lose].name}).`
      : `${player.name} leads on the weighted score (${a.score.toFixed(2)} to ${b.score.toFixed(2)}) after accounting for the range of outcomes.`;
  $("reason").textContent = bothBye
    ? "Both teams have a Week " +
      week +
      " bye. Choose another player for this lineup slot."
    : byes[lose]
      ? selected[lose].name + " has a Week " + week + " bye."
      : tie
        ? "Both players have the same strategy score. Use the outcome breakdown to see how their scoring histories differ."
        : label + " " + comparison;
  $("range").innerHTML =
    "<table><thead><tr>" +
    ["Player", "Floor", "Median", "Ceiling", "Boom rate", "Bust rate", "Games"]
      .map((x) => '<th scope="col">' + x + "</th>")
      .join("") +
    "</tr></thead><tbody>" +
    stats
      .map(
        (s, i) =>
          '<tr><td><span class="dot d' +
          i +
          '"></span><b>' +
          esc(selected[i].name) +
          "</b></td>" +
          [
            s.floor.toFixed(1),
            s.median.toFixed(1),
            s.ceiling.toFixed(1),
            s.boom + "%",
            s.bust + "%",
            s.games,
          ]
            .map((x) => "<td>" + x + "</td>")
            .join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table>";
  try {
    localStorage.setItem(
      "dynasty-ticker.start-sit.selection",
      JSON.stringify({ ids: selected.map((p) => p.id), mode }),
    );
  } catch {}
}
$("source").textContent = source;
$("cards").onclick = (e) => {
  const btn = e.target.closest("[data-change]");
  if (btn) chooser(Number(btn.dataset.change));
};
document.querySelector(".strategies").onclick = (e) => {
  const btn = e.target.closest("[data-mode]");
  if (btn) {
    mode = btn.dataset.mode;
    render();
    document.querySelector('[data-mode="' + mode + '"]').focus();
  }
};

const modal = $("modal");
function show(title, html) {
  $("modal-title").textContent = title;
  $("modal-body").innerHTML = html;
  modal.showModal();
}
function chooser(slot) {
  show(
    slot == null ? "Player pool" : "Choose player " + (slot ? "B" : "A"),
    '<input class="search" type="search" placeholder="Search by player, team or position" aria-label="Find players"><div class="list"></div>',
  );
  const input = modal.querySelector("input"),
    list = modal.querySelector(".list");
  const norm = (s) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f.\u0027’]/g, "");
  function refresh() {
    const query = norm(input.value.trim()),
      matches = players.filter((p) =>
        norm([p.name, p.team, teams[p.team], p.position].join(" ")).includes(
          query,
        ),
      );
    list.innerHTML = matches.length
      ? matches
          .map((p) => {
            const desc = esc(
              p.position +
                " · " +
                p.team +
                (p.opponent === "BYE" ? " · BYE" : ""),
            );
            if (slot != null)
              return (
                '<button class="row" data-id="' +
                p.id +
                '" ' +
                (p === selected[1 - slot] ? "disabled" : "") +
                "><b>" +
                esc(p.name) +
                "</b><small>" +
                desc +
                "</small></button>"
              );
            return (
              '<div class="row"><b>' +
              esc(p.name) +
              "</b><small>" +
              desc +
              "</small>" +
              [0, 1]
                .map(
                  (i) =>
                    '<button aria-label="Select ' +
                    esc(p.name) +
                    " as player " +
                    (i ? "B" : "A") +
                    '" data-id="' +
                    p.id +
                    '" data-slot="' +
                    i +
                    '" ' +
                    (selected[1 - i] === p ? "disabled" : "") +
                    ">" +
                    (i ? "B" : "A") +
                    "</button>",
                )
                .join("") +
              "</div>"
            );
          })
          .join("")
      : '<p class="empty">No players match your search.</p>';
  }
  input.oninput = refresh;
  refresh();
  input.focus();
  list.onclick = (e) => {
    const btn = e.target.closest("button[data-id]");
    if (!btn || btn.disabled) return;
    selected[slot ?? Number(btn.dataset.slot)] = players.find(
      (p) => p.id === btn.dataset.id,
    );
    modal.close();
    render();
  };
}
$("guide").onclick = () => {
  const limits = selected
    .map((p) => {
      const s = analyze(p);
      return (
        esc(p.name) +
        ": boom at " +
        s.boomThreshold +
        "+ points, bust below " +
        s.bustThreshold +
        "."
      );
    })
    .join("<br>");
  show(
    "Model guide",
    '<div class="guidebody"><h3>Where the scores come from</h3><p>Dynasty Ticker compares ' +
      season +
      " regular-season game logs through Week " +
      lastWeek +
      ". Players need at least four appearances. Each reception is worth one point in full PPR.</p><h3>What changes the call?</h3><p>Floor, median and ceiling are the 20th, 50th and 80th percentiles of a player’s scores. As an underdog, the model weights ceiling at 65% and median at 35%. As a favorite, floor gets that 65%. An even matchup weights median at 50%, with 25% each for floor and ceiling.</p><h3>Boom and bust rates</h3><p>These show the share of observed games that crossed a position-specific threshold. In full PPR for this pair:</p><p>" +
      limits +
      "</p><h3>Before kickoff</h3><p>Week " +
      week +
      ' byes override the scoring model. Check lineup eligibility, injuries and role changes before setting your lineup. The model uses historical performances and does not adjust for opponent defenses or live availability.</p><a href="' +
      sourceUrl +
      '" target="_blank" rel="noopener">View nflverse data ↗</a></div>',
  );
};
$("pool").onclick = () => chooser(null);
$("home").onclick = () => window.scrollTo({ top: 0, behavior: "smooth" });
$("close").onclick = () => modal.close();
modal.onclick = (e) => {
  if (e.target === modal) {
    const r = modal.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      modal.close();
  }
};
render();
