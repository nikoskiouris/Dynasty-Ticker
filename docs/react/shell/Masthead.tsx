import { useSyncExternalStore } from "react";
import { getCurrentTool, subscribeToNavigation } from "./navigation";
import styles from "./Masthead.module.css";

const tools = [
  { id: "rankings", href: "/players", label: "Rankings" },
  { id: "trade", href: "/trade", label: "Trade Calculator", short: "Trade Calc" },
  { id: "start-sit", href: "/start-sit", label: "Start/Sit" },
  { id: "tape", href: "/tape", label: "Real Trades" },
  { id: "analysis", href: "/analysis", label: "Analysis" },
  { id: "leagues", href: "/leagues", label: "My Leagues" },
] as const;

export function Masthead({ ticker = false, analysis = false }: { ticker?: boolean; analysis?: boolean }) {
  const active = useSyncExternalStore(subscribeToNavigation, getCurrentTool, () => null);
  return (
    <header className={`site-masthead ${styles.masthead}`}>
      <div className={styles.inner}>
        <a className={styles.brand} href="/" aria-label="Dynasty Ticker home">
          <img src="/brand/compact-mark.svg" width="22" height="20" alt="" /> Dynasty Ticker
        </a>
        <nav className={styles.tools} aria-label="Tools">
          {tools.map((tool) => (
            <a
              key={tool.id}
              href={tool.href}
              data-tool={tool.id}
              aria-label={tool.label}
              aria-current={(analysis ? "analysis" : active) === tool.id ? "page" : undefined}
            >
              {"short" in tool ? <>
                <span className={styles.full}>{tool.label}</span>
                <span className={styles.short}>{tool.short}</span>
              </> : <span>{tool.label}</span>}
            </a>
          ))}
        </nav>
        <a href="/methodology" className={styles.guide}>Methodology</a>
      </div>
      {ticker && <section className="market-ticker" aria-label="Player value risers" hidden />}
    </header>
  );
}
