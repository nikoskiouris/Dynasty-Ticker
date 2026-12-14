import { useState, useSyncExternalStore } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { forgetLastLeague, lastLeagueHref, rememberTeam } from "../../modules/last-league.js";
import { getCurrentTool, getNavigation, subscribeToNavigation } from "./navigation";
import styles from "./Masthead.module.css";

const tools = [
  ["leagues", "/leagues", "My League", "My League", "M3 21V5l9-3 9 3v7c0 4-4 8-9 10-3-1-6-3-7-5 M8 11l3 3 5-6"],
  ["trade", "/trade", "Trade calculator", "Trade", "M3 7h18l-5-5M21 17H3l5 5"],
  ["rankings", "/players", "Rankings", "Rankings", "M4 20v-7h4v7zm6 0V4h4v16zm6 0V9h4v11z"],
  ["tape", "/tape", "Trade Tape", "Tape", "M3 5h18v14H3zM7 5v14M17 5v14M3 10h4M17 10h4M3 14h4M17 14h4"],
] as const;

function useNavigation() {
  return useSyncExternalStore(subscribeToNavigation, getNavigation, () => null);
}

function ToolLinks({ phone = false }: { phone?: boolean }) {
  const active = useSyncExternalStore(subscribeToNavigation, getCurrentTool, () => null);
  const nav = useNavigation();
  const league = nav?.leagueId ? `/l/${nav.leagueId}` : lastLeagueHref(nav?.last);
  return (
    <nav className={phone ? `bottom-nav ${styles.bottom}` : styles.tools} aria-label="Main">
      {tools.map(([id, href, label, short, icon]) => (
        <a key={id} href={id === "leagues" && league ? league : href}
          data-tool={id} aria-current={active === id ? "page" : undefined}>
          {phone && <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icon} /></svg>}
          {phone ? short : label}
        </a>
      ))}
    </nav>
  );
}

export function BottomNav() {
  return <ToolLinks phone />;
}

function LeagueChip() {
  const nav = useNavigation();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState("");
  if (!nav?.leagueId && !nav?.last) {
    return <a className={styles.connect} href="/leagues">Connect Sleeper</a>;
  }
  const id = nav.leagueId || nav.last?.leagueId;
  const name = nav.leagueName || nav.last?.leagueName || "My League";
  const team = nav.leagueId ? nav.teamName : nav.last?.managerName;
  const choice = nav.teams?.find(t => String(t.id) === pending);
  const close = () => { setOpen(false); setPending(""); };
  return (
    <Dialog.Root open={open} onOpenChange={value => value ? setOpen(true) : close()}>
      <Dialog.Trigger id="league-switcher" className={styles.chip} aria-label={`Switch league or team. ${name}, ${team || "Choose my team"}`}>
        {nav.avatar && <img src={nav.avatar} width="28" height="28" alt="" />}
        <span>{name}<small>{team || "Choose my team"}</small></span>
        <span aria-hidden="true">⌄</span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.scrim} />
        <Dialog.Content className={`league-switcher ${styles.sheet}`} aria-describedby={undefined}>
          <Dialog.Title>My League</Dialog.Title>
          <Dialog.Close className={styles.close} aria-label="Close">×</Dialog.Close>
          <a href={nav.leagueId ? `/l/${id}` : lastLeagueHref(nav.last)} onClick={close}>✓ {name}</a>
          {nav.leagues?.filter(l => String(l.league_id) !== id).map(l =>
            <a key={l.league_id} href={`/l/${l.league_id}`} onClick={close}>{l.name}</a>)}
          {nav.teams?.length ? <>
            <label>I am
              <select value={pending || nav.teamId || ""} onChange={e => setPending(e.target.value)}>
                <option value="" disabled>Choose my team</option>
                {nav.teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            {choice && pending !== nav.teamId && <>
              <p role="status">Make {choice.name} yours on this device?</p>
              <button type="button" onClick={() => { nav.switchTeam?.(pending); close(); }}>Switch my team</button>
            </>}
          </> : nav.last?.provider === "sleeper" && <a href={lastLeagueHref(nav.last)} onClick={close}>Open league to switch my team</a>}
          <a href="/leagues" onClick={close}>Change username or open a league</a>
          <button className="ghost-btn" type="button" onClick={() => {
            close();
            if (nav.disconnect) nav.disconnect();
            else {
              if (nav.last?.provider === "sleeper") rememberTeam(nav.last.leagueId, null);
              forgetLastLeague();
              location.assign("/leagues");
            }
          }}>Disconnect</button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function LeagueNav() {
  const nav = useNavigation();
  if (!nav?.leagueId || !nav.room) return null;
  return (
    <nav aria-label="League" className={`league-nav ${styles.rooms}`}>
      {[["hub", "Home"], ["team", "My Team"], ["standings", "Standings"], ["trades", "Trades"], ["history", "History"]].map(([room, label]) =>
        <a key={room} aria-current={nav.room === room ? "page" : undefined}
          href={`/l/${nav.leagueId}${room === "hub" ? "" : "/" + room}`}>{label}</a>)}
    </nav>
  );
}

export function Masthead({ ticker = false }: { ticker?: boolean }) {
  return (
    <header className={`site-masthead ${styles.masthead}`}>
      <div className={styles.inner}>
        <a className={styles.brand} href="/" aria-label="Dynasty Ticker home">
          <img src="/brand/compact-mark.svg" width="22" height="20" alt="" /> Dynasty Ticker
        </a>
        <ToolLinks />
        <LeagueChip />
      </div>
      {ticker && <section className="market-ticker" aria-label="Player value risers" hidden />}
    </header>
  );
}
