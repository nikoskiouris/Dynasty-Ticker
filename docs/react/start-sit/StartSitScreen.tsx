import { useEffect, useMemo, useRef, useState } from "react";
import { fetchValuationBundles } from "../../modules/values.js";
import { filterRankRows } from "../../modules/ranks.js";
import { loadWeeklySlate, weeklyPlayer, WEEKLY_SLATE_TTL_MS } from "../../modules/weekly-slate.js";
import { compareStartSit, loadStartSitHistory, startSitForecast } from "../../modules/start-sit-comparison.js";
import { PlayerFace } from "../PlayerFace";
import styles from "./StartSit.module.css";

interface WeeklyPlayer {
  id: string;
  name: string;
  position: string;
  team: string;
  points: number | null;
  kickoff: string | null;
  locked: boolean;
  status: string | null;
  reason?: string | null;
  opponent?: string | null;
  away?: boolean;
  availability: string;
  projection?: number;
}
interface Slate {
  season: string;
  week: number | null;
  offSeason: boolean;
  fetchedAt: string;
  players: Record<string, WeeklyPlayer>;
  games: Record<string, { kickoff?: string }>;
}
interface PlayerDirectory {
  players: Record<string, { position: string; team: string }>;
  names: Record<string, string>;
  meta: { weekly?: { forwardShare: number } };
  asOf: string;
}
type Strategy = "favored" | "even" | "underdog";
const strategies = [
  { id: "underdog", label: "Underdog", detail: "Chase upside" },
  { id: "even", label: "Toss-up", detail: "Balance risk" },
  { id: "favored", label: "Big favorite", detail: "Steady floor" },
] as const;

// Keep the list and matchup when the manager checks another desk tool.
let savedIds: string[] = [];
let savedSpots = 1;
let savedStrategy: Strategy = "even";
const scoringPositions = new Set(["QB", "RB", "WR", "TE"]);
const pointLabel = (n?: number | null) => n == null ? "—" : n.toFixed(1);
const stamp = (date: string) => new Date(date).toLocaleString(undefined, {
  month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
});

function useWeeklySlate() {
  const [data, setData] = useState<{ slate: Slate; directory: PlayerDirectory } | null>(null);
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    setFailed(false);
    async function load() {
      try {
        const [slate, directory]: [Slate, PlayerDirectory] = await Promise.all([
          loadWeeklySlate({ signal: controller.signal }),
          fetchValuationBundles(),
        ]);
        if (controller.signal.aborted) return;
        setData({ slate, directory });
        const now = Date.now();
        const kickoffs = Object.values(slate.games).map(game => Date.parse(game.kickoff || "")).filter(time => time > now);
        const next = Math.min(now + WEEKLY_SLATE_TTL_MS, ...kickoffs);
        timer = window.setTimeout(() => setRefresh(count => count + 1), next - now);
      } catch {
        if (controller.signal.aborted) return;
        setData(null);
        setFailed(true);
      }
    }
    void load();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [refresh]);
  return { data, refresh, failed, retry: () => setRefresh(count => count + 1) };
}

function PlayerPicker({ players, ids, onSelect }: {
  players: WeeklyPlayer[];
  ids: string[];
  onSelect(id: string): void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const matches = query.trim() ? filterRankRows(players, { query }) : players;
  const options = matches.filter((row: WeeklyPlayer) => !ids.includes(row.id)).slice(0, 7) as WeeklyPlayer[];
  function select(row: WeeklyPlayer) {
    onSelect(row.id);
    setOpen(false);
    setActive(0);
    setQuery("");
  }
  return (
    <div className={styles.picker}>
      <label id="ss-label" htmlFor="ss-player" className={styles.caption}>Add a player</label>
      <div className={styles.inputWrap}>
        <input id="ss-player" type="search" role="combobox" aria-autocomplete="list"
          aria-expanded={open && options.length > 0} aria-controls="ss-options"
          aria-activedescendant={open && options[active] ? `ss-option-${active}` : undefined}
          autoComplete="off" autoCapitalize="none" spellCheck={false}
          placeholder="Name or team" value={query} onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)} onClick={() => setOpen(true)}
          onChange={event => { setQuery(event.currentTarget.value); setOpen(true); setActive(0); }}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setOpen(true);
              const step = event.key === "ArrowDown" ? 1 : -1;
              const next = open && options.length ? (active + step + options.length) % options.length : 0;
              setActive(next);
              document.getElementById(`ss-option-${next}`)?.scrollIntoView({ block: "nearest" });
            } else if (event.key === "Enter" && open && options[active]) {
              event.preventDefault();
              select(options[active]);
            } else if (event.key === "Escape") {
              event.preventDefault();
              setOpen(false);
            }
          }} />
        <ul className={styles.options} id="ss-options" role="listbox" aria-labelledby="ss-label" hidden={!open || !options.length}>
          {open && options.map((option, i) => (
            <li role="option" aria-selected={i === active} id={`ss-option-${i}`} key={option.id}
              onMouseDown={event => event.preventDefault()} onClick={() => select(option)}>
              <span>{option.name}{option.reason && <small>{option.reason}</small>}</span>
              <small>{[option.position, option.team].filter(Boolean).join(" · ")}</small>
            </li>
          ))}
        </ul>
        {open && !options.length && <p className={styles.noMatch} role="status">
          {matches.length ? "Already on your list." : "No matching players."}
        </p>}
      </div>
    </div>
  );
}

