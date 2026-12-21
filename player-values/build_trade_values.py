#!/usr/bin/env python3
"""Build the 12-team superflex PPR board from independent, contemporaneous feeds."""
import argparse
import gzip
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from tempfile import NamedTemporaryFile

from dynasty_value import VALUE_SCALE, value_board
from espn_player_ids import attach_espn_ids
from inseason import FORWARD_SHARE, empirical_pace
from rookie_picks import rookie_pick_board
from value_inputs import DATA, ROOT, collect

sys.path.insert(0, str(ROOT / "scripts"))
from check_market_files import MODEL_VERSION, check_player_values
from update_nfl_draft_picks import atomic_write_text


def weekly_inputs(inputs):
    """Keep unpriced depth players eligible without creating dynasty prices."""
    week = inputs["week"]
    if not week:
        return None
    players = {}
    for player_id, row in inputs["players"].items():
        if not row.get("current_week_open") or row["injury_status"] == "Out":
            continue
        pace = empirical_pace(row, week)
        if pace is not None:
            players[player_id] = {"team": row["team"], "empiricalPpr": round(pace, 3)}
    return {"season": inputs["season"], "week": week, "forwardShare": FORWARD_SHARE, "players": players}


def assemble(inputs):
    players = inputs["players"]
    results, diagnostics = value_board(players, season_week=inputs["seasonWeek"])
    names, sf, details = {}, {}, {}
    for player_id, result in results.items():
        row = players[player_id]
        key = f"player:{player_id}"
        sf[key], names[key] = result["value"], row["name"]
        details[key] = {
            "position": row["pos"], "team": row["team"], "age": row["age"],
            "experience": row["years_exp"], "draftPick": row["draft_pick"],
            "projection": {"season": inputs["season"], "week": inputs["week"],
                           "seasonPpr": row["season_ppr"], "weekPpr": row["week_ppr"],
                           "remainingPpr": result["remainingPpr"], "actualPpr": row["actual_ppr"],
                           "gamesPlayed": row["games"], "teamGames": row.get("team_games"),
                           "remainingGames": row.get("remaining_games"),
                           "forwardPpr": row.get("forward_ppr"), "forwardGames": row.get("forward_games"),
                           "backupGames": row.get("backup_games"),
                           "recentPpr": row.get("recent_ppr"), "recentTeamGames": row.get("recent_team_games")},
            "priceBasis": result["priceBasis"],
            "footballScore": result["footballScore"], "factors": result["factors"],
            "coverage": result["coverage"],
            "projectedSurplus": result["projectedSurplus"], "calibratedSurplus": result["calibratedSurplus"],
            "footballSurplus": result["footballSurplus"],
        }
    for key, pick in rookie_pick_board(inputs["firstPickYear"], inputs["asOf"]).items():
        sf[key], names[key] = pick["value"], pick["name"]
    diagnostics["pickMethod"] = "observed-nfl-draft-slot-surplus"
    diagnostics["pickCohorts"] = {"firstClass": 2000, "lastClass": 2018, "slotsPerBand": 4}
    return {
        "schemaVersion": 1, "modelVersion": MODEL_VERSION, "valueScale": VALUE_SCALE,
        "asOf": inputs["asOf"], "generatedAt": inputs["asOf"],
        "season": inputs["season"], "throughWeek": inputs.get("throughWeek", inputs["seasonWeek"] - 1),
        "names": names, "sf": sf, "players": details,
        "meta": {"referenceTeams": 12, "scoring": "full PPR", "superflex": True, "price": diagnostics,
                 "weekly": weekly_inputs(inputs),
                 "sources": inputs["sources"], "actualSource": inputs["actualSource"], "draftClasses": inputs["draftClasses"],
                 "asOfMeaning": "UTC input retrieval time. Individual Sleeper projections may have earlier update times."},
    }


def save(path, data):
    atomic_write_text(path, json.dumps(data, sort_keys=True, separators=(",", ":"), allow_nan=False) + "\n")


def save_forecasts(directory, snapshot):
    """Install a completed gzip atomically, accepting repeats of the same capture."""
    directory = directory / str(snapshot["season"])
    directory.mkdir(parents=True, exist_ok=True)
    capture = datetime.fromisoformat(snapshot["capturedAt"]).astimezone(timezone.utc)
    path = directory / capture.strftime("%Y%m%dT%H%M%S%fZ.json.gz")
    data = json.dumps(snapshot, separators=(",", ":"), sort_keys=True, allow_nan=False).encode()
    with NamedTemporaryFile(dir=directory) as temp:
        temp.write(gzip.compress(data, mtime=0))
        temp.flush()
        try:
            os.link(temp.name, path)
        except FileExistsError:
            if gzip.decompress(path.read_bytes()) != data:
                raise ValueError(f"Different forecast archive already exists at {path}")
    return path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--save-inputs", type=Path, help="Also save normalized source observations for offline analysis")
    parser.add_argument("--archive-forecasts", type=Path, metavar="DIRECTORY",
                        help="Archive this build's pre-kickoff regular-season game forecasts by season")
    args = parser.parse_args()
    inputs, slim = collect(include_forecasts=args.archive_forecasts is not None)
    snapshot = inputs.pop("forecastArchive", None)
    if args.save_inputs:
        save(args.save_inputs, inputs)
    board = assemble(inputs)
    attach_espn_ids(board, DATA / "player_values.json")
    errors, _ = check_player_values(board, datetime.now(timezone.utc), 1, fail_on_age=True)
    if errors:
        raise ValueError(", ".join(errors))
    if args.archive_forecasts:
        if snapshot and snapshot["games"]:
            path = save_forecasts(args.archive_forecasts, snapshot)
            print(f"Archived forecasts for {len(snapshot['games'])} games in {path}")
        else:
            print("No dated pre-kickoff regular-season games to archive")
    save(DATA / "nfl_players_slim.json", slim)
    save(DATA / "player_values.json", board)
    print(f"Published {len(board['players'])} player and {len(board['sf']) - len(board['players'])} pick values "
          f"from feeds retrieved {inputs['asOf']}")


if __name__ == "__main__":
    main()
