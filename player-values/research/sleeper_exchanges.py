"""Collect dated, completed Sleeper exchanges from format-matched public leagues."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
import hashlib
import json
from pathlib import Path
from time import sleep

from ranking_holdout import fetch

DIRECTORY = Path(__file__).resolve().parent
SLEEPER = "https://api.sleeper.app/v1/league/"
IDP = {"DL", "LB", "DB", "IDP_FLEX"}


def milliseconds(date):
    return int(datetime.fromisoformat(date.replace("Z", "+00:00")).timestamp() * 1000)


def league_eligible(league, season="2026"):
    scoring, slots, settings = league["scoring_settings"], league["roster_positions"], league["settings"]
    return (league["season"] == season and league["total_rosters"] == 12 and settings["type"] == 2
            and not settings.get("best_ball") and slots.count("QB") == slots.count("SUPER_FLEX") == 1
            and not IDP.intersection(slots) and scoring.get("rec") == 1 and scoring.get("pass_td") == 4
            and not any(scoring.get(key) for key in ("bonus_rec_te", "bonus_rec_rb", "bonus_rec_wr")))


def exchange(trade):
    rosters = trade.get("roster_ids") or []
    if (trade["type"] != "trade" or trade["status"] != "complete" or len(set(rosters)) != 2
            or trade.get("waiver_budget")):
        return None
    adds, drops = trade.get("adds") or {}, trade.get("drops") or {}
    if set(adds) != set(drops) or any({adds[p], drops[p]} != set(rosters) for p in adds):
        return None
    picks = trade.get("draft_picks") or []
    if any({p["owner_id"], p["previous_owner_id"]} != set(rosters) for p in picks):
        return None
    sides = [[p for p in adds if adds[p] == rid] +
             [f"pick:{p['season']}:{p['round']}" for p in picks if p["owner_id"] == rid] for rid in rosters]
    return sorted(sides, key=len) if all(sides) else None


def collect_trades(cache, max_week=12, panel=DIRECTORY / "market-leagues-2026.txt"):
    def download(league_id):
        league = json.loads(fetch(SLEEPER + league_id, cache))
        if not league or not league_eligible(league):
            return False, {}
        found = {}
        for week in range(max_week + 1):
            url = f"{SLEEPER}{league_id}/transactions/{week}"
            cache_name = hashlib.sha256(url.encode()).hexdigest()[:16] + "-" + str(week)
            if not (cache / cache_name).exists():
                sleep(.30)  # Pace network access across the four workers.
            for t in json.loads(fetch(url, cache)):
                if not (milliseconds("2026-08-18T08:00:00Z") <= t["created"] <= t["status_updated"]
                        < milliseconds("2026-11-28T00:00:00Z")):
                    continue
                sides = exchange(t)
                if sides:
                    tid = t["transaction_id"]
                    found[tid] = dict(transaction=tid, league=league_id, week=week, proposed=t["created"],
                                      accepted=t["status_updated"], sides=sides)
        return True, found

    ids = panel.read_text().splitlines()
    result, allowed = {}, 0
    with ThreadPoolExecutor(4) as pool:
        for eligible, trades in pool.map(download, ids):
            allowed += eligible
            result.update(trades)
    print(f"Leagues: {allowed} included from {len(ids)} candidates.")
    return sorted(result.values(), key=lambda t: (t["proposed"], t["transaction"]))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache-dir", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--panel", type=Path, default=DIRECTORY / "market-leagues-2026.txt")
    args = parser.parse_args()
    args.cache_dir.mkdir(parents=True, exist_ok=True)
    trades = collect_trades(args.cache_dir, panel=args.panel)
    args.output.write_text(json.dumps(trades, separators=(",", ":")) + "\n")
