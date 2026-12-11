import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { safeNext } from "../../modules/history-route.js";
import styles from "./SmartSearch.module.css";

const examples = [
  { label: "Explore trade returns", question: "What could I get for Gibbs?" },
  { label: "Compare rankings", question: "Why is Gibbs ranked above Bijan?" },
  { label: "Build an offer", question: "What do I add to Parker Washington to get Bijan?" },
];

type Action = { label: string; href: string };
type Message = { role: "user" | "assistant"; content: string; actions?: Action[]; asOf?: string };
type Availability = { available: boolean | null; providerLabel?: string };

const chatPath = "/api/dynasty-chat";

function boardActions(data: unknown): Action[] {
  const links = new Map<string, Action>();
  for (const action of Array.isArray(data) ? data : []) {
    if (typeof action?.href !== "string" || typeof action.label !== "string" || !action.label.trim()) continue;
    const receipt = /^\/l\/[0-9]+\/trades\?receipt=1#trade-[0-9]+$/.test(action.href);
    const href = receipt ? action.href : safeNext(action.href);
    if (receipt || href.startsWith("/player/") || href === "/trade" || href.startsWith("/trade?")) {
      links.set(href, { label: action.label.trim(), href });
    }
    if (links.size === 4) break;
  }
  return Array.from(links.values());
}

const boardDateFormat = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", dateStyle: "medium" });

function NewTabLink({ href, label }: Action) {
  return <a href={href} target="_blank" rel="noopener noreferrer">
    {label} <span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span>
  </a>;
}

function BoardLinks() {
  return <>
    <a href="#rankings-player-search">Search rankings</a>
    <NewTabLink href="/trade" label="Open trade calculator" />
  </>;
}

function replyText(paragraph: string) {
  // Captured spans are the text between paired ** markers. React escapes all text.
  return paragraph.split(/\*\*([^*\n]+)\*\*/g).map((text, index) =>
    index % 2 === 1 ? <strong key={index}>{text}</strong> : text
  );
}

const maxHistoryMessages = 9;
function requestBody(messages: Message[]) {
  // Keep complete exchanges together when fitting the service's context window.
  const recent = messages.slice(-maxHistoryMessages).map(({ role, content }) => ({ role, content }));
  const encoder = new TextEncoder();
  let body = JSON.stringify({ messages: recent });
  while (recent.length > 1 && encoder.encode(body).length > 64 * 1024) {
    recent.splice(0, 2);
    body = JSON.stringify({ messages: recent });
  }
  return body;
}

