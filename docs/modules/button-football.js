// Include disclosures and the links styled as buttons in the desk.
const buttons = [
  "button", "summary", "[role=button]", "input[type=button]", "input[type=submit]",
  "input[type=reset]", "input[type=image]", "a.ghost-btn", "a.legal-btn",
  "a.launch-action", "a.shared-new-link", "a.espn-connect-primary",
].join(",");
let pendingFrame = 0;
let activeButton;
let passTimer;
let pointerPassButton;

export function cancelPendingPass() {
  cancelAnimationFrame(pendingFrame);
  pendingFrame = 0;
}

// A rankings tab or pager can be rebuilt by its own click handler. Replay on
// the same control in its region only when the match is unique.
function replacementFor(button, regionId, label) {
  if (button.id) return document.getElementById(button.id);
  const container = document.getElementById(regionId);
  if (!container || !button.dataset.action) return null;
  const selector = `${button.localName}[data-action="${CSS.escape(button.dataset.action)}"]`;
  const matches = [...container.querySelectorAll(selector)].filter(candidate =>
    (candidate.textContent.trim() || candidate.getAttribute("aria-label")) === label
  );
  return matches.length === 1 ? matches[0] : null;
}

function queuePass(button) {
  cancelPendingPass();
  activeButton?.classList.remove("football-button-pass");
  activeButton = null;
  if (!matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
  const regionId = button.parentElement?.closest("[id]")?.id || "";
  const label = button.textContent.trim() || button.getAttribute("aria-label");
  pendingFrame = requestAnimationFrame(() => {
    pendingFrame = 0;
    const host = button.isConnected ? button : replacementFor(button, regionId, label);
    if (!host?.getClientRects().length) return;
    // Keep the real label, size and accessible name throughout the animation.
    host.classList.add("football-button-pass");
    activeButton = host;
    clearTimeout(passTimer);
    passTimer = setTimeout(() => {
      host.classList.remove("football-button-pass");
      activeButton = null;
    }, 820);
  });
}

// Some controls carry out their action on press and can disappear before release.
export function passOnPointerDown(button) {
  pointerPassButton = button;
  queuePass(button);
}

document.addEventListener("click", event => {
  const button = event.target.closest?.(buttons);
  const alreadyPlayed = event.detail > 0 && button === pointerPassButton;
  pointerPassButton = null;
  if (alreadyPlayed) return;
  if (!button || button.closest(".market-ticker, .rank-watch, [data-trade-tape], [inert], [aria-disabled=true]") || button.matches(":disabled")) return;
  queuePass(button);
}, true);
