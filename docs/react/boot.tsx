import "./shell/landing.css";
import { hydrateRoot } from "react-dom/client";
import { AppShell, type Provider } from "./shell/AppShell";
import { syncSiteNavigation } from "./shell/navigation";
import { safeStorage } from "../modules/safe-storage.js";
import { watchBootImport } from "./shell/bootImport";
import { handleBootIntent, watchUsernameFields } from "../modules/boot-gate.js";

function queueIntent(event: Event) {
  handleBootIntent(event, document);
}

async function start(
  provider: Provider,
  host: HTMLDivElement,
  showError: (retry: () => void) => void
) {
  await watchBootImport({
    importApp: async () => {
      if (provider === "tape") {
        const { openTradeTape } = await import("./tapeEntry");
        syncSiteNavigation({ tool: "tape" });
        openTradeTape(host);
      } else if (provider === "espn") {
        const { openEspnLeague } = await import("../modules/espn-entry.js");
        syncSiteNavigation({ tool: "leagues" });
        openEspnLeague(host, new URLSearchParams(location.search));
      } else {
        await import("../app.js");
      }
    },
    showError,
    reload: () => location.reload(),
    storage: safeStorage("sessionStorage"),
  });
  document.documentElement.removeAttribute("data-booting");
  for (const type of ["submit", "keydown", "click"]) document.removeEventListener(type, queueIntent, true);
}

// Portraits in every tool share the initials fallback, including independent entry points.
document.addEventListener("error", (event) => {
  const img = event.target;
  if (img instanceof HTMLImageElement && img.matches(".player-face-photo, .rather-photo")) {
    img.classList.add("is-broken");
  }
}, true);

for (const type of ["submit", "keydown", "click"]) document.addEventListener(type, queueIntent, true);
watchUsernameFields(document);
const host = document.getElementById("app-shell");
if (!host) throw new Error("Missing Dynasty Ticker shell");
// Only this slot differs by request. The interactive screens render the same
// analysis alongside live prices once their tools open.
host.querySelector("#public-preview")?.replaceChildren();
hydrateRoot(host, <AppShell start={start} />);
