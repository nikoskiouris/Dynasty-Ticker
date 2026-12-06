import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { countLabel } from "../../modules/html.js";
import { headToHeadHistory, rivalryHighlights } from "../../modules/league-rivalries.js";
import { formatPoints } from "../../modules/standings.js";
import { ScrollTable } from "./RecordTables";
import type { Archive } from "./types";

interface Game {
  season: string;
  week: number;
  firstPoints: number;
  secondPoints: number;
  winnerKey: string | null;
}
interface Pair {
  first: string;
  second: string;
  firstName: string;
  secondName: string;
  firstWins: number;
  secondWins: number;
  meetings: number;
  ties: number;
  playoffGames: number;
  games: Game[];
  tiedWith?: number;
}
type Manager = { key: string; name: string };
type Sides = { left: string; right: string };
type History = { pairs: Pair[]; managers: Manager[]; pairByKey: Map<string, Pair> };

// A room can temporarily unmount while a different archive scope loads.
let lastMatchup: { leagueId: string; sides: Sides } | undefined;

function findPair(history: History, left: string, right: string) {
  return history.pairByKey.get([left, right].sort((a, b) => a.localeCompare(b)).join("|"));
}

function seriesVerdict(pair: Pair) {
  const leader = pair.firstWins > pair.secondWins ? pair.firstName : pair.secondName;
  const trailer = pair.firstWins > pair.secondWins ? pair.secondName : pair.firstName;
  if (pair.meetings === 1)
    return pair.ties ? "One meeting, zero bragging rights." : `${leader} struck first.`;
  if (pair.firstWins === pair.secondWins) return "Nobody owns this rivalry. Yet.";
  if (Math.max(pair.firstWins, pair.secondWins) === pair.meetings)
    return `${trailer} is still looking for a first win.`;
  const latestWinner = pair.games[0].winnerKey;
  const leaderKey = pair.firstWins > pair.secondWins ? pair.first : pair.second;
  if (latestWinner && latestWinner !== leaderKey) return `${leader} leads. ${trailer} got the last word.`;
  return `${leader} has the bragging rights.`;
}

function gameLine(pair: Pair, game: Game) {
  if (!game.winnerKey) return `Tied at ${formatPoints(game.firstPoints)} apiece`;
  const firstWon = game.winnerKey === pair.first;
  return `${firstWon ? pair.firstName : pair.secondName} won ${formatPoints(firstWon ? game.firstPoints : game.secondPoints)}–${formatPoints(firstWon ? game.secondPoints : game.firstPoints)}`;
}

function GameReceipt({ pair, game, label }: { pair: Pair; game: Game; label: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{gameLine(pair, game)}</dd>
      <dd className="faceoff-date">
        {game.season} · Week {game.week}
      </dd>
    </div>
  );
}

