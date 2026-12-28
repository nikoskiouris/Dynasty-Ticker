import { useEffect, useMemo, useRef, useState } from "react";
import { fetchValuationBundles } from "../../modules/values.js";
import { filterRankRows } from "../../modules/ranks.js";
import { loadWeeklySlate, weeklyPlayer, WEEKLY_SLATE_TTL_MS } from "../../modules/weekly-slate.js";
import { compareStartSit, loadStartSitHistory, startSitForecast } from "../../modules/start-sit-comparison.js";
import { PlayerFace } from "../PlayerFace";
import { ScoringRates } from "../ScoringRates";
import type { Projection, WeeklyInputs } from "../rankings/types";
import { safeStorage } from "../../modules/safe-storage.js";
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
  pace?: number;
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
  players: Record<string, { position: string; team: string; projection?: Projection }>;
  names: Record<string, string>;
  meta: { weekly?: WeeklyInputs };
  asOf: string;
}
type Strategy = "favored" | "even" | "underdog";
const strategies = [
  { id: "underdog", label: "Underdog", detail: "Chase upside" },
  { id: "even", label: "Toss-up", detail: "Balance risk" },
  { id: "favored", label: "Big favorite", detail: "Steady floor" },
] as const;

// Real Trades and Analysis open separate documents. Persist only the choices
// in this tab, never a recommendation, status or kickoff.
type Choices = { ids: string[]; spots: number; strategy: Strategy };
const storageKey = "dt:start-sit";
function readChoices(fallback: Choices): Choices {
  try {
    const saved = JSON.parse(safeStorage("sessionStorage")?.getItem(storageKey) || "null");
    if (Array.isArray(saved?.ids) && saved.ids.every((id: unknown) => typeof id === "string" && /^\d+$/.test(id))
      && Number.isInteger(saved.spots) && saved.spots >= 1 && saved.spots <= Math.max(1, saved.ids.length - 1)
      && strategies.some(mode => mode.id === saved.strategy)) return saved;
  } catch { /* Storage may be blocked. */ }
  return fallback;
}
let choices: Choices = { ids: [], spots: 1, strategy: "even" };
// Back can restore a profile from before this tab's latest lineup edits.
const currentChoices = () => readChoices(choices);
function saveChoices(next: Choices) {
  choices = next;
  try { safeStorage("sessionStorage")?.setItem(storageKey, JSON.stringify(next)); }
  catch { /* In-memory choices still work between desk tools. */ }
}
export function addStartSitPlayers(ids: string[]) {
  const current = currentChoices();
  saveChoices({ ...current, ids: [...new Set([...current.ids, ...ids])] });
}
const scoringPositions = new Set(["QB", "RB", "WR", "TE"]);
const pointLabel = (n?: number | null) => n == null ? "—" : n.toFixed(1);
const stamp = (date: string) => new Date(date).toLocaleString(undefined, {
  year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
});
const kickoffTime = new Intl.DateTimeFormat(undefined, {
  weekday: "short", hour: "numeric", minute: "2-digit", timeZoneName: "short",
});

function useWeeklySlate() {
  const [data, setData] = useState<{ slate: Slate | null; directory: PlayerDirectory } | null>(null);
  const [failed, setFailed] = useState(false);
  const [checking, setChecking] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    // A frozen page can return after kickoff. Discard its calls before rechecking.
    function restore(event: PageTransitionEvent) {
      if (!event.persisted) return;
      setData(null);
      setRefresh(count => count + 1);
    }
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    setFailed(false);
    setChecking(true);
    async function load() {
      try {
        const [slate, directory]: [Slate | null, PlayerDirectory] = await Promise.all([
          loadWeeklySlate({ signal: controller.signal }).catch(() => null),
          fetchValuationBundles(),
        ]);
        if (controller.signal.aborted) return;
        setData({ slate, directory });
        if (!slate) return;
        const now = Date.now();
        const kickoffs = Object.values(slate.games).map(game => Date.parse(game.kickoff || "")).filter(time => time > now);
        const next = Math.min(now + WEEKLY_SLATE_TTL_MS, ...kickoffs);
        timer = window.setTimeout(() => setRefresh(count => count + 1), next - now);
      } catch {
        if (controller.signal.aborted) return;
        setData(null);
        setFailed(true);
      } finally {
        if (!controller.signal.aborted) setChecking(false);
      }
    }
    void load();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [refresh]);
  return { data, refresh, failed, checking, retry: () => setRefresh(count => count + 1) };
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
              <span>{option.name}<small>{[option.position, option.team, option.opponent &&
                `${option.away ? "at" : "vs"} ${option.opponent}`, option.status].filter(Boolean).join(" · ")}</small></span>
              {option.reason ? <small>{option.reason}</small> : option.projection != null &&
                <strong>{pointLabel(option.projection)} <small>DT</small></strong>}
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

