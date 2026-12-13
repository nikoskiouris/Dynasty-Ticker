import { PlayerFace } from "../PlayerFace";
import type { RankRow } from "../rankings/types";
import s from "./Tape.module.css";

export function Portrait({ row }: { row: RankRow }) {
  if (row.kind === "player") return <PlayerFace playerId={row.playerId} name={row.name} />;
  return <span className={s.pick} aria-hidden="true">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M3 4h18v16H3v-5a3 3 0 0 0 0-6zM15 5v2m0 2v2m0 2v2m0 2v2" />
    </svg>
  </span>;
}