function SeriesResult({ history, left, right, children }: Sides & { history: History; children: ReactNode }) {
  const pair = findPair(history, left, right);
  if (!pair)
    return (
      <>
        <p className="faceoff-empty" role="status">
          These two have no recorded meetings in the available Sleeper history.
        </p>
        {children}
      </>
    );
  const latest = pair.games[0];
  const closest = pair.games.reduce((best, game) =>
    Math.abs(game.firstPoints - game.secondPoints) < Math.abs(best.firstPoints - best.secondPoints)
      ? game
      : best
  );
  const wins = (name: string, total: number) => (
    <div className="faceoff-total">
      <span>{name}</span>
      <strong>
        {total}
        <small> {total === 1 ? "win" : "wins"}</small>
      </strong>
    </div>
  );
  const verdict = seriesVerdict(pair);
  const totalMeetings = countLabel(pair.meetings, "recorded head-to-head week");
  const meetings = `${totalMeetings}${pair.ties ? ` · ${countLabel(pair.ties, "tie")}` : ""}`;
  const copy = `${verdict} In ${totalMeetings}, ${pair.firstName} has ${countLabel(pair.firstWins, "win")} and ${pair.secondName} has ${countLabel(pair.secondWins, "win")}${pair.ties ? `, with ${countLabel(pair.ties, "tie")}` : ""}. Each postseason week counts separately. ${latest.season}, Week ${latest.week} — ${gameLine(pair, latest)}.`;
  return (
    <>
      <div className="faceoff-result" aria-live="polite" aria-atomic="true">
        <div className="faceoff-score">
          {left === pair.first ? wins(pair.firstName, pair.firstWins) : wins(pair.secondName, pair.secondWins)}
          <span className="faceoff-dash" aria-hidden="true">–</span>
          {left === pair.first ? wins(pair.secondName, pair.secondWins) : wins(pair.firstName, pair.firstWins)}
        </div>
        <p className="faceoff-meetings">{meetings}</p>
        <dl className="faceoff-receipts faceoff-latest">
          <GameReceipt
            pair={pair}
            game={latest}
            label={latest === closest && pair.meetings > 1 ? "Latest meeting · closest score" : "Latest meeting"}
          />
        </dl>
      </div>
      {children}
      <h3 className="faceoff-verdict">{verdict}</h3>
      {latest !== closest && (
        <dl className="faceoff-receipts">
          <GameReceipt pair={pair} game={closest} label="Closest score" />
        </dl>
      )}
      <div className="almanac-actions">
        <button
          type="button"
          data-action="copy-almanac-receipt"
          data-receipt-chapter="archive-rivalries"
          data-receipt-matchup={`${left}|${right}`}
          data-almanac-receipt={copy}
        >
          Copy verdict
        </button>
        <span role="status" className="almanac-copy-status" />
      </div>
    </>
  );
}

// The router can restore a different receipt while the same chapter is mounted.
export function restoreRivalryComparison(chapter: Element, leagueId: string, matchup: string | null) {
  const faceoff = chapter.querySelector<HTMLElement>("[data-rivalry-league]");
  if (!faceoff || faceoff.dataset.rivalryLeague !== leagueId || !matchup) return false;
  return !faceoff.dispatchEvent(new CustomEvent("restore-rivalry", { cancelable: true, detail: matchup }));
}