type History = Record<string, number[] | null>;
function useHistory(players: WeeklyPlayer[], season: string, week: number) {
  const [history, setHistory] = useState<History>({});
  const pending = useRef(new Map<string, AbortController>());
  useEffect(() => {
    const requests = pending.current;
    return () => {
      requests.forEach(controller => controller.abort());
      requests.clear();
    };
  }, []);
  useEffect(() => {
    const requests = pending.current;
    const eligible = new Set(players.filter(row => !row.reason).map(row => row.id));
    for (const [id, controller] of requests) {
      if (eligible.has(id)) continue;
      controller.abort();
      requests.delete(id);
    }
    for (const id of eligible) {
      if (requests.has(id) || Object.hasOwn(history, id)) continue;
      const controller = new AbortController();
      requests.set(id, controller);
      loadStartSitHistory(id, season, week, { signal: controller.signal }).catch(() => null).then(scores => {
        if (controller.signal.aborted) return;
        requests.delete(id);
        setHistory(prev => ({ ...prev, [id]: scores }));
      });
    }
  }, [players, season, week, history]);
  return { history, retry: () => {
    setHistory(prev => Object.fromEntries(Object.entries(prev).filter(([, scores]) => scores !== null)));
  } };
}

interface Option extends WeeklyPlayer {
  floor?: number | null;
  typical?: number | null;
  ceiling?: number | null;
  score?: number;
  games?: number;
  call?: string;
}

function Comparison({ players, season, week, strategy, spots, remove }: {
  players: WeeklyPlayer[]; season: string; week: number; strategy: Strategy; spots: number; remove(id: string): void;
}) {
  const { history, retry } = useHistory(players, season, week);
  const result = compareStartSit(players, history, strategy, spots);
  const rows: Option[] = [...result.ranked, ...players.filter(player => player.reason)];
  const outcome = result.outcome as "floor" | "typical" | "ceiling";
  return (
    <section className={styles.results} aria-label="Start/Sit recommendation">
      <header className={styles.verdict} role="status">
        <h2>{result.headline}</h2>
        {result.explanation && <p>{result.explanation}</p>}
      </header>
      <div className={styles.cards}>
        {rows.map(row => (
          <article className={styles.card} key={row.id} data-start={row.call === "Start"}>
            <div className={styles.cardHeading}>
              <PlayerFace playerId={row.id} name={row.name} />
              <div>
                <h3>{row.name}</h3>
                <p className={styles.meta}>{[row.position, row.team, row.opponent && `${row.away ? "at" : "vs"} ${row.opponent}`, row.status].filter(Boolean).join(" · ")}</p>
              </div>
              {row.call && <span className={styles.callLabel}>{row.call}</span>}
              <button type="button" className={styles.remove} aria-label={`Remove ${row.name}`} onClick={() => remove(row.id)}>×</button>
            </div>
            {row.reason ? <p className={styles.reason}>{row.reason}</p> : <>
              <dl className={styles.points}>
                <div><dt>DT Week {week}</dt><dd>{pointLabel(row.projection)}</dd></div>
                <div><dt>Recent {result.label}</dt><dd>{pointLabel(row[outcome])}</dd></div>
                <div><dt>Matchup score</dt><dd>{pointLabel(history[row.id] === undefined ? null : row.score)}</dd></div>
              </dl>
              {history[row.id] === null ?
                <p className={styles.sample}>Logs unavailable. DT only. <button type="button" className={styles.change} onClick={retry}>Retry</button></p>
                : history[row.id] && (row[outcome] == null ?
                  <p className={styles.sample}>Fewer than three games. DT projection only.</p> :
                  <p className={styles.sample}>{row.games} games · Floor {pointLabel(row.floor)} · Median {pointLabel(row.typical)} · Ceiling {pointLabel(row.ceiling)}</p>)}
            </>}
          </article>
        ))}
      </div>
    </section>
  );
}

