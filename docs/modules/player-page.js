import { pathForPlace } from "./history-route.js";
import { escapeHtml, formatNumber } from "./html.js";
import { renderPlayerFace } from "./player-face.js";
import { playerValueTrend, renderValueTrend, renderValuesFreshness } from "./value-scale.js";

function fact(label, value) {
  if (value == null || value === "") return "";
  return `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`;
}

function points(value) {
  return Number.isFinite(value) ? formatNumber(value) : null;
}

function renderProjectionInputs(projection = {}, replacement) {
  const { season, seasonPpr, week, weekPpr, remainingPpr, remainingGames, actualPpr, gamesPlayed, recentPpr, recentTeamGames } = projection;
  if (!season) return "";
  const games = n => `${formatNumber(n)} ${n === 1 ? "game" : "games"}`;
  const forecastRows = [
    fact(Number.isInteger(remainingGames) ? `Next ${games(remainingGames)}` : "Rest of season", points(remainingPpr)),
    fact("Replacement starter, rest of season", points(Number.isFinite(replacement) ? Math.round(replacement * 10) / 10 : null)),
  ].join("");
  const sleeperRows = [
    fact(`${season} scored${Number.isFinite(gamesPlayed) ? ` · ${games(gamesPlayed)}` : ""}`, points(actualPpr)),
    recentTeamGames > 0 ? fact(`Last ${recentTeamGames} team ${recentTeamGames === 1 ? "game" : "games"}`, points(recentPpr)) : "",
    week ? fact(`Week ${week} projection`, points(weekPpr)) : "",
    fact(`${season} full-season projection`, points(seasonPpr)),
  ].join("");
  return `${forecastRows ? `<h3>Model forecast · PPR points</h3><dl class="player-detail-facts">${forecastRows}</dl>` : ""}
    ${sleeperRows ? `<h3>Sleeper · PPR points</h3><dl class="player-detail-facts">${sleeperRows}</dl>` : ""}`;
}

function renderValueFactors(model, priceModel) {
  if (model.priceBasis !== "football" || !Number.isFinite(model.footballScore)) return "";
  const factors = model.factors || {};
  const breakdown = [
    fact("Rest-of-season production", points(factors.lineup)),
    fact("Future production", points(factors.future)),
    fact("Draft capital", points(factors.draft)),
  ].join("");
  const rate = priceModel?.ratingReference?.pprPerPoint;
  const scale = Number.isFinite(rate) ? ` One value point represents ${formatNumber(rate)} discounted PPR points above replacement, up to a value of 100.` : "";
  return `<p>The model estimates points above a replacement starter through the next two seasons.${escapeHtml(scale)} <a href="https://github.com/nikoskiouris/Dynasty-Ticker/tree/develop/player-values">Data sources and methodology</a></p>
    ${breakdown ? `<h3>Points toward value</h3><dl class="player-detail-facts">${breakdown}</dl>` : ""}
    ${Number.isFinite(model.footballSurplus) ? `<dl class="player-detail-facts">${fact("Discounted PPR points above replacement", points(model.footballSurplus))}</dl>` : ""}`;
}

function pickComparison(row) {
  const pick = row.pickEqual;
  if (!(row.value > 0) || !(pick?.value > 0)) return "";
  const gap = Math.round((row.value - pick.value) * 100) / 100;
  const relation = gap === 0 ? "Level with" : `${formatNumber(Math.abs(gap))} value ${Math.abs(gap) === 1 ? "point" : "points"} ${gap > 0 ? "above" : "below"}`;
  return `${relation} the ${pick.phrase} (${formatNumber(pick.value)}).`;
}

