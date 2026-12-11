import { useEffect, useMemo, useRef, useState } from "react";
import { fetchValuationBundles } from "../../modules/values.js";
import { filterRankRows } from "../../modules/ranks.js";
import { loadWeeklySlate, weeklyPlayer, weeklyUnavailable, WEEKLY_SLATE_TTL_MS } from "../../modules/weekly-slate.js";
import { compareStartSit, loadStartSitHistory, startSitProfile } from "../../modules/start-sit-comparison.js";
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
  reason: string | null;
  opponent?: string | null;
  away?: boolean;
  availability: string;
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
}
type Strategy = "favored" | "even" | "underdog";
const strategies = [
  { id: "favored", label: "I’m favored", detail: "Protect my floor" },
  { id: "even", label: "Toss-up", detail: "Balance risk and upside" },
  { id: "underdog", label: "I’m the underdog", detail: "Chase a big week" },
] as const;

// Keep the two names and the matchup when the manager checks another desk tool.
let savedIds = ["", ""];
let savedStrategy: Strategy = "even";
const scoringPositions = new Set(["QB", "RB", "WR", "TE"]);
const pointLabel = (n: number | null) => n == null ? "—" : n.toFixed(1);

function useWeeklySlate() {
  const [slate, setSlate] = useState<Slate | null>(null);
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    setFailed(false);
    async function load() {
      try {
        const current: Slate = await loadWeeklySlate({ signal: controller.signal });
        if (controller.signal.aborted) return;
        setSlate(current);
        const now = Date.now();
        const kickoffs = Object.values(current.games).map(game => Date.parse(game.kickoff || "")).filter(time => time > now);
        const next = Math.min(now + WEEKLY_SLATE_TTL_MS, ...kickoffs);
        timer = window.setTimeout(() => setRefresh(count => count + 1), next - now);
      } catch {
        if (controller.signal.aborted) return;
        setSlate(null);
        setFailed(true);
      }
    }
    void load();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [refresh]);
  return { slate, failed, retry: () => setRefresh(count => count + 1) };
}

function PlayerPicker({ index, players, player, otherId, onSelect }: {
  index: number;
  players: WeeklyPlayer[];
  player?: WeeklyPlayer;
  otherId: string;
  onSelect(id: string): void;
}) {
  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const change = useRef<HTMLButtonElement>(null);
  const prefix = `ss-player-${index + 1}`;
  const options = (query.trim() ? filterRankRows(players, { query }) : players)
    .filter((row: WeeklyPlayer) => row.id !== otherId).slice(0, 7) as WeeklyPlayer[];
  const show = open && (!player || editing);
  function select(row: WeeklyPlayer) {
    onSelect(row.id);
    setEditing(false);
    setOpen(false);
    setQuery("");
    requestAnimationFrame(() => change.current?.focus({ preventScroll: true }));
  }
  return (
    <div className={styles.picker} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) {
        setOpen(false);
        setEditing(false);
        setQuery("");
      }
    }}>
      <label id={`${prefix}-label`} htmlFor={prefix} className={styles.caption}>Player {index + 1}</label>
      {player && !editing ? (
        <div className={styles.selection}>
          <PlayerFace playerId={player.id} name={player.name} size="md" />
          <div><strong>{player.name}</strong><small>{[player.position, player.team, weeklyUnavailable(player) || player.status].filter(Boolean).join(" · ")}</small></div>
          <button ref={change} type="button" className={styles.change} aria-label={`Change ${player.name}`}
            onClick={() => { setEditing(true); requestAnimationFrame(() => input.current?.focus()); }}>Change</button>
        </div>
      ) : (
        <div className={styles.inputWrap}>
          <input ref={input} id={prefix} type="search" role="combobox" aria-autocomplete="list"
            aria-expanded={show} aria-controls={`${prefix}-list`}
            aria-activedescendant={show && options[active] ? `${prefix}-option-${active}` : undefined}
            autoComplete="off" autoCapitalize="none" spellCheck={false}
            placeholder="Search player or team" value={query} onFocus={() => { setOpen(true); setActive(0); }}
            onChange={event => { setQuery(event.currentTarget.value); setOpen(true); setActive(0); }}
            onKeyDown={event => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                setOpen(true);
                const step = event.key === "ArrowDown" ? 1 : -1;
                const next = options.length ? (active + step + options.length) % options.length : 0;
                setActive(next);
                document.getElementById(`${prefix}-option-${next}`)?.scrollIntoView({ block: "nearest" });
              } else if (event.key === "Enter" && show && options[active]) {
                event.preventDefault();
                select(options[active]);
              } else if (event.key === "Escape") {
                event.preventDefault();
                setOpen(false);
                setEditing(false);
                if (player) requestAnimationFrame(() => change.current?.focus());
              }
            }} />
          <ul className={styles.options} id={`${prefix}-list`} role="listbox" aria-labelledby={`${prefix}-label`} hidden={!show || !options.length}>
            {show && options.map((option, i) => (
              <li role="option" aria-selected={i === active} id={`${prefix}-option-${i}`} key={option.id}
                onMouseDown={event => event.preventDefault()} onClick={() => select(option)}>
                <span>{option.name}</span><small>{[option.position, option.team].filter(Boolean).join(" · ")}</small>
              </li>
            ))}
          </ul>
          {show && !options.length && <p className={styles.noMatch} role="status">No matching players.</p>}
        </div>
      )}
    </div>
  );
}

