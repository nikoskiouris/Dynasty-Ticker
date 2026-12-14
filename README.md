# Dynasty Ticker

Dynasty Ticker helps a Sleeper dynasty manager answer three questions: what is this player worth, is this trade fair, and does this move help my team. The site publishes one dynasty value per supported asset for 12-team superflex PPR leagues. Player point projections come directly from Sleeper. The site reads Sleeper from the browser and public ESPN Fantasy Football leagues through a Netlify function.

## What is in this repo
- **Web app:** React and TypeScript screens in `docs/react/`. Vite builds the static site into `dist/`.
- **Modules:** `docs/modules/` — routing, Sleeper client, values, verdict copy, trade talk, rankings, league history, season engine.
- **Functions:** `netlify/` — shared-trade pages and cards (`/t/<code>`), the daily player-value file (`market`), first-party page counts, the searched-username list.
- **Player values:** `player-values/` — the valuation model, daily builder and historical evaluation.
- **Agent coding policy:** `.cursor/skills/no-unit-tests/SKILL.md` — no unit tests or automated test suite.

## Web app

Use Node 22.12.0 and Python 3.12. Install dependencies with `npm ci`, then run `npm run serve`. This type-checks the frontend, creates a production build, and serves it at http://127.0.0.1:4173 with the local market, ESPN, player-page, and trade-share handlers. The local server returns 404 for `/api/*`. Run `npm run build` after editing to rebuild while the server is running, or use `npm run dev` for Vite development.

[Build checks](.github/workflows/build-checks.yml) run on pull requests and pushes to `develop`. The read-only job installs locked dependencies with lifecycle scripts disabled, builds the site, checks debug invariants, validates the bundled data and archives offline, and checks JavaScript syntax and CSP consistency. No site credentials are required.

Rankings and the calculator work before a league is connected.

1. **Trade Calculator** (`/trade?give=…&get=…`) — two columns (Team 1 receives / Team 2 receives) and one trade draft. Type a whole trade in plain words in the talk box ("Gibbs and a 1st for Nabers", "is Gibbs for Bijan fair?", "undo") or add pieces by search. One verdict on a fairness scale (Even, Close, Unfair, Lopsided), an "Even it up" suggestion, and **Get trade advice** (rules, no AI). The calculator is never team-specific: with or without a league it shows Team 1 / Team 2 and no ownership or Team impact. Connecting Sleeper keeps the trade. **Share trade** makes a `/t/<code>` link with its own preview card.
2. **Player Rankings** (`/players`) — every priced player and pick, sortable, with search (nicknames like JSN work). Player pages (`/player/<sleeper id>`) show the price, the factors behind it, its trend, production, and similar values.
3. **Trade Tape** (`/tape`) — search for a player or pick, browse the most traded assets, or open your Rankings watchlist. Each bar represents a completed Sleeper trade where the asset went alone. Select a bar to see both packages, inspect the original league trade or open the deal in a new calculator tab. **Compare an offer** plots a hypothetical return in gold and keeps the assets in the URL. The calculator also links eligible offers from **Comparable trades**. Totals use current listed values before the best-player bonus. Trade and valuation dates can differ. Picks have no reported slot. Trades with unavailable prices stay in the list with a subtotal for the priced assets.
4. **My Leagues** (`/leagues`, then `/l/<league>`) — enter a Sleeper username or league ID. Open your roster for weekly Start/Sit, **Standings** for records and playoff odds, **Trades** for past deals and grades, or **History** for champions, records and rivalries. Leagues without weekly lineup decisions show **My Team** for roster value, picks and position ranks.

The ESPN field under **My Leagues** accepts a football league ID or a fantasy.espn.com league or team link. It shows team rosters with current Dynasty Ticker values, weekly matchups, and standings. ESPN team links carry the selected team and season. For a private league, choose **Open my league on ESPN**, sign in, then return to Dynasty Ticker. If an iPhone opens the ESPN Fantasy app, the private-league screen lets you copy the ESPN address and paste it into a new browser tab. If the browser cannot connect, check whether ESPN’s data page shows your league. A member can paste a roster response or choose a saved copy. An ESPN authorization error contains no roster to import. The imported snapshot stays in the current tab and clears on reload. Future pick ownership and trade history are available through the Sleeper integration.

Old links (`?tab=…`, `?view=ranks`, removed rooms like Find a trade) still open the closest page.

