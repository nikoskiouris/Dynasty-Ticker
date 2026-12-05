import { useRef, useState, type FormEvent } from "react";
import { espnLeagueHref } from "../../modules/espn-link.js";

function EspnConnection() {
  const field = useRef<HTMLInputElement>(null);
  const [invalid, setInvalid] = useState(false);

  function openLeague(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const href = espnLeagueHref(field.current?.value, true);
    if (href) {
      location.assign(href);
      return;
    }
    setInvalid(true);
    field.current?.focus();
  }

  return (
    <form id="espn-league-form" className="league-load-form" noValidate onSubmit={openLeague}>
      <label htmlFor="espn-league-id">ESPN football league ID or link</label>
      <input
        id="espn-league-id"
        ref={field}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="go"
        aria-describedby="espn-entry-error"
        aria-invalid={invalid || undefined}
        className={invalid ? "is-invalid" : undefined}
        onChange={() => setInvalid(false)}
      />
      <p id="espn-entry-error" className="field-error" hidden={!invalid} role="alert">
        {invalid && "Enter an ESPN football league ID or paste a fantasy.espn.com football league link."}
      </p>
      <button type="submit">Open ESPN league</button>
    </form>
  );
}

export function LeagueConnection() {
  return (
    <div id="league-entry-controls">
      <section className="rail-module league-module">
        <form id="username-search-form" className="league-load-form" noValidate>
          <label htmlFor="sleeper-username">Sleeper username</label>
          <input
            id="sleeper-username"
            name="sleeper-username"
            maxLength={120}
            autoComplete="off"
            defaultValue=""
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            required
            aria-describedby="username-error"
          />
          <p id="username-error" className="field-error" hidden role="alert"></p>
          <button
            id="find-leagues-btn"
            type="submit"
            data-idle-label="Find leagues"
            aria-disabled="true"
            aria-busy="true"
            data-boot-loading="1"
          >
            Loading…
          </button>
        </form>
        <div id="league-picker" className="league-picker hidden" data-league-picker=""></div>

        <details id="league-id-fallback" className="league-id-fallback">
          <summary>Use a Sleeper league ID or link</summary>
          <form id="league-load-form" className="league-load-form" noValidate>
            <label htmlFor="league-id">League ID or link</label>
            <input
              id="league-id"
              name="league-id"
              autoComplete="off"
              defaultValue=""
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              onFocus={(event) => event.currentTarget.select()}
              onMouseUp={(event) => {
                if (!event.currentTarget.value) return;
                event.preventDefault();
                event.currentTarget.select();
              }}
              aria-describedby="league-id-error"
            />
            <p id="league-id-error" className="field-error" hidden role="alert"></p>
            <button id="load-league-btn" type="submit">
              Open league
            </button>
          </form>
        </details>

        <EspnConnection />
        <div id="league-status" className="status muted hidden" aria-live="polite">
          <span id="league-status-loader" className="status-loader hidden" aria-hidden="true"></span>
          <span id="league-status-text"></span>
          <button type="button" id="league-status-retry" className="ghost-btn status-retry hidden">
            Retry
          </button>
        </div>
      </section>

      <section className="rail-module hidden" id="identity-section">
        <label htmlFor="me-select">Team</label>
        <select id="me-select" aria-label="Team"></select>
      </section>
      <button id="disconnect-btn" type="button" className="ghost-btn hidden" data-action="disconnect-league">
        Disconnect league
      </button>
      <div id="league-recent-host"></div>
    </div>
  );
}