function Comparison({ first, second, season, week, strategy }: {
  first: WeeklyPlayer; second: WeeklyPlayer; season: string; week: number; strategy: Strategy;
}) {
  const [history, setHistory] = useState<number[][] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const firstAvailable = !weeklyUnavailable(first);
  const secondAvailable = !weeklyUnavailable(second);
  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    setHistory(null);
    Promise.all([
      firstAvailable ? loadStartSitHistory(first.id, season, week, { signal: controller.signal }) : [],
      secondAvailable ? loadStartSitHistory(second.id, season, week, { signal: controller.signal }) : [],
    ]).then(data => {
      if (!controller.signal.aborted) setHistory(data);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [first.id, second.id, firstAvailable, secondAvailable, season, week, attempt]);
  if (failed) return <p className={styles.notice} role="status">Recent game logs couldn’t load. <button type="button" className={styles.change} onClick={() => setAttempt(n => n + 1)}>Try again</button></p>;
  if (!history) return <p className={styles.notice} role="status">Checking recent game logs…</p>;
  const rows = [first, second];
  const profiles = rows.map((row, i) => startSitProfile(row, history[i]));
  const call = compareStartSit(profiles[0], profiles[1], strategy);
  const starter = profiles.find(profile => profile.id === call.startId);
  return (
    <section className={styles.results} aria-label="Start/Sit recommendation">
      <header className={styles.verdict} role="status">
        <h2>{starter ? `Start ${starter.name}` : "No clear start"}</h2>
        <p>{call.explanation}</p>
      </header>
      <div className={styles.cards}>
        {profiles.map((profile, i) => (
          <article className={styles.card} key={profile.id} data-start={starter?.id === profile.id}>
            <div className={styles.cardHeading}>
              {starter && <span className={styles.callLabel}>{profile.id === starter.id ? "Start" : "Sit"}</span>}
              <h3>{profile.name}</h3>
            </div>
            <p className={styles.meta}>{[rows[i].position, rows[i].team, rows[i].opponent && `${rows[i].away ? "at" : "vs"} ${rows[i].opponent}`, rows[i].status].filter(Boolean).join(" · ")}</p>
            {profile.reason && <p className={styles.reason}>{profile.reason}</p>}
            <p className={styles.rangeTitle}>Recent PPR outcomes</p>
            <dl className={styles.points}>
              {([["Floor", profile.floor], ["Typical", profile.typical], ["Ceiling", profile.ceiling]] as const).map(([label, value]) => (
                <div key={label}><dt>{label}</dt><dd>{pointLabel(value)}</dd></div>
              ))}
            </dl>
            <div className={styles.cardFoot}>
              <p className={styles.baseline}>Sleeper projection <strong>{pointLabel(profile.projection)}</strong></p>
              {(i === 0 ? firstAvailable : secondAvailable) && <p className={styles.sample}>{profile.games} recent {profile.games === 1 ? "game" : "games"} in sample</p>}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function StartSitScreen() {
  const [directory, setDirectory] = useState<PlayerDirectory | null>(null);
  useEffect(() => {
    let active = true;
    // Include ranked players who are on bye or missing a weekly projection.
    // The weekly slate remains searchable if the rankings feed is unavailable.
    fetchValuationBundles().then(bundle => {
      if (active) setDirectory(bundle);
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  const { slate, failed, retry } = useWeeklySlate();
  const [ids, setIds] = useState(savedIds);
  const [strategy, setStrategy] = useState<Strategy>(savedStrategy);
  const players = useMemo(() => {
    if (!slate) return [];
    const byId = new Map(Object.entries(slate.players));
    for (const [key, model] of Object.entries(directory?.players || {})) {
      const id = key.replace(/^player:/, "");
      if (byId.has(id) || !directory?.names[key] || !scoringPositions.has(model.position)) continue;
      byId.set(id, weeklyPlayer(slate, id, { full_name: directory.names[key], position: model.position, team: model.team }));
    }
    return [...byId.values()].filter(row => scoringPositions.has(row.position) && row.name)
      .sort((a, b) => Number(Boolean(weeklyUnavailable(a))) - Number(Boolean(weeklyUnavailable(b)))
        || (b.points ?? -Infinity) - (a.points ?? -Infinity) || a.name.localeCompare(b.name));
  }, [slate, directory]);
  const chosen = ids.map(id => players.find(row => row.id === id));
  return (
    <div className={styles.screen}>
      <header className={styles.head}>
        <div className={styles.headline}>
          <h1 id="start-sit-heading" tabIndex={-1}>Start<span>/</span>Sit</h1>
          {slate?.week && <p className={styles.edition}>{slate.season} season <span>·</span> Week {slate.week} <span>·</span> Full PPR</p>}
        </div>
        <p>Compare two QBs, RBs, WRs, or TEs for one starting spot. Do you need a steady score or a big week?</p>
      </header>
      {failed ? <p className={styles.notice} role="status">This week’s projections and schedule couldn’t load. <button type="button" className={styles.change} onClick={retry}>Try again</button></p>
        : !slate ? <p className={styles.notice} role="status">Loading this week’s players and matchups…</p>
        : !slate.week || slate.offSeason ? <p className={styles.notice} role="status">Weekly start/sit calls return during the NFL regular season.</p>
        : <>
          <div className={styles.pair}>
            {ids.map((_, i) => <PlayerPicker key={i} index={i} players={players} player={chosen[i]} otherId={ids[1-i]}
              onSelect={id => {
                savedIds = ids.map((value, index) => index === i ? id : value);
                setIds(savedIds);
              }} />)}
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
          {chosen[0] && chosen[1] && <Comparison key={`${slate.season}-${slate.week}-${ids.join("-")}`}
            first={chosen[0]} second={chosen[1]} season={slate.season} week={slate.week} strategy={strategy} />}
          <details className={styles.method}>
            <summary>How the recommendation works</summary>
            <p>Floor, typical, and ceiling are the 20th, 50th, and 80th percentiles of a player’s recent full-PPR scores. We use up to eight regular-season appearances, including last season if needed. A range needs at least three games.</p>
            <p>We blend Sleeper’s weekly projection with the recent floor when you’re favored, the median in a toss-up, or the ceiling when you’re the underdog. Recent scores carry up to half the weight. Smaller samples and larger differences between recent scoring and this week’s projection give the projection more weight.</p>
            <p>Availability uses Sleeper player statuses and the ESPN schedule. Checked {new Date(slate.fetchedAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}.</p>
          </details>
        </>}
    </div>
  );
}
