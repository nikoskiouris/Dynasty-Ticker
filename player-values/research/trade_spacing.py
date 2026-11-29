"""Compare frozen preseason football prices with subsequent accepted player packages."""
import argparse
import hashlib
import json
import zipfile
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from statistics import median
from urllib.error import HTTPError

from ranking_holdout import CROSSWALK, POSITIONS, STATS, cached_file, csv_rows, make_board

from dynasty_value import value_board

ARCHIVE = 'https://zenodo.org/api/records/23813187/files/fantasy-football-case-studies-v1.zip/content'
# Forecast file commit time, first NFL game scheduled kickoff, Tuesday after week 2 (UTC).
WINDOWS = {
    2023: ('2023-09-01T14:37:09', '2023-09-08T00:20:00', '2023-09-19T06:00:00'),
    2024: ('2024-08-21T02:58:13', '2024-09-06T00:20:00', '2024-09-17T06:00:00'),
}


def candidates(cache):
    with zipfile.ZipFile(cached_file(ARCHIVE, cache)) as source:
        path = 'case-studies/results/primary_units/'
        teams = {r['league'] for r in map(json.loads, source.open(path + 'study1_2024.jsonl')) if r['teams'] == 12}
        superflex = {r['league'] for r in map(json.loads, source.open(path + 'study4_2024.jsonl'))}
    return sorted(teams & superflex, key=lambda key: hashlib.sha256(('2024-spacing-v1' + key).encode()).digest())[:216]


def eligible(league):
    if not league:
        return False
    roster, scoring, settings = league['roster_positions'], league['scoring_settings'], league['settings']
    return (league['total_rosters'] == 12 and settings['type'] == 2 and not settings.get('best_ball')
            and roster.count('QB') == 1 and roster.count('SUPER_FLEX') == 1 and scoring.get('rec') == 1
            and all(not scoring.get(key) for key in ('bonus_rec_te', 'bonus_rec_wr', 'bonus_rec_rb')))


def exchanges(cache):
    def sleeper(path):
        try:
            return json.loads(cached_file('https://api.sleeper.app/v1/league/' + path, cache).read_bytes())
        except HTTPError as error:
            if error.code == 404 and '/' not in path:
                return None
            raise

    def moves(league):
        year = int(league['season'])
        start, kickoff, end = (datetime.fromisoformat(bound).replace(tzinfo=timezone.utc)
                               for bound in WINDOWS[year])
        result = {}
        for leg in (0, 1, 2):
            for trade in sleeper(f"{league['league_id']}/transactions/{leg}"):
                if (trade['status'] != 'complete' or trade['type'] != 'trade' or len(trade['roster_ids']) != 2
                        or trade.get('waiver_budget') or trade.get('draft_picks')):
                    continue
                created = datetime.fromtimestamp(trade['created'] / 1000, timezone.utc)
                date = datetime.fromtimestamp(trade['status_updated'] / 1000, timezone.utc)
                if not start < created <= date < end:
                    continue
                adds = trade.get('adds') or {}
                drops = trade.get('drops') or {}
                if set(drops) != set(adds) or any(owner not in trade['roster_ids'] or
                        drops[key] not in trade['roster_ids'] or drops[key] == owner for key, owner in adds.items()):
                    continue
                sides = [tuple(key for key, received in adds.items() if received == roster)
                         for roster in trade['roster_ids']]
                if all(sides):
                    result[trade['transaction_id']] = (year, date < kickoff, sides, league['league_id'])
        return list(result.values())

    with ThreadPoolExecutor(max_workers=4) as pool:
        recent = [l for l in pool.map(sleeper, candidates(cache)) if eligible(l) and l['season'] == '2024']
        parents = sorted({l['previous_league_id'] for l in recent if l.get('previous_league_id')})
        prior = [l for l in pool.map(sleeper, parents) if eligible(l) and l['season'] == '2023']
        print(f'Eligible league-seasons: 2023={len(prior)}, 2024={len(recent)}')
        return [t for group in pool.map(moves, recent + prior) for t in group]


def summarize(records):
    if not records:
        return 'n=0'
    gaps = [abs(a - b) / (a + b) for a, b, _, _ in records]
    unequal = [(a - b) / (a + b) if n > m else (b - a) / (a + b)
               for a, b, n, m in records if n != m]
    twos = [(a - b) / (a + b) if n > m else (b - a) / (a + b)
            for a, b, n, m in records if sorted((n, m)) == [1, 2]]
    text = f'n={len(records)}, median absolute gap={median(gaps):.1%}'
    for name, values in (('unequal', unequal), ('2:1', twos)):
        text += f', {name} n={len(values)}'
        if values:
            text += f' median package bias={median(values):+.1%}'
    return text


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache-dir', type=Path, default=Path.home() / '.cache/dynasty-ticker/trade-spacing')
    args = parser.parse_args()
    cache = args.cache_dir
    cache.mkdir(parents=True, exist_ok=True)
    trades = exchanges(cache)
    ids = list(csv_rows(CROSSWALK, cache))
    link = {r['sleeper_id']: r['gsis_id'] for r in ids if r['gsis_id'] != 'NA' and r['sleeper_id'] != 'NA'}
    for year in WINDOWS:
        prior = {r['player_id']: r for r in csv_rows(STATS.format(year - 1), cache)
                 if r['season_type'] == 'REG' and r['position'] in POSITIONS}
        board = make_board(year, prior, ids, cache)
        prices, _ = value_board(board, season_week=1)
        for label, pre_only in (('pre-kickoff', True), ('through week 2', False)):
            rows = [sides for y, pre, sides, _ in trades if y == year and (pre or not pre_only)]
            totals = []
            for sides in rows:
                legs = [[link.get(i) for i in side] for side in sides]
                if any(pid not in prices for side in legs for pid in side):
                    continue
                a, b = (sum(prices[pid]['value'] for pid in side) for side in legs)
                totals.append((a, b, len(legs[0]), len(legs[1])))
            print(f'{year} {label}: {len(rows)} eligible trades, {summarize(totals)}')


if __name__ == '__main__':
    main()
