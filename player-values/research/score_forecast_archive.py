"""Score one frozen forecast snapshot against completed NFL games. Run with a .json.gz path."""
import argparse
import gzip
import json
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from statistics import mean
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from value_inputs import SCHEDULE, fetch, number
from weekly_origins import team_abbreviation

# All three candidates keep 75% of the direct projection in the active week.
LATER_WEIGHTS = (.75, .50, .25)


def game_status(game, scheduled, captured, now):
    if not scheduled or int(scheduled['week']) != game['week'] or any(
        team_abbreviation(scheduled[f'{side}_team']) != game[side] for side in ('home', 'away')
    ):
        return 'schedule_mismatch'
    if not scheduled['gameday'] or not scheduled['gametime']:
        return 'kickoff_unconfirmed'
    kickoff = datetime.fromisoformat(f"{scheduled['gameday']}T{scheduled['gametime']}").replace(
        tzinfo=ZoneInfo('America/New_York'))
    if min(kickoff, datetime.fromisoformat(game['kickoff'])) <= captured:
        return 'capture_after_kickoff'
    if kickoff >= now or not scheduled['home_score'] or not scheduled['away_score']:
        return 'unfinished'
    return 'final'


def week_results(season, week):
    rows = fetch(f'https://api.sleeper.app/stats/nfl/{season}/{week}?season_type=regular')
    if not isinstance(rows, list) or any(
        not isinstance(r, dict) or r.get('category') != 'stat' or r.get('season_type') != 'regular'
        or str(r.get('week')) != str(week) or str(r.get('season')) != str(season)
        or not isinstance(r.get('stats'), dict) or not r.get('player_id') for r in rows
    ):
        raise ValueError(f'Unexpected Sleeper score sheet for {season} Week {week}')
    by_player = defaultdict(list)
    for r in rows:
        by_player[str(r['player_id'])].append(r)
    scores = fetch(f'https://api.sleeper.app/scores/nfl/regular/{season}/{week}')
    if not isinstance(scores, list) or any(
        not isinstance(g, dict) or not g.get('game_id') or not isinstance(g.get('metadata'), dict)
        or str(g.get('season')) != str(season) or str(g.get('week')) != str(week) for g in scores
    ):
        raise ValueError(f'Unexpected Sleeper scoreboard for {season} Week {week}')
    by_game = {str(g['game_id']): g for g in scores}
    if len(by_game) != len(scores):
        raise ValueError(f'Duplicate Sleeper game ID for {season} Week {week}')
    return by_player, by_game


def confirm_final(result, scheduled, captured):
    if result is None:
        return 'unconfirmed_sleeper_game'
    meta = result['metadata']
    if meta.get('canceled') or result.get('status') != 'complete' or meta.get('is_over') is not True:
        return 'unconfirmed_final_status'
    start = number(result.get('start_time'))
    if start is None or start <= captured.timestamp() * 1000:
        return 'unconfirmed_pregame_capture'
    for side in ('home', 'away'):
        if team_abbreviation(meta.get(f'{side}_team')) != team_abbreviation(scheduled[f'{side}_team']):
            return 'sleeper_team_mismatch'
        if number(meta.get(f'{side}_score')) != float(scheduled[f'{side}_score']):
            return 'final_score_mismatch'
    return 'final'


def verified_game_id(game, sheet):
    ids = []
    for side, other in (('home', 'away'), ('away', 'home')):
        team, opponent = game[side], game[other]
        matches = [r for r in sheet.get(team, []) if team_abbreviation(r.get('team')) == team
                   and team_abbreviation(r.get('opponent')) == opponent and r['stats'].get('gp') == 1]
        if len(matches) != 1 or not matches[0].get('game_id'):
            return None
        ids.append(str(matches[0]['game_id']))
    return ids[0] if ids[0] == ids[1] else None


