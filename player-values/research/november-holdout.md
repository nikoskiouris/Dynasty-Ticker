# November Sleeper exchange samples

## Selecting the held leagues

We used roster and format information to select leagues before reading their November transactions. The four earlier manifests contained 245 eligible leagues and 2,641 current Sleeper owners or co-owners. We sorted those managers by the SHA-256 hash of a fixed prefix and their public ID, and looked up the other 2026 leagues of the first 720. After excluding every league ID in the prior manifests, all 232 new eligible leagues fit the prespecified 250-league limit. Each is a managed 12-team full-PPR dynasty league with one QB slot, one superflex, four-point passing touchdowns, zero positional reception premium and no starting IDPs. Other roster slots and scoring settings can differ. [Selection code](collect_november_holdout.py) · [Frozen league IDs](november-holdout-leagues.txt)

The new leagues contained 445 completed two-manager exchanges proposed and completed between November 1 and November 27, inclusive, in UTC. We required reciprocal asset ownership, no FAAB and full identification of both sides. We removed 146 trades where either roster lacked a current owner or included a manager from the earlier panels, leaving 299 trades in 116 leagues. Membership comes from the November 28 roster snapshot. Manager turnover and relationships across leagues are possible. This is a retrospectively held-out network sample of completed deals. It does not measure rejected offers or subsequent NFL outcomes. [Frozen transactions](november-holdout-trades.json)

## Second sample

We froze a second league sample before the first result was available. The selection used the next 720 managers in the original hash order and excluded all 232 leagues and all observed managers from the first sample. In total, 4,759 previous managers were excluded. The second sample contained 179 new eligible leagues. Of 292 eligible exchanges, 87 involved a previous or unidentified manager. The remaining 205 offers came from 83 leagues. [League IDs](november-confirmation-leagues.txt) · [Transactions](november-confirmation-trades.json)

For a fresh collection, run `python3 player-values/research/collect_november_holdout.py --cache-dir /tmp/holdout-cache --output-dir /tmp/holdout-export`. League membership can change after the retrieval date. The checked-in league and transaction manifests preserve the original sample. Pass `--confirmation` to collect the second sample.
