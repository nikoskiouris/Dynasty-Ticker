import { useEffect, useRef, useState } from "react";
import { DeskScreens } from "./DeskScreens";
import { BottomNav, LeagueNav, Masthead } from "./Masthead";
import styles from "./BootStatus.module.css";

export type Provider = "desk" | "espn" | "tape";
type StartApp = (provider: Provider, host: HTMLDivElement, showError: (retry: () => void) => void) => void;

function LoadingRows() {
  return (
    <div className={styles.skeleton} aria-hidden="true">
      <div />
      <div />
      <div />
      <div />
      <div />
    </div>
  );
}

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
      <span id="route-title" className="sr-only" hidden={provider === "tape"}>
        Dynasty Ticker
      </span>
      <header className="workspace-header" id="workspace-header" hidden={provider === "tape"} />
      <div id="league-load-progress" className="hidden" role="status">
        <strong id="league-load-message">Loading your league from Sleeper…</strong>
        <p id="league-load-saved" />
        <LoadingRows />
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
        <p>Loading…</p>
        <LoadingRows />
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
        {(!provider || provider === "desk") && <DeskScreens />}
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
      <BottomNav />
      <LeagueNav />
      <div className="app-frame">
        <Workspace start={start} />
      </div>
      <footer className="site-foot">
        <nav aria-label="Site information">
          <a href="/methodology">Methodology</a>
          <a href="/privacy">Privacy</a>
          <a href="/terms">Terms</a>
        </nav>
      </footer>
    </>
  );
}
