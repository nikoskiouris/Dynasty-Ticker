# Pregame forecast history

The daily player-value refresh saves one gzip-compressed JSON file per regular-season capture, grouped by season. Each file contains the inputs for a future game as they were available during that build. Sleeper can revise a projection after it was first published.

Each game has its nflverse game ID, scheduled kickoff in UTC, NFL week and teams. Each eligible player has a Sleeper ID, position, team, injury status, direct Sleeper PPR projection and the scoring pace used by Dynasty Ticker. The pace includes the model's IR/PUP adjustment. A numeric zero is a forecast. A null field means the corresponding estimate was unavailable. A null game-level forecast source means the weekly feed was unavailable. The backup flag records when a teammate’s projection supplied evidence for a backup QB role.

The origin is the end of collection (`capturedAt`). Only games with a confirmed kickoff after that instant qualify. The board's `boardAsOf` records the start of the same collection. Players already listed Out are excluded from that active week's game. They remain eligible for later games. Each capture is immutable. A newly collected board can have identical prices and still supply a new forecast observation.

## Comparing forecasts with final scores

From the repository root, run the scorer with one archive file. For example, the first capture is available with the following command.

```sh
python3 player-values/research/score_forecast_archive.py player-values/research/forecast-history/2026/20261129T203837607442Z.json.gz
```

The scorer uses 75% Sleeper for the active week and compares 75%, 50% and 25% Sleeper for later weeks. The player's frozen scoring pace supplies the balance. It reports mean absolute error on the same player-games for all three candidates. A missing player score can count as zero after the game and team score sheets are verified. Missing projections, team changes, unavailable outcomes and unfinished games have separate counts. For the total-points comparison, a player must have both forecasts and a verified outcome for every game where they appear in the file. The reported errors are in full-PPR points.

Captures from multiple days can include the same player and target game. When comparing performance across dates, report the number of distinct player-games and the forecast lead as well as the number of observations.

To collect a capture manually, use the builder's `--archive-forecasts DIRECTORY` option. It uses the schedule and projections already read for that board. The daily workflow stores the files here.
