// Capture the control before its action can replace a row or close a dialog.
const buttons = [
  "button", "summary", "[role=button]", "input[type=button]", "input[type=submit]",
  "input[type=reset]", "input[type=image]", "a.ghost-btn", "a.legal-btn",
  "a.launch-action", "a.shared-new-link", "a.espn-connect-primary",
].join(",");
let pending;
let flight;
let pointerPassButton;

export function cancelPendingPass(button) {
  if (!pending || (button && pending.button !== button)) return false;
  cancelAnimationFrame(pending.frame);
  pending = null;
  return true;
}

function queuePass(button) {
  cancelPendingPass();
  flight?.remove();
  flight = null;
  if (!matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
  const rect = button.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const frame = requestAnimationFrame(() => {
    pending = null;
    const field = document.createElement("span");
    field.className = "football-loader football-button-pass";
    field.setAttribute("aria-hidden", "true");
    field.setAttribute("popover", "manual");
    // Clamp the field to the screen for small controls at either edge.
    const x = Math.max(36, Math.min(document.documentElement.clientWidth - 36, rect.left + rect.width / 2));
    field.style.left = x + "px";
    field.style.top = (rect.top >= 32 ? rect.top - 30 : rect.bottom + 2) + "px";
    (document.querySelector("dialog[open]") || document.body).append(field);
    field.showPopover?.();
    flight = field;
    // A timeout also cleans up if reduced motion interrupts the CSS animation.
    setTimeout(() => {
      field.remove();
      if (flight === field) flight = null;
    }, 900);
  });
  pending = { button, frame };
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
  if (!button || button.closest(".market-ticker, [inert], [aria-disabled=true]") || button.matches(":disabled")) return;
  queuePass(button);
}, true);
