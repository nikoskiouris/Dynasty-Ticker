import { ExternalLink } from "../ExternalLink";
import { LeagueSelect } from "./LeagueSelect";
import { countLabel } from "../../modules/html.js";
import { isCloseProjection } from "../../modules/start-sit.js";
import { PlayerFace } from "../PlayerFace";

type League = { league_id: string };
type SlotLabel = (slot: string) => string;
type View = { tab: string; seat: number | null; benchId: string | null };
type Player = {
  id: string;
  name: string;
  position: string;
  team: string;
  opponent?: string;
  away?: boolean;
  kickoff: string;
  reason?: string;
  status?: string;
  locked: boolean;
  points: number;
  workload: string[];
};
type Seat = {
  slot: string;
  current: Player | null;
  suggested: Player | null;
  alternatives: Player[];
  hold: boolean;
};
type Change = Seat & { suggested: Player };
type Lineup = {
  seats: Seat[];
  changes: Change[];
  closeCalls: { seat: Change; bench: Player; gap: number }[];
  review: Seat[];
  unknownBench: Player[];
  bench: Player[];
  projectedGain: number;
  scoring: { label: string; note?: string };
};
interface Props {
  model: Lineup | { message: string };
  view: View;
  slate: { week: number; fetchedAt: string };
  league: League;
  slotLabel: SlotLabel;
}
const face = (player: Player) => <PlayerFace playerId={player.id} name={player.name} />;

const pointFormat = new Intl.NumberFormat(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 2 });
const points = (n: number) => pointFormat.format(n);
const timeOfGame = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});
const checkedTime = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

function playerCard(player: Player | null, role: string, showWorkload = false) {
  if (!player)
    return (
      <div className="ss-player">
        <div className="ss-player-info">
          <small className="ss-player-role">{role}</small>
          <strong>Empty slot</strong>
        </div>
      </div>
    );
  const kickoff = Date.parse(player.kickoff);
  const game = [player.position, player.team, player.opponent ? `${player.away ? "at" : "vs"} ${player.opponent}` : ""]
    .filter(Boolean)
    .join(" · ");
  const condition =
    player.reason ||
    [player.status, Number.isFinite(kickoff) ? timeOfGame.format(kickoff) : ""].filter(Boolean).join(" · ");
  const score =
    Number.isFinite(player.points) && (!player.reason || player.locked) ? (
      <span className="ss-points">
        {points(player.points)}
        <small>proj.</small>
      </span>
    ) : (
      ""
    );
  return (
    <div className="ss-player">
      {face(player)}
      <div className="ss-player-info">
        {role ? <small className="ss-player-role">{role}</small> : ""}
        <strong>{player.name}</strong>
        <small className="ss-player-meta">{game}</small>
        {condition ? <small className="ss-player-meta">{condition}</small> : ""}
        {showWorkload && player.workload.length ? (
          <small className="ss-player-meta">Projected volume · {player.workload.join(", ")}</small>
        ) : (
          ""
        )}
      </div>
      {score}
    </div>
  );
}

function compareButton(seats: Seat[], seat: Seat, label: string, benchId?: string) {
  const index = seats.indexOf(seat);
  const id = `ss-compare-${index}-${label.replaceAll(" ", "-").toLowerCase()}`;
  return (
    <button id={id} className="ss-link" type="button" data-ss-compare={index} data-bench-id={benchId || ""}>
      {label}
    </button>
  );
}

function isMarginalSwap({ current, suggested, alternatives }: Change) {
  return current && alternatives.includes(current) && isCloseProjection(suggested.points - current.points);
}

function lineupAdvice({ changes, seats, review, unknownBench }: Lineup) {
  if (changes.length && changes.every(isMarginalSwap)) {
    if (changes.length === 1) {
      const { suggested, current } = changes[0];
      return {
        tone: "lean",
        title: `Close call · lean ${suggested.name}`,
        detail: `A small projected edge over ${current!.name}.`,
      };
    }
    return {
      tone: "lean",
      title: "Close calls in your lineup",
      detail: "Each suggested swap has a projected edge of two points or less.",
    };
  }
  if (changes.length)
    return {
      tone: "move",
      title: `Consider changing ${countLabel(changes.length, "starting slot")}`,
      detail: "Suggested changes to your submitted lineup.",
    };
  if (seats.every((seat) => seat.current?.locked))
    return {
      tone: "locked",
      title: "Your starters are locked",
      detail: "Every submitted starter’s game has started.",
    };
  if (review.length || unknownBench.length)
    return {
      tone: "review",
      title: "Your lineup needs a closer look",
      detail: "Check the flagged slots and players before setting your lineup.",
    };
  return {
    tone: "keep",
    title: "Keep your starters",
    detail: "Your submitted starters already match the highest projected lineup available.",
  };
}

