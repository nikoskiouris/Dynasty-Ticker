import { getStore } from "@netlify/blobs";
import { MARKET_STORE, RECEIPTS_FILE, readMarketFile } from "./market-data.js";
import { buildRankBoard, rankFormatLabel } from "../../docs/modules/ranks.js";
import { roundPrice } from "../../docs/modules/price-units.js";
import { draftVerdictModel, evenUpTradePick } from "../../docs/modules/trade-draft.js";
import { indexPlayers, parsePickPhrase, priceNeighbors, resolvePlayer } from "../../docs/modules/asset-language.js";
import { formatGenericPickAssetLabel, parsePickAssetId, upcomingDraftSeason } from "../../docs/modules/values.js";
import { verdictCopy } from "../../docs/modules/verdict-copy.js";

const MAX_NAMES = 8;
const nameField = { type: "string", description: "One player name or one dated draft pick, as the manager wrote it." };
const namesField = { type: "array", items: nameField, minItems: 1, maxItems: MAX_NAMES };
const positionField = { type: "string", enum: ["ALL", "QB", "RB", "WR", "TE", "PICK"] };

function tool(name, description, properties) {
  return {
    type: "function", name, description, strict: true,
    parameters: { type: "object", properties, required: Object.keys(properties), additionalProperties: false },
  };
}

export const dynastyTools = [
  tool("lookup_assets", "Look up or compare assets on Dynasty Ticker. Returns ranks, prices, model contributions, available projections and factor differences for two players. Preserve ambiguous names as written.", { names: namesField }),
  tool("find_trade_returns", "Find one-for-one returns and balanced player-plus-pick packages for one outgoing asset. Also returns recent completed trades from the public Sleeper sample when the outgoing player was traded alone. Keep those dated transactions distinct from the calculator examples. Pick slots in receipts are unreported.", { asset: nameField }),
  tool("evaluate_trade", "Price both sides of a trade with the site's calculator. Give is everything the user sends, get is everything they want. Includes the adjusted gap and alternative single additions to the lighter side. Use repeated entries for multiple comparable picks.", { give: namesField, get: namesField }),
  tool("browse_rankings", "Show the top ten assets by published board value for a position and optional NFL team. Use ALL and an empty team string for the overall board.", {
    position: positionField, team: { type: "string", description: "An NFL team code or an empty string." },
  }),
];

function assetSummary(row) {
  return {
    assetId: row.assetId, name: row.name, value: row.value, position: row.position,
    team: row.team || undefined, overallRank: row.overallRank, positionRank: row.boardRank || undefined,
  };
}

function tradeScore(give, get) {
  const model = draftVerdictModel(give.map(row => row.value), get.map(row => row.value));
  const gap = model.verdict.gap;
  return {
    listedGive: model.give, listedGet: model.get,
    adjustedGive: model.compareGive, adjustedGet: model.compareGet,
    rosterSpaceCredit: model.adjustment && {
      side: model.adjustment.side === "left" ? "give" : "get", amount: model.adjustment.amount,
    },
    lighterSide: gap === 0 ? null : gap > 0 ? "give" : "get",
    adjustedGap: Math.abs(gap), calculatorVerdict: verdictCopy(model.verdict).label,
  };
}

function returnPackages(outgoing, players, picks) {
  const candidates = [];
  for (const pick of picks) {
    if (pick.value <= 0 || pick.value >= outgoing.value) continue;
    // Avoid returning the same pick under both a full-round and a slot estimate.
    if (outgoing.kind === "pick" && pick.season === outgoing.season && pick.round === outgoing.round) continue;
    // Both pieces should contribute to bringing the package into the even tier.
    if (tradeScore([outgoing], [pick]).calculatorVerdict === "Even") continue;
    const nearby = priceNeighbors(players, outgoing.value - pick.value, { exclude: [outgoing.assetId], limit: players.length });
    for (const player of nearby) {
      if (player.value >= outgoing.value || tradeScore([outgoing], [player]).calculatorVerdict === "Even") continue;
      const score = tradeScore([outgoing], [player, pick]);
      if (score.calculatorVerdict === "Even") candidates.push({ incoming: [player, pick], ...score });
    }
  }
  candidates.sort((a, b) => a.adjustedGap - b.adjustedGap);
  const best = candidates[0];
  if (!best) return [];
  const differentPlayers = candidates.filter(candidate => candidate.incoming[0].assetId !== best.incoming[0].assetId);
  const second = differentPlayers.find(candidate => candidate.incoming[1].assetId !== best.incoming[1].assetId) || differentPlayers[0];
  return (second ? [best, second] : [best]).map(candidate => ({
    ...candidate, incoming: candidate.incoming.map(assetSummary),
  }));
}

