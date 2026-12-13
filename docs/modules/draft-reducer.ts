import {
  addValueCalcItem,
  clearValueCalcSides,
  removeValueCalcItem,
  swapValueCalcSides,
} from "./value-calc.js";

export type Side = "left" | "right";
export interface Asset {
  assetId: string;
  name: string;
  assetType?: "player" | "pick";
  leagueId?: string;
}
export interface DraftItem extends Asset {
  uid: string;
}
export interface TradeDraft {
  left: DraftItem[];
  right: DraftItem[];
  leftQuery: string;
  rightQuery: string;
  nextUid: number;
  partnerRosterId: number | null;
}
type DraftAction =
  | { type: "add"; side: Side; asset: Asset }
  | { type: "remove"; side: Side; uid: string }
  | { type: "change-pick"; side: Side; uid: string; assetId: string; name: string }
  | { type: "clear" | "swap" };

export function reduceDraft(draft: TradeDraft, action: DraftAction): TradeDraft {
  switch (action.type) {
    case "add":
      return addValueCalcItem(draft, action.side, action.asset);
    case "remove":
      return removeValueCalcItem(draft, action.side, action.uid);
    case "swap":
      return swapValueCalcSides(draft);
    case "clear":
      return clearValueCalcSides(draft);
    case "change-pick":
      return {
        ...draft,
        [action.side]: draft[action.side].map((item) =>
          item.uid === action.uid ? { ...item, assetId: action.assetId, name: action.name } : item
        ),
      };
  }
}

export function draftAssetKey(draft: TradeDraft) {
  const ids = (items: DraftItem[]) => items.map((item) => `${item.assetId}@${item.leagueId || ""}`).join(",");
  return `${ids(draft.left)}|${ids(draft.right)}`;
}

export function talkDraftKey(draft: TradeDraft) {
  return `${draftAssetKey(draft)}|${draft.partnerRosterId ?? ""}`;
}

interface TalkEdit {
  say: string;
  before: TradeDraft;
  afterKey: string;
}
const undoLimit = 10;
export function recordTalkEdit(history: TalkEdit[], say: string, before: TradeDraft, after: TradeDraft) {
  return [...history, { say, before, afterKey: talkDraftKey(after) }].slice(-undoLimit);
}

// Manual edits invalidate prior talk commands. The key check also protects
// drafts that arrive outside the editor (for example through browser Back).
export function undoTalkEdit(history: TalkEdit[], draft: TradeDraft) {
  const last = history.at(-1);
  if (!last) return { history, message: "Nothing to undo.", previous: null };
  if (last.afterKey !== talkDraftKey(draft)) {
    return { history: [], message: "Undo unavailable after a manual edit.", previous: null };
  }
  return { history: history.slice(0, -1), message: `Undid “${last.say}”.`, previous: last.before };
}
