# Dynasty Ticker player and pick values

Dynasty Ticker estimates the lineup advantage a player or rookie pick can add in a 12-team, full-PPR superflex dynasty league. The reference lineup starts one quarterback, two running backs, three wide receivers, one tight end, one flex and one superflex. One value point represents 3.6137 expected discounted PPR points above a replacement lineup. Values are rounded to hundredths and capped at 100. Managers can use the same unit to compare players, picks and packages.

These are estimates of football outcomes. An individual manager’s trade price depends on their team, league rules, risk tolerance and willingness to wait.

## Players

1. Use Sleeper’s full-season and available weekly projections, completed scoring and injury information, plus the NFL schedule from nflverse, to estimate remaining PPR. Remove games that have started. Optimize a league-wide lineup and estimate how many points each player adds when competing for the slots he can actually fill.
2. Estimate next-season and third-season surplus using recent production, team games played, projected scoring, age and positional cohorts. Include NFL draft capital for young players with little experience, with less weight as their own playing record grows. The cohort estimates come from historical NFL production. Discount the next season by 0.85 and the third by 0.7225.
3. Convert projected surplus to expected realized surplus with a curve fitted to historical forecasts and actual NFL results. The 361.37-point reference equals the median of the best estimated preseason players on the 2018 and 2020 development boards. A new leader in today’s rankings does not change the unit. Allocate each player’s rounded score across remaining-season lineup advantage, future production and draft capital. A player with insufficient evidence or a score that rounds to zero has no published price.

Week-by-week timestamps describe retrieval time. Sleeper does not consistently supply an individual forecast revision time. The checked board records which inputs were available and the source of completed-season totals. Each regular-season refresh also saves the pregame Sleeper projections and the model's scoring pace by game so the two can be compared with final box scores. [Forecast archive](research/forecast-history/README.md)

The daily build attaches ESPN player IDs from exact Sleeper and ESPN ID pairs in nflverse rosters. It retains known IDs for free agents and during source outages. ESPN roster entries without a unique priced match display as unpriced. [nflverse roster data](https://github.com/nflverse/nflverse-data/releases/tag/rosters)

The model omits IDP and kicking production. Short-term starting opportunities, injuries, unusually late career changes and custom league settings can all move actual outcomes away from the estimate.

[Surplus calibration and 2023 holdout](research/utility-scale.md) · [Historical age, production and rookie evidence](research/production-evidence.md) · [Remaining-season forecast](research/inseason-forecast.md)

## Rookie picks

For each of the 2000–2018 NFL drafts, take the first 48 drafted QBs, RBs, WRs and TEs in actual NFL selection order. Use that order as a public proxy for selection in a 12-team rookie draft. Measure each player's actual full-PPR production above his season and position’s league-wide replacement level in his first three seasons. Scale 16-game seasons to 17 games and apply the same 0.85 annual discount. Players with no NFL production contribute zero. One player with appearances but no usable identity match was excluded from his band.

The early, mid and late groups represent four choices each. Average their outcomes across classes, pooling adjacent groups when the later group's measured average is higher. A generic pick uses the mean of its round’s three groups. Apply the annual discount for the time from the board date to September 1 of the rookie’s first season. Then convert the resulting surplus to the same value scale used for players. The board covers the next three rookie classes, rounds one through four.

For example, the first four eligible NFL selections averaged 119.128 discounted surplus PPR after fitting. Before discounting the wait to that rookie season, this gives an early first a value of 32.97. A four-slot group represents a distribution of outcomes. NFL draft order differs from fantasy draft order, and the estimates do not account for the strengths of a specific upcoming class. The average absolute error per individual draftee in the 2019–2022 classes was 46.71 discounted PPR (12.93 value points). All three performance seasons had finished before evaluation.

To reproduce the pick fit, download the following nflverse CSVs into one directory, preserving filenames, and run `python3 player-values/fit_rookie_picks.py /path/to/csvs`. The command prints the fit and holdout results. The daily updater uses the frozen historical fit. [Season statistics](https://github.com/nflverse/nflverse-data/releases/download/player_stats/player_stats_season.csv) · [Player identifiers](https://github.com/nflverse/nflverse-data/releases/download/players/players.csv) · [NFL draft selections](https://github.com/nflverse/nflverse-data/releases/download/draft_picks/draft_picks.csv)

## Build

From the repository root, run `python3 scripts/update_nfl_draft_picks.py`, `python3 player-values/build_trade_values.py`, and `python3 scripts/check_market_files.py --fail-on-age`. The builder reads Sleeper and nflverse inputs and writes the timestamped player/pick board and slim player directory. The optional `--save-inputs PATH` preserves the normalized observations for a local reproducibility check. Independent model snapshots use version `dynasty-football-v1`.
