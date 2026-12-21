import { SiteFooter } from "./SiteFooter";
import { useEffect, useRef, useState } from "react";
import { DeskScreens } from "./DeskScreens";
import { Masthead } from "./Masthead";
import styles from "./BootStatus.module.css";

export type Provider = "desk" | "espn" | "tape";
type StartApp = (provider: Provider, host: HTMLDivElement, showError: (retry: () => void) => void) => void;

function Workspace({ start }: { start?: StartApp }) {
  const pages = useRef<HTMLDivElement>(null);
  const [provider, setProvider] = useState<Provider | null>(null);
  const [retry, setRetry] = useState<(() => void) | null>(null);

  useEffect(() => {
    const espn = /^\/leagues\/?$/.test(location.pathname) && new URLSearchParams(location.search).has("espn");
    setProvider(/^\/tape\/?$/.test(location.pathname) ? "tape" : espn ? "espn" : "desk");
  }, []);

  useEffect(() => {
    if (provider && pages.current && start) {
      start(provider, pages.current, (action) => setRetry(() => action));
    }
  }, [provider, start]);

  return (
    <main className="workspace" id="workspace" tabIndex={-1}>
      {/* The prerendered article owns the initial heading. Mount tool controls
          when the provider is known, before the start effect reads the DOM. */}
      {provider && (
        <h1 id="route-title" className="sr-only" hidden={provider === "tape"}>
          Dynasty Ticker
        </h1>
      )}
      <header className="workspace-header" id="workspace-header" hidden={provider === "tape"} />
      <div id="league-load-progress" className="status loading hidden" role="status">
        <span className="football-loader" aria-hidden="true"></span>
        Opening league from Sleeper…
      </div>
      <div id="desk-load-alert" className="status error desk-load-alert hidden" role="alert">
        <span id="desk-load-alert-text"></span>
        <button type="button" id="desk-load-retry" className="ghost-btn status-retry">
          Retry
        </button>
        <button type="button" id="desk-load-dismiss" className="ghost-btn status-retry">
          Dismiss
        </button>
      </div>
      <div id="public-preview"></div>
      <div id="boot-status" className={styles.status} role="status">
        <p>
          <span className="football-loader" aria-hidden="true"></span>Opening Dynasty Ticker…
        </p>
        <button type="button" hidden>
          Reload page
        </button>
      </div>
      {retry && (
        <section className="boot-error" role="alert">
          <h2>Page couldn’t load</h2>
          <button type="button" data-boot-reload="" autoFocus onClick={retry}>
            Reload
          </button>
        </section>
      )}
      <div id="ui-pages" ref={pages} hidden={Boolean(retry)}>
        {provider === "desk" && <DeskScreens />}
      </div>
    </main>
  );
}

export function AppShell({ start }: { start?: StartApp }) {
  return (
    <>
      <a className="skip-link" href="#workspace">
        Skip to content
      </a>
      <div id="route-announcer" className="sr-only" aria-live="polite" aria-atomic="true" />
      <Masthead ticker />
      <div className="app-frame">
        <Workspace start={start} />
      </div>
      <SiteFooter />
    </>
  );
}