def realized(player, game_id, sheet):
    rows = sheet.get(player['playerId'], [])
    if not rows:
        return 'absent_from_verified_game', 0
    if len(rows) != 1 or str(rows[0].get('game_id')) != game_id or team_abbreviation(rows[0].get('team')) != player['team']:
        return 'ambiguous_player_team_or_game', None
    points = rows[0]['stats'].get('pts_ppr')
    if points is None:
        return 'omitted_ppr_in_verified_game', 0
    return ('scored', points) if number(points) is not None else ('invalid_score', None)


def run(snapshot):
    if snapshot['schemaVersion'] != 1:
        raise ValueError('Unsupported forecast snapshot version')
    season, active = snapshot['season'], snapshot['activeWeek']
    captured, now = datetime.fromisoformat(snapshot['capturedAt']), datetime.now(timezone.utc)
    schedule = {r['game_id']: r for r in fetch(SCHEDULE, csv_format=True)
                if r['season'] == str(season) and r['game_type'] == 'REG'}
    weekly, unavailable_weeks = {}, {}
    game_counts, row_counts = Counter(), Counter()
    all_games, errors = defaultdict(set), defaultdict(list)
    archived_game_ids = set()
    for game in snapshot['games']:
        gid, week = game['gameId'], game['week']
        if gid in archived_game_ids:
            raise ValueError(f'Duplicate archived game {gid}')
        archived_game_ids.add(gid)
        state = game_status(game, schedule.get(gid), captured, now)
        sleeper_id = None
        if state == 'final':
            if week not in weekly:
                try:
                    weekly[week] = week_results(season, week)
                except (OSError, ValueError) as error:
                    weekly[week] = None
                    unavailable_weeks[week] = str(error)
            if weekly[week] is None:
                state = 'unavailable_week_results'
            else:
                sheet, scoreboard = weekly[week]
                sleeper_id = verified_game_id(game, sheet)
                if sleeper_id is None:
                    state = 'unconfirmed_team_score_sheet'
                else:
                    state = confirm_final(scoreboard.get(sleeper_id), schedule[gid], captured)
        game_counts[state] += 1
        for p in game['players']:
            pid = p['playerId']
            if week in all_games[pid] or p['team'] not in (game['home'], game['away']):
                raise ValueError(f'Duplicate or misassigned player {pid} in {gid}')
            all_games[pid].add(week)
            direct, pace = number(p['sleeperPpr']), number(p['empiricalPpr'])
            if direct is None or pace is None:
                row_counts['missing_direct' if direct is None else 'missing_pace'] += 1
                continue
            if state != 'final':
                row_counts[state] += 1
                continue
            status, actual = realized(p, sleeper_id, sheet)
            row_counts[status] += 1
            if actual is not None:
                weights = LATER_WEIGHTS if week > active else (.75,) * len(LATER_WEIGHTS)
                errors[pid].append([w * direct + (1 - w) * pace - actual for w in weights])
    individual = [row for games in errors.values() for row in games]
    complete = [[sum(column) for column in zip(*rows)] for pid, rows in errors.items()
                if len(rows) == len(all_games[pid])]
    message = 'Scored verified outcomes.' if individual else 'No comparable finalized player-games yet.'
    if archived_game_ids and game_counts['unfinished'] == len(archived_game_ids):
        message = 'No finalized games yet.'
    return dict(captured_at=snapshot['capturedAt'], status=message, game_counts=dict(game_counts),
                unavailable_weeks=unavailable_weeks, player_game_counts=dict(row_counts),
                comparable_player_games=len(individual),
                archived_players=len(all_games), complete_direct_forecast_players=len(complete),
                candidates=[dict(current_week_weight=.75, later_week_weight=w,
                                 player_game_mae=mean(abs(r[i]) for r in individual) if individual else None,
                                 complete_player_total_mae=mean(abs(r[i]) for r in complete) if complete else None)
                            for i, w in enumerate(LATER_WEIGHTS)])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('snapshot', type=Path)
    args = parser.parse_args()
    with gzip.open(args.snapshot, 'rt') as stream:
        print(json.dumps(run(json.load(stream)), indent=2))
