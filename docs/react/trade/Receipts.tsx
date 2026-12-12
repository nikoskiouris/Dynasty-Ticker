import { offerLinks } from "../tape/links";
import { useEffect, useState } from "react";
import { tradeReceiptEvidence } from "../../modules/trade-receipts.js";

export interface ReceiptProps {
  offer: string[][];
  basis: { nameMap: Record<string, string>; values: Record<string, number> };
  players: Record<string, { position?: string }>;
}
type Evidence = {
  date: string;
  count: number;
  picks: boolean;
  rows: { url: string; date: string; packages: string[]; note: string }[];
};
export function Receipts({ offer, basis, players }: ReceiptProps) {
  const [result, setResult] = useState<Evidence | "failed" | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify(offer);
  useEffect(() => {
    let current = true;
    setResult(null);
    tradeReceiptEvidence(JSON.parse(key), basis, players).then(
      (value) => {
        if (current) setResult(value);
      },
      () => {
        if (current) setResult("failed");
      }
    );
    return () => {
      current = false;
    };
  }, [key, basis, players, attempt]);
  const count = !result
    ? "Loading…"
    : result === "failed"
      ? "Unavailable"
      : result.count === 0
        ? "No matches"
        : `${result.count} ${result.count === 1 ? "match" : "matches"}`;
  return (
    <section className="trade-receipts" aria-label="Comparable trades">
      <details className="receipt-disclosure">
        <summary>
          Comparable trades <span className="receipt-count">{count}</span>
        </summary>
        <div className="receipt-evidence">
          {offerLinks(offer, basis.nameMap).map(({ name, href }) => (
            <a key={href} className="receipt-tape-link" href={href} target="_blank" rel="noopener noreferrer">
              Compare this offer with real returns for {name} ↗
            </a>
          ))}
          {!result ? (
            <p className="receipt-source" role="status">
              Loading trades…
            </p>
          ) : result === "failed" ? (
            <p className="receipt-empty">
              Trade sample unavailable.{" "}
              <button type="button" className="link-btn" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </button>
            </p>
          ) : (
            <>
              <p className="receipt-source">Sleeper · 12-team Superflex PPR · Through {result.date}</p>
              {result.count > result.rows.length && (
                <p className="receipt-note">Three closest matches shown.</p>
              )}
              {!result.rows.length && <p className="receipt-empty">No close matches in the past 60 days.</p>}
              {result.rows.map((row) => (
                <article key={row.url} className="receipt-row">
                  <a
                    className="receipt-date"
                    href={row.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`View trade from ${row.date} in a new tab`}
                  >
                    {row.date} ↗
                  </a>
                  <p>
                    <strong>{row.packages[0]}</strong> <span className="muted">for</span>{" "}
                    <strong>{row.packages[1]}</strong>
                  </p>
                  <p className="receipt-note">{row.note}</p>
                </article>
              ))}
              {result.picks && <p className="receipt-note">Pick slots unreported.</p>}
            </>
          )}
        </div>
      </details>
    </section>
  );
}
