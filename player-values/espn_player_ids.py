"""Attach exact provider identities after pricing. NFLverse rosters carry both IDs."""
import csv
import io
import json
import sys
from collections import defaultdict
from http.client import HTTPException
from urllib.request import urlopen


ROSTERS = "https://github.com/nflverse/nflverse-data/releases/download/rosters/roster_{}.csv"


def attach_espn_ids(board, previous_path):
    by_sleeper = defaultdict(set)
    by_espn = defaultdict(set)
    try:
        with urlopen(ROSTERS.format(board["season"]), timeout=20) as response:
            rows = csv.DictReader(io.StringIO(response.read().decode("utf-8-sig")))
            if not {"espn_id", "sleeper_id"}.issubset(rows.fieldnames or []):
                raise ValueError("Missing identity columns")
            for row in rows:
                espn, sleeper = row["espn_id"], row["sleeper_id"]
                if espn and sleeper and espn.isdigit() and sleeper.isdigit():
                    by_espn[espn].add(sleeper)
                    by_sleeper[sleeper].add(espn)
    except (OSError, HTTPException, ValueError, csv.Error) as error:
        print(f"ESPN roster identifiers unavailable: {error}", file=sys.stderr)

    # Free agents and offseason leagues can precede the new season's roster file.
    # Reuse a known pair only when neither side has a newer association.
    try:
        previous = json.loads(previous_path.read_text())["players"]
    except (FileNotFoundError, ValueError, KeyError):
        previous = {}
    for asset, meta in previous.items():
        espn = meta.get("espnId")
        sleeper = asset.removeprefix("player:")
        if espn and sleeper not in by_sleeper and espn not in by_espn:
            by_sleeper[sleeper].add(espn)
            by_espn[espn].add(sleeper)

    for asset, meta in board["players"].items():
        ids = by_sleeper.get(asset.removeprefix("player:"), ())
        if len(ids) == 1:
            espn = next(iter(ids))
            if len(by_espn[espn]) == 1:
                meta["espnId"] = espn
