"""Rebuild rookie pick estimates from local nflverse CSVs; see README for inputs."""
import argparse
import csv
from collections import defaultdict
from pathlib import Path
from statistics import mean

from dynasty_value import DISCOUNT, STARTERS, replacement_levels


def read(directory, name):
    with (directory / name).open(encoding="utf-8-sig", newline="") as handle:
        return list(csv.DictReader(handle))


def rookie_bands(directory, first_year, last_year):
    """Each rookie is assigned a slot using only draft-time selection information."""
    scores, populations = {}, defaultdict(lambda: {pos: [] for pos in STARTERS})
    for row in read(directory, "player_stats_season.csv"):
        year, pos = int(row["season"]), row["position"]
        if row["season_type"] != "REG" or pos not in STARTERS or not first_year <= year <= last_year + 2:
            continue
        points = float(row["fantasy_points_ppr"] or 0) * (17 / 16 if year < 2021 else 1)
        scores[year, row["player_id"]] = (pos, points)
        populations[year][pos].append(points)
    limits = {year: replacement_levels(by_position) for year, by_position in populations.items()}
    by_pfr = {r["pfr_id"]: r["gsis_id"] for r in read(directory, "players.csv") if r["pfr_id"] and r["gsis_id"]}
    classes = defaultdict(list)
    for row in read(directory, "draft_picks.csv"):
        year = int(row["season"])
        if first_year <= year <= last_year and row["position"] in STARTERS:
            classes[year].append(row)
    bands = [[] for _ in range(12)]
    missing = 0
    for year in range(first_year, last_year + 1):
        eligible = sorted(classes[year], key=lambda row: int(row["pick"]))
        if len(eligible) < 48:
            raise ValueError(f"Fewer than 48 eligible offensive draftees in {year}")
        for slot, row in enumerate(eligible[:48]):
            player = row["gsis_id"] or by_pfr.get(row["pfr_player_id"])
            if not player and int(row["games"] or 0):
                # Preserve his slot. An unlinked player with games has an unknown outcome.
                missing += 1
                continue
            surplus = 0.0
            for season in range(year, year + 3):
                pos, points = scores.get((season, player), (row["position"], 0.0))
                surplus += DISCOUNT ** (season - year) * max(0, points - limits[season][pos])
            bands[slot // 4].append(surplus)
    return bands, missing


def monotone_means(bands):
    """Pool adjacent reversals: an earlier draft choice can take the same player."""
    pooled = []
    for band in bands:
        pooled.append((sum(band), len(band), 1))
        while len(pooled) >= 2:
            older, newer = pooled[-2:]
            if older[0] / older[1] >= newer[0] / newer[1]:
                break
            pooled[-2:] = [tuple(a + b for a, b in zip(older, newer))]
    return [round(total / n, 3) for total, n, width in pooled for _ in range(width)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    args = parser.parse_args()
    training, missing = rookie_bands(args.directory, 2000, 2018)
    estimates = monotone_means(training)
    print("Training 2000–18, missing identity:", missing, "slot-band PPR:", estimates)
    held_out, missing = rookie_bands(args.directory, 2019, 2022)
    print("Holdout 2019–22, missing identity:", missing, "observed:",
          [round(mean(band), 2) for band in held_out])
    print("Held-out mean absolute error per draftee (discounted lineup PPR):",
          round(mean(abs(value - predicted) for band, predicted in zip(held_out, estimates) for value in band), 2))


if __name__ == "__main__":
    main()
