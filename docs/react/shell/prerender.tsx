import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { AppShell } from "./AppShell";
import { BottomNav, Masthead } from "./Masthead";
import { NotFound } from "./NotFound";
import { Privacy } from "./Privacy";
import { Terms } from "./Terms";

const standalonePages = { "404.html": NotFound, "privacy.html": Privacy, "terms.html": Terms };

export function prerender(page: string) {
  if (page === "index.html") return renderToString(<AppShell />);
  if (page === "methodology.html") return renderToStaticMarkup(<><Masthead /><BottomNav /></>);
  const Screen = standalonePages[page as keyof typeof standalonePages];
  if (!Screen) throw new Error(`Unknown Dynasty Ticker page: ${page}`);
  return renderToStaticMarkup(
    <>
      <Masthead />
      <BottomNav />
      <Screen />
    </>
  );
}
