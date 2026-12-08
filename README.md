# Dynasty Ticker

Dynasty Ticker helps a Sleeper dynasty manager answer three questions: what is this player worth, is this trade fair, and does this move help my team. The site publishes one dynasty value per supported asset for 12-team superflex PPR leagues. Player point projections come directly from Sleeper. The site reads Sleeper from the browser and public ESPN Fantasy Football leagues through a Netlify function.

## What is in this repo
- **Web app:** React and TypeScript screens in `docs/react/`. Vite builds the static site into `dist/`.
- **Modules:** `docs/modules/` — routing, Sleeper client, values, verdict copy, trade talk, rankings, league history, season engine.
- **Functions:** `netlify/` — shared-trade pages and cards (`/t/<code>`), the daily player-value file (`market`), first-party page counts, the searched-username list.
- **Player values:** `player-values/` — the valuation model, daily builder and historical evaluation.
- **Agent coding policy:** `.cursor/skills/no-unit-tests/SKILL.md` — no unit tests or automated test suite.

## Web app

Install dependencies with `npm ci`, then run `npm run serve`. This type-checks the frontend, creates a production build, and serves it at http://127.0.0.1:4173 with the local market, ESPN, player-page, and trade-share handlers. Run `npm run build` after editing to rebuild while the server is running.

Home opens Player Rankings. The header links to Rankings, Trade calculator and League history on phones and larger screens. Rankings and the calculator work before a league is connected. On the rankings home page, **Ask Dynasty Ticker** is a multi-turn AI chat for dynasty football. It uses the OpenAI Chat Completions API and server-side tools that read the same price board and package valuations as the rest of the site. A manager can compare the model factors behind two rankings, explore a straight swap or player-plus-pick return, and open a proposed package in a new calculator tab. For a specific offer, the calculator supplies the totals, gap and verdict shown in chat, including its roster-space adjustment. When the recent Sleeper trade sample includes a completed deal for the player alone, chat can also link to that transaction. Replies that use board data show the snapshot date.

On a credit-based Netlify site with AI Gateway enabled, the server uses the OpenAI credentials injected by Netlify. Chat requests consume the team's Netlify credits. To use an OpenAI API project's billing or credit grant, configure its `OPENAI_API_KEY` in the Netlify site's **Functions** environment and deploy. For local use, supply the project key to the shell running `npm run serve`. The optional `OPENAI_MODEL` selects a Chat Completions model supporting structured outputs (default `gpt-4.1-mini`). [Netlify AI Gateway](https://docs.netlify.com/build/ai-gateway/overview/)

If you point a local preview at an OpenAI-compatible model server using `OPENAI_BASE_URL`, set `DYNASTY_CHAT_PROVIDER_LABEL` to identify the actual model in the chat. The home page checks whether a provider is configured before showing the question box.

1. **Trade Calculator** (`/trade?give=…&get=…`) — two columns (Team 1 receives / Team 2 receives) and one trade draft. Type a whole trade in plain words in the talk box ("Gibbs and a 1st for Nabers", "is Gibbs for Bijan fair?", "undo") or add pieces by search. One verdict on a fairness scale (Even, Close, Unfair, Lopsided), an "Even it up" suggestion, and **Get trade advice** (rules, no AI). The calculator is never team-specific: with or without a league it shows Team 1 / Team 2 and no ownership or Team impact. Connecting Sleeper keeps the trade. **Share trade** makes a `/t/<code>` link with its own preview card.
2. **Player Rankings** (`/players`) — every priced player and pick, sortable, with search (nicknames like JSN work). Player pages (`/player/<sleeper id>`) show the price, the factors behind it, its trend, production, and similar values.
3. **My Leagues** (`/leagues`, then `/l/<league>`) — enter a Sleeper username or league ID. Open **Lineup** for weekly Start/Sit and your roster, **Standings** for records and playoff odds, **Trades** for past deals and grades, or **History** for champions, records and rivalries. Leagues without weekly lineup decisions show **My Team** for roster value, picks and position ranks.

The ESPN field under **My Leagues** accepts a football league ID or a fantasy.espn.com league or team link. It shows team rosters with current Dynasty Ticker values, weekly matchups, and standings. ESPN team links carry the selected team and season. For a private league, choose **Open my league on ESPN**, sign in, then return to Dynasty Ticker. If an iPhone opens the ESPN Fantasy app, the private-league screen lets you copy the ESPN address and paste it into a new browser tab. If the browser cannot connect, check whether ESPN’s data page shows your league. A member can paste a roster response or choose a saved copy. An ESPN authorization error contains no roster to import. The imported snapshot stays in the current tab and clears on reload. Future pick ownership and trade history are available through the Sleeper integration.

Old links (`?tab=…`, `?view=ranks`, removed rooms like Find a trade) still open the closest page.

Product purpose and how to choose between competing asks live in `AGENTS.md`. First-visit usability tasks live in `research/first-visit-tasks.md`.

