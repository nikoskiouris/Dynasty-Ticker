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
  const laps = [true, false, true].map(copy => `<div class="market-ticker-lap"${copy ? ' aria-hidden="true"' : ""}>${feed.players.map(player => tickerItem(player, copy)).join("")}</div>`);
  viewport.innerHTML = `<div class="market-ticker-track">${laps.join("")}</div>`;
  board.innerHTML = `<div class="market-board-inner"><p>Largest gains in 12-team Superflex PPR dynasty value, on a 0–100 scale.</p>
    <ol>${feed.players.map(boardRow).join("")}</ol></div>`;
  toggle.hidden = false;

  const lap = viewport.querySelector(".market-ticker-lap:not([aria-hidden])");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const storage = safeStorage("localStorage");
  let paused = false;
  try { paused = storage?.getItem(PAUSE_KEY) === "1"; } catch { /* Keep a session-only preference. */ }

  let lapWidth = 0;
  let onScreen = true;
  let hovering = false;
  let pointerDown = false;
  let touching = false;
  let idleTimer = 0;
  let frame = 0;
  let lastTime = 0;
  let remainder = 0;

  // All inputs share scrollLeft. The copies leave a full lap on either side
  // of the accessible player links, so the strip can wrap both ways.
  function middleLap(left) {
    return lapWidth + ((left % lapWidth) + lapWidth) % lapWidth;
  }
  function advance(time) {
    if (lastTime) remainder += Math.min(time - lastTime, 100) * Math.min(0.02, lapWidth / 50000);
    lastTime = time;
    const pixels = Math.floor(remainder);
    if (pixels) {
      remainder -= pixels;
      viewport.scrollLeft = middleLap(viewport.scrollLeft + pixels);
    }
    frame = requestAnimationFrame(advance);
  }
  function syncPlayback() {
    const looping = root.dataset.loop === "true";
    const browsing = viewport.querySelector(":focus-visible");
    const playing = looping && !motion.matches && !paused && board.hidden && onScreen &&
      !document.hidden && !browsing && !hovering && !pointerDown && !touching && !idleTimer;
    if (playing && !frame) frame = requestAnimationFrame(advance);
    if (!playing && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
    }
    pause.hidden = !looping || motion.matches || !board.hidden;
    const label = paused ? "Resume ticker" : "Pause ticker";
    pause.setAttribute("aria-label", label);
    pause.title = label;
  }
  function measure() {
    const wasLooping = root.dataset.loop === "true";
    lapWidth = lap.getBoundingClientRect().width;
    const looping = lapWidth > viewport.clientWidth;
    root.dataset.loop = String(looping);
    if (looping && !wasLooping) viewport.scrollLeft = lapWidth;
    syncPlayback();
  }
  function holdForReading() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      idleTimer = 0;
      if (root.dataset.loop === "true" && !pointerDown && !touching && !viewport.matches(":focus-within")) {
        viewport.scrollLeft = middleLap(viewport.scrollLeft);
      }
      syncPlayback();
    }, 1800);
    syncPlayback();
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

  viewport.addEventListener("focusin", syncPlayback);
  viewport.addEventListener("focusout", () => queueMicrotask(syncPlayback));
  viewport.addEventListener("pointerenter", event => {
    hovering = event.pointerType === "mouse";
    syncPlayback();
  });
  viewport.addEventListener("pointerleave", () => {
    hovering = false;
    syncPlayback();
  });
  viewport.addEventListener("wheel", event => {
    if (event.deltaX || event.shiftKey) holdForReading();
  }, { passive: true });
  viewport.addEventListener("scroll", () => {
    if (root.dataset.loop === "true" && (touching || idleTimer) && !viewport.querySelector(":focus-visible")) {
      const left = viewport.scrollLeft;
      if (left <= 1 || left >= viewport.scrollWidth - viewport.clientWidth - 1) {
        viewport.scrollLeft = middleLap(left);
      }
    }
    if (idleTimer) holdForReading(); // Include native swipe momentum.
  }, { passive: true });

  // The browser cancels touch pointers when it takes over a native pan.
  // Keep the strip still until the last finger actually lifts.
  viewport.addEventListener("touchstart", () => {
    touching = true;
    syncPlayback();
  }, { passive: true });
  function endTouch(event) {
    touching = event.touches.length > 0;
    if (!touching) holdForReading();
  }
  viewport.addEventListener("touchend", endTouch);
  viewport.addEventListener("touchcancel", endTouch);

  let drag = null;
  let dragged = false;
  viewport.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0 || root.dataset.loop !== "true") return;
    pointerDown = true;
    dragged = false;
    if (event.pointerType === "mouse" && event.target.closest(".market-ticker-track")) {
      drag = { id: event.pointerId, x: event.clientX, left: viewport.scrollLeft };
      event.target.setPointerCapture(event.pointerId);
    }
    syncPlayback();
  });
  viewport.addEventListener("dragstart", event => { if (drag) event.preventDefault(); });
  viewport.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId || !event.buttons) return;
    const distance = drag.x - event.clientX;
    if (!dragged && Math.abs(distance) < 6) return;
    if (!dragged) {
      dragged = true;
      root.dataset.dragging = "true";
      viewport.setPointerCapture(event.pointerId);
    }
    viewport.scrollLeft = middleLap(drag.left + distance);
  });
  function endPointer(event) {
    if (!pointerDown || !event.isPrimary) return;
    drag = null;
    delete root.dataset.dragging;
    pointerDown = false;
    holdForReading();
  }
  window.addEventListener("pointerup", endPointer);
  window.addEventListener("pointercancel", endPointer);
  viewport.addEventListener("click", event => {
    if (dragged && event.detail > 0) {
      event.preventDefault();
      event.stopImmediatePropagation();
      dragged = false;
    }
  }, true);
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
  const size = new ResizeObserver(measure);
  size.observe(lap);
  size.observe(viewport);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    syncPlayback();
  }).observe(root);
  measure();
}