Product purpose and how to choose between competing asks live in `AGENTS.md`. First-visit usability tasks live in `research/first-visit-tasks.md`.

### Value source
Rankings, player pages, Trade Calculator, My Leagues and share cards read one **12-team Superflex full-PPR dynasty** board at `docs/data/player_values.json`. Dynasty Ticker estimates a player's discounted PPR production above a replacement starter for the remaining season and the next two. Rookie pick estimates use realized outcomes from historical NFL draft cohorts, with NFL selection order as a proxy for rookie draft order. Future picks are discounted for the wait. Players and picks use one 0–100 scale.

The calculator compares listed values and can give a small best-player bonus to the side receiving the best asset. When the other side receives more value in supporting pieces, the credit is 10% of the smaller of the best-asset gap and the supporting-pieces gap. For example, 80 versus 50 + 30 gets a 3-point credit on the 80 side. This is a trade comparison heuristic. Each asset retains its listed value.

**Comparable trades** under the verdict come from a separate daily sample of completed two-team Sleeper deals in the past 60 days. The collector checks league format, both packages and reciprocal transfers. It excludes trades involving FAAB. Picks are recorded by year and round. The calculator matches assets across both sides and uses current listed prices to screen substitutions. These trades never set player prices. Rebuild the sample with `python3 scripts/refresh_trade_receipts.py`. [Collection](scripts/refresh_trade_receipts.py) · [Matching](docs/modules/trade-receipts.js)

On a connected league's home screen, **Find offers for** checks a selected player's potential partners against positional need and owned assets. Each suggested package can open in the calculator.

Run `python3 player-values/build_trade_values.py` to refresh the board and `python3 scripts/check_market_files.py --fail-on-age` to check the generated file. The [model notes](player-values/README.md) document the inputs, weights, assumptions and historical checks.

The daily refresh (`.github/workflows/refresh-player-values.yml`) commits the new snapshot to `develop` and publishes the checked files to the `market-data-football` Netlify Blobs store. The football model reads only the new store. The earlier model used a separate store named `market-data`. The live site serves the newest board for its deployed model. The repository variable `MARKET_PUBLISH=off` stops daily board publishing.

A release ships its tagged prices after freshness and integrity checks. New dated trade links can retrieve their original independent snapshot. The [historical manifest](docs/data/verified-archive-index.json) identifies the earlier boards retained for shared trades and trade-date grades. Those boards preserve listed prices and original straight-swap verdicts. Historical packages show the original listed prices and explain that the earlier adjustment is unavailable. Other older links keep their players and picks and show the current football-model values with a notice. Current rankings and trends use only the new model.

## Live site (dynastyticker.com)

