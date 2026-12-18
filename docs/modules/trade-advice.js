import { formatNumber } from "./html.js";
import { pointsPerGame } from "./player-analysis.js";
import { draftVerdictModel } from "./trade-draft.js";
import { formatGenericPickAssetLabel, parsePickAssetId } from "./values.js";
import { verdictLineNamed } from "./verdict-copy.js";

// Vary one unspecified pick at a time. Repeated copies on the same side have
// the same effect. A later year's unsplit round keeps its published price.
function pickSlotAdvice({ draft, priceOf, values, teamNames }) {
  const lines = [];
  const unsplit = new Set();
  const base = { left: draft.left.map(priceOf), right: draft.right.map(priceOf) };
  for (const side of ["left", "right"]) {
    const seen = new Set();
    draft[side].forEach(({ assetId }, index) => {
      if (!assetId.endsWith(":any") || !parsePickAssetId(assetId) || seen.has(assetId)) return;
      seen.add(assetId);
      const name = formatGenericPickAssetLabel(assetId);
      const prefix = assetId.slice(0, assetId.lastIndexOf(":") + 1);
      const slots = ["early", "late"].filter(bucket => Number.isFinite(values[prefix + bucket]) && values[prefix + bucket] > 0);
      if (!slots.length) {
        unsplit.add(name);
        return;
      }
      const receiver = side === "left" ? teamNames.Give : teamNames.Get;
      const outcomes = slots.map(bucket => {
        const adjusted = [...base[side]];
        adjusted[index] = values[prefix + bucket];
        const sides = { ...base, [side]: adjusted };
        const { verdict } = draftVerdictModel(sides.left, sides.right);
        return verdictLineNamed(verdict, teamNames);
      });
      if (outcomes.length === 2 && outcomes[0] === outcomes[1]) {
        lines.push(`${receiver} an early or late ${name} — ${outcomes[0]}.`);
      } else {
        slots.forEach((bucket, i) => lines.push(`${receiver} ${bucket === "early" ? "an early" : "a late"} ${name} — ${outcomes[i]}.`));
      }
    });
  }
  const note = lines.length ? "Each estimate changes one pick at a time." : "";
  if (unsplit.size) lines.push(`The board has no early or late estimates for ${[...unsplit].join(", ")}.`);
  if (!lines.length) return null;
  return { id: "pick-slots", title: "Early and late pick scenarios", lines, note, collapsed: true };
}

// Compare individual projections with replacement at the same position.
// Projected points from separate roster slots cannot simply be added together.
function lineupAdvice({ draft, players, replacements, receivers }) {
  const rows = [];
  const counts = {};
  const notes = [];
  let clipped = false;
  for (const side of ["right", "left"]) {
    const incoming = draft[side].filter(item => item.assetId.startsWith("player:"));
    counts[side] = incoming.length;
    const forecasts = [];
    for (const { assetId, name } of incoming) {
      const player = players?.[assetId];
      const { season, remainingGames, remainingPpr } = player?.projection || {};
      const ppg = pointsPerGame(remainingPpr, remainingGames);
      if (!season || !name || ppg === undefined) continue;
      // Replacement is a position-wide total. Express the gap over this
      // player's schedule even when other clubs have a different bye.
      const baseline = replacements?.[player.position];
      const margin = Number.isFinite(baseline) ? (remainingPpr - baseline) / remainingGames : null;
      forecasts.push({ name, position: player.position, receiver: receivers[side], season, remainingGames, ppg, margin });
    }
    forecasts.sort((a, b) => (b.margin ?? -Infinity) - (a.margin ?? -Infinity) || b.ppg - a.ppg);
    clipped ||= forecasts.length > 2;
    rows.push(...forecasts.slice(0, 2));
  }
  if (rows.length) notes.push("Both columns use the player’s remaining team games. The gap is against replacement at his position.");
  if (clipped) notes.push("Showing each side’s top two by gap.");
  const extra = counts.left - counts.right;
  if (extra) {
    const side = extra > 0 ? "left" : "right";
    const slots = Math.abs(extra);
    notes.push(`${receivers[side]} takes on ${slots} extra roster ${slots === 1 ? "spot" : "spots"}.`);
  }
  if (!rows.length && !notes.length) return null;
  return { id: "lineup", title: rows.length ? "Dynasty Ticker · Rest of season" : "Roster spots", rows, lines: [], note: notes.join(" ") };
}

export function buildTradeAdvice({ verdictLine = "", fair, alreadyClose, evenUp, lighter = "the side receiving less", context } = {}) {
  let title = "Keep the offer as written";
  let reason = verdictLine;
  let action = null;
  if (fair) {
    reason = "The two sides are within 5% on dynasty value.";
  } else if (evenUp) {
    title = `Add ${evenUp.assetId?.startsWith("pick:") ? "a " : ""}${evenUp.name} to ${evenUp.sideLabel}`;
    reason = `Revised offer · ${evenUp.outcome}`;
    if (evenUp.assetId) action = { ...evenUp, label: "Apply change" };
  } else if (!alreadyClose) {
    title = `Add more value to ${lighter}`;
  }
  return [
    { id: "recommendation", title, lines: [reason], action },
    context && lineupAdvice(context),
    context && pickSlotAdvice(context),
  ].filter(Boolean);
}