function summary(model: Lineup, league: League) {
  const { tone, title, detail } = lineupAdvice(model);
  const { changes, projectedGain } = model;
  const linkLabel = tone === "locked" ? "View lineup in Sleeper" : "Make lineup changes in Sleeper";
  const showGain = changes.length && Number.isFinite(projectedGain) && projectedGain !== 0;
  return (
    <div className="ss-summary" data-tone={tone}>
      <div>
        <h3>{title}</h3>
        <p>{detail}</p>
        <ExternalLink
          id="ss-open-sleeper"
          href={`https://sleeper.com/leagues/${encodeURIComponent(league.league_id)}`}
        >
          {linkLabel}
        </ExternalLink>
      </div>
      {showGain ? (
        <div className="ss-gain">
          <strong>
            {projectedGain > 0 ? "+" : ""}
            {points(projectedGain)}
          </strong>
          <small>projected points</small>
        </div>
      ) : (
        ""
      )}
    </div>
  );
}

function renderDecisions(model: Lineup, slotLabel: SlotLabel) {
  const { seats, changes, closeCalls, review, unknownBench } = model;
  const calls = changes.map((seat) => {
    const { current, suggested, slot } = seat;
    const from = seats.find((other) => other.current?.id === suggested.id);
    const to = current && seats.find((other) => other.suggested?.id === current.id);
    const lean = isMarginalSwap(seat);
    const inRole = from ? `Move from ${slotLabel(from.slot)}` : lean ? "Lean" : "Start";
    const outRole = to ? `Move to ${slotLabel(to.slot)}` : current ? (lean ? "Current starter" : "Sit") : "Submitted";
    let why;
    if (!current) why = "Fill the open starting slot.";
    else if (to || from) why = "Make the listed moves together to keep every player in an eligible slot.";
    else if (current.reason) why = `${current.name} · ${current.reason}`;
    else {
      const diff = suggested.points - current.points;
      why =
        diff > 0
          ? `${suggested.name} projects ${points(diff)} points higher.`
          : "This change is part of the highest projected lineup.";
    }
    return (
      <li key={seats.indexOf(seat)} className="ss-call">
        <div className="ss-call-head">
          <span className="ss-slot">{slotLabel(slot)}</span>
          <strong>{from ? "Move starter" : lean ? "Close call" : current ? "Change starter" : "Fill slot"}</strong>
        </div>
        <div className="ss-duel">
          {playerCard(suggested, inRole)}
          {playerCard(current, outRole)}
        </div>
        <p className="ss-note">{why}</p>
        {seat.alternatives.length ? compareButton(seats, seat, "Compare alternatives", current?.id) : ""}
      </li>
    );
  });
  const closest = closeCalls[0];
  const close = closest ? (
    <div className="ss-close">
      <strong>Close call · {slotLabel(closest.seat.slot)}</strong>
      <p>
        {closest.seat.suggested.name} and {closest.bench.name}{" "}
        {closest.gap === 0 ? "are tied on projected points" : `are ${points(closest.gap)} projected points apart`}.
      </p>
      {compareButton(seats, closest.seat, "Compare these players", closest.bench.id)}
    </div>
  ) : (
    ""
  );
  const warnings = review.map((seat) => {
    const player = seat.current;
    const detail = !player ? "Empty slot" : player.reason ? `${player.name} · ${player.reason}` : player.name;
    return (
      <li key={seats.indexOf(seat)}>
        {slotLabel(seat.slot)} · {detail}
        {!seat.suggested ? " · No eligible replacement projected" : ""}
      </li>
    );
  });
  const missing = unknownBench.length
    ? `Weekly data is incomplete for ${countLabel(unknownBench.length, "bench player")}. See Full lineup for their names.`
    : "";
  const injuryWatch = seats
    .filter((seat) => !seat.hold && seat.suggested?.status?.toLowerCase() === "questionable")
    .map((seat) => {
      const player = seat.suggested!;
      const backup = seat.alternatives[0];
      const fallback = backup
        ? ` ${backup.name} is the highest projected alternative${Date.parse(backup.kickoff) < Date.parse(player.kickoff) ? " and plays earlier" : ""}.`
        : "";
      return (
        <li key={player.id}>
          {player.name} is questionable.{fallback}{" "}
          {backup ? compareButton(seats, seat, "Compare backup", backup.id) : ""}
        </li>
      );
    });
  const alert =
    warnings.length || missing || injuryWatch.length ? (
      <div className="ss-alert">
        <strong>Check before kickoff</strong>
        {warnings.length || injuryWatch.length ? (
          <ul>
            {warnings}
            {injuryWatch}
          </ul>
        ) : (
          ""
        )}
        {missing ? <p>{missing}</p> : ""}
      </div>
    ) : (
      ""
    );
  return (
    <>
      {" "}
      {calls.length ? <ol className="ss-calls">{calls}</ol> : ""}
      {alert}
      {close}{" "}
    </>
  );
}

