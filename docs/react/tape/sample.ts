import { tradeHref } from "../../modules/history-route.js";
import { buildRankBoard } from "../../modules/ranks.js";
import { isRecentReceipt, loadSample, receiptAssetId, receiptSource } from "../../modules/trade-receipts.js";
import { fetchValuationBundles, formatGenericPickAssetLabel, parsePickAssetId, pickValueBundle } from "../../modules/values.js";
import type { RankRow } from "../rankings/types";

export interface Deal {
  id: string;
  league: string;
  accepted: number;
  sides: [RankRow[], RankRow[]];
  source: string;
  href: string;
}

export interface Tape {
  asOf: string;
  boardDate: string;
  assets: Map<string, RankRow>;
  trades: Deal[];
}

export function dealHref(sides: Deal["sides"]) {
  if (sides.some(side => side.some(row => !(row.value > 0)))) return "";
  // The calculator displays Team 1 (get) first. Keep every copy of a generic pick.
  const [get, give] = sides.map(side => side.map(row => row.assetId));
  return tradeHref(give, get);
}

function readSide(ids: unknown, assets: Tape["assets"]) {
  if (!Array.isArray(ids) || !ids.length) return null;
  const side: RankRow[] = [];
  for (const id of ids) {
    const assetId = receiptAssetId(id);
    const row = assets.get(assetId);
    if (row) {
      side.push(row);
      continue;
    }
    // The receipt names the year and round even for picks outside today's board.
    // A zero value means unavailable in Rankings. Exclude these rows from subtotals and comparison charts.
    const pick = parsePickAssetId(assetId);
    if (!pick?.round) return null;
    side.push({
      assetId, name: formatGenericPickAssetLabel(assetId), kind: "pick",
      season: Number(pick.season), round: pick.round, value: 0, position: "PICK",
      playerId: "", team: "", age: null, boardRank: "", overallRank: null,
    });
  }
  return side;
}

export async function loadTape(): Promise<Tape> {
  const [board, sample] = await Promise.all([fetchValuationBundles(), loadSample()]);
  const { values, nameMap } = pickValueBundle(board, "sf");
  const rows = buildRankBoard({ values, names: nameMap, modelPlayers: board.players }) as RankRow[];
  if (!rows.length || !Number.isFinite(Date.parse(board.asOf))) throw new Error("Value board unavailable");
  const assets = new Map(rows.map(row => [row.assetId, row]));
  const trades: Deal[] = [];
  const seen = new Set<string>();
  const now = Date.now();
  const observed = Date.parse(sample.asOf);
  for (const trade of sample.trades) {
    if (!isRecentReceipt(trade, now) || trade.accepted > observed) continue;
    const { transaction: id, league, accepted, sides } = trade;
    if (typeof id !== "string" || typeof league !== "string" || seen.has(id)) continue;
    if (!/^\d{1,20}$/.test(id) || !/^\d{1,20}$/.test(league)) continue;
    if (!Array.isArray(sides) || sides.length !== 2) continue;
    const first = readSide(sides[0], assets);
    const second = readSide(sides[1], assets);
    if (!first || !second) continue;
    const players = [...first, ...second].filter(row => row.kind === "player").map(row => row.assetId);
    if (new Set(players).size !== players.length) continue;
    seen.add(id);
    const packages: Deal["sides"] = [first, second];
    trades.push({ id, league, accepted, sides: packages, source: receiptSource(trade), href: dealHref(packages) });
  }
  trades.sort((a, b) => b.accepted - a.accepted);
  return { asOf: sample.asOf, boardDate: board.asOf, assets, trades };
}