export function renderPlayerPage(row, view = {}) {
  const model = row.model || {};
  const raw = row.raw || {};
  const years = model.experience ?? raw.years_exp;
  const draft = row.draft;
  const thisSeason = Number(model.projection?.season);
  const draftYear = draft?.year || (thisSeason && years != null && Number.isFinite(Number(years)) ? thisSeason - Number(years) : "");
  const pick = draft?.pick || model.draftPick;
  const draftLine = pick > 0 ? `${draftYear ? draftYear + " NFL draft" : "NFL draft"} · ${draft?.round ? `Round ${draft.round}, ` : ""}pick ${pick} overall` : "";
  const career = years == null ? "" : Number(years) === 0 ? "Rookie" : `${years} ${Number(years) === 1 ? "year" : "years"} of experience`;
  const injury = String(row.injuryStatus ?? raw.injury_status ?? "").trim();
  const bio = [row.position, row.team || "FA", Number(row.age) > 0 ? `Age ${Number(row.age).toFixed(1)}` : ""].filter(Boolean).join(" · ");
  const trend = playerValueTrend(view.history, row.assetId, "sf");
  const priced = row.value > 0;
  const comparison = pickComparison(row);
  const firsts = priced && row.pickRef?.spread?.map(slot => `${slot.label} ${formatNumber(slot.value)}`).join(" · ");
  const valueFactors = priced ? renderValueFactors(model, view.priceModel) : "";
  const production = row.production?.lastLine || row.note || "";
  const stats = renderProjectionInputs(model.projection || {}, view.priceModel?.seasonReplacement?.[row.position]);
  const comparables = (row.neighbors || []).filter(n => n.kind === "player" && n.value > 0);
  const owner = row.owner?.mine ? "On your team" : row.owner?.name ? `Owned by ${row.owner.name}` : view.leagueOpen ? "Unrostered in your league" : "";
  return `<article class="player-detail" data-profile-id="${escapeHtml(row.assetId)}" aria-labelledby="player-detail-name">
    <div class="player-detail-top"><button type="button" class="ghost-btn player-return" data-action="player-rankings-return"><span aria-hidden="true">←</span> Rankings</button></div>
    <header class="player-detail-header">${renderPlayerFace(row.playerId, row.name, { size: "md" })}<div><h1 id="player-detail-name">${escapeHtml(row.name)}</h1><p>${escapeHtml(bio)}</p>${injury ? `<p>Sleeper status · ${escapeHtml(injury)} · ${row.injuryStatusDate ? `directory checked ${escapeHtml(row.injuryStatusDate)} UTC` : "directory date unavailable"}</p>` : ""}${owner ? `<p class="player-detail-owner">${escapeHtml(owner)}</p>` : ""}</div></header>
    <section class="player-detail-value" aria-label="Dynasty player value">
      <span class="player-value-caption">Dynasty value</span>
      <strong>${priced ? `${escapeHtml(formatNumber(row.value))}<small> / 100</small>` : "Unavailable"}</strong>
      ${priced ? `<span>${escapeHtml([row.overallRank ? `#${row.overallRank} overall` : "", row.boardRank].filter(Boolean).join(" · "))}</span>` : ""}
      ${trend && priced ? renderValueTrend(trend, { spark: true, showWindow: true }) : ""}
      ${comparison ? `<p class="player-pick-ref">${escapeHtml(comparison)}</p>` : ""}
      ${firsts ? `<p class="player-pick-spread">${escapeHtml(row.pickRef.season)} first-round picks · ${escapeHtml(firsts)}</p>` : ""}
      <div class="player-price-meta"><span>12-team Superflex · Full PPR</span>${renderValuesFreshness(view.updated)}</div>
    </section>
    ${priced ? `<div class="player-detail-actions"><button type="button" class="player-trade-action" aria-haspopup="dialog" data-action="rank-calc" data-asset-id="${escapeHtml(row.assetId)}" data-name="${escapeHtml(row.name)}" data-kind="player">Add to trade</button><button type="button" class="ghost-btn player-share" data-action="player-share" data-name="${escapeHtml(row.name)}" data-value="${escapeHtml(formatNumber(row.value))}">Share player</button><p class="player-share-status" role="status" aria-live="polite"></p></div>` : ""}
    <div class="player-evidence">
      ${valueFactors ? `<details data-player-section="value"><summary>Value breakdown</summary>${valueFactors}</details>` : ""}
      ${stats || production || draftLine || career ? `<details data-player-section="production"><summary>Stats &amp; projections</summary>
        ${production ? `<p>${escapeHtml(production)}</p>` : ""}
        ${stats}
        ${career || draftLine ? `<p>${escapeHtml([career, draftLine].filter(Boolean).join(" · "))}</p>` : ""}
      </details>` : ""}
    </div>
    ${priced && comparables.length ? `<section><h2>Similar values</h2><div class="player-comparables">${comparables.map(n => `<a href="${escapeHtml(pathForPlace({ playerId: n.playerId, playerName: n.name, leagueId: view.leagueId }))}" class="ghost-btn" data-action="rank-open" data-asset-id="${escapeHtml(n.assetId)}">${renderPlayerFace(n.playerId, n.name, {size:"sm"})}<span>${escapeHtml(n.name)}<small>${escapeHtml(n.boardRank || n.position)} · ${escapeHtml(formatNumber(n.value))}</small></span></a>`).join("")}</div></section>` : ""}
  </article>`;
}