function comparison(model: Lineup, view: View, slotLabel: SlotLabel) {
  const { seats } = model;
  const comparable = seats.filter((seat) => seat.suggested && !seat.hold && seat.alternatives.length);
  if (!comparable.length)
    return (
      <p className="ss-empty">
        There are no unlocked starters with an eligible, projected bench alternative this week.
      </p>
    );
  const seat = comparable.includes(seats[view.seat ?? -1])
    ? seats[view.seat ?? -1]
    : model.closeCalls[0]?.seat || comparable[0];
  const bench = seat.alternatives.find((player) => player.id === view.benchId) || seat.alternatives[0];
  const pick = seat.suggested!;
  const gap = Math.round((pick.points - bench.points) * 100) / 100;
  const slotOptions = comparable.map((other) => (
    <option key={seats.indexOf(other)} value={seats.indexOf(other)}>
      {slotLabel(other.slot)} · {other.suggested!.name}
    </option>
  ));
  const benchOptions = seat.alternatives.map((player) => (
    <option key={player.id} value={player.id}>
      {player.name} · {points(player.points)} pts
    </option>
  ));
  const verdict =
    gap === 0
      ? "Tied on projected points."
      : `${pick.name} projects ${points(gap)} points higher at ${slotLabel(seat.slot)}.`;
  return (
    <>
      {" "}
      <div className="ss-selectors">
        <label className="ss-field">
          Starting slot
          <LeagueSelect id="ss-seat" data-ss-seat="" selectedValue={seats.indexOf(seat)}>
            {slotOptions}
          </LeagueSelect>
        </label>
        <label className="ss-field">
          Compare against
          <LeagueSelect id="ss-alternative" data-ss-bench="" selectedValue={bench.id}>
            {benchOptions}
          </LeagueSelect>
        </label>
      </div>
      <div className="ss-comparison">
        <div className="ss-duel">
          {playerCard(pick, "Suggested starter", true)}
          {playerCard(bench, "Alternative", true)}
        </div>
        <p className="ss-note" role="status">
          {verdict}
          {gap > 0 && isCloseProjection(gap) ? " This is a close call." : ""}
        </p>
      </div>{" "}
    </>
  );
}

function lineup(model: Lineup, slotLabel: SlotLabel) {
  const rows = model.seats.map((seat) => {
    const player = seat.suggested;
    const state = player?.locked
      ? "Locked"
      : seat.hold || !seat.suggested
        ? "Review"
        : player?.id === seat.current?.id
          ? "Keep"
          : "Suggested";
    return (
      <li key={model.seats.indexOf(seat)}>
        <span className="ss-slot">{slotLabel(seat.slot)}</span>
        {playerCard(player, "")}
        <small className="ss-tag">{state}</small>
      </li>
    );
  });
  const bench = model.bench.map((player) => <li key={player.id}>{playerCard(player, "")}</li>);
  return (
    <>
      {" "}
      <h4>Suggested starters</h4>
      <ul className="ss-lineup">{rows}</ul>
      {bench.length ? (
        <details className="ss-bench">
          <summary id="ss-bench-toggle">Bench and unavailable players ({model.bench.length})</summary>
          <ul>{bench}</ul>
        </details>
      ) : (
        ""
      )}{" "}
    </>
  );
}

export function StartSit({ model, view, slate, league, slotLabel }: Props) {
  if ("message" in model)
    return (
      <p className="ss-empty" role="status">
        {model.message}
      </p>
    );
  const stamp = Date.parse(slate.fetchedAt);
  const checked = Number.isFinite(stamp) ? <span>Checked {checkedTime.format(stamp)}</span> : "";
  const tabs = [
    ["decisions", "Decisions"],
    ["compare", "Compare players"],
    ["lineup", "Full lineup"],
  ];
  const content =
    view.tab === "compare"
      ? comparison(model, view, slotLabel)
      : view.tab === "lineup"
        ? lineup(model, slotLabel)
        : renderDecisions(model, slotLabel);
  const nav = tabs.map(([key, label]) => (
    <button
      key={key}
      type="button"
      id={`ss-tab-${key}`}
      data-ss-tab={key}
      aria-controls="ss-view"
      aria-pressed={key === view.tab}
    >
      {label}
    </button>
  ));
  return (
    <div className="ss-board">
      <div className="ss-context">
        <strong>Week {slate.week}</strong>
        <span>{model.scoring.label}</span>
        {checked}
      </div>
      {summary(model, league)}
      <div className="ss-nav" role="group" aria-label="Weekly lineup views">
        {nav}
      </div>
      <div className="ss-body" id="ss-view">
        {content}
      </div>
      <p className="ss-footer">Sleeper projections · ESPN game schedule. {model.scoring.note || ""}</p>
    </div>
  );
}
