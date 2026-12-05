import { hydrateRoot } from "react-dom/client";
import { AppShell } from "./shell/AppShell";
import { syncSiteNavigation } from "./shell/navigation";
import { safeStorage } from "../modules/safe-storage.js";
import { watchBootImport } from "./shell/bootImport";
import { handleBootIntent, watchUsernameFields } from "../modules/boot-gate.js";

function queueIntent(event: Event) {
  handleBootIntent(event, document);
}

async function start(
  provider: "desk" | "espn",
  host: HTMLDivElement,
  showError: (retry: () => void) => void
) {
  await watchBootImport({
    importApp: async () => {
      if (provider === "espn") {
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

for (const type of ["submit", "keydown", "click"]) document.addEventListener(type, queueIntent, true);
watchUsernameFields(document);
const host = document.getElementById("app-shell");
if (!host) throw new Error("Missing Dynasty Ticker shell");
hydrateRoot(host, <AppShell start={start} />);
