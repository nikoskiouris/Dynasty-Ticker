"""Rebuild recent trade receipts from completed exchanges in format-matched Sleeper leagues."""
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
from threading import Lock
from time import monotonic, sleep
from urllib.error import HTTPError, URLError
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
RESEARCH = ROOT / "player-values" / "research"
sys.path.insert(0, str(RESEARCH))
from sleeper_exchanges import SLEEPER, exchange, league_eligible

OUTPUT = ROOT / "docs/data/trade-receipts.json"
API = "https://api.sleeper.app/v1"
ASSET = re.compile(r"(?:[0-9]+|pick:20[0-9]{2}:[1-9][0-9]?)")
lock = Lock()
last_request = 0.0


def request(url):
    global last_request
    for attempt in range(3):
        with lock:
            sleep(max(0, last_request + 0.12 - monotonic()))
            last_request = monotonic()
        try:
            with urlopen(url, timeout=15) as response:
                return json.load(response)
        except (HTTPError, URLError, TimeoutError) as exc:
            if attempt == 2 or isinstance(exc, HTTPError) and exc.code not in (429, 500, 502, 503, 504):
                raise
            sleep(2 ** attempt)


def sample(ids, limit):
    return sorted(set(ids), key=lambda key: sha256(key.encode()).digest())[:limit]


def research_panel():
    manifests = ("market-leagues-2026.txt", "market-leagues-independent-2026.txt")
    return {key for name in manifests for key in (RESEARCH / name).read_text().splitlines()}


def matched_leagues(pool, keys, season):
    leagues = pool.map(request, (SLEEPER + key for key in sorted(keys)))
    return [league["league_id"] for league in leagues if league and league_eligible(league, season)]


def current_leagues(pool, season):
    # Fixed public-league seed, selected without looking at trade activity.
    seeds = set()
    for manifest in sorted(RESEARCH.glob("november-*-leagues.txt")):
        seeds.update(manifest.read_text().splitlines())
    if season == "2026":
        return matched_leagues(pool, set(sample(seeds, 128)) | research_panel(), season)

    # Sleeper creates new league IDs each season. Find current dynasty leagues
    # through managers of the original panel, then recheck format before sampling.
    rosters = pool.map(request, (SLEEPER + key + "/rosters" for key in sample(seeds | research_panel(), 24)))
    managers = [r["owner_id"] for league in rosters for r in league or [] if r.get("owner_id")]
    pages = pool.map(request, (f"{API}/user/{key}/leagues/nfl/{season}" for key in sample(managers, 72)))
    return sample((lg["league_id"] for page in pages for lg in page or [] if league_eligible(lg, season)), 275)


def supported(sides):
    return bool(sides) and all(ASSET.fullmatch(asset) for side in sides for asset in side)


def observed_trades(pool, leagues, week, cutoff, observed):
    # Weeks zero and one also hold offseason trades.
    weeks = sorted({0, 1, *range(max(0, week - 9), week + 1)})
    keys = [(league, w) for league in leagues for w in weeks]
    pages = pool.map(request, (f"{SLEEPER}{league}/transactions/{w}" for league, w in keys))
    for (league, w), page in zip(keys, pages, strict=True):
        if not isinstance(page, list):
            raise ValueError(f"Missing transaction page for {league}, week {w}")
        for trade in page:
            accepted = trade.get("status_updated") or 0
            if not cutoff <= accepted <= observed:
                continue
            sides = exchange(trade)
            if not supported(sides):
                continue
            tid = trade["transaction_id"]
            yield dict(transaction=tid, league=league, week=w, accepted=accepted, sides=sides)


def collect():
    now = datetime.now(UTC).replace(microsecond=0)
    cutoff = int((now - timedelta(days=60)).timestamp() * 1000)
    observed = int(now.timestamp() * 1000)
    state = request(API + "/state/nfl")
    week = int(state["leg"])
    rows = {}
    # Reuse the two independently collected November panels within the window.
    for path in sorted(RESEARCH.glob("november-*-trades.json")):
        for row in json.loads(path.read_bytes()):
            if cutoff <= row["accepted"] <= observed and supported(row["sides"]):
                rows[row["transaction"]] = {k: row[k] for k in ("transaction", "league", "week", "accepted", "sides")}
    with ThreadPoolExecutor(max_workers=8) as pool:
        leagues = current_leagues(pool, str(state["league_season"]))
        if not leagues:
            raise ValueError("No current leagues match the receipt format")
        for row in observed_trades(pool, leagues, week, cutoff, observed):
            rows[row["transaction"]] = row
    trades = sorted(rows.values(), key=lambda r: (-r["accepted"], r["transaction"]))
    data = dict(asOf=now.isoformat().replace("+00:00", "Z"), trades=trades)
    tmp = OUTPUT.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    tmp.replace(OUTPUT)
    print(f"Collected {len(trades)} trades. Scanned {len(leagues)} current leagues through {data['asOf']}.")


if __name__ == "__main__":
    collect()