export function StartSitScreen() {
  const { data, failed, retry, refresh } = useWeeklySlate();
  const [ids, setIds] = useState(savedIds);
  const [spots, setSpots] = useState(savedSpots);
  const [strategy, setStrategy] = useState<Strategy>(savedStrategy);
  const players = useMemo(() => {
    if (!data) return [];
    const { slate, directory } = data;
    const byId = new Map(Object.entries(slate.players));
    for (const [key, model] of Object.entries(directory.players)) {
      const id = key.replace(/^player:/, "");
      if (byId.has(id) || !directory.names[key] || !scoringPositions.has(model.position)) continue;
      byId.set(id, weeklyPlayer(slate, id, { full_name: directory.names[key], position: model.position, team: model.team }));
    }
    return [...byId.values()].filter(row => scoringPositions.has(row.position) && row.name)
      .map(row => ({ ...row, ...startSitForecast(row, directory.players[`player:${row.id}`], slate, directory.meta.weekly) }))
      .sort((a, b) => Number(Boolean(a.reason)) - Number(Boolean(b.reason))
        || (b.projection ?? -Infinity) - (a.projection ?? -Infinity) || a.name.localeCompare(b.name));
  }, [data, refresh]);
  const chosen = players.filter(player => ids.includes(player.id));
  const slate = data?.slate;
  function updateSpots(n: number) {
    savedSpots = n;
    setSpots(n);
  }
  function changeList(next: string[]) {
    savedIds = next;
    setIds(next);
    updateSpots(Math.max(1, Math.min(spots, next.length - 1)));
  }
  return (
    <div className={styles.screen}>
      <header className={styles.head}>
        <div className={styles.headline}>
          <h1 id="start-sit-heading" tabIndex={-1}>Start<span>/</span>Sit</h1>
          {slate?.week && <p className={styles.edition}>{slate.season} season <span>·</span> Week {slate.week} <span>·</span> Full PPR</p>}
        </div>
        <p>Compare any number of players eligible for the same spots.</p>
      </header>
      {failed ? <p className={styles.notice} role="status">This week’s projections and schedule couldn’t load. <button type="button" className={styles.change} onClick={retry}>Try again</button></p>
        : !slate || !data ? <p className={styles.notice} role="status">Loading this week’s players and matchups…</p>
        : !slate.week || slate.offSeason ? <p className={styles.notice} role="status">Weekly start/sit calls return during the NFL regular season.</p>
        : <>
          <div className={styles.controls}>
            <PlayerPicker players={players} ids={ids} onSelect={id => changeList([...ids, id])} />
            <label className={styles.spots}>
              <span className={styles.caption}>Open spots</span>
              <select id="ss-spots" value={spots} onChange={event => updateSpots(Number(event.currentTarget.value))}>
                {Array.from({ length: Math.max(1, ids.length - 1) }, (_, i) => <option key={i + 1}>{i + 1}</option>)}
              </select>
            </label>
          </div>
          <fieldset className={styles.matchup}>
            <legend className={styles.caption}>My matchup</legend>
            <div className={styles.strategies}>
              {strategies.map(mode => (
                <label className={styles.strategy} key={mode.id}>
                  <input type="radio" name="start-sit-strategy" value={mode.id} checked={strategy === mode.id}
                    onChange={() => { savedStrategy = mode.id; setStrategy(mode.id); }} />
                  <span><strong>{mode.label}</strong><small>{mode.detail}</small></span>
                </label>
              ))}
            </div>
          </fieldset>
          {chosen.length > 0 && <Comparison key={`${slate.season}-${slate.week}`} players={chosen}
            season={slate.season} week={slate.week} strategy={strategy} spots={spots}
            remove={id => changeList(ids.filter(item => item !== id))} />}
          <details className={styles.method}>
            <summary>How the recommendation works</summary>
            <p>DT Week {slate.week} estimates full-PPR points for this game. Dynasty Ticker blends its scoring pace with Sleeper’s weekly projection ({Math.round((data.directory.meta.weekly?.forwardShare ?? 0.75) * 100)}% weight). The pace uses season projections and completed team games, giving recent games extra weight.</p>
            <p>Your matchup score blends that estimate with a recent floor when heavily favored, median in a toss-up or ceiling as an underdog. These are the 20th, 50th and 80th percentiles of up to eight prior regular-season appearances from Sleeper, including last season if needed.</p>
            <p>Recent results count for up to half. We use the same weight for everyone with at least three games, reduced for smaller samples or changes in expected scoring. With fewer than three games we use DT alone. The score ranks options for your situation. Win probability depends on both lineups.</p>
            <p>DT inputs from {stamp(data.directory.asOf)}.{!data.directory.meta.weekly && " With this older snapshot we estimate pace from the rounded DT forecast only where all remaining games have projections."} Sleeper player statuses and ESPN kickoffs checked {stamp(slate.fetchedAt)}. Check questionable players again before kickoff.</p>
          </details>
        </>}
    </div>
  );
}
