import { useCallback, useEffect, useRef, useState } from "react";
import { copyTextToClipboard } from "../../modules/html.js";
import { espnLeagueUrl } from "../../modules/espn-normalize.js";
import { EspnAccessDenied, importSnapshot } from "../../modules/espn-private-import.js";
import { errorMessage, type League, type MatchesByWeek } from "./model";
import css from "./League.module.css";

function BrowserHelp({ href, returnStep }: { href: string; returnStep: string }) {
  const address = useRef<HTMLTextAreaElement>(null);
  const [message, setMessage] = useState("");
  async function copy() {
    const copied = await copyTextToClipboard(href);
    if (!address.current) return;
    if (copied) setMessage("League address copied.");
    else {
      address.current.focus();
      address.current.select();
      setMessage(
        "The league address is selected. Choose Copy, then paste it into your browser’s address bar."
      );
    }
  }
  return (
    <details data-espn-app-help>
      <summary>ESPN opens the app on my phone</summary>
      <ol>
        <li>Copy your league address below.</li>
        <li>
          Open a new tab in Safari or Chrome. Paste the address directly into the address bar and tap{" "}
          <strong>Go</strong>.
        </li>
        <li data-espn-browser-return>{returnStep}</li>
      </ol>
      <button type="button" className={css.secondary} data-espn-copy-url onClick={copy}>
        Copy league address
      </button>
      <label>
        League address
        <textarea ref={address} data-espn-address readOnly rows={2} spellCheck={false} value={href} />
      </label>
      <p data-espn-address-status role="status">
        {message}
      </p>
      <p>
        If the app still opens, you can open Dynasty Ticker and sign in to the ESPN Fantasy website on a
        computer.
      </p>
    </details>
  );
}

function AccessDenied({ leagueUrl, team }: { leagueUrl: string; team: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <section className={css.connect} aria-labelledby="espn-access-heading">
      <h2 ref={heading} id="espn-access-heading" tabIndex={-1}>
        ESPN denied access to this league
      </h2>
      <p data-espn-access-note>
        Sign in on fantasy.espn.com in this browser and confirm you can see {team}. The ESPN app has a
        separate sign-in.
      </p>
      <a
        data-espn-official
        className={css.primary}
        href={leagueUrl}
        target="_blank"
        rel="noopener noreferrer"
      >
        View my league on ESPN ↗
      </a>
      <BrowserHelp
        href={leagueUrl}
        returnStep="Sign in on ESPN’s website. If you just signed in and can see your team, return here and reload this tab to check access again."
      />
      <p>
        If your team is visible on the website and ESPN still says “not authorized” on the data page, private
        import is unavailable for this session.
      </p>
    </section>
  );
}

