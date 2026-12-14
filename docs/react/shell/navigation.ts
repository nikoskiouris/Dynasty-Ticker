import { readLastLeague } from "../../modules/last-league.js";

type Tool = "rankings" | "trade" | "tape" | "leagues";
type Navigation = {
  tool: Tool | null;
  leagueId?: string;
  leagueName?: string;
  room?: string;
  avatar?: string;
  teamId?: string;
  teamName?: string;
  leagues?: { league_id: string; name: string }[];
  teams?: { id: string | number; name: string }[];
  switchTeam?: (id: string) => void;
  disconnect?: () => void;
};
const listeners = new Set<() => void>();
let current: Navigation & { last?: ReturnType<typeof readLastLeague> } = { tool: null };

export const getCurrentTool = () => current.tool;
export const getNavigation = () => current;

export function subscribeToNavigation(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function syncSiteNavigation(next: Navigation) {
  current = { ...next, last: readLastLeague() };
  listeners.forEach(listener => listener());
}
