import { playerPathname } from "./history-route.js";
import { escapeHtml, formatNumber } from "./html.js";
import { fetchMarketRisers } from "./market-risers.js";
import { safeStorage } from "./safe-storage.js";

const PAUSE_KEY = "dynasty_ticker_risers_paused";

function tickerItem(player, copy) {
  const href = playerPathname(player.playerId, player.name);
  return `<a class="market-ticker-item" href="${escapeHtml(href)}"${copy ? ' tabindex="-1"' : ""}>
    <small>${escapeHtml(player.position)}</small><span>${escapeHtml(player.name)}</span><b>+${formatNumber(player.delta)} pts</b>
  </a>`;
}

function boardRow(player, index) {
  const href = playerPathname(player.playerId, player.name);
  return `<li><a href="${escapeHtml(href)}">
    <span class="market-rank">${index + 1}</span>
    <span class="market-player"><strong>${escapeHtml(player.name)}</strong><small>${escapeHtml([player.position, player.team].filter(Boolean).join(" · "))}</small></span>
    <span class="market-prices">${formatNumber(player.from)} <span aria-hidden="true">→</span><span class="sr-only">to</span> ${formatNumber(player.value)}</span>
    <b class="market-gain">+${formatNumber(player.delta)} pts</b>
  </a></li>`;
}

function dateRange(fromDate, toDate) {
  const withYear = fromDate.slice(0, 4) !== toDate.slice(0, 4) || Number(toDate.slice(0, 4)) !== new Date().getUTCFullYear();
  const format = new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric", year: withYear ? "numeric" : undefined, timeZone: "UTC",
  });
  return format.formatRange(new Date(fromDate), new Date(toDate));
}

export async function mountMarketTicker() {
  const root = document.querySelector(".market-ticker");
  if (!root) return;
  root.hidden = false;
  const feed = await fetchMarketRisers().catch(() => null);
  const status = root.querySelector(".market-ticker-status");
  if (!feed) {
    status.textContent = "Comparable player prices are unavailable.";
    return;
  }
  root.querySelector("[data-ticker-dates]").textContent = dateRange(feed.fromDate, feed.toDate);
  if (!feed.players.length) {
    status.textContent = "No player values rose over this period.";
    return;
  }

  const viewport = root.querySelector(".market-ticker-viewport");
  const board = root.querySelector(".market-ticker-board");
  const toggle = root.querySelector("[data-ticker-board]");
  const pause = root.querySelector("[data-ticker-pause]");
  const laps = [false, true].map(copy => `<div class="market-ticker-lap"${copy ? ' aria-hidden="true"' : ""}>${feed.players.map(player => tickerItem(player, copy)).join("")}</div>`);
  viewport.innerHTML = `<div class="market-ticker-track">${laps.join("")}</div>`;
  board.innerHTML = `<div class="market-board-inner"><p>Largest gains in 12-team Superflex PPR dynasty value, on a 0–100 scale.</p>
    <ol>${feed.players.map(boardRow).join("")}</ol></div>`;
  toggle.hidden = false;

  const lap = viewport.querySelector(".market-ticker-lap");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const storage = safeStorage("localStorage");
  let paused = false;
  try { paused = storage?.getItem(PAUSE_KEY) === "1"; } catch { /* Keep a session-only preference. */ }
  let keyboardBrowsing = false;
  let onScreen = true;
  function syncPlayback() {
    const width = lap.offsetWidth;
    const canScroll = !motion.matches && width > viewport.clientWidth;
    root.style.setProperty("--ticker-duration", `${Math.max(50, width / 20)}s`);
    root.dataset.running = String(canScroll && !keyboardBrowsing);
    root.dataset.paused = String(paused || !board.hidden || !onScreen || document.hidden);
    pause.hidden = !canScroll || !board.hidden;
    const label = paused ? "Resume ticker" : "Pause ticker";
    pause.setAttribute("aria-label", label);
    pause.title = label;
  }
  function showBoard(open) {
    board.hidden = !open;
    viewport.inert = open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? "Close list" : "View all";
    syncPlayback();
  }
  toggle.addEventListener("click", () => showBoard(board.hidden));
  pause.addEventListener("click", () => {
    paused = !paused;
    try { storage?.setItem(PAUSE_KEY, paused ? "1" : "0"); } catch { /* The control still works. */ }
    syncPlayback();
  });

  // Keep each keyboard target stationary and on screen. Only the first lap is tabbable.
  viewport.addEventListener("focusin", event => {
    if (!event.target.matches("a:focus-visible")) return;
    keyboardBrowsing = true;
    syncPlayback();
    event.target.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  });
  viewport.addEventListener("focusout", event => {
    if (viewport.contains(event.relatedTarget)) return;
    keyboardBrowsing = false;
    if (!motion.matches) viewport.scrollLeft = 0;
    syncPlayback();
  });
  root.addEventListener("keydown", event => {
    if (event.key === "Escape" && !board.hidden) {
      showBoard(false);
      toggle.focus();
    }
  });
  document.addEventListener("click", event => {
    if (!board.hidden && event.target.closest("a[href]") && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) showBoard(false);
  });
  window.addEventListener("popstate", () => { if (!board.hidden) showBoard(false); });
  motion.addEventListener("change", syncPlayback);
  document.addEventListener("visibilitychange", syncPlayback);
  const size = new ResizeObserver(syncPlayback);
  size.observe(lap);
  size.observe(viewport);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    syncPlayback();
  }).observe(root);
  syncPlayback();
}