function Comparison({
  leagueId,
  history,
  managers,
}: {
  leagueId: string;
  history: History;
  managers: Manager[];
}) {
  const root = useRef<HTMLElement>(null);
  const first = history.pairs[0];
  const [chosen, choose] = useState<Sides>(() =>
    lastMatchup?.leagueId === leagueId ? lastMatchup.sides : { left: first.first, right: first.second }
  );
  const sorted = managers.slice().sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const hasManager = (key: string) => managers.some((manager) => manager.key === key);
  const sides =
    hasManager(chosen.left) && hasManager(chosen.right) ? chosen : { left: first.first, right: first.second };
  useLayoutEffect(() => {
    const host = root.current;
    const restore = (event: Event) => {
      const [left, right, extra] = (event as CustomEvent<string>).detail.split("|");
      if (extra !== undefined || left === right || !hasManager(left) || !hasManager(right)) return;
      const sides = { left, right };
      lastMatchup = { leagueId, sides };
      choose(sides);
      event.preventDefault();
    };
    host?.addEventListener("restore-rivalry", restore);
    return () => host?.removeEventListener("restore-rivalry", restore);
  }, [leagueId, managers]);

  function pick(side: keyof Sides, value: string) {
    const other = side === "left" ? "right" : "left";
    const next = { ...sides, [side]: value, [other]: value === sides[other] ? sides[side] : sides[other] };
    lastMatchup = { leagueId, sides: next };
    choose(next);
    const address = new URL(window.location.href);
    address.hash = "archive-rivalries";
    address.searchParams.set("matchup", `${next.left}|${next.right}`);
    window.history.replaceState(window.history.state, "", address.href);
  }

  const picker = (label: string, side: keyof Sides) => (
    <div className="faceoff-picker">
      <label htmlFor={`almanac-rivalry-${side}`}>{label}</label>
      <select
        id={`almanac-rivalry-${side}`}
        data-rivalry-side={side}
        value={sides[side]}
        onChange={(e) => pick(side, e.target.value)}
      >
        {sorted.map(({ key, name }) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </select>
    </div>
  );
  return (
    <section ref={root} className="faceoff" data-rivalry-league={leagueId}>
      <h2>Head-to-head</h2>
      <SeriesResult history={history} {...sides}>
        <div className="faceoff-pickers">
          {picker("Manager", "left")}
          <span aria-hidden="true">vs.</span>
          {picker("Opponent", "right")}
        </div>
      </SeriesResult>
      <p className="faceoff-scope">
        Includes playoff and consolation matchups. Each week of a two-week round counts separately.
      </p>
    </section>
  );
}

function Highlights({ history }: { history: History }) {
  const top = rivalryHighlights(history);
  const highlight = (label: string, pair: Pair | null, amount: string, qualifier?: string) =>
    pair && (
      <div>
        <dt>{label}</dt>
        <dd>
          <strong>
            {pair.firstName} vs. {pair.secondName}
          </strong>
          <span>{amount}</span>
          {qualifier && <small className="muted">{qualifier}</small>}
        </dd>
      </div>
    );
  const lopsided =
    top.lopsided &&
    (top.lopsided.firstWins >= top.lopsided.secondWins ? top.lopsided.firstName : top.lopsided.secondName);
  return (
    <section className="workspace-panel">
      <h2>Rivalries</h2>
      {!top.mostPlayed && !top.lopsided && !top.playoff && (
        <p className="muted">No pairing has met more than once yet.</p>
      )}
      <dl className="league-history-records">
        {highlight(
          "Most played",
          top.mostPlayed,
          `${top.mostPlayed?.meetings || 0} meetings`,
          top.mostPlayed?.tiedWith
            ? `Tied with ${top.mostPlayed.tiedWith} other ${top.mostPlayed.tiedWith === 1 ? "pairing" : "pairings"}`
            : ""
        )}
        {highlight(
          "Most one-sided",
          top.lopsided,
          `${lopsided || ""} won ${Math.max(top.lopsided?.firstWins || 0, top.lopsided?.secondWins || 0)} of ${top.lopsided?.meetings || 0}`,
          `Minimum 3 recorded meetings${top.lopsided?.tiedWith ? ` · tied with ${top.lopsided.tiedWith} other ${top.lopsided.tiedWith === 1 ? "pairing" : "pairings"}` : ""}`
        )}
        {highlight("Most playoff meetings", top.playoff, `${top.playoff?.playoffGames || 0} playoff games`)}
      </dl>
    </section>
  );
}

export function Rivalries({ archive }: { archive: Archive }) {
  const history: History = useMemo(() => headToHeadHistory(archive), [archive]);
  if (!history.pairs.length)
    return (
      <section className="workspace-panel">
        <h2>Head-to-head history</h2>
        <p className="muted">No completed head-to-head matchups from Sleeper.</p>
      </section>
    );
  const managers = history.managers.filter((manager) =>
    history.pairs.some((pair) => pair.first === manager.key || pair.second === manager.key)
  );
  return (
    <>
      <Comparison leagueId={archive.leagueId} history={history} managers={managers} />
      <section className="workspace-panel">
        <h2>Head-to-head grid</h2>
        <p className="history-scroll-hint muted small">Swipe across to see more columns.</p>
        <ScrollTable
          label="All-time head-to-head records"
          className="league-history-h2h"
          headings={["Manager", ...managers.map((row) => row.name)]}
        >
          {managers.map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.name}</th>
              {managers.map((col) => {
                const pair = findPair(history, row.key, col.key);
                if (!pair)
                  return (
                    <td
                      key={col.key}
                      aria-label={row.key === col.key ? "Same manager" : "No recorded meetings"}
                    >
                      —
                    </td>
                  );
                const [wins, losses] =
                  row.key === pair.first
                    ? [pair.firstWins, pair.secondWins]
                    : [pair.secondWins, pair.firstWins];
                return (
                  <td
                    key={col.key}
                    aria-label={`${row.name} versus ${col.name}: ${wins} wins, ${losses} losses, ${pair.ties} ties`}
                  >
                    {wins}–{losses}
                    {pair.ties ? `–${pair.ties}` : ""}
                  </td>
                );
              })}
            </tr>
          ))}
        </ScrollTable>
      </section>
      <Highlights history={history} />
    </>
  );
}