export function SmartSearch({ hidden }: { hidden: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState("");
  const [availability, setAvailability] = useState<Availability>();
  const canAsk = availability !== undefined && availability.available !== false;

  useEffect(() => {
    if (hidden || availability) return;
    const controller = new AbortController();
    async function checkAvailability() {
      let status: Availability = { available: null };
      try {
        const response = await fetch(chatPath, {
          cache: "no-store",
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(4000)]),
        });
        const data = response.ok ? await response.json() : null;
        if (typeof data?.available === "boolean") {
          const label = typeof data.providerLabel === "string" ? data.providerLabel.trim() : "";
          status = { available: data.available, providerLabel: label || "OpenAI" };
        }
      } catch {
        // A failed status check still allows an actual chat request.
      }
      if (!controller.signal.aborted) setAvailability(status);
    }
    void checkAvailability();
    return () => controller.abort();
  }, [hidden, availability]);

  useEffect(() => () => request.current?.abort(), []);
  useLayoutEffect(() => {
    if (hidden) return;
    const log = transcript.current;
    const last = log?.lastElementChild;
    if (log && last) log.scrollTop += last.getBoundingClientRect().top - log.getBoundingClientRect().top;
  }, [messages, hidden]);

  async function send(next: Message[]) {
    if (request.current || !canAsk) return;
    const controller = new AbortController();
    request.current = controller;
    setError("");
    setMessages(next);
    setWaiting(true);
    try {
      const response = await fetch(chatPath, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: requestBody(next),
        signal: controller.signal,
      });
      const result = await response.json().catch(() => null);
      if (controller.signal.aborted) return;
      if (!response.ok && (result?.code === "not_configured" || result?.code === "provider_unavailable")) {
        if (input.current?.form?.contains(document.activeElement)) heading.current?.focus({ preventScroll: true });
        setAvailability({ available: false });
        return;
      }
      if (!response.ok || typeof result?.answer !== "string" || !result.answer.trim()) {
        const fallback = response.status === 429 ? "Too many messages. Try again in a minute."
          : response.status === 504 ? "The reply took too long. Try again."
          : "Dynasty Ticker couldn’t reply. Try again in a moment.";
        setError(typeof result?.error === "string" && result.error.trim() ? result.error : fallback);
        return;
      }
      const timestamp = typeof result.asOf === "string" ? Date.parse(result.asOf) : NaN;
      setMessages([...next, {
        role: "assistant",
        content: result.answer.trim(),
        asOf: Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : undefined,
        actions: boardActions(result.actions),
      }]);
    } catch {
      if (!controller.signal.aborted) setError("Couldn’t reach Dynasty Ticker. Check your connection and try again.");
    } finally {
      if (request.current === controller && !controller.signal.aborted) {
        request.current = null;
        setWaiting(false);
      }
    }
  }

  function ask(question: string) {
    const content = question.trim();
    if (!content || request.current) return;
    // Replace an unanswered question when the user submits a different one.
    const history = messages.at(-1)?.role === "user" ? messages.slice(0, -1) : messages;
    setQuery("");
    void send([...history, { role: "user", content }]);
  }

  function reset() {
    request.current?.abort();
    request.current = null;
    setMessages([]);
    setWaiting(false);
    setError("");
    setQuery("");
    (canAsk ? input.current : heading.current)?.focus({ preventScroll: true });
  }

  return (
    <section className={styles.panel} hidden={hidden} aria-labelledby="smart-search-heading">
      <div className={styles.heading}>
        <div>
          <h2 id="smart-search-heading" ref={heading} tabIndex={-1}>Ask Dynasty Ticker</h2>
          {canAsk && <p className={styles.attribution}>
            {availability.providerLabel ? `AI chat powered by ${availability.providerLabel}` : "AI chat"} · <a href="/privacy">Privacy</a>
          </p>}
        </div>
        {messages.length > 0 && <button type="button" onClick={reset}>{canAsk ? "New chat" : "Clear chat"}</button>}
      </div>
      {messages.length > 0 && (
        <div ref={transcript} className={styles.transcript} role="log" aria-label="Conversation" tabIndex={0}>
          {messages.map(({ role, content, asOf, actions }, index) => (
            <div key={index} className={role === "user" ? styles.question : styles.reply}>
              <div className={styles.speaker}>
                <strong>{role === "user" ? "You" : "Dynasty Ticker"}</strong>
                {asOf && <time dateTime={asOf}>Board as of {boardDateFormat.format(new Date(asOf))}</time>}
              </div>
              {content.split(/\n\s*\n/).map((paragraph, i) => (
                <p key={i}>{role === "assistant" ? replyText(paragraph) : paragraph}</p>
              ))}
              {actions && actions.length > 0 && (
                <div className={styles.actions} role="group" aria-label="Explore this answer">
                  {actions.map(action => <NewTabLink key={action.href} {...action} />)}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <div role="status" className={styles.status}>
        {!availability ? "Checking chat availability…" : waiting ? "Dynasty Ticker is thinking…" : ""}
      </div>
      {availability?.available === false && <>
        <p className={styles.unavailable} role="status">AI chat is currently unavailable.</p>
        <div className={styles.recovery}><BoardLinks /></div>
      </>}
      {error && (
        <div className={styles.error}>
          <span role="alert">{error}</span>
          <div className={styles.recovery}>
            <button type="button" onClick={(event) => {
              if (event.detail === 0) input.current?.focus();
              void send(messages);
            }}>Retry</button>
            <BoardLinks />
          </div>
        </div>
      )}
      {canAsk && <form className={styles.form} onSubmit={(event) => {
        event.preventDefault();
        ask(query);
      }}>
        <textarea
          id="smart-search-query"
          aria-labelledby="smart-search-heading"
          ref={input}
          rows={1}
          maxLength={1200}
          value={query}
          placeholder={messages.length ? "Ask a follow-up…" : "Ask about a player, ranking or trade…"}
          autoComplete="off"
          enterKeyHint="send"
          onChange={(event) => setQuery(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <button type="submit" disabled={waiting || !query.trim()}>Send</button>
      </form>}
      {canAsk && !messages.length && (
        <div className={styles.examples} role="group" aria-label="Example questions">
          {examples.map(({ label, question }) => (
            <button type="button" key={label} onClick={(event) => {
              if (event.detail === 0) input.current?.focus();
              ask(question);
            }}>
              <strong>{label}</strong>
              <span>{question}</span>
            </button>
          ))}
        </div>
      )}
      {canAsk && messages.length >= maxHistoryMessages && (
        <p className={styles.note}>Follow-ups use up to your four most recent exchanges.</p>
      )}
    </section>
  );
}
