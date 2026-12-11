import { getStore } from "@netlify/blobs";
import { MARKET_STORE, RECEIPTS_FILE, readMarketFile } from "./market-data.js";
import { buildRankBoard, rankFormatLabel } from "../../docs/modules/ranks.js";
import { roundPrice } from "../../docs/modules/price-units.js";
import { draftVerdictModel, evenUpTradePick } from "../../docs/modules/trade-draft.js";
import { indexPlayers, normalizePlayerName, parsePickPhrase, priceNeighbors, resolvePlayer } from "../../docs/modules/asset-language.js";
import { PLAYER_ALIASES } from "../../docs/modules/player-aliases.js";
import { formatGenericPickAssetLabel, parsePickAssetId, upcomingDraftSeason } from "../../docs/modules/values.js";
import { verdictCopy } from "../../docs/modules/verdict-copy.js";

const MAX_NAMES = 8;
const positions = new Set(["ALL", "QB", "RB", "WR", "TE", "PICK"]);
const requiredFields = new Map([
  ["lookup_assets", ["names"]],
  ["find_trade_returns", ["asset"]],
  ["evaluate_trade", ["give", "get"]],
  ["browse_rankings", ["position", "team"]],
]);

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

// Some board names also occur constantly in ordinary football questions ("will
// Gibbs", "trade price", "all players"). Full names can always identify them.
const conversationalWords = new Set("all will price likely long strong worthy case love young rush sample tip tank max mark marks black blue green gray drew grant jam sharp strange lock".split(" "));

function createMentionFinder(index, allById, firstDraft) {
  const names = new Map();
  for (const { row, norm, first, last, lastTok } of index) {
    const [given, ...family] = row.name.split(/\s+/);
    for (const key of [norm, normalizePlayerName(given), normalizePlayerName(family.join(" ")), first, last, lastTok]) {
      if (!key) continue;
      // A null entry recognizes the name without choosing between homonyms.
      if (names.has(key) && names.get(key)?.assetId !== row.assetId) names.set(key, null);
      else names.set(key, row);
    }
  }
  for (const [alias, fullName] of Object.entries(PLAYER_ALIASES)) {
    if (names.has(fullName)) names.set(alias, names.get(fullName));
  }

  return function mentions(input) {
    const text = String(input || "");
    const words = [...text.matchAll(/[\p{L}\p{N}]+(?:[.'’–-][\p{L}\p{N}]+)*/gu)];
    const found = [];
    for (let i = 0; i < words.length; i++) {
      const start = words[i].index;
      // Look longest-first so "Parker Washington" wins over both individual
      // names. Offsets always refer to the original string.
      for (let j = Math.min(i + 7, words.length - 1); j >= i; j--) {
        const word = words[j];
        const end = word.index + word[0].replace(/['’]s$/i, "").length;
        const phrase = text.slice(start, end);
        if (/[^\p{L}\p{N}\s.'’–-]/u.test(phrase)) continue;
        const key = normalizePlayerName(phrase);
        let row;
        if (names.has(key)) {
          if (conversationalWords.has(key)) {
            const before = text.slice(0, start);
            const after = text.slice(end);
            const followsName = /^\s*(?:$|[.!?,;:+]|(?:or|and|for|vs|versus|worth|ranked|instead|if)\b)/i.test(after);
            const expectsName = /\b(?:for|compare|trade|send|give up|acquire|want|add|versus|vs\.?|is)\s+$/i.test(before);
            if (text.trim() !== phrase && !(expectsName && followsName)) continue;
          }
          row = names.get(key);
        } else {
          if (!/\b(?:firsts?|seconds?|thirds?|fourths?|fifths?|[1-5](?:st|nd|rd|th)s?|r[1-5]|round\s+[1-5]|[1-5]\.\d{1,2})\b/i.test(phrase)) continue;
          if (/^(?:in|of|the)\s|\s(?:in|of|the|own|a|an)$/i.test(phrase)) continue;
          // "Ranks first" is a ranking; "a first" or "add a first" is a pick.
          if (/^(?:first|second|third|fourth|fifth)$/i.test(phrase)
            && text.trim() !== phrase && !/\b(?:add|plus|send|offer|trade|for|and)\s+$/i.test(text.slice(0, start))) continue;
          const pick = parsePickPhrase(phrase, { season: firstDraft });
          if (!pick) continue;
          if (pick.seasonGiven && pick.count === 1) row = allById.get(`pick:${pick.season}:r${pick.round}:${pick.bucket || "any"}`);
        }
        found.push({ text: phrase, start, end, ...(row && { assetId: row.assetId, name: row.name }) });
        i = j;
        break;
      }
    }
    return found;
  };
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
    const keys = requiredFields.get(name);
    if (!keys || !args || Array.isArray(args) || typeof args !== "object") return { error: "invalid_tool_call" };
    if (Object.keys(args).length !== keys.length || !keys.every(key => Object.hasOwn(args, key))) return { error: "invalid_arguments" };

    if (name === "browse_rankings") {
      if (!positions.has(args.position) || typeof args.team !== "string" || !/^[a-z]{0,3}$/i.test(args.team)) {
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
  const toolRunner = (name, args) => ({ ...source, ...run(name, args) });
  toolRunner.mentions = createMentionFinder(index, allById, firstDraft);
  return toolRunner;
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
