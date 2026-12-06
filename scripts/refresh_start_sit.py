"""Rebuild the standalone Start / Sit Lab's weekly snapshot.

Run after the specified regular-season week has finished:

    python scripts/refresh_start_sit.py --season 2026 --through-week 12

To reproduce a snapshot from archived source files, pass --input-dir containing
the four CSVs named in the snapshot's sources. The player directory supplies
team and jersey at refresh time. nflverse can revise statistics after a game.
"""

import argparse
import csv
import io
import json
from collections import defaultdict
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.request import Request, urlopen

RELEASES = "https://github.com/nflverse/nflverse-data/releases/download"
SCHEDULE = "https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv"
OUTPUT = Path(__file__).resolve().parents[1] / "docs" / "start-sit" / "weekly-snapshot.json"
POSITIONS = {"QB", "RB", "WR", "TE"}
MIN_GAMES = 4


def read_csv(url, local_inputs):
    if local_inputs:
        text = (local_inputs / url.rsplit("/", 1)[1]).read_text(encoding="utf-8-sig")
    else:
        with urlopen(Request(url, headers={"User-Agent": "DynastyTicker/1.0"}), timeout=45) as response:
            text = response.read().decode("utf-8-sig")
    return csv.DictReader(io.StringIO(text))


def build(season, through_week, local_inputs):
    sources = {
        "stats": f"{RELEASES}/stats_player/stats_player_week_{season}.csv",
        "snaps": f"{RELEASES}/snap_counts/snap_counts_{season}.csv",
        "profiles": f"{RELEASES}/players/players.csv",
        "schedule": SCHEDULE,
    }
    games = {}
    opponents = {}
    for row in read_csv(sources["schedule"], local_inputs):
        if row["season"] != str(season) or row["game_type"] != "REG":
            continue
        week = int(row["week"])
        if week <= through_week:
            if not row["home_score"] or not row["away_score"]:
                raise ValueError(f"Week {week} has an unfinished game: {row['game_id']}")
            games[row["game_id"]] = week
        elif week == through_week + 1:
            home, away = row["home_team"], row["away_team"]
            opponents[home] = f"vs {away}"
            opponents[away] = f"@ {home}"
    if set(games.values()) != set(range(1, through_week + 1)) or not opponents:
        raise ValueError("Regular-season schedule is missing requested weeks")

    profiles = {row["gsis_id"]: row for row in read_csv(sources["profiles"], local_inputs) if row["gsis_id"]}
    gsis_by_pfr = {row["pfr_id"]: pid for pid, row in profiles.items() if row["pfr_id"]}
    player_weeks = defaultdict(dict)
    stat_games = set()
    # Exclude rows that solely record a tackle, penalty, or other non-scoring
    # special-teams play. Offensive appearances with zero touches come from snaps.
    activity = ("targets", "attempts", "carries", "fantasy_points", "sacks_suffered")
    for row in read_csv(sources["stats"], local_inputs):
        game = row["game_id"]
        if game not in games:
            continue
        stat_games.add(game)
        if row["position"] in POSITIONS and any(float(row[key] or 0) for key in activity):
            week = games[game]
            player_weeks[row["player_id"]][week] = (float(row["fantasy_points"]), int(row["receptions"] or 0), row["team"])
    snap_games = set()
    for row in read_csv(sources["snaps"], local_inputs):
        game = row["game_id"]
        if game not in games:
            continue
        snap_games.add(game)
        pid = gsis_by_pfr.get(row["pfr_player_id"])
        if pid and profiles[pid]["position"] in POSITIONS and int(row["offense_snaps"] or 0) > 0:
            player_weeks[pid].setdefault(games[game], (0, 0, row["team"]))
    if games.keys() != stat_games or games.keys() != snap_games:
        raise ValueError("Weekly statistics or snap counts are missing completed games")

    players = []
    for pid, weeks in player_weeks.items():
        profile = profiles.get(pid)
        if len(weeks) < MIN_GAMES or not profile or profile["position"] not in POSITIONS:
            continue
        team = profile["latest_team"] or weeks[max(weeks)][2]
        logs = [[week, points, catches] for week, (points, catches, _) in sorted(weeks.items())]
        players.append(dict(
            id=pid, name=profile["display_name"], team=team, position=profile["position"],
            espnId=profile["espn_id"], jersey=profile["jersey_number"],
            opponent=opponents.get(team, "BYE"), logs=logs,
        ))
    if not players:
        raise ValueError("No players have enough recorded appearances")
    return {"season": season, "lastWeek": through_week, "sources": sources}, sorted(players, key=lambda p: p["name"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--season", type=int, required=True)
    parser.add_argument("--through-week", type=int, choices=range(MIN_GAMES, 18), required=True)
    parser.add_argument("--input-dir", type=Path)
    args = parser.parse_args()
    metadata, players = build(args.season, args.through_week, args.input_dir)
    # One record per line keeps changes reviewable and the shipped snapshot small.
    header = json.dumps(metadata, indent=2, ensure_ascii=False).rstrip().removesuffix("}")
    records = ",\n".join("    " + json.dumps(p, separators=(",", ":"), ensure_ascii=False) for p in players)
    with NamedTemporaryFile(mode="w", dir=OUTPUT.parent, encoding="utf-8", delete=False) as file:
        file.write(header.rstrip() + ',\n  "players": [\n' + records + "\n  ]\n}\n")
    Path(file.name).replace(OUTPUT)
    print(f"Wrote {len(players)} players for {args.season}, Week {args.through_week + 1} to {OUTPUT}")


if __name__ == "__main__":
    main()