function completedPlayerTrades(outgoing, receipts, names) {
  if (!receipts || outgoing.kind !== "player") return [];
  const now = Date.now();
  const earliest = now - 60 * 86400000;
  const matches = [];
  for (const trade of receipts.trades) {
    if (trade.accepted < earliest || trade.accepted > now) continue;
    const sent = trade.sides.findIndex(side => side.length === 1 && side[0] === outgoing.playerId);
    if (sent < 0 || trade.sides[1 - sent].includes(outgoing.playerId)) continue;
    const incoming = trade.sides[1 - sent].map(id => {
      const pick = parsePickAssetId(id);
      if (pick) return { assetId: `pick:${pick.season}:r${pick.round}:any`, name: formatGenericPickAssetLabel(id) };
      return { assetId: `player:${id}`, name: names[`player:${id}`] };
    });
    // Omitting an unidentified asset would turn this into a different deal.
    if (incoming.every(asset => asset.name)) matches.push({ trade, incoming });
  }
  matches.sort((a, b) => b.trade.accepted - a.trade.accepted);
  return matches.slice(0, 2).map(({ trade, incoming }) => ({
    leagueId: trade.league, transactionId: trade.transaction,
    date: new Date(trade.accepted).toISOString().slice(0, 10),
    outgoing: [{ assetId: outgoing.assetId, name: outgoing.name }], incoming,
  }));
}

function compareContributions(assets) {
  if (assets.length !== 2 || assets[0].value === assets[1].value) return;
  const [higher, lower] = [...assets].sort((a, b) => b.value - a.value);
  if (higher.model?.priceBasis !== "football" || lower.model?.priceBasis !== "football") return;
  const labels = { lineup: "Rest-of-season production", future: "Future production", draft: "Draft capital" };
  const factorDifferences = [];
  for (const [key, factor] of Object.entries(labels)) {
    const higherPoints = higher.model.factors?.[key];
    const lowerPoints = lower.model.factors?.[key];
    if (!Number.isFinite(higherPoints) || !Number.isFinite(lowerPoints)) continue;
    const advantageForHigher = roundPrice(higherPoints - lowerPoints);
    if (advantageForHigher !== 0) factorDifferences.push({ factor, higherPoints, lowerPoints, advantageForHigher });
  }
  factorDifferences.sort((a, b) => b.advantageForHigher - a.advantageForHigher);
  return { higherValued: higher.name, lowerValued: lower.name, valueGap: roundPrice(higher.value - lower.value), factorDifferences };
}

function evaluateTrade(give, get, players, picks) {
  const taken = new Set();
  for (const row of [...give, ...get]) {
    if (row.kind !== "player") continue;
    if (taken.has(row.assetId)) return { error: "duplicate_player", name: row.name };
    taken.add(row.assetId);
  }
  const score = tradeScore(give, get);
  const additions = [];
  if (score.calculatorVerdict !== "Even") {
    const giveValues = give.map(row => row.value);
    const getValues = get.map(row => row.value);
    for (const candidates of [players.filter(row => !taken.has(row.assetId)), picks]) {
      const add = evenUpTradePick({ giveValues, getValues, picks: candidates });
      if (!add?.closes) continue;
      const toGive = score.lighterSide === "give";
      additions.push({
        addTo: score.lighterSide, asset: { name: add.name, assetId: add.assetId, value: add.value },
        revised: tradeScore(toGive ? [...give, add] : give, toGive ? get : [...get, add]),
      });
    }
  }
  return { give: give.map(assetSummary), get: get.map(assetSummary), ...score, alternativeAdditions: additions };
}

