type Tool = "rankings" | "trade" | "tape" | "leagues" | "start-sit";
const listeners = new Set<() => void>();
let currentTool: Tool | null = null;

export const getCurrentTool = () => currentTool;

export function subscribeToNavigation(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function syncSiteNavigation({ tool }: { tool: Tool }) {
  if (currentTool === tool) return;
  currentTool = tool;
  listeners.forEach((listener) => listener());
}
