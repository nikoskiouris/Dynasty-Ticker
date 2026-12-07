import { useEffect, useLayoutEffect, useRef, useState } from "react";
import styles from "./SmartSearch.module.css";

const examples = [
  { label: "Sell Gibbs", question: "What can I get for Gibbs?" },
  { label: "Gibbs vs. Bijan", question: "Why is Gibbs ranked higher than Bijan?" },
  { label: "Make an offer for Bijan", question: "I want Bijan and want to give up Parker Washington. How much more do I need to give?" },
];

type Message = { role: "user" | "assistant"; content: string };

const maxHistoryMessages = 9;
function requestBody(messages: Message[]) {
  // Keep complete exchanges together when fitting the service's context window.
  const recent = messages.slice(-maxHistoryMessages);
  const encoder = new TextEncoder();
  let body = JSON.stringify({ messages: recent });
  while (recent.length > 1 && encoder.encode(body).length > 64 * 1024) {
    recent.splice(0, 2);
    body = JSON.stringify({ messages: recent });
  }
  return body;
}

export function SmartSearch({ hidden }: { hidden: boolean }) {
  const input = useRef<HTMLTextAreaElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => request.current?.abort(), []);
  useLayoutEffect(() => {
    if (hidden) return;
    const log = transcript.current;
    const last = log?.lastElementChild;
    if (log && last) log.scrollTop += last.getBoundingClientRect().top - log.getBoundingClientRect().top;
  }, [messages, hidden]);

  async function send(next: Message[]) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setError("");
    setMessages(next);
    setWaiting(true);
    try {
      const response = await fetch("/api/dynasty-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: requestBody(next),
        signal: controller.signal,
      });
      const result = await response.json().catch(() => null);
      if (controller.signal.aborted) return;
      if (!response.ok || typeof result?.answer !== "string" || !result.answer.trim()) {
        const fallback = response.status === 429 ? "Too many messages. Try again in a minute."
          : response.status === 504 ? "The reply took too long. Try again."
          : "Dynasty Ticker couldn’t reply. Try again in a moment.";
        setError(typeof result?.error === "string" && result.error.trim() ? result.error : fallback);
        return;
      }
      setMessages([...next, { role: "assistant", content: result.answer.trim() }]);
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
    input.current?.focus();
  }

  return (
    <section className={styles.panel} hidden={hidden} aria-labelledby="smart-search-heading">
      <div className={styles.heading}>
        <div>
          <h2 id="smart-search-heading"><label htmlFor="smart-search-query">Ask Dynasty Ticker</label></h2>
          <p className={styles.attribution}>AI chat powered by OpenAI · <a href="/privacy">Privacy</a></p>
        </div>
        {messages.length > 0 && <button type="button" onClick={reset}>New chat</button>}
      </div>
      {messages.length > 0 && (
        <div ref={transcript} className={styles.transcript} role="log" aria-label="Conversation" tabIndex={0}>
          {messages.map(({ role, content }, index) => (
            <div key={index} className={role === "user" ? styles.question : styles.reply}>
              <strong>{role === "user" ? "You" : "Dynasty Ticker"}</strong>
              <p>{content}</p>
            </div>
          ))}
        </div>
      )}
      <div role="status" className={styles.status}>{waiting && "Dynasty Ticker is thinking…"}</div>
      {error && (
        <div className={styles.error}>
          <span role="alert">{error}</span>
          <button type="button" onClick={(event) => {
            if (event.detail === 0) input.current?.focus();
            void send(messages);
          }}>Retry</button>
        </div>
      )}
      <form className={styles.form} onSubmit={(event) => {
        event.preventDefault();
        ask(query);
      }}>
        <textarea
          id="smart-search-query"
          ref={input}
          rows={1}
          maxLength={1200}
          value={query}
          placeholder={messages.length ? "Ask a follow-up…" : "What can I get for Gibbs?"}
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
      </form>
      {!messages.length && (
        <div className={styles.examples} role="group" aria-label="Example questions">
          <span aria-hidden="true">Try</span>
          {examples.map(({ label, question }) => (
            <button type="button" key={label} onClick={(event) => {
              if (event.detail === 0) input.current?.focus();
              ask(question);
            }}>{label}</button>
          ))}
        </div>
      )}
      {messages.length >= maxHistoryMessages && (
        <p className={styles.note}>Follow-ups use up to your four most recent exchanges.</p>
      )}
    </section>
  );
}