export function PrivateImport({
  leagueId,
  season,
  teamName,
  onImport,
}: {
  leagueId: string;
  season: string;
  teamName: string;
  onImport: (data: League, weeks: MatchesByWeek) => void;
}) {
  const now = new Date();
  const year = Number(season || now.getUTCFullYear() - (now.getUTCMonth() < 2 ? 1 : 0));
  const dataUrl = espnLeagueUrl(leagueId, year).href;
  const leagueUrl = `https://fantasy.espn.com/football/league?${new URLSearchParams({ leagueId, seasonId: String(year) })}`;
  const team = teamName || "your team";
  const [denied, setDenied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sessionFailed, setSessionFailed] = useState(false);
  const [status, setStatus] = useState("");
  const [backupStatus, setBackupStatus] = useState("");
  const awaitingReturn = useRef(false);
  const active = useRef<AbortController | null>(null);
  const backup = useRef<HTMLDetailsElement>(null);
  const pasted = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => () => active.current?.abort(), []);
  function showDenied() {
    awaitingReturn.current = false;
    active.current?.abort();
    setDenied(true);
  }

  const load = useCallback(
    async (read: (signal: AbortSignal) => Promise<string>, session = false) => {
      if (active.current) return;
      const request = new AbortController();
      active.current = request;
      setBusy(true);
      if (session) setStatus("Checking your ESPN league…");
      else setBackupStatus("Opening your league…");
      try {
        const text = await read(request.signal);
        if (request.signal.aborted) return;
        const { data, matchesByWeek } = importSnapshot(text, leagueId, year);
        onImport(data, matchesByWeek);
      } catch (error) {
        if (request.signal.aborted) return;
        if (session) {
          setStatus("This tab couldn’t read the league. Check what ESPN shows on its data page below.");
          setSessionFailed(true);
          if (backup.current) backup.current.open = true;
        } else if (error instanceof EspnAccessDenied) {
          awaitingReturn.current = false;
          setDenied(true);
        } else {
          setBackupStatus(
            error instanceof TypeError
              ? "Open the ESPN data link above and try a fresh copy."
              : errorMessage(error)
          );
        }
      } finally {
        active.current = null;
        if (!request.signal.aborted) {
          setBusy(false);
          if (file.current) file.current.value = "";
        }
      }
    },
    [leagueId, year, onImport]
  );

  const connect = useCallback(() => {
    awaitingReturn.current = false;
    void load(async (signal) => {
      const response = await fetch(dataUrl, {
        credentials: "include",
        cache: "no-store",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
      });
      if (!response.ok) throw new Error("ESPN league unavailable");
      return response.text();
    }, true);
  }, [load, dataUrl]);

  useEffect(() => {
    function checkOnReturn() {
      if (awaitingReturn.current && !document.hidden) connect();
    }
    window.addEventListener("focus", checkOnReturn);
    document.addEventListener("visibilitychange", checkOnReturn);
    return () => {
      window.removeEventListener("focus", checkOnReturn);
      document.removeEventListener("visibilitychange", checkOnReturn);
    };
  }, [connect]);

  function loadPaste() {
    const text = pasted.current?.value.trim();
    if (text) void load(async () => text);
    else {
      setBackupStatus("Paste the text you copied from ESPN here first.");
      pasted.current?.focus();
    }
  }

  if (denied) return <AccessDenied leagueUrl={leagueUrl} team={team} />;
  return (
    <section className={css.connect} aria-labelledby="espn-connect-heading">
      <h2 id="espn-connect-heading">Connect your private ESPN league</h2>
      <p data-espn-instructions>
        Sign in on fantasy.espn.com in this browser. Come back to this tab once you see {team}. The ESPN app
        has a separate sign-in.
      </p>
      <a
        data-espn-signin
        className={sessionFailed ? css.secondary : css.primary}
        href={leagueUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => {
          awaitingReturn.current = true;
          setStatus("When you return from ESPN, we’ll check your league.");
        }}
      >
        Open my league on ESPN <span aria-hidden="true">↗</span>
      </a>
      <BrowserHelp
        href={leagueUrl}
        returnStep="Sign in on ESPN’s website. Once you see your team, return to this tab and tap Connect league."
      />
      <button type="button" data-espn-session className={css.secondary} disabled={busy} onClick={connect}>
        Connect league
      </button>
      <p role="status" data-espn-import-status>
        {status}
      </p>
      <details ref={backup} data-espn-backup>
        <summary>Check league access on ESPN</summary>
        <p>
          Open the data link in this browser. Check whether ESPN shows your league data or an authorization
          message.
        </p>
        <a data-espn-export className={css.primary} href={dataUrl} target="_blank" rel="noopener noreferrer">
          Check league data on ESPN ↗
        </a>
        <p>If ESPN says “not authorized,” stop here. That page contains no roster to copy or save.</p>
        <button data-espn-denied type="button" className={css.secondary} onClick={showDenied}>
          ESPN says “not authorized”
        </button>
        <details data-espn-visible>
          <summary>I can see my league data</summary>
          <p>
            Copy all the text from ESPN’s data page and paste it below. On a phone, touch and hold the text,
            then choose <strong>Select All</strong> and <strong>Copy</strong>.
          </p>
          <label htmlFor="espn-pasted-league">League data from ESPN</label>
          <textarea
            ref={pasted}
            id="espn-pasted-league"
            rows={2}
            placeholder="Paste here"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
          />
          <button data-espn-paste type="button" className={css.primary} disabled={busy} onClick={loadPaste}>
            Open pasted league
          </button>
          <details data-espn-file-help>
            <summary>Use a saved file instead</summary>
            <p>Choose the JSON file you saved from ESPN’s league data page.</p>
            <label>
              Choose your ESPN file{" "}
              <input
                ref={file}
                data-espn-file
                type="file"
                accept=".json,.txt,application/json,text/plain"
                disabled={busy}
                onChange={(event) => {
                  const selected = event.target.files?.[0];
                  if (selected) void load(() => selected.text());
                }}
              />
            </label>
          </details>
          <p data-espn-backup-status role="status">
            {backupStatus}
          </p>
          <p className={css.source}>Your league data stays in this tab and clears when you reload.</p>
        </details>
      </details>
    </section>
  );
}