[dynastyticker.com](https://dynastyticker.com/) runs on Netlify. Open pull requests against `develop`. Use `npm run serve` for previews. Keep GitHub Pages off and Netlify’s Git build status set to **Stopped builds**. The [build settings workflow](.github/workflows/stop-netlify-git-builds.yml) maintains that setting.

- **Site code** ships only on release. An owner-approved promotion from `develop` into `prod` runs [Cut release](.github/workflows/cut-release.yml), which publishes a GitHub Release and deploys its tagged checkout in a separate job. A [manually published release](.github/workflows/deploy-release.yml) has its own deployment path. The [manual refresh](.github/workflows/deploy-site.yml) redeploys the latest published release with refreshed market files.
- **Market data** updates independently every day. Keep `develop` as the default branch so the [daily workflow](.github/workflows/refresh-player-values.yml) runs. It uses the model on `develop`, including unreleased model changes. The repository variable `MARKET_PUBLISH=off` disables daily publishing of values and trade receipts.
- **Release safeguards** in [deploy_live_site.sh](scripts/deploy_live_site.sh) validate the board, run debug checks, build `dist/` and check function bundles. After upload, the script checks the live board, its dated archive and a shared trade card.

### Environment

Store credentials privately. Local builds and offline validation require none of these settings.

| Where | Variable | Purpose |
| --- | --- | --- |
| GitHub Actions secrets | `NETLIFY_AUTH_TOKEN`, `NETLIFY_SITE_ID` | Authorize deployments, build settings and daily data publishing. |
| Netlify Functions and Runtime | `VISIT_SALT` | The existing release preflight provisions this legacy salt if missing or invalid. |
| Netlify Functions | `ANALYTICS_SALT` | Enable daily unique counts and weekly engagement. Keep it stable across releases. |
| Netlify Functions | `ANALYTICS_READ_TOKEN` | Protect `/api/analytics-stats`. The endpoint returns 404 if no valid token is configured. |
| Netlify Functions | `POSTHOG_PROJECT_TOKEN`, `POSTHOG_REGION` | Optional product analytics, described below. |

### Traffic

Netlify Web Analytics estimates unique visitors by IP. A person can use more than one network, and several people can share an address. The first-party `/api/collect` endpoint records aggregate events. With `ANALYTICS_SALT`, it can also count daily unique visitors and track weekly engagement.

### Weekly active browsers

Weekly activity is one distinct browser that reaches a priced trade verdict, successfully opens a Sleeper league, or sees a rendered player profile in the trailing 168 hours. Homepage visits and incomplete actions do not qualify. One browser using several tools or returning on multiple days is counted once. This is a browser count, not a person or account count; do not infer it from Netlify visitors or sum daily uniques.

Read `weeklyEngagement` in the existing authenticated `GET /api/analytics-stats` response using `ANALYTICS_READ_TOKEN` privately. If the stats read token is unavailable, authorized operators can also use `node scripts/weekly_engagement.mjs` with their existing Netlify credentials in the environment. Both report the count, exact window timestamps, and a `capped` flag (if true the count is a lower bound). The API returns null if `ANALYTICS_SALT` is missing. Do not interpret an empty store before launch as zero users. Keep the salt stable; rotation resets deduplication. Record the production launch time and wait a full seven days before reporting it as a complete week. There is no historical backfill. For manual QA on production, enable Do Not Track or set `localStorage.setItem("dt-engagement-opt-out", "1")` before opening a tool; the latter suppresses IDs for this metric only.

### Searched usernames

The live site saves a Sleeper username only after someone searches it **and one of that user's leagues actually opens**. A click and a one-league auto-open both count. A typo never opens a league, so it is never saved. The saved name is the one Sleeper returns, so a misspelling stays on the same row instead of becoming a new person. A search that only shows the league list, a league ID / URL load, and a shared link save nothing.

Do Not Track and Global Privacy Control suppress these writes. The server skips repeat writes for a username seen in the last 24 hours.

The list is one CSV in Netlify Blobs: store `desk-users`, key `searched-users.csv`. One row per username:

```
username,user_id,first_seen,last_seen,searches
```

- **username** — lowercase Sleeper username, as Sleeper returned it (not what was typed).
- **user_id** — Sleeper user id. It stays the same if the username changes.
- **first_seen / last_seen** — UTC.
- **searches** — recorded searches that led to a loaded league, subject to the 24-hour limit.

Download it from Netlify: **Data & Storage → Blobs → desk-users → searched-users.csv**. Or run the export with `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID` set privately in the environment.

```
node scripts/searched_users.mjs
```

That writes `searched-users.csv` (gitignored). **This repo is public. Never commit that file.** There is no public URL for the list; `/api/searched-user` only accepts writes from dynastyticker.com. Localhost never sends a username. github.io is not the app, so it must not be treated as a second desk.

## Notes
- Player assets: `player:<sleeper_player_id>`
- Pick assets: `pick:<season>:r<round>:<original_owner|any>`
- Playoff odds are a 4000-season Monte Carlo. Each simulated season draws team quality from the posterior, so a Week 1 favorite is not a 100% lock. 100% / 0% only appear when a team has mathematically clinched or been eliminated.

### Optional PostHog product analytics

Set `POSTHOG_PROJECT_TOKEN` to the project's public `phc_…` token and
`POSTHOG_REGION` to `us` or `eu` in the production Functions runtime,
then release. Leave either blank to disable delivery; keep `ANALYTICS_SALT`
stable. No vendor SDK, capture of text, or session replay. Existing aggregate
and weekly reports remain active without PostHog.

Build the dashboard from events with `dt_schema = v1`: total `$pageview`
events, unique browser IDs on pageviews, unique pageview session IDs, and
pageviews divided by those sessions. Use a rolling 30-day range, and label
partial windows after launch. For rolling seven-day engaged browsers,
deduplicate the union of `trade_checked`, `league_connected`, and
`player_profile_viewed`. Calculate browser conversion and return rates with
the same captured population and document the window. No historical backfill.