function createBoardRunner(board, firstDraft, receipts) {
  const rows = buildRankBoard({ values: board.sf, names: board.names, modelPlayers: board.players, minPickSeason: firstDraft });
  const players = rows.filter(row => row.kind === "player");
  const index = indexPlayers(players);
  const picks = rows.filter(row => row.kind === "pick").flatMap(row => [
    row, ...row.spread.map(slot => ({ ...row, ...slot, boardRank: "", overallRank: null })),
  ]);
  const allById = new Map([...players, ...picks].map(row => [row.assetId, row]));
  const eligiblePicks = picks.filter(row => row.season < firstDraft + 3);
  const source = { asOf: board.asOf, modelVersion: board.modelVersion, format: rankFormatLabel("sf") };

  function resolve(name) {
    let row = allById.get(name);
    if (!row) {
      const pick = parsePickPhrase(name, { season: firstDraft });
      if (pick) {
        if (!pick.seasonGiven) return { error: "missing_pick_year", query: name };
        if (pick.count !== 1) return { error: "repeat_pick_entries", query: name };
        row = allById.get(`pick:${pick.season}:r${pick.round}:${pick.bucket || "any"}`);
      } else {
        const { match, options } = resolvePlayer(name, index);
        if (options?.length) return { error: "ambiguous_player", query: name, choices: options.map(assetSummary) };
        row = match;
      }
    }
    if (!row) return { error: "unknown_asset", query: name };
    if (row.value <= 0) return { error: "unpriced_asset", name: row.name };
    return row;
  }

  function run(name, args) {
    const definition = dynastyTools.find(item => item.name === name);
    if (!definition || !args || Array.isArray(args) || typeof args !== "object") return { error: "invalid_tool_call" };
    const keys = definition.parameters.required;
    if (Object.keys(args).length !== keys.length || !keys.every(key => Object.hasOwn(args, key))) return { error: "invalid_arguments" };

    if (name === "browse_rankings") {
      if (!positionField.enum.includes(args.position) || typeof args.team !== "string" || !/^[a-z]{0,3}$/i.test(args.team)) {
        return { error: "invalid_ranking_filters" };
      }
      const team = args.team.toUpperCase();
      const matches = rows.filter(row => row.value > 0 && (args.position === "ALL" || row.position === args.position)
        && (!team || row.team === team));
      return { position: args.position, team, totalMatches: matches.length, top: matches.slice(0, 10).map(assetSummary) };
    }

    const groups = {};
    for (const key of keys) {
      const list = key === "asset" ? [args[key]] : args[key];
      if (!Array.isArray(list) || list.length < 1 || list.length > MAX_NAMES ||
        !list.every(value => typeof value === "string" && value.trim().length && value.length <= 100)) {
        return { error: "invalid_asset_names" };
      }
      groups[key] = list.map(value => resolve(value.trim()));
      const errors = groups[key].filter(row => row.error);
      if (errors.length) return { error: "resolve_assets_first", side: key, issues: errors };
    }
    if (name === "evaluate_trade") return evaluateTrade(groups.give, groups.get, players, eligiblePicks);
    if (name === "find_trade_returns") {
      const [asset] = groups.asset;
      const alternatives = priceNeighbors(players, asset.value, { exclude: [asset.assetId], limit: 3 });
      return {
        outgoing: assetSummary(asset),
        comparablePlayers: alternatives.map(row => ({
          ...assetSummary(row), valueMinusOutgoing: roundPrice(row.value - asset.value),
          calculatorVerdict: tradeScore([asset], [row]).calculatorVerdict,
        })),
        comparablePackages: returnPackages(asset, players, eligiblePicks),
        completedTrades: completedPlayerTrades(asset, receipts, board.names || {}),
        receiptSampleAsOf: receipts?.asOf,
      };
    }
    return {
      comparison: compareContributions(groups.names),
      assets: groups.names.map(row => {
        const model = row.model;
        return { ...assetSummary(row), age: row.age, reason: model?.priceBasis,
          valueContributions: model?.factors, discountedPprAboveReplacement: model?.footballSurplus,
          projection: model?.projection, pickSlotValues: row.kind === "pick" && row.assetId.endsWith(":any")
            ? row.spread.map(({ label, value }) => ({ slot: label, value })) : undefined,
        };
      }),
    };
  }
  return (name, args) => ({ ...source, ...run(name, args) });
}

// A conversation turn sees one consistent board. Rebuild the search index when
// the same canonical loader used by /data/player_values.json selects a new file.
let cached;
export async function createDynastyToolRunner() {
  let store = null;
  try { store = getStore(MARKET_STORE); } catch { /* A local run reads the bundled board. */ }
  const [file, receiptFile] = await Promise.all([
    readMarketFile("data/player_values.json", { store }),
    readMarketFile(RECEIPTS_FILE, { store }).catch(() => null),
  ]);
  if (!file) throw new Error("Dynasty Ticker's value board is unavailable.");
  const firstDraft = upcomingDraftSeason();
  if (cached?.etag !== file.etag || cached.firstDraft !== firstDraft || cached.receiptEtag !== receiptFile?.etag) {
    const receipts = receiptFile ? JSON.parse(receiptFile.text) : null;
    cached = {
      etag: file.etag, firstDraft, receiptEtag: receiptFile?.etag,
      run: createBoardRunner(JSON.parse(file.text), firstDraft, receipts),
    };
  }
  return cached.run;
}
