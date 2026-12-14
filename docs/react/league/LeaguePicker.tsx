import { leagueFormat } from "../../modules/league-format.js";
import { leagueStatusLabel } from "../../modules/league-search.js";
import { sleeperAvatarUrl } from "../../modules/sleeper.js";

type Id = string | number;
export type TeamChoice = { id: Id; name: string };
interface LeagueOption {
  league_id: string;
  season: string;
  name?: string;
  status?: string;
  avatar?: string;
}
export function LeaguePicker({
  leagues,
  season,
  selectedId,
  note,
}: {
  leagues: LeagueOption[];
  season?: string;
  selectedId?: Id;
  note?: string;
}) {
  return (
    <>
      {leagues.length > 0 && (
        <>
          <div className="league-picker-head">
            <strong>Choose a league</strong>
          </div>
          <div className="league-picker-list">
            {leagues.map((league) => {
              const avatar = sleeperAvatarUrl(league.avatar);
              const current = String(league.season || "") === String(season || "");
              const selected = String(league.league_id) === String(selectedId || "");
              return (
                <button
                  key={league.league_id}
                  type="button"
                  className={`league-pick ${current ? "current" : ""} ${selected ? "selected" : ""}`}
                  data-league-id={league.league_id}
                  aria-pressed={selected}
                >
                  <span className="league-pick-avatar">
                    {avatar ? (
                      <img src={avatar} alt={`${league.name || "League"} logo`} />
                    ) : (
                      <span aria-hidden="true">{(league.name || "L").slice(0, 1)}</span>
                    )}
                  </span>
                  <span className="league-pick-copy">
                    <strong>{league.name || "Untitled league"}</strong>
                    <small>
                      {league.season} · {leagueFormat(league).chip} · {leagueStatusLabel(league.status)}
                    </small>
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
      {note && <p className="league-picker-note muted">{note}</p>}
    </>
  );
}

export function ConnectGate({ copy }: { copy: string }) {
  return (
    <section className="connect-gate">
      <p>{copy}</p>
      <button type="button" data-action="draft-connect">
        Connect my league
      </button>
    </section>
  );
}

export function GuestTeam() {
  return (
    <section className="no-league-preview" data-preview="team">
      <form className="no-league-connect" data-preview-connect="" noValidate>
        <label htmlFor="preview-username-team">Sleeper username</label>
        <div className="no-league-row">
          <input
            id="preview-username-team"
            name="username"
            maxLength={120}
            placeholder="username"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          <button type="submit">Connect my league</button>
        </div>
      </form>
    </section>
  );
}