### Value source
Rankings, player pages, Trade Calculator, My Leagues and share cards read one **12-team Superflex full-PPR dynasty** board at `docs/data/player_values.json`. Dynasty Ticker estimates a player's discounted PPR production above a replacement starter for the remaining season and the next two. Rookie pick estimates use realized outcomes from historical NFL draft cohorts, with NFL selection order as a proxy for rookie draft order. Future picks are discounted for the wait. Players and picks use one 0–100 scale.

The calculator compares listed values and can give a small roster-space credit to the side receiving the best asset. When the other side receives more value in supporting pieces, the credit is 10% of the smaller of the best-asset gap and the supporting-pieces gap. For example, 80 versus 50 + 30 gets a 3-point credit on the 80 side. This is a trade comparison heuristic. Each asset retains its listed value.

**Comparable trades** under the verdict come from a separate daily sample of completed two-team Sleeper deals in the past 60 days. The collector checks league format, both packages and reciprocal transfers. It excludes trades involving FAAB. Picks are recorded by year and round. The calculator matches assets across both sides and uses current DT prices to screen substitutions. These trades never set player prices. Rebuild the sample with `python3 scripts/refresh_trade_receipts.py`. [Collection](scripts/refresh_trade_receipts.py) · [Matching](docs/modules/trade-receipts.js)

On a connected league's home screen, **Find offers for** checks a selected player's potential partners against positional need and owned assets. Each suggested package opens in a new calculator tab.

Run `python3 player-values/build_trade_values.py` to refresh the board and `python3 scripts/check_market_files.py --fail-on-age` to check the generated file. The [model notes](player-values/README.md) document the inputs, weights, assumptions and historical checks.

The daily refresh (`.github/workflows/refresh-player-values.yml`) commits the new snapshot to `develop` and publishes the checked files to the `market-data-football` Netlify Blobs store. The football model reads only the new store. The earlier model used a separate store named `market-data`. The live site serves the newest board for its deployed model. The repository variable `MARKET_PUBLISH=off` stops daily board publishing.

A release ships its tagged prices after freshness and integrity checks. New dated trade links can retrieve their original independent snapshot. The [historical manifest](docs/data/verified-archive-index.json) identifies the earlier boards retained for shared trades and trade-date grades. Those boards preserve listed prices and original straight-swap verdicts. Historical packages show the original listed prices and explain that the earlier adjustment is unavailable. Other older links keep their players and picks and show the current football-model values with a notice. Current rankings and trends use only the new model.

## Live site (dynastyticker.com)

The live app is a static site on **Netlify**. Public URL: `https://dynastyticker.com/`. That is the product. `develop` is the integration branch. Unreleased work stays on `develop` until a release.

**Work on `develop`. Site code updates only when `develop` is merged into `prod`.** That merge cuts a GitHub Release, and GitHub Actions uploads it with the Netlify CLI. Merges to `develop` (or leftover `main`) do not publish the live site. Player values are the exception: they reach the live site daily (see Value source).

**github.io is not the app.** Do not treat `nikoskiouris.github.io` as Dynasty Ticker or as a preview of `develop`. After dynastyticker.com is serving this desk, turn GitHub Pages off in the repo settings, or replace the leftover Pages site with a 301 to `https://dynastyticker.com/`. Do not add a Pages custom domain. This repo no longer publishes `docs/` to Pages.

Netlify emails on a GitHub merge do **not** mean credits were spent. On credit plans, a **successful production deploy** costs 15 credits. Skipped, canceled, and failed git deploys cost 0, but they still start a job and still email you. **Stop builds** (not “stop auto publishing”) is the switch that prevents the job from existing. This repo turns that on through the Netlify API. Bandwidth, web requests, and functions still use credits when people visit the site.