function PlayerHeading({ row, remove }: { row: Option; remove(id: string): void }) {
  return (
    <div className={styles.cardHeading}>
      <PlayerFace playerId={row.id} name={row.name} />
      <div>
        <h3>{row.name}</h3>
        <p className={styles.meta}>{[row.position, row.team, row.opponent && `${row.away ? "at" : "vs"} ${row.opponent}`, row.status,
          row.kickoff && !row.locked && Date.parse(row.kickoff) > Date.now() && kickoffTime.format(new Date(row.kickoff))].filter(Boolean).join(" · ")}</p>
      </div>
      {row.call && <span className={styles.callLabel}>{row.call}</span>}
      <button type="button" className={styles.remove} aria-label={`Remove ${row.name}`} onClick={() => remove(row.id)}>×</button>
    </div>
  );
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
            <PlayerHeading row={row} remove={remove} />
            {row.reason ? <p className={styles.reason}>{row.reason}</p> : <>
              <dl className={styles.points}>
                <div><dt>DT Week {week}</dt><dd>{pointLabel(row.projection)}</dd></div>
                <div><dt>Recent {result.label}</dt><dd>{pointLabel(row[outcome])}</dd></div>
                <div><dt>Matchup score</dt><dd>{pointLabel(history[row.id] === undefined ? null : row.score)}</dd></div>
              </dl>
              <p className={styles.sample}>Sleeper {pointLabel(row.points)} · DT pace {pointLabel(row.pace)} per game</p>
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

// A dated board can still show scoring when the live feeds fail. Keep it
// separate from Comparison so it never generates a call or requests game logs.
function ReferenceCards({ players, directory, remove }: {
  players: WeeklyPlayer[]; directory: PlayerDirectory; remove(id: string): void;
}) {
  return (
    <section className={styles.cards} aria-label="Dated scoring comparisons">
      {players.map(row => {
        const projection = directory.players[`player:${row.id}`]?.projection;
        return (
          <article key={row.id} className={styles.card}>
            <PlayerHeading row={row} remove={remove} />
            {projection && <ScoringRates projection={projection} team={row.team} id={row.id} weekly={directory.meta.weekly} />}
          </article>
        );
      })}
    </section>
  );
}

export function StartSitScreen() {
  const { data, failed, retry, refresh, checking } = useWeeklySlate();
  const [{ ids, spots, strategy }, setChoices] = useState(currentChoices);
  useEffect(() => {
    function restore(event: PageTransitionEvent) {
      if (!event.persisted) return;
      setChoices(currentChoices());
    }
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);
  function update(next: Partial<Choices>) {
    saveChoices({ ids, spots, strategy, ...next });
    setChoices(choices);
  }
  function changeList(next: string[]) {
    update({ ids: next, spots: Math.max(1, Math.min(spots, next.length - 1)) });
  }
  const remove = (id: string) => changeList(ids.filter(item => item !== id));
  const players = useMemo(() => {
    if (!data) return [];
    const { slate, directory } = data;
    const byId = new Map<string, WeeklyPlayer>(Object.entries(slate?.players ?? {}));
    for (const [key, model] of Object.entries(directory.players)) {
      const id = key.replace(/^player:/, "");
      if (byId.has(id) || !directory.names[key] || !scoringPositions.has(model.position)) continue;
      const row = weeklyPlayer(slate, id, { full_name: directory.names[key], position: model.position, team: model.team });
      byId.set(id, slate ? row : { ...row, reason: null });
    }
    const all = [...byId.values()].filter(row => scoringPositions.has(row.position) && row.name);
    if (!slate) return all.sort((a, b) => a.name.localeCompare(b.name));
    return all
      .map(row => ({ ...row, ...startSitForecast(row, directory.players[`player:${row.id}`], slate, directory.meta.weekly) }))
      .sort((a, b) => Number(Boolean(a.reason)) - Number(Boolean(b.reason))
        || (b.projection ?? -Infinity) - (a.projection ?? -Infinity) || a.name.localeCompare(b.name));
  }, [data, refresh]);
  const chosen = ids.flatMap(id => players.find(row => row.id === id) ?? []);
  const slate = data?.slate;
  const weekly = data?.directory.meta.weekly;
  const dated = data && Number.isFinite(Date.parse(data.directory.asOf)) && players.length > 0;
  const retryButton = <button type="button" className={styles.change} disabled={checking} onClick={retry}>
    {checking ? "Checking…" : "Try again"}
  </button>;
  const picker = <PlayerPicker players={players} ids={ids} onSelect={id => changeList([...ids, id])} />;
  return (
    <div className={styles.screen}>
      <header className={styles.head}>
        <div className={styles.headline}>
          <h1 id="start-sit-heading" tabIndex={-1}>Start<span>/</span>Sit</h1>
          {slate?.week && <p className={styles.edition}>{slate.season} <span>·</span> Week {slate.week} <span>·</span> Full PPR</p>}
          {ids.length > 0 && <button type="button" className={styles.change} onClick={() => changeList([])}>Clear list</button>}
        </div>
        {slate?.week && <p>Compare players for the same lineup spot.</p>}
      </header>
      {failed || (data && !slate && !dated) ?
        <p className={styles.notice} role="status">Couldn’t load player data. {retryButton}</p>
        : !data ? <p className={styles.notice} role="status">Checking projections and kickoffs…</p>
        : !slate ? <>
          <div className={styles.warning} role="status">
            <strong>Live matchups unavailable</strong> {retryButton}
            <p>We can’t verify player status or kickoff. No lineup calls.</p>
            <p>Saved {stamp(data.directory.asOf)} · Sleeper &amp; DT</p>
          </div>
          {picker}
          {chosen.length > 0 && <ReferenceCards players={chosen} directory={data.directory} remove={remove} />}
        </>
        : !slate.week || slate.offSeason ? <p className={styles.notice} role="status">Weekly calls return during the NFL regular season.</p>
        : <>
          {weekly && (String(weekly.season) !== slate.season || weekly.week !== slate.week) &&
            <p className={styles.warning} role="status">The DT board is for {weekly.season} Week {weekly.week}. Reload when this week’s board is available.</p>}
          <div className={styles.controls}>
            {picker}
            <label className={styles.spots}>
              <span className={styles.caption}>Open spots</span>
              <select id="ss-spots" value={spots} onChange={event => update({ spots: Number(event.currentTarget.value) })}>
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
                    onChange={() => update({ strategy: mode.id })} />
                  <span><strong>{mode.label}</strong><small>{mode.detail}</small></span>
                </label>
              ))}
            </div>
          </fieldset>
          {chosen.length > 0 && <Comparison key={`${slate.season}-${slate.week}`} players={chosen}
            season={slate.season} week={slate.week} strategy={strategy} spots={spots} remove={remove} />}
          <p className={styles.sample}>Sleeper projections and status · ESPN kickoffs · Checked {stamp(slate.fetchedAt)}</p>
          <details className={styles.method}>
            <summary>How the recommendation works</summary>
            <p>DT Week {slate.week} blends Sleeper’s weekly PPR projection ({Math.round((weekly?.forwardShare ?? 0.75) * 100)}%) with our scoring pace. Pace weights recent team games more heavily.</p>
            <p>Matchup score ranks your options. It blends DT points with a recent floor if favored, median in a toss-up or ceiling as an underdog. These are the 20th, 50th and 80th percentiles of up to eight prior regular-season appearances from Sleeper, including last season if needed.</p>
            <p>Recent results count for up to half. We use the same weight for everyone with at least three games, reduced for smaller samples or changes in expected scoring. With fewer games we use DT alone.</p>
            <p>DT inputs from {stamp(data.directory.asOf)}.{!weekly && " This older snapshot only supports pace estimates where all remaining games have projections."} Check questionable players again before kickoff.</p>
          </details>
        </>}
      {(slate || dated) && !slate?.offSeason && chosen.length < ids.length &&
        <p className={styles.notice} role="status">Some saved players are unavailable. <button type="button" className={styles.change}
          onClick={() => changeList(chosen.map(row => row.id))}>Remove missing players</button></p>}
    </div>
  );
}
