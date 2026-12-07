import type { ComparisonPlayer } from "../react/rankings/types";
import { formatNumber } from "./html.js";
import { roundPrice } from "./price-units.js";
import { draftVerdictModel, evenUpTradePick } from "./trade-draft.js";
import { indexPlayers, priceNeighbors, resolvePlayer, TRADE_TALK_MAX } from "./trade-talk.js";
import { upcomingDraftSeason } from "./values.js";
import { TIER_BANDS, TIER_LABELS, tierForMore } from "./verdict-copy.js";

export interface SmartAnswer {
  title: string;
  summary?: string;
  details?: string[];
  players?: ComparisonPlayer[];
}

type Question = { kind: "returns" | "compare" | "gap"; names: string[] };

function readQuestion(input: string): Question | undefined {
  const text = input.toLowerCase().replace(/[’‘]/g, "'").trim()
    .replace(/^(?:i (?:want|would like) to (?:see|know)|(?:can|could) you (?:show|tell) me)\s+/, "")
    .replace(/[?!.]+$/, "").replace(/\s+/g, " ").trim();

  const swapTargets = text.match(/^(?:what|who) (?:(?:can|could|should|would) i|i (?:can|could|should|would)) (?:get|ask for|expect)(?: (?:back|in return))? (?:for|if i trade) (.+)$/)
    || text.match(/^(?:what|who) (?:can|could|should) i trade (.+) for$/)
    || text.match(/^(?:what(?:'s| is) (.+?) worth|trade (?:targets|returns) for (.+))$/);
  if (swapTargets) return { kind: "returns", names: [swapTargets[1] || swapTargets[2]] };

  const comparison = text.match(/^(?:why (?:is|are|does)|why (?:do you|does the board) rank) (.+?) (?:rank(?:ed|s)? |valued |worth )?(?:higher than|lower than|ahead of|above|below|behind|over|more than|less than) (.+)$/)
    || text.match(/^compare (.+?) (?:to|with|and) (.+)$/)
    || text.match(/^(.+?) (?:vs\.?|versus) (.+)$/);
  if (comparison) return { kind: "compare", names: comparison.slice(1) };

  // For a gap, always return the outgoing player first, independent of word order.
  const offer = text.replace(/[,?.!]?\s+(?:how much more|what (?:else|more)|how much (?:should|do) i add)\b.*$/, "").trim();
  const receiveFirst = offer.match(/^(?:i (?:want|need)(?: to (?:get|acquire))?|(?:i would like to |i'd like to )?(?:get|acquire)) (.+?)[, ]+(?:(?:and|but|by) )?(?:i )?(?:(?:want to|can|could|would|will|would like to) )?(?:give(?: up)?|offer|send|trade(?: away)?|giving(?: up)?|sending|offering) (.+)$/)
    || offer.match(/^(?:i want(?: to get)?|(?:can i )?get|buy) (.+?) for (.+)$/)
    || offer.match(/^(?:how much(?: more)?|what(?: else)?) (?:do i need to|should i|would i need to) (?:give|offer|send|add)(?: up)? (?:for|to get) (.+?) if i (?:offer|give(?: up)?|send|trade) (.+)$/);
  if (receiveFirst) return { kind: "gap", names: [receiveFirst[2], receiveFirst[1]] };

  const giveFirst = offer.match(/^(?:(?:what(?: else)?|how much(?: more)?) (?:do i need to|do i|should i|can i) add to|(?:i (?:want to |can )?)?(?:trade|send|offer|give(?: up)?)) (.+?) (?:for|to (?:get|acquire)|(?:and|but) (?:i )?want) (.+)$/)
    || (!/\b(?:what|which|who|why|how|should|can|would|do|does|is|are|want|need)\b/.test(offer)
      && offer.match(/^([\p{L} .’'-]+?) for ([\p{L} .’'-]+)$/u));
  if (giveFirst) return { kind: "gap", names: giveFirst.slice(1) };
}

function returnsFor(player: ComparisonPlayer, board: ComparisonPlayer[]): SmartAnswer {
  const others = board.filter(row => row.kind === "player" && row.assetId !== player.assetId);
  const neighbors: ComparisonPlayer[] = priceNeighbors(others, player.value, { limit: 3 });
  return {
    title: `What you could get for ${player.name}`,
    summary: `${player.name} is valued at ${formatNumber(player.value)}/100. ${neighbors.length ? "These are the closest single-player returns on the board. Availability depends on the other manager." : "There’s no similarly priced single player on this board."}`,
    details: neighbors.map(row => {
      const delta = roundPrice(row.value - player.value);
      const difference = delta === 0 ? "same value" : `${formatNumber(Math.abs(delta))} points ${delta < 0 ? "below" : "above"}`;
      return `${row.name} (${row.boardRank}) · ${formatNumber(row.value)}/100, ${difference}`;
    }),
    players: [player, ...neighbors],
  };
}

function comparePlayers(first: ComparisonPlayer, second: ComparisonPlayer): SmartAnswer {
  const [high, low] = first.value >= second.value ? [first, second] : [second, first];
  const gap = roundPrice(high.value - low.value);
  const details: string[] = [];
  if (gap && high.model?.priceBasis === "football" && low.model?.priceBasis === "football") {
    const factors = { lineup: "Rest-of-season production", future: "Future production", draft: "Draft capital" };
    const contributions = (Object.keys(factors) as (keyof typeof factors)[]).flatMap(key => {
      const a = high.model?.factors?.[key];
      const b = low.model?.factors?.[key];
      if (a == null || b == null || !Number.isFinite(a) || !Number.isFinite(b) || a === b) return [];
      return [{ label: factors[key], a, b }];
    });
    contributions.sort((a, b) => (b.a - b.b) - (a.a - a.b));
    for (const { label, a, b } of contributions) {
      details.push(`${label} contributes ${formatNumber(a)} value points for ${high.name} and ${formatNumber(b)} for ${low.name}.`);
    }
  }
  if (gap && !details.length) details.push("This snapshot has no comparable factor breakdown for these players.");
  return {
    title: gap ? `${high.name} leads by ${formatNumber(gap)} value points` : "Both players have the same published value",
    summary: `${high.name} is #${high.overallRank} at ${formatNumber(high.value)}/100. ${low.name} is #${low.overallRank} at ${formatNumber(low.value)}/100.`,
    details,
    players: [first, second],
  };
}

function tradeGap(give: ComparisonPlayer, get: ComparisonPlayer, board: ComparisonPlayer[]): SmartAnswer {
  const { verdict } = draftVerdictModel([give.value], [get.value]);
  const even = verdict.more != null && verdict.more <= TIER_BANDS.even;
  const gap = verdict.gap;
  const result: SmartAnswer = {
    title: even ? "The calculator already rates this offer even" : gap > 0
      ? `Your offer is ${formatNumber(gap)} value points short`
      : `Your offer is ${formatNumber(-gap)} value points ahead`,
    summary: `You give ${give.name} (${formatNumber(give.value)}) for ${get.name} (${formatNumber(get.value)}).`,
    players: [give, get],
  };
  if (even || gap <= 0) {
    result.details = [even ? "The two listed values are within 5% of each other." : "You already offer more than the target’s listed value."];
    return result;
  }

  const otherPlayers = board.filter(row => row.kind === "player" && row.assetId !== give.assetId && row.assetId !== get.assetId);
  const firstSeason = upcomingDraftSeason();
  const picks = board.filter(row => row.kind === "pick" && row.season != null && row.season >= firstSeason && row.season < firstSeason + 3)
    .flatMap(row => [{ assetId: row.assetId, name: row.name, value: row.value }, ...(row.spread || [])]);
  result.details = [];
  for (const candidates of [otherPlayers, picks]) {
    // Use the same add-on scorer as the calculator, including its credit for
    // roster space when the one-for-one becomes a package.
    const add = evenUpTradePick({ giveValues: [give.value], getValues: [get.value], picks: candidates });
    if (!add || !("closes" in add) || !add.closes) continue;
    const model = draftVerdictModel([give.value, add.value], [get.value]);
    const totals = `${formatNumber(model.compareGive)} for your package against ${formatNumber(model.compareGet)} for ${get.name}`;
    const tier = TIER_LABELS[tierForMore(model.verdict.more)];
    result.details.push(`With ${add.name} (${formatNumber(add.value)}), the calculator rates it ${tier}. It scores ${totals}${model.adjustment ? " after roster-space credit" : ""}.`);
  }
  if (!result.details.length) result.details.push("The calculator has no single add-on to suggest at this gap.");
  return result;
}

export function answerSmartSearch(query: string, rows: ComparisonPlayer[]): SmartAnswer {
  const question = query.length <= TRADE_TALK_MAX && readQuestion(query);
  if (!question) return {
    title: "Try a trade or rankings question",
    summary: "Ask who you could get for a player, compare two players, or name who you’d give and who you want.",
  };
  const board = rows.filter(row => row.kind === "player");
  if (!board.length) return { title: "Player values are unavailable", summary: "Try again when the ranking board has loaded." };
  const index = indexPlayers(board);
  const players: ComparisonPlayer[] = [];
  for (const phrase of question.names) {
    const { match, options } = resolvePlayer(phrase, index);
    if (options?.length) return {
      title: `Which player did you mean by “${phrase}”?`,
      summary: "Use the full player name in your question.",
      details: options.map((row: ComparisonPlayer) => `${row.name} · ${row.position} ${row.team}`),
    };
    if (!match) return { title: `Couldn’t find “${phrase}” on the board`, summary: "Try the full player name." };
    if (!(match.value > 0)) return { title: `${match.name} has no positive board value`, summary: "There isn’t enough pricing data to answer this question." };
    players.push(match);
  }
  if (question.kind === "returns") return returnsFor(players[0], board);
  if (players[0].assetId === players[1].assetId) return { title: "Name two different players for this question." };
  if (question.kind === "compare") return comparePlayers(players[0], players[1]);
  return tradeGap(players[0], players[1], rows);
}