1. GitHub → **Settings → General → Default branch:** `develop`. Scheduled jobs run only from the default branch. While that setting stays on `main`, the daily player-value refresh never starts, and `docs/data` goes stale.
2. Open [Netlify](https://app.netlify.com/), sign up with GitHub, **Add new site → Import an existing project**, pick this repo.
3. Netlify reads `netlify.toml` (`publish = dist`). First deploy gives a `*.netlify.app` URL.
4. **Domain management → Add custom domain:** `dynastyticker.com` and `www.dynastyticker.com`.
5. In **Namecheap** (you just bought this name there), paste the DNS records Netlify shows. Apex `A` / `www` `CNAME`. Wait for SSL.
6. Repo **Settings → Secrets and variables → Actions**, add:
   - `NETLIFY_AUTH_TOKEN` — Netlify user access token (User settings → Applications → New access token).
   - `NETLIFY_SITE_ID` — Site API ID (Site configuration → Site details).
7. On the Netlify site, set **Environment variables** (Site configuration → Environment variables), scoped to **Functions** and **Runtime**:
   - `VISIT_SALT` — secret salt for the first-party page-view hash.
   Do not commit it. Do not reuse `dynasty-ticker-traffic-v1` (that string shipped in source and is rejected). `scripts/deploy_live_site.sh` checks before upload. If the salt is missing or still that old default, `scripts/ensure_netlify_salts.py` writes a new random secret to the site and does not print it. A salt that is already a real secret is left alone. You can also set `VISIT_SALT` in the deploy environment; the script copies that value instead of generating a new one.
8. GitHub Actions runs `.github/workflows/stop-netlify-git-builds.yml` so Netlify **Build status = Stopped builds**. Confirm in Netlify: **Project configuration → Build & deploy → Continuous deployment → Build settings → Stopped builds**. Do **not** use “Stop auto publishing”; that still starts a canceled production job. `netlify.toml` skip/refuse scripts are only a backup.
9. Repo **Settings → Pages**: turn the source **off** once dynastyticker.com matches this desk. If a github.io URL is still up, replace it with a redirect to `https://dynastyticker.com/`. Do **not** add a custom domain there. Visit counts stay on dynastyticker.com only. An old Pages workflow left on `main` checks out `develop` and runs `scripts/stage_pages_preview.sh`. That script refuses, so the dispatch cannot publish a second desk.

To release, merge the promotion PR from `develop` into `prod`. The cut-release workflow tags that commit, publishes a GitHub Release and deploys the tagged checkout with the Netlify CLI. The deploy-release workflow handles manually published releases. After upload the deploy verifies the live board, its exact dated prices, and a shared trade card. Use the manual refresh workflow to rebuild the latest release's market data. Run `npm run serve` for a local preview. [Production release](.github/workflows/cut-release.yml) · [Manual refresh](.github/workflows/deploy-site.yml)

### Traffic

**Netlify Web Analytics** counts people who hit the site. In the project sidebar: **Analytics & metrics → Web analytics**. Unique visitors are distinct IP addresses. Pageviews are real page loads, not the WordPress scan 404s (those sit under resources-not-found). It updates about hourly. Ad blockers do not hide visits. The free window is about 7 days. The 30-day range costs extra. Skip it for now. Do not use **Observability** for the user count. That one includes bots. **Real user monitoring** is page speed, not users.

A week in mid-September 2026 read **557 unique visitors** and **879 pageviews**, almost all on `/` because the desk is one page. Treat that as roughly **400 real people** that week, not 557 humans. China, Germany, and Singapore add scanner IPs. Someone on Wi-Fi and cell data can count twice.

Who actually opened a league is the searched-username list below. The old desk tally and `/secret-numbers` page are gone. The old third-party `page-views-api.ratneshc.com` counter stays retired. A first-party page-view hash, when the host runs it, uses `VISIT_SALT` and is not shown on the page.

### Weekly active browsers

Weekly activity is one distinct browser that reaches a priced trade verdict, successfully opens a Sleeper league, or sees a rendered player profile in the trailing 168 hours. Homepage visits and incomplete actions do not qualify. One browser using several tools or returning on multiple days is counted once. This is a browser count, not a person or account count; do not infer it from Netlify visitors or sum daily uniques.

Read `weeklyEngagement` in the existing authenticated `GET /api/analytics-stats` response using `ANALYTICS_READ_TOKEN` privately. If the stats read token is unavailable, authorized operators can also use `node scripts/weekly_engagement.mjs` with their existing Netlify credentials in the environment. Both report the count, exact window timestamps, and a `capped` flag (if true the count is a lower bound). The API returns null if `ANALYTICS_SALT` is missing. Do not interpret an empty store before launch as zero users. Keep the salt stable; rotation resets deduplication. Record the production launch time and wait a full seven days before reporting it as a complete week. There is no historical backfill. For manual QA on production, enable Do Not Track or set `localStorage.setItem("dt-engagement-opt-out", "1")` before opening a tool; the latter suppresses IDs for this metric only.

### Searched usernames

The live site saves a Sleeper username only after someone searches it **and one of that user's leagues actually opens**. A click and a one-league auto-open both count. A typo never opens a league, so it is never saved. The saved name is the one Sleeper returns, so a misspelling stays on the same row instead of becoming a new person. A search that only shows the league list, a league ID / URL load, and a shared link save nothing.

Each save reads the CSV already stored, adds a row or updates that username, and writes the full list back. Old rows stay. A save never replaces the file with only the newest name.

The list is one CSV in Netlify Blobs: store `desk-users`, key `searched-users.csv`. One row per username:

```
username,user_id,first_seen,last_seen,searches
```

- **username** — lowercase Sleeper username, as Sleeper returned it (not what was typed).
- **user_id** — Sleeper user id. It stays the same if the username changes.
- **first_seen / last_seen** — UTC.
- **searches** — how many searches ended in a loaded league. Opening a second league from the same results does not count twice. A repeat leaves every other username on the list.

Download it from Netlify: **Data & Storage → Blobs → desk-users → searched-users.csv**. Or from a terminal, after `npm install`:

```
NETLIFY_AUTH_TOKEN=... NETLIFY_SITE_ID=... node scripts/searched_users.mjs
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
