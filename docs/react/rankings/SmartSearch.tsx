import { useMemo, useRef, useState } from "react";
import { pathForPlace } from "../../modules/history-route.js";
import { answerSmartSearch } from "../../modules/smart-search";
import { ValuesFreshness } from "../PlayerValue";
import { openRankLink } from "./PlayerProfile";
import type { RankView, RankingActions } from "./types";
import styles from "./SmartSearch.module.css";

const examples = [
  { label: "Sell Gibbs", question: "What can I get for Gibbs?" },
  { label: "Gibbs vs. Bijan", question: "Why is Gibbs ranked higher than Bijan?" },
  { label: "Make an offer for Bijan", question: "I want Bijan and want to give up Parker Washington. How much more do I need to give?" },
];

export function SmartSearch({ view, actions }: { view: RankView; actions: RankingActions }) {
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const answer = useMemo(
    () => submitted ? answerSmartSearch(submitted, view.board) : null,
    [submitted, view.board]
  );

  function ask(question: string) {
    setQuery(question);
    setSubmitted(question.trim());
  }

  return (
    <section className={styles.panel} hidden={Boolean(view.card || view.missing)} aria-labelledby="smart-search-heading">
      <h2 id="smart-search-heading"><label htmlFor="smart-search-query">Ask Dynasty Ticker</label></h2>
      <form className={styles.form} onSubmit={(event) => {
        event.preventDefault();
        ask(query);
      }}>
        <input
          id="smart-search-query"
          ref={input}
          type="text"
          value={query}
          placeholder="What can I get for Gibbs?"
          autoComplete="off"
          enterKeyHint="search"
          onChange={(event) => {
            setQuery(event.currentTarget.value);
            setSubmitted("");
          }}
        />
        <button type="submit" disabled={!query.trim()}>Ask</button>
      </form>
      <div className={styles.examples} role="group" aria-label="Example questions">
        <span aria-hidden="true">Try</span>
        {examples.map(({ label, question }) => (
          <button type="button" key={label} onClick={() => ask(question)}>{label}</button>
        ))}
      </div>
      <p className="sr-only" role="status">{answer?.title}</p>
      {answer && (
        <div className={styles.answer}>
          <div className={styles.answerHeading}>
            <h3>{answer.title}</h3>
            <button type="button" aria-label="Close answer" onClick={() => {
              setSubmitted("");
              input.current?.focus();
            }}>Close</button>
          </div>
          {answer.summary && <p>{answer.summary}</p>}
          {Boolean(answer.details?.length) && <ul>
            {answer.details?.map(detail => <li key={detail}>{detail}</li>)}
          </ul>}
          {Boolean(answer.players?.length) && (
            <div className={styles.profiles} aria-label="Player profiles" role="group">
              <span>Player profiles</span>
              {answer.players?.map(player => (
                <a
                  key={player.assetId}
                  href={pathForPlace({ playerId: player.playerId, playerName: player.name, leagueId: view.leagueId })}
                  onClick={(event) => openRankLink(event, player, actions)}
                >{player.name}</a>
              ))}
            </div>
          )}
          <ValuesFreshness status={view.updated} />
        </div>
      )}
    </section>
  );
}
