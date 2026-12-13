import { safeStorage } from "./safe-storage.js";

const PAUSE_KEY = "dynasty_ticker_risers_paused";

// Native scrolling, dragging and animation all operate on the same viewport.
export function attachTickerPlayback(root) {
  const board = root.querySelector(".market-ticker-board");
  const viewport = root.querySelector(".market-ticker-viewport");
  const toggle = root.querySelector("[data-ticker-board]");
  const pause = root.querySelector("[data-ticker-pause]");
  const controller = new AbortController();
  const signal = controller.signal;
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
  toggle.addEventListener("click", () => showBoard(board.hidden), { signal });
  pause.addEventListener("click", () => {
    paused = !paused;
    try { storage?.setItem(PAUSE_KEY, paused ? "1" : "0"); } catch { /* The control still works. */ }
    syncPlayback();
  }, { signal });

  viewport.addEventListener("focusin", syncPlayback, { signal });
  viewport.addEventListener("focusout", () => queueMicrotask(syncPlayback), { signal });
  viewport.addEventListener("pointerenter", event => {
    hovering = event.pointerType === "mouse";
    syncPlayback();
  }, { signal });
  viewport.addEventListener("pointerleave", () => {
    hovering = false;
    syncPlayback();
  }, { signal });
  viewport.addEventListener("wheel", event => {
    if (event.deltaX || event.shiftKey) holdForReading();
  }, { passive: true, signal });
  viewport.addEventListener("scroll", () => {
    if (root.dataset.loop === "true" && (touching || idleTimer) && !viewport.querySelector(":focus-visible")) {
      const left = viewport.scrollLeft;
      if (left <= 1 || left >= viewport.scrollWidth - viewport.clientWidth - 1) {
        viewport.scrollLeft = middleLap(left);
      }
    }
    if (idleTimer) holdForReading(); // Include native swipe momentum.
  }, { passive: true, signal });

  // The browser cancels touch pointers when it takes over a native pan.
  // Keep the strip still until the last finger actually lifts.
  viewport.addEventListener("touchstart", () => {
    touching = true;
    syncPlayback();
  }, { passive: true, signal });
  function endTouch(event) {
    touching = event.touches.length > 0;
    if (!touching) holdForReading();
  }
  viewport.addEventListener("touchend", endTouch, { signal });
  viewport.addEventListener("touchcancel", endTouch, { signal });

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
  }, { signal });
  viewport.addEventListener("dragstart", event => { if (drag) event.preventDefault(); }, { signal });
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
  }, { signal });
  function endPointer(event) {
    if (!pointerDown || !event.isPrimary) return;
    drag = null;
    delete root.dataset.dragging;
    pointerDown = false;
    holdForReading();
  }
  window.addEventListener("pointerup", endPointer, { signal });
  window.addEventListener("pointercancel", endPointer, { signal });
  viewport.addEventListener("click", event => {
    if (dragged && event.detail > 0) {
      event.preventDefault();
      event.stopImmediatePropagation();
      dragged = false;
    }
  }, { capture: true, signal });
  root.addEventListener("keydown", event => {
    if (event.key === "Escape" && !board.hidden) {
      showBoard(false);
      toggle.focus();
    }
  }, { signal });
  document.addEventListener("click", event => {
    if (!board.hidden && event.target.closest("a[href]") && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) showBoard(false);
  }, { signal });
  window.addEventListener("popstate", () => { if (!board.hidden) showBoard(false); }, { signal });
  motion.addEventListener("change", syncPlayback, { signal });
  document.addEventListener("visibilitychange", syncPlayback, { signal });
  const size = new ResizeObserver(measure);
  size.observe(lap);
  size.observe(viewport);
  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    syncPlayback();
  });
  visibility.observe(root);
  measure();
  return () => {
    controller.abort();
    size.disconnect();
    visibility.disconnect();
    cancelAnimationFrame(frame);
    clearTimeout(idleTimer);
  };
}
