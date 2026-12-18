# Dynasty Ticker review · December 15–16, 2026

## Why Prescott ranked ahead of Williams on December 15

The calculator arithmetic and listed values reproduce on the [08:40 UTC board](https://github.com/nikoskiouris/Dynasty-Ticker/blob/2dac20899847cc4b41b793c2cbcfbdf13a9e937c/docs/data/player_values.json). Dynasty Ticker estimates discounted lineup gains for a 12-team Superflex full-PPR league through 2028. Its horizon excludes resale and seasons beyond 2028. KeepTradeCut's [rankings](https://keeptradecut.com/dynasty-rankings) in the feedback were crowdsourced Superflex half-PPR without TE premium. Their scales and scoring rules differ. The KTC snapshot comes from the field notes. The live page changes over time. No outside prices enter the DT model.

| December 15 observation | Dak Prescott | Caleb Williams |
| --- | ---: | ---: |
| DT position rank and value | QB3 · 50.03 | QB9 · 36.58 |
| KTC rank and points as reported | QB15 · 5,223 | QB2 · 8,516 |
| PPR per appearance | 21.55 in 13 | 19.50 in 10 |
| PPR per scheduled team game so far | 21.55 in 13 | 15.00 in 13 |
| DT PPR per remaining game | 20.28 | 18.00 |
| Remaining 2026 value | 8.26 | 5.79 |
| 2027–28 value | 41.77 | 30.79 |

The future seasons account for 10.98 of Prescott’s 13.45 lead. The age adjustment already favors Williams. The weighted quarterback retention factor used in the future component is 0.815 at 25.07 and 0.648 at 33.38. These factors weight future surplus. They do not predict whether a player will start. The model projects a stronger underlying scoring pace for Prescott. Season estimates include missed opportunities. Williams missed three of Chicago's 13 games.

A sensitivity check substituting 10 appearances for those 13 games only in Williams' elapsed-game input raised his value to 53.55. This deliberately removes the cost of his absences. It illustrates the size of that assumption. Before changing it, evaluate how different absence treatments predict subsequent production in unseen seasons.

The straight swap has no roster-space credit. The difference divided by 36.58 is 36.77%, displayed as 37%. A late 2027 first at 13.86 puts Williams' side at 50.44. A 1.35 roster-space credit puts Prescott’s side at 51.38. The resulting 1.86% gap is inside the 5% band. This balances an offer under DT's assumptions. It cannot predict acceptance.

DT ranked Smith-Njigba, Gibbs, Allen and Robinson first through fourth, matching the order reported for KTC. St. Brown led Chase by 58.53 to 56.23, with 19.77 vs 19.12 PPR per appearance and 19.35 vs 18.63 per remaining game. Lawrence at 53.95 and Love at 45.03 reproduce as QB2 and QB4. The reported KTC ordering went the other way for the receivers and placed Lawrence and Love at QB6 and QB8.

## Trade Tape

The reported solo returns were 28.10 and 39.56 for Prescott, and 29.82 and 54.00 for Williams. Seven of ten priced Nacua returns exceeded 40.80 with a median near 54.06. Seven of 31 Cousins returns exceeded 12.59 and 24 fell below. Nacua was listed on IR and had no weekly forecast coverage. His estimated remaining production fell below replacement, so all 40.80 came from future seasons.

The rolling sample changes. The repository's November 29 receipt file repriced on the December 15 board reproduced both quarterback pairs and Nacua's figure. The December 17 public sample filtered back to the December 15 window reproduced the Cousins counts but had already dropped a Williams return. These are checks on overlapping samples. They cannot reconstruct the precise live sample for an earlier date. Returns use the board selected for review, lack exact pick slots and omit roster-space credit. The samples describe completed deals and do not estimate a market-clearing price or acceptance probability.

## Projection checks

[Sleeper's season feed](https://api.sleeper.app/v1/projections/nfl/regular/2026) supplied 39.16 for Cousins, 284.60 for Smith-Njigba and 361.50 for Allen. All three inputs stayed unchanged across repository boards from November 25 through December 17. The feed DT ingests lacks individual forecast revision times. Board timestamps record retrieval. A preseason origin remains unverified. These season projections are model inputs and may be lower than observed scoring. They are separate from weekly Sleeper projections and DT's remaining-game estimates.

The [weekly stats](https://api.sleeper.app/stats/nfl/player/1166?season=2026&season_type=regular&grouping=week) for Weeks 1–14 show Cousins with Las Vegas in Weeks 1–9 and Minnesota in Weeks 10–14, scoring 244.54 across 14 appearances. Minnesota had its bye in Week 6 and Las Vegas in Week 13. The switch between byes allows 18 player appearances. The [nflverse schedule](https://github.com/nflverse/nflverse-data/releases/download/schedules/games.csv) shows Minnesota with 13 completed games and Detroit, Washington, the Jets and Chicago still ahead. The schedule therefore supports all four remaining opportunities.

The date matters. On December 15, Smith-Njigba scored 337.26 in 13 appearances (25.94 each), including 105.2 across the last four Seattle games (26.30 per team game). The remaining forecast was 94.8 over four games (23.70 each). Allen had 308.54 over 13 appearances (23.73) and a 94-point remaining forecast (23.50 per game). Cousins’ 18.34 for Week 15 and 68.3 over four remaining games (17.08 per game) describe different periods. The December 17 board used in the walkthrough has newer forecasts. Preserve the full-season inputs as totals because the feed does not establish a dependable number of projected player appearances.

## Product decisions

- **Rankings and navigation.** A player query could strand a manager on an empty picks list. Clear it on explicit changes of asset type. Keep the player query when filtering by position. On a close spelling, offer a single unambiguous suggestion and let the manager choose. Keep the list in this tab when returning from Trade Tape. Direct filtered links still choose the requested position.
- **Entering a trade.** The original side-specific path already worked by keyboard. The shared entry field made the receiving team hard to anticipate. Each team now has its own search. Whole offers have a confirmation step with both packages and a swap. An old validation message could survive an edit. Correcting the text now dismisses it. Repeated generic picks remain legal.
- **Actions and navigation.** The advice drawer already applied a change. The verdict now offers the same rescored adjustment inline where available. Trade Tape treated the selected asset as Team 1, so a round trip could reverse the displayed teams while keeping the same assets and verdict. Calculator comparisons now preserve the receiving team through edits and use the same tab. The separate completed-trade links still open a new tab to protect the draft.
- **Ticker and form controls.** The exposed line was a styled native scrollbar. The viewport still scrolls, with pause, resume and the full list retained. Unique field identifiers address the browser’s autofill recommendation. There was no demonstrated autofill failure or runtime exception.
- **Start/Sit.** The connected Sleeper Lineup tool already considers submitted starters and the bench. [Draft PR #572](https://github.com/nikoskiouris/Dynasty-Ticker/pull/572) supplied a guest comparison of two options. The extension handles multiple candidates and interchangeable spots. The DT weekly estimate blends its scoring pace with a current Sleeper forecast. Recent 20th, 50th or 80th percentile scoring adjusts the ranking by matchup outlook. These are heuristics. They do not establish a win probability. When recent history is insufficient the screen labels the projection-only result.
- **Trade reviewer.** [Crowd call](../tickets/done/023-crowd-trade-call.md) offered voting on shared or completed offers. A public submission feed and comments were never included. [Ticket 045](../tickets/done/045-delete-features-not-in-sketches.md) deliberately removed voting. No current restoration PR surfaced. Keep sharing and counteroffers intact and leave voting retired.

## Two different measurement issues

1. The field report saw `ERR_BLOCKED_BY_CLIENT` in a normal profile. In a clean Incognito comparison the script returned 200 and five visit collection requests returned 204. The trade rendered in both. This supports a client-specific explanation. The exact extension or policy is unknown. Blocked clients can be missing from measurement. Other request failures still need individual review.
2. The tab-switch report has a separate explanation. The production [Netlify script](https://dynastyticker.com/.netlify/scripts/rum) flushes events on page hide or when visibility becomes hidden. It posts to `https://ingesteer.services-prod.nsvcs.net/rum_collection`, which the deployed `connect-src` excludes. The script carries the path and browser information. It remained present on requests with DNT and GPC headers, with no visible client opt-out check. Server-side filtering is unknown. [Netlify’s documentation](https://docs.netlify.com/manage/monitoring/real-user-monitoring/) describes site-wide controls. Leave CSP and production settings intact pending verification of the site’s privacy commitments. No client bypass or telemetry outage was inferred. This specific console error can recur.

## Verification

The model review used the December 15 published player fields, injury directory, NFL draft file and [Sleeper's 2025 regular-season scoring feed](https://api.sleeper.app/v1/stats/nfl/regular/2025). The replacement thresholds and the flagged prices and contributions reproduced with the repository's Python model. The calculator review used the repository's package adjustment and verdict functions. This checks arithmetic and input handling. Future performance and market preferences remain uncertain.

The original walkthrough used desktop Chrome and responsive emulation at 400 and 320 pixels. No real league was connected. Its keyboard spot check covered focus order, disclosure and watchlist controls. It was not an accessibility audit. The watchlist star and test trades were cleared in that session.

Several follow-ups narrowed the initial concerns. The shared field already accepted a keyboard selection for the chosen team. The issue was predicting which team would receive each asset. The old duplicate-player warning stayed visible, but submitting the corrected two-pick offer worked. The player page's Rankings link and browser Back already restored filters. The global link from Trade Tape lost them. Shared results and counteroffers kept their original orientation. The reversal was specific to a Tape round trip. The ticker controls worked at 400 pixels, where the desktop line was hard to see.

The follow-up used local Chromium at 1280, 820, 400, 390 and 320 pixels. It included a public Sleeper league and a read-only view of Lineup, followed by returning to the same draft. It did not submit a lineup, test on physical devices, comprehensively exercise league history or team-improvement flows, verify offseason data live, or measure usability with new users.

On the December 17 board the Prescott adjustment produced 50.60 against 51.19 after credit. With Chase, Lamb and St. Brown in the Week 15 comparison, the underdog and toss-up settings recommended Chase. The big favorite setting recommended Lamb and added St. Brown when a second spot opened. These examples check the behavior of the controls. They do not establish that the recommendations improve outcomes.
