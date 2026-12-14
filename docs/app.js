import { createElement, Fragment } from "react";
import { renderInto, unmountFrom } from "./react/render";
import { Landing } from "./react/shell/Landing";
import { TeamHeader, PowerDashboard, TeamHighlights, RosterDirectory, RosterSheet } from "./react/league/Team";
import { LeagueBack, LeaguePicker, ManagerOptions } from "./react/league/LeaguePicker";
import { LeagueHub } from "./react/league/LeagueHub";
import { LeagueOffers } from "./react/league/LeagueOffers";
import { Standings, StandingsPage } from "./react/league/Standings";
import { TradeLog } from "./react/league/TradeLog";
import { paintLeagueHero, paintGuestTeam, paintLeagueEmpty } from "./react/league/LeagueHero.tsx";
import { cancelPendingPass, passOnPointerDown } from "./modules/button-football.js";
import { espnLeagueHref } from "./modules/espn-link.js";
import { createStartSitPanel } from "./modules/start-sit-panel.js";
import { syncSiteNavigation } from "./react/shell/navigation.ts";
import { mountMarketTicker } from "./react/MarketTicker.tsx";
import { renderLeagueRecent } from "./react/shell/RecentLeague.tsx";
import { recentChampion, leagueHubSummary } from "./modules/league-hub.js";
import { findLeagueOffers, nextRosterMove, offerAssets } from "./modules/league-offers.js";
import { leagueArchive, readDeskSnapshot, saveDeskSnapshot } from "./modules/league-archive.js";
import { buildTradeAdvice } from "./modules/trade-advice.js";
import { closeTradeAdvice, onTradeAdviceBack, openTradeAdvice, tradeAdviceOpen } from "./react/trade/Advice";
import { BrokenShare, Calculator, TradeLoading } from "./react/trade/Calculator";
import { tradeSearch } from "./react/trade/TradeSearch";
import { draftAssetKey, recordTalkEdit, reduceDraft, talkDraftKey, undoTalkEdit } from "./modules/draft-reducer.ts";
import { tradeLogView, showTradeDateGrade } from "./modules/trade-log.js";
import { restoreRivalryComparison } from "./react/almanac/Rivalries.tsx";
import { mountArchiveLoading, mountLeagueHistory } from "./react/almanac/LeagueHistory.tsx";
import { tradeFairness, tradeValueExplanation } from "./modules/trade-fairness.js";
import { sharedPackages } from "./modules/shared-trade-glance.js";
import { readDatedValueSnapshot } from "./modules/trade-date-price.js";
import { safeStorage } from "./modules/safe-storage.js";
import { forgetLastLeague, readLastLeague, writeLastLeague } from "./modules/last-league.js";
import {
  buildSeasonModel,
  simulateSeason,
  simulatePublishedPlayoffs,
  formatPoints,
  ordinal,
  blendSimPrior,
  compareRosterRecord,
  pointsAgainstFromSettings,
  sleeperPoints,
  weekRowsFingerprint,
} from "./modules/standings.js";
import {
  PLAYERS_CACHE_TTL_MS,
  SIM_ITERATIONS,
  PAGE_IDS,
  PAGE_LABELS,
  DEFAULT_PAGE,
  DEFAULT_ROOMS,
  } from "./modules/constants.js";
import { state, sleeper, PLAYERS_CACHE_KEY } from "./modules/state.js";
import { createLeagueLoader, shouldBlankDeskForLeagueSwitch } from "./modules/league-load.js";
import {
  SLEEPER_UNREACHABLE_MESSAGE,
  createLeagueLoadRecovery,
  failedLeagueSwitch,
  isLeagueNotFound,
  leagueLoadErrorMessage,
  leagueNotFoundError,
  sleeperLeagueMissing,
  leagueNameForId,
  leagueSwitchFailureCopy,
} from "./modules/league-load-error.js";
import {
  apiGet,
  apiGetWithRetry,
  fetchUserLeagues,
  loadPlayersCacheEntry,
  savePlayersCacheEntry,
  playersCacheIsFresh,
  mergePlayerRecords,
  playersFromSlimFile,
  slimPlayersMap,
  sleeperAvatarUrl,
  previousLeagueId,
  mapInChunks,
  sleeperLeaguePath,
} from "./modules/sleeper.js";
import {
  classifyLeagueInput,
  classifyLeagueField,
  classifyUsernameField,
  parseLeagueId,
  parseShareParams,
  normalizeDeskTab,
  resolveDeskPlace,
  isRoomOf,
  defaultRoomFor,
  bootSearchFieldValues,
  buildShareUrl as buildShareUrlFromParts,
  uniqueSeasons,
  sortUserLeagues,
  stampPickedLeagueSearch,
  INVALID_LEAGUE_LINK_MESSAGE,
} from "./modules/parse.js";
import {
  pickValueBundle,
  fetchValuationBundles,
  NFL_PLAYERS_SLIM_PATH,
  playersFromValueSnapshot,
  fetchPriceHistory,
  fetchPeakValues,
  getAssetValue as marketAssetValue,
  isEstimatedAsset as marketIsEstimated,
  buildPickValuationCatalog,
  parsePickAssetId,
  normalizePickBucket,
  formatPickBucketLabel,
  chooseLeadPick,
  compareOwnedPickValue,
  formatGenericPickAssetLabel,
  getAssetPickBucket,
  tradablePickSeason,
  playerPositionForAsset,
  playerAgeForAsset,
} from "./modules/values.js";
import {
  playerValueTrend,
  tierForValue,
  valuationStamp,
  valuesUpdatedStatus,
} from "./modules/value-scale.js";
import {
  copyTextToClipboard,
  escapeHtml,
  formatNumber,
  countLabel,
  clamp,
  } from "./modules/html.js";
import { facePlayerId, playerIdFromAssetId } from "./modules/player-face.js";
import { buildTeamSuperlatives, latestStartersFor, rosterAcquisitions } from "./modules/team-superlatives.js";
import {
  VALUE_CALC_BUCKETS,
  emptyValueCalcState,
  isGenericPickAssetId,
  isLeaguePickAssetId,
  listGenericPicks,
  listValueCalcAssets,
  playerDisplayName,
  valueCalcHasAsset,
  tradeRowName,
  withPlayerDirectoryNames,
} from "./modules/value-calc.js";
import {
  TRADE_TALK_MAX,
  applyTradeTalk,
  parseTradeTalk,
  priceNeighbors,
  tradeTalkReply,
} from "./modules/trade-talk.js";
import {
  draftFromReview,
  draftMarketPrice,
  draftNoticeText,
  evenUpTradePick,
  draftVerdictModel,
  draftSideForAsset,
  isDraftEmpty,
  placeAfterConnect,
  readStoredDraft,
  restoreDraft,
  serializeDraft,
  resolveDraftContext,
  useLeaguePick,
  writeStoredDraft,
} from "./modules/trade-draft.js";
import {
  applyBootFieldValue,
  bootIsPending,
  queueFindForBoot,
  releaseBootGate,
  scheduleBootFind,
} from "./modules/boot-gate.js";
import { roundPrice } from "./modules/price-units.js";
import {
  describeUserSearchFailure,
  seasonSearchSoftFailNote,
  resolveDefaultMeRoster,
  seasonSearchHardFailField,
  seasonSearchHardFailStatus,
  noTeamInLeagueCopy,
} from "./modules/league-search.js";
import {
  leagueKeepsPlayers,
  leagueTypeLabel,
  leagueUsesFuturePicks,
  marketCaveat,
  roomLabelFor,
  visibleRoomFor,
  } from "./modules/league-format.js";
import { buildFranchiseIndex, ownerIdFromRoster, resolveRosterIdentity } from "./modules/franchise.js";
import { buildDeskHistorySnapshot, scrollTopFromHistory } from "./modules/desk-history.js";
import {
  assetIdFromRoute,
  backTarget,
  decideHistoryWrite,
  matchRoute,
  pathForPlace,
  playerIdFromPathname,
  playerPathname,
  resolveLocation,
  routeIdFromAsset,
  sameHistoryPlace,
  selectionFromLocation,
  sleeperIdFrom,
  topOverlay,
  urlPath,
  legacyRedirect,
  rankPositionFromSearch,
} from "./modules/history-route.js";
import {
  EVEN_UP_OFFER_ABOVE,
  oldPctToMore,
  STAR_PREMIUM_KEY,
  barLabel,
  verdictCopy,
  verdictLineNamed,
  evenUpOptionsCopy,
} from "./modules/verdict-copy.js";
import { SHARE_MAX_SIDE, decodeTradeShare, encodeTradeShare, shareAssetIdFor, missingBoardNote, priceStamp, sameVerdict, shareMessage, sharePath, sharedVerdictLine, shareSummary, snapshotPath, stampLabel } from "./modules/trade-share.js";
import { chooseBestLineup, positionalStarterCutoff } from "./modules/lineup.js";
import { createPageRenderQueue, isTextEntry } from "./modules/page-render.js";
import {
  buildOwnedPickKey,
  buildOwnedPicksByRoster,
  indexDraftSelections,
  isConsumedDraftPick,
  mergeDraftSelectionIndex,
  ownerKeyByRosterIdFromRosters,
  slotToRosterIdFromDraft,
} from "./modules/draft-picks.js";
import {
  formatPickLabel,
  projectPickSlots,
  resolvePickProjection,
  rosterRecordsReady,
  futureRoundPriceHint,
} from "./modules/pick-projection.js";
import { currentPlaceForOwner } from "./modules/draft-order.js";
import {
  applyDocumentMeta,
  applyCanonical,
  buildDocumentTitle,
  holdDocumentTitle,
  buildPageDescription,
  applyNoIndex,
  } from "./modules/site.js";
import { recordSearchedUser, searchedUserPick } from "./modules/visits.js";
import { createBeaconAdapter, pageview as analyticsPageview, setAnalyticsAdapter, track as analyticsTrack, trackShareTapped, trackTradeLinkOpened } from "./modules/analytics.js";
import {
  buildPositionBoard,
  fetchNflDraftPicks,
  formatSeasonStats,
  lookupNflDraftPick,
} from "./modules/player-notes.js";
import { renderRankings, renderRankAssetDialog } from "./react/rankings/RankingsScreen.tsx";
import {
  buildRankBoard,
  RANK_PAGE_SIZE,
  RANK_WATCH_PREFIX,
  readRankWatchlist,
  rankView,
  rankSearchShowsPicks,
  } from "./modules/ranks.js";
import {
  announceRoute,
  applyEscape,
  createRouteFocusMemory,
  ensureRouteLive,
  focusHeadingWhenPresent,
  focusViewHeading,
  focusWithoutScroll,
  headingRootFor,
  headingSelectorFor,
  restoreTriggerFocus,
  routeAnnouncement,
  routeDocumentTitle,
  ROUTE_PLAYERS_TITLE,
  ROUTE_ROOM_TITLES,
  ROUTE_TAB_LABELS,
  } from "./modules/route-a11y.js";

const routeFocus = createRouteFocusMemory();

const LINEUP_CANDIDATE_FLOOR = 6;
const LINEUP_CANDIDATE_BUFFER = 2;
const leagueStrengthCache = { key: "", baseline: null };
const powerBoardCache = { key: "", profiles: null, context: null };
let teamsPaintGeneration = 0;

renderLeagueRecent(document.querySelector("#leagues-page-content"));

const el = {
  sleeperUsername: document.querySelector("#sleeper-username"),
  usernameSearchForm: document.querySelector("#username-search-form"),
  findLeaguesBtn: document.querySelector("#find-leagues-btn"),
  leaguePicker: document.querySelector("#league-picker"),
  leagueId: document.querySelector("#league-id"),
  leagueLoadForm: document.querySelector("#league-load-form"),
  loadLeagueBtn: document.querySelector("#load-league-btn"),
  leagueStatus: document.querySelector("#league-status"),
  leagueStatusText: document.querySelector("#league-status-text"),
  leagueStatusLoader: document.querySelector("#league-status-loader"),
  leagueStatusRetry: document.querySelector("#league-status-retry"),
  landingSearchStatus: document.querySelector("#landing-search-status"),
  landingSearchStatusText: document.querySelector("#landing-search-status-text"),
  landingSearchRetry: document.querySelector("#landing-search-retry"),
  identitySection: document.querySelector("#identity-section"),
  meSelect: document.querySelector("#me-select"),
  powerSection: document.querySelector("#power-section"),
  powerDashboard: document.querySelector("#power-dashboard"),
  workspace: document.querySelector(".workspace"),
  pages: Object.fromEntries(PAGE_IDS.map((page) => [page, document.querySelector(`#${page}-page`)])),
  startDashboard: document.querySelector("#start-dashboard"),
  standingsDashboard: document.querySelector("#standings-dashboard"),
  rosterSheet: document.querySelector("#roster-sheet"),
  rosterSheetHeading: document.querySelector("#roster-sheet-heading"),
  weeklyHelpLayerHost: document.querySelector("#weekly-help-layer-host"),
  calculatorSection: document.querySelector("#calculator-section"),
  calculatorShell: document.querySelector("#calculator-shell"),
  ranksDashboard: document.querySelector("#ranks-dashboard"),
  landingFindBtn: document.querySelector("#landing-find-btn"),
  landingUsername: document.querySelector("#landing-username"),
  landingUsernameForm: document.querySelector("#landing-username-form"),
  landingUsernameError: document.querySelector("#landing-username-error"),
  landingJobs: document.querySelector("#landing-jobs"),
  landingLeaguePicker: document.querySelector("#landing-league-picker"),
  leagueLoadProgress: document.querySelector("#league-load-progress"),
  usernameError: document.querySelector("#username-error"),
  leagueIdError: document.querySelector("#league-id-error"),
  routeTitle: document.querySelector("#route-title"),
};

const updateStartSit = createStartSitPanel(document.querySelector("#team-start-sit"), {
  canFill: (player, slot) => assetCanFillRosterSlot({
    assetType: "player", raw: { position: player.position, fantasy_positions: player.positions },
  }, slot),
  slotLabel: formatRosterSlotLabel,
});
const leagueLoader = createLeagueLoader();
const leagueLoadRecovery = createLeagueLoadRecovery({
  isCurrent: (token) => leagueLoader.isCurrent(token),
  load: (leagueId, job) => {
    void loadLeagueById(leagueId, { retrying: true });
  },
  onlineTarget: window,
});
let userSearchGeneration = 0;
const userSearchRecovery = createLeagueLoadRecovery({
  isCurrent: (token) => token === userSearchGeneration,
  load: (username) => {
    void searchUserLeagues(username);
  },
  onlineTarget: window,
});
const pageRenderQueue = createPageRenderQueue({
  render: () => renderActivePage(),
  isTyping: () => typingInActivePage(),
  schedule: (run) => (typeof requestAnimationFrame === "function" ? requestAnimationFrame(run) : setTimeout(run, 16)),
  cancel: (id) => (typeof cancelAnimationFrame === "function" ? cancelAnimationFrame(id) : clearTimeout(id)),
});
let livePoller = null;
let playerLoadEpoch = 0;
let playerLoadAbort = null;
let playersInflight = null;
let playersInflightEpoch = -1;
let playersIdb = null;
let liveVisibilityBound = false;
let userSearchPromise = null;
let missedLeagueSeasons = [];
let lastSimSignature = "";
let leagueTradeSideCache = { key: "", sides: [] };
let franchiseIndexCache = { key: "", index: null };
let applyingHistory = false;
let managerSelectorHydrating = false;
let managerSelectorHydrateEpoch = 0;
let seasonStatsCache = { season: "", stats: null };
let bootRoute = null;
let connectNextPlace = null;
// The draft a Review trade, a new partner, or Clear replaced, so one tap brings it back.
const REPLACED_DRAFT_KEY = "dynasty_ticker_trade_draft_replaced_v1";
let draftReplaced = readReplacedDraft();
let draftAddition = null;
let counterofferOriginalKey = null;
// The full players board is open (Look up a player / All players).
// The player page heading (#player-detail-name); older cards used h2.
// Declared up here: focusColdPlayerHeading runs during boot.
const PLAYER_HEADING_SELECTOR = "#player-detail-name, .ranks-card h2, .player-week-sheet h2";
let playersBoardOpen = false;
let playerGameStatusPromise = null;
// Set for one draft write: open Trade Calculator as a new history entry.
let draftPushNext = false;
// One prices load for the calculator alone (see ensureCalcPrices).
let calcPricesPromise = null;
// Describe-a-trade box: the last message and its reply (memory only), and a
// sentence typed before prices loaded.
let tradeTalkLog = [];
// What the talk box changed, newest last, so "undo" can take it back.
let tradeTalkUndo = [];
const TRADE_TALK_UNDO = /^(?:undo|undo (?:that|it|this|last)|go back|take (?:that|it) back|never ?mind|nvm)$/;
let pendingTradeTalk = "";
// Picking a suggestion cancels the click. Swallow the follow-up so it cannot
// land on Clear both sides after the list re-renders.
let ranksSearchTimer = 0;
let draftBasisCache = { bundles: null, format: "", basis: null };
let rankBoardCache = { key: "", rows: [] };
let rankContextPromise = null;
let playerNoteContext = {
  nflPlayers: {},
  seasonStats: {},
  draftPicks: {},
  currentSeason: "",
  previousSeason: "",
};

function getAssetValue(asset, values = state.values) {
  return marketAssetValue(asset, values, {
    valueNameMap: state.valueNameMap,
    pickCatalog: state.pickValueCatalog,
  });
}

function isEstimatedAsset(asset, values = state.values) {
  return marketIsEstimated(asset, values, {
    valueNameMap: state.valueNameMap,
    pickCatalog: state.pickValueCatalog,
  });
}

el.usernameSearchForm?.addEventListener("submit", requestFindLeagues);
el.leagueStatusRetry?.addEventListener("click", retryUserLeagueSearch);
el.landingSearchRetry?.addEventListener("click", retryUserLeagueSearch);
document.getElementById("landing-league-retry")?.addEventListener("click", retryFailedLeagueLoad);
document.getElementById("desk-load-retry")?.addEventListener("click", retryFailedLeagueLoad);
document.getElementById("sleeper-down-retry")?.addEventListener("click", retryFailedLeagueLoad);
document.getElementById("desk-load-dismiss")?.addEventListener("click", dismissFailedLeagueLoad);
el.leaguePicker?.addEventListener("click", handleLeaguePickClick);
el.landingLeaguePicker?.addEventListener("click", handleLeaguePickClick);
el.workspace?.addEventListener("click", (event) => {
  if (!event.target.closest?.("[data-player-league-list]")) return;
  handleLeaguePickClick(event);
});
el.workspace?.addEventListener("submit", (event) => {
  if (event.target?.id === "missing-league-form") {
    event.preventDefault();
    const field = event.target.elements.namedItem("league");
    const id = parseLeagueId(field.value);
    setFieldError(field, document.getElementById("missing-league-error"), id ? "" : "Paste a Sleeper league ID or link.");
    if (!id) return field.focus();
    hideLeagueNotFound();
    state.pendingPlace = { page: "league", room: "hub" };
    void loadLeagueById(id);
    return;
  }
  if (handleTradeTalkSubmit(event)) return;
  const form = event.target?.closest?.("[data-player-connect]");
  if (!form || !el.workspace.contains(form)) return;
  event.preventDefault();
  void openPlayerLeagueList(form);
});
el.leagueLoadForm?.addEventListener("submit", requestLoadLeague);
el.loadLeagueBtn?.addEventListener("pointerdown", handleLoadLeaguePointerDown);
el.loadLeagueBtn?.addEventListener("click", requestLoadLeague);
el.leagueId?.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    requestLoadLeague(event);
  }
});
document.addEventListener("click", (event) => {
  const trigger = event.target?.closest?.("button, a, [role='button']");
  if (trigger) routeFocus.arm(trigger);
}, true);
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || event.defaultPrevented) return;
  const detail = event.target.closest?.(".editor-details details[open]");
  if (detail) {
    event.preventDefault();
    detail.open = false;
    detail.querySelector("summary")?.focus();
    return;
  }
  if (escapeRouteOverlay(event)) return;
});
document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action='disconnect-league']");
  if (!button) return;
  event.preventDefault();
  // The trade draft is stored, so it survives. Back to the no-league desk.
  window.location.assign("/");
});
el.landingUsernameForm?.addEventListener("submit", requestFindLeagues);
el.sleeperUsername?.addEventListener("input", () => {
  syncUsernameFields(el.sleeperUsername);
  setUsernameError("");
});
el.landingUsername?.addEventListener("input", () => {
  syncUsernameFields(el.landingUsername);
  setUsernameError("");
});
document.addEventListener("input", (event) => {
  const id = event.target?.id;
  if (id !== "sleeper-username" && id !== "landing-username") return;
  syncUsernameFields(event.target);
}, true);
el.leagueId?.addEventListener("input", () => setFieldError(el.leagueId, el.leagueIdError, ""));
el.workspace?.addEventListener("click", handleWorkspaceClick);
el.workspace?.addEventListener("keydown", handleWorkspaceKeydown);
el.workspace?.addEventListener("pointerdown", handleWorkspacePointerDown);
el.workspace?.addEventListener("change", handleWorkspaceChange);
el.workspace?.addEventListener("focusout", () => {
  // Focus lands after focusout; a tap on another field keeps the render held.
  setTimeout(() => pageRenderQueue.release(), 0);
});
el.meSelect?.addEventListener("change", () => {
  if (managerSelectorHydrating) return;
  state.meRosterId = Number(el.meSelect.value);
  state.mePickedByUser = true;
  rememberLastLeague();
  state.lensRosterId = null;
  pruneSelectedOutgoingAssets();
  pruneExcludedOutgoingAssets();
  renderActivePage();
  renderSessionSnapshot();
  updateUrlState({ mode: "replace" });
});
let offerPlayerId = "";
let offerRosterKey = "";
let offerPosition = "";
let offerCache = null;

function leagueOfferPanel(moveOnly = false) {
  const mine = findNormalizedRoster(connectedRosterId());
  const key = `${state.leagueId}/${mine?.rosterId || ""}`;
  if (key !== offerRosterKey) {
    offerPlayerId = "";
    offerPosition = "";
    offerRosterKey = key;
  }
  const prices = {
    values: state.values,
    players: state.valueBundles?.players,
    allowPicks: state.tradedPicksLoaded,
    leagueSeason: state.league?.season,
  };
  const players = offerAssets(mine, prices).filter(asset => asset.position);
  const selected = players.find(asset => asset.id === offerPlayerId);
  const priced = pricesReady();
  const graded = rosterGradeReady(mine);
  const status = !mine ? "Tell us which team is yours to see offers."
    : rosterHasNoPlayers(mine) ? emptyRosterLine()
    : !priced && valuesLoadFailed ? "Player prices unavailable."
    : !graded && state.playerMetadataFailed ? "Player details unavailable."
    : graded && priced && !players.length ? "No priced players on this roster." : "";
  const ranking = !status && (!graded || !priced);
  const board = !status && !ranking ? getLeaguePowerBoard() : null;
  const starters = state.rosters?.find(row => String(row.roster_id) === String(mine?.rosterId))?.starters || [];
  const move = board && nextRosterMove({ roster: mine, players, board, starters: starters.map(String) });
  let offers = [];
  if (board && !moveOnly && (selected || offerPosition)) {
    // Profiles are replaced on roster, player metadata or valuationCacheVersion changes.
    const cacheKey = `${key}/${offerPosition || selected.id}/${prices.allowPicks}`;
    if (offerCache?.key !== cacheKey || offerCache.profiles !== board.profiles) {
      const matches = findLeagueOffers({
        roster: mine, target: selected, position: offerPosition, rosters: state.normalizedRosters, board, prices,
      });
      offerCache = { key: cacheKey, profiles: board.profiles, matches };
    }
    offers = offerCache.matches;
  }
  return createElement(LeagueOffers, {
    moveOnly, move, ranking, position: offerPosition,
    players, selected, offers, totalTeams: state.normalizedRosters.length, status,
    chooseTeam: mine ? undefined : () => {
      const switcher = document.getElementById("league-switcher");
      if (switcher) switcher.click();
      else document.getElementById("hub-team-select")?.focus();
    },
    onSelect(id, position, reveal) {
      offerPlayerId = id;
      offerPosition = position;
      if (moveOnly) openRoom("league", "hub");
      else renderActivePage();
      if (reveal) requestAnimationFrame(() => {
        const heading = document.getElementById("league-offers-heading");
        heading?.scrollIntoView({ behavior: smoothScroll(), block: "start" });
        heading?.focus({ preventScroll: true });
      });
    },
  });
}

// League page team pickers drive the same Manager select.
document.addEventListener("change", (event) => {
  if (!["hub-team-select", "team-page-select", "standings-team-select"].includes(event.target?.id) || !el.meSelect || !event.target.value) return;
  applyMeSelectValue(event.target.value);
  el.meSelect.dispatchEvent(new Event("change"));
  if (event.target.id === "standings-team-select") {
    document.querySelector("#my-playoff-heading")?.focus({ preventScroll: true });
  }
});
document.addEventListener("submit", (event) => {
  const form = event.target.closest?.("[data-preview-connect]");
  if (!form) return;
  event.preventDefault();
  const name = String(form.querySelector("input")?.value || "").trim();
  // Come back to this tab once the league opens.
  state.pendingPlace = { page: state.activePage, room: getRoom(state.activePage) };
  navigateTool("/leagues");
  if (el.sleeperUsername) el.sleeperUsername.value = name;
  el.sleeperUsername?.focus({ preventScroll: true });
  requestFindLeagues();
});

let selectedTradeSearchSide = "";
let valuesLoadFailed = false;
let leagueMissing = false;
let sleeperUnreachable = false;
state.valueCalc = readStoredDraft(safeStorage("sessionStorage"), safeStorage("localStorage")) || state.valueCalc;
renderSessionSnapshot();
let searchedUserNoted = false;
let appBooted = false;
let coldPlayerHeading = false;
let rankExtrasSettled = true;
let followHeadingsUntil = 0;
let routeFocusToken = 0;
let pendingPopstateFocus = 0;
let routeFocusHold = null;
let routeKeyboardUntil = 0;
let routeHeadingFocusVisible = false;
let historyFocusTakeover = false;
const routeSettleJobs = new Set();
let leagueOpenedInApp = false;
let slimDirectory = null;
let slimDirectoryDate = "";
let slimGeneratedAt = 0;
const SLIM_MAX_AGE_MS = 36 * 60 * 60 * 1000;
let slimDirectoryPromise = null;
function noteSearchedUser(leagueId) {
  if (searchedUserNoted) return;
  const pick = searchedUserPick({ sleeperUser: state.sleeperUser, userLeagues: state.userLeagues, leagueId });
  if (!pick) return;
  searchedUserNoted = true;
  void recordSearchedUser(pick);
}
// First-party cookieless beacon to /api/collect. Set before bootFromUrl: boot
// rewrites the URL (updateUrlState -> reportRoute), and that can be the cold
// load's first pageview. Opt-outs (DNT, GPC, localhost, previews, automation)
// are enforced in modules/analytics.js before any send.
setAnalyticsAdapter(createBeaconAdapter());
// Boot stamps the picked league into the URL, so retain incoming archive links first.
// Capture chapter links before league boot normalizes the address.
let requestedArchiveChapter = archiveChapterFromUrl(window.location);
let tradeHistoryLocation = tradeHistoryFromUrl(window.location);
performance.mark("boot");
bootFromUrl();
if (bootRoute?.leagueId) void loadSlimPlayersFile();
coldPlayerHeading = bootRoute?.name === "player";
document.addEventListener("focusin", (event) => {
  const target = event.target;
  if (!target || target === document.body || target === document.documentElement) return;
  if (target.id === "workspace") return;
  const tag = String(target.tagName || "");
  if (tag === "H1" || tag === "H2" || tag === "H3") return;
  followHeadingsUntil = 0;
  coldPlayerHeading = false;
});
document.addEventListener("pointerdown", releaseRouteFocusHold, true);
document.addEventListener("keydown", releaseRouteFocusHold, true);
document.addEventListener("pointerdown", () => {
  routeKeyboardUntil = 0;
}, true);
document.addEventListener("keydown", () => {
  routeKeyboardUntil = Date.now() + 2500;
}, true);
document.addEventListener("focusin", () => {
  const hold = routeFocusHold;
  if (!hold || hold.token !== routeFocusToken) return;
  requestAnimationFrame(() => restoreHeldFocus());
}, true);
if (bootRoute?.badLeague) {
  showLeagueNotFound();
} else if (!(bootRoute?.leagueId || parseShareParams(window.location.search).leagueId)) {
  const place = state.pendingPlace || { page: bootRoute.page, room: bootRoute.room };
  state.pendingPlace = null;
  const page = PAGE_IDS.includes(place?.page) ? place.page : DEFAULT_PAGE;
  if (place?.room) setRoom(page, place.room);
  setActivePage(page, { history: "silent" });
  updateUrlState({ mode: "replace" });
} else {
  // A deep-linked league keeps its requested shell while data is loading.
  const place = state.pendingPlace || bootRoute;
  setRoom(place.page, place.room);
  setActivePage(place.page, { history: "silent" });
}
// In-page links (#some-id): scroll to the
// target and open it when it is a <details>, without a history entry.
document.addEventListener("click", (event) => {
  const link = event.target.closest?.('a[href^="#"]');
  if (!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const hash = link.getAttribute("href");
  if (!hash || hash === "#" || hash === "#workspace") return;
  let target = null;
  try { target = document.getElementById(decodeURIComponent(hash.slice(1))); } catch { target = null; }
  if (!target) return;
  event.preventDefault();
  if (target.tagName === "DETAILS") target.open = true;
  target.scrollIntoView({ behavior: smoothScroll(), block: "start" });
  const focusable = target.tagName === "DETAILS" ? target.querySelector("summary") : target;
  focusable?.focus?.({ preventScroll: true });
});
document.addEventListener("click", event => {
  const link = event.target.closest(".site-masthead a, #home-page a, #leagues-page-content a, #league-hub-content a, #league-page a[href^=\"/l/\"]:not([target])");
  if (!link || (link.target && link.target !== "_self") || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const href = link.getAttribute("href");
  // Standalone documents are outside the desk router.
  if (!href?.startsWith("/") || link.dataset.tool === "tape" || href === "/methodology") return;
  event.preventDefault();
  const before = routePlaceNow();
  navigateTool(href);
  if (link.closest(".site-masthead, #home-page")) requestAnimationFrame(() => focusClickedRoute(before));
});
if (typeof history.scrollRestoration === "string") history.scrollRestoration = "manual";
ensureRouteLive(document);
// A focused heading already speaks its name. Drop a live announcement that says the same thing.
document.addEventListener("focusin", (event) => {
  const node = event.target;
  if (!(node instanceof HTMLElement) || !/^H[1-3]$/.test(node.tagName)) return;
  const live = document.getElementById("route-announcer");
  const said = String(live?.textContent || "").replace(/\s+/g, " ").trim();
  if (said && said === String(node.textContent || "").replace(/\s+/g, " ").trim()) live.textContent = "";
});
window.addEventListener("popstate", (event) => {
  document.querySelector("#rank-asset-dialog[open]")?.close();
  requestedArchiveChapter = archiveChapterFromUrl(window.location);
  tradeHistoryLocation = tradeHistoryFromUrl(window.location);
  // Skip to content only adds #workspace. That is not a desk move, and the
  // page-heading focus would take the workspace the link just targeted.
  if (window.location.hash === "#workspace" && !event.state?.tab) return;
  // Any other in-page #anchor (history grid cells, matchup details) is not a
  // desk move either: a stateless hash entry must not route to home.
  if (!event.state && window.location.hash) return;
  const raw = event.state?.idx;
  const next = Number.isFinite(Number(raw)) ? Number(raw) : Math.max(0, routeFocus.index() - 1);
  const before = routePlaceNow();
  const step = routeFocus.pop(next);
  const token = claimRouteFocus();
  pendingPopstateFocus = token;
  applyDeskPopState(event.state);
  const after = routePlaceNow();
  const focus = !appBooted ? "none" : (leagueRoomMove(before, after) ? "heading" : step.focus);
  void focusAfterPopstate({ focus, trigger: step.trigger, before, token });
  const followTitle = () => syncDocumentMeta();
  setTimeout(followTitle, 0);
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => setTimeout(followTitle, 0));
  reportRoute();
});
window.addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  syncDocumentMeta();
});

syncDocumentMeta();
reportRoute();
appBooted = true;

focusColdPlayerHeading();
const runQueuedFind = releaseBootGate(document);
if (runQueuedFind) scheduleBootFind(() => requestFindLeagues());

// ---------------------------------------------------------------------------
// Desk navigation: three pages, each with a row of rooms
// ---------------------------------------------------------------------------

function navigateTool(href) {
  const url = new URL(href, window.location.origin);
  requestedArchiveChapter = archiveChapterFromUrl(url);
  tradeHistoryLocation = tradeHistoryFromUrl(url);
  if (tradeHistoryLocation?.transaction) resetTradeFilters();
  // Leaving a shared /t link: load the page fresh. The in-place switch kept
  // the share's /t URL (or its /trade draft) and Back skipped the link.
  if (/^\/t\//.test(window.location.pathname) && url.pathname !== window.location.pathname) {
    window.location.assign(url.href);
    return;
  }
  // The active request can outlive a click on another tool.
  if (leagueLoader.busy() && !url.pathname.startsWith("/l/")) {
    leagueLoader.drop();
    state.pendingPlace = null;
    state.leagueSwitching = false;
    stopLeagueLoadingUi();
  }
  hideSleeperUnreachable();
  hideLeagueNotFound();
  const playerId = playerIdFromPathname(url.pathname);
  if (playerId) { openPlayerPage(`player:${playerId}`); return; }
  if (url.pathname === "/") { goSiteHome(); return; }
  if (url.pathname === "/players") { openPlayerBoard({ history: "push" }); return; }
  if (url.pathname === "/trade") {
    applyTradeRoute(resolveLocation(url.pathname, url.search));
    playersBoardOpen = false; state.ranks.selectedId = "";
    openRoom("trades", "calculator", { history: "push" }); return;
  }
  if (url.pathname === "/leagues" && url.searchParams.has("espn")) { location.assign(url.href); return; }
  if (url.pathname === "/leagues") {
    setActivePage("leagues", { history: "push", scroll: "top" }); return;
  }
  const id = url.pathname.match(/^\/l\/(\d+)/)?.[1];
  if (id) {
    // Same league: switch rooms in place so the loaded league and team pick stay.
    const room = resolveLocation(url.pathname, url.search).room || "hub";
    const sameLeague = String(id) === String(state.leagueId);
    if (sameLeague && requestedArchiveChapter && state.activePage === "league" && getRoom("league") === "history") {
      if (archiveCovers(leagueArchive.snapshot, "all", id)) openRequestedArchiveChapter();
      return;
    }
    state.pendingPlace = { page: "league", room };
    if (sameLeague) {
      if (room === "team") setLensRoster(parseShareParams(url.search).teamRosterId);
      openRoom("league", room, { history: "push", scroll: "top" });
    } else {
      restoreLeagueManager(id, parseShareParams(url.search).meRosterId);
      void loadLeagueById(id);
    }
  }
}

function clampRoom(page, room) {
  // A real league is opening. Its room can paint before its data arrives.
  if (page === "league" && !state.league && leagueLoader.busy() && isRoomOf(page, room)) return room;
  return visibleRoomFor(page, room, state.league) || defaultRoomFor(page);
}

function clampRoomsToLeague() {
  PAGE_IDS.forEach((page) => {
    state.rooms[page] = clampRoom(page, state.rooms?.[page]);
  });
}

function getRoom(page = state.activePage) {
  return clampRoom(page, state.rooms?.[page]);
}

function setRoom(page, room) {
  if (!PAGE_IDS.includes(page)) return;
  state.rooms[page] = clampRoom(page, room);
}

function openRoom(page, room, { history = "push", scroll = "top" } = {}) {
  const nextPage = PAGE_IDS.includes(page) ? page : DEFAULT_PAGE;
  const place = resolveDeskPlace({ tab: nextPage, view: room || "" });
  const aliased = place.page === nextPage ? place.room : "";
  const nextRoom = clampRoom(nextPage, isRoomOf(nextPage, room) ? room : (aliased || defaultRoomFor(nextPage)));
  const samePlace = state.activePage === nextPage && getRoom(nextPage) === nextRoom && !state.selectedTradeId;
  if (samePlace && history === "push") {
    const href = pathForPlace({
      page: nextPage,
      room: nextRoom,
      leagueId: state.leagueId,
      give: draftSideIds("left"),
      get: draftSideIds("right"),
      shareCode: activeShareCode(),
      playersBoard: playersBoardOpen,
    });
    if (!href || href === window.location.pathname) return;
  }
  if (history === "push") prepareDeskPush();
  setRoom(nextPage, nextRoom);
  // Room navigation always lands on the room itself, never on an open trade file.
  state.selectedTradeId = "";
  state.selectedTradeManagerKey = "";
  if (state.activePage !== nextPage) {
    setActivePage(nextPage, { history, scroll, prepared: true });
    return;
  }
  renderActivePage();
  if (scroll === "top") window.scrollTo(0, 0);
  if (history !== "silent") updateUrlState({ mode: history });
  syncDocumentMeta();
  syncLaunchChrome();
}

function showAppPages() {
  hideLeagueNotFound();
  const disconnect = document.querySelector("#disconnect-btn");
  disconnect?.classList.remove("hidden");
  const pending = state.pendingPlace || connectNextPlace;
  connectNextPlace = null;
  state.pendingPlace = null;
  state.pendingJobId = "";
  const page = pending && PAGE_IDS.includes(pending.page) ? pending.page : "league";
  if (pending?.room) setRoom(page, pending.room);
  else setRoom("league", "team");
  clampRoomsToLeague();
  setActivePage(page, { history: "replace", scroll: "top" });
  if (leagueOpenedInApp && typeof history?.replaceState === "function") {
    history.replaceState({ ...(history.state || {}), pushed: true }, "", `${window.location.pathname}${window.location.search}`);
    leagueOpenedInApp = false;
  }
}

function hideAppPages() {
  document.querySelector("#disconnect-btn")?.classList.add("hidden");
  PAGE_IDS.forEach((page) => {
    const pageEl = el.pages[page];
    pageEl?.classList.add("hidden");
    if (pageEl) pageEl.hidden = true;
  });
}

function setActivePage(page, { history = "replace", scroll = "preserve", prepared = false } = {}) {
  const nextPage = PAGE_IDS.includes(page) ? page : DEFAULT_PAGE;
  if (history === "push" && !prepared) prepareDeskPush();
  if (nextPage === "home") {
    playersBoardOpen = false;
    state.ranks.selectedId = "";
  }
  state.activePage = nextPage;

  PAGE_IDS.forEach((pageId) => {
    const pageEl = el.pages[pageId];
    const isActive = pageId === nextPage;
    pageEl?.classList.toggle("hidden", !isActive);
    if (pageEl) pageEl.hidden = !isActive;
  });
  renderSessionSnapshot();
  renderActivePage();
  if (scroll === "top") window.scrollTo(0, 0);
  if (history !== "silent") updateUrlState({ mode: history });
  syncDocumentMeta();
  syncLaunchChrome();
}



// The board is open and the trades calculator room is the one on screen.
function playersBoardShown() {
  return playersBoardOpen
    && state.activePage === "trades"
    && getRoom("trades") === "calculator";
}

// CSS turns smooth scrolling off for prefers-reduced-motion, but an explicit
// behavior: "smooth" in JS ignores that. Ask the same question here.
function smoothScroll() {
  try {
    return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  } catch {
    return "smooth";
  }
}

function syncPlayersBoardFlag() {
  const ticker = playersBoardOpen && !state.ranks?.selectedId && state.activePage === "trades";
  document.documentElement.toggleAttribute("data-ticker", ticker);
  if (ticker && document.querySelector(".market-ticker[hidden]")) void mountMarketTicker();
  const leagueTool = state.activePage === "leagues" || state.activePage === "league" || leagueMissing || sleeperUnreachable;
  const rankingsTool = playersBoardOpen || Boolean(state.ranks?.selectedId);
  syncSiteNavigation({
    tool: state.activePage === "home" ? null : leagueTool ? "leagues" : rankingsTool ? "rankings" : "trade",
  });
  document.documentElement.toggleAttribute("data-players-board", playersBoardOpen || /^\/players\/?$/.test(window.location.pathname));
  // /player/<id> is the player page: the card alone, no calculator or board list.
  document.documentElement.toggleAttribute("data-player-page",
    /^\/player\//.test(window.location.pathname) && Boolean(state.ranks?.selectedId));
}
window.addEventListener("popstate", () => syncPlayersBoardFlag());

// Archive work starts on demand, or at idle after the first paint. One in-flight
// request owns the UI; changing leagues invalidates stale responses.
let archiveRequest = null;
let archiveErrorKey = "";
let archiveErrorMessage = "";
let archiveProgressMessage = "";
let tradeLogSearch = "";
let tradeLogTeam = null;
let tradeLogSort = "newest";
let tradeLogLimit = 50;
let showLineupAwards = false;

function tradeHistoryFromUrl(url) {
  const league = /^\/l\/(\d+)\/trades\/?$/.exec(url.pathname);
  if (!league) return null;
  const params = new URLSearchParams(url.search);
  const season = params.get("season") || "";
  const transaction = /^#trade-(\d+)$/.exec(url.hash)?.[1] || "";
  return { leagueId: league[1], season: /^(all|\d{4})$/.test(season) ? season : "", transaction, receipt: Boolean(transaction) && params.get("receipt") === "1", focused: false };
}

function resetTradeFilters() {
  tradeLogSearch = "";
  tradeLogTeam = null;
  tradeLogSort = "newest";
  tradeLogLimit = 50;
}

function archiveChapterFromUrl(url) {
  const league = /^\/l\/(\d+)\/history\/?$/.exec(url.pathname);
  return league && /^#archive-[a-z]+$/.test(url.hash)
    ? { leagueId: league[1], id: url.hash.slice(1), matchup: new URLSearchParams(url.search).get("matchup") }
    : null;
}

// The league and archive can finish well after the router handles a hub link.
function openRequestedArchiveChapter() {
  const requested = requestedArchiveChapter;
  if (!requested || requested.leagueId !== String(state.leagueId)) return;
  requestAnimationFrame(() => {
    if (requested !== requestedArchiveChapter || state.activePage !== "league" || getRoom("league") !== "history") return;
    const target = document.getElementById(requested.id);
    if (!target?.matches(".almanac-chapter")) return;
    requestedArchiveChapter = null;
    target.open = true;
    claimRouteFocus();
    focusWithoutScroll(target.querySelector("summary"), { focusVisible: roomFocusVisible() });
    target.scrollIntoView({ block: "start" });
    const address = new URL(window.location.href);
    address.hash = requested.id;
    address.searchParams.delete("matchup");
    if (requested.id === "archive-rivalries" && restoreRivalryComparison(target, requested.leagueId, requested.matchup)) {
      address.searchParams.set("matchup", requested.matchup);
    }
    window.history.replaceState(window.history.state, "", address.href);
  });
}

function archiveCovers(snapshot, scope, leagueId) {
  if (!snapshot || String(snapshot.leagueId) !== String(leagueId)) return false;
  if (snapshot.scope === scope) return true;
  if (!scope.startsWith("trades:")) return snapshot.scope === "all";
  // The full History page can stop at its six-season cap. Trade History
  // walks the full chain, including leagues older than that cap.
  if (snapshot.scope === "all" && snapshot.issues.some(issue => issue.resource === "historyLimit")) return false;
  if (snapshot.scope !== "all" && snapshot.scope !== "trades:all") return false;
  return scope === "trades:all" || Object.hasOwn(snapshot.transactions, scope.slice(7));
}

function ensureLeagueArchive(scope) {
  const leagueId = String(state.leagueId || "");
  if (!leagueId) return;
  if (archiveCovers(leagueArchive.snapshot, scope, leagueId)) {
    // A manager switched back to an already visible season during a fetch.
    if (archiveRequest && archiveRequest.scope !== scope && archiveRequest.scope !== "all") {
      leagueArchive.cancel({ keepSnapshot: true });
      archiveRequest = null;
    }
    return;
  }
  if (archiveRequest?.leagueId === leagueId
    && (archiveRequest.scope === scope || archiveRequest.scope === "all" && !scope.startsWith("trades:"))) return;
  const key = `${leagueId}:${scope}`;
  if (archiveErrorKey === key) return;
  archiveErrorKey = "";
  archiveErrorMessage = "";
  archiveProgressMessage = scope === "all" ? "Loading league history…" : "Loading league trades…";
  const promise = leagueArchive.load(leagueId, {
    scope, nflState: state.nflState, preloadedSeasons: state.leagueHistory,
    currentMatchups: state.seasonRowsReady,
    onProgress(progress) {
      if (String(state.leagueId || "") !== leagueId) return;
      archiveProgressMessage = progress.message || archiveProgressMessage;
      if (state.activePage === "league" && ["trades", "history"].includes(getRoom("league"))) requestActivePageRender();
    },
  });
  archiveRequest = { leagueId, scope, promise };
  promise.then((archive) => {
    if (String(state.leagueId || "") !== leagueId || archiveRequest?.promise !== promise) return;
    if (scope === "all") {
      state.leagueHistory = archive.seasons;
      invalidateSeasonCaches();
      performance.mark("archive-done");
    }
    const currentSeason = String(state.league?.season);
    if (archive.transactions[currentSeason]) {
      state.transactions = archive.transactions[currentSeason];
      state.transactionsLoaded = !archive.stale && !archive.issues.some(issue =>
        issue.resource === "nflState" || String(issue.season) === currentSeason && issue.resource?.startsWith("transactions/"));
    }
    archiveErrorMessage = "";
    requestActivePageRender();
  }).catch((error) => {
    if (String(state.leagueId || "") !== leagueId || archiveRequest?.promise !== promise) return;
    if (error?.name === "AbortError") return;
    archiveErrorKey = key;
    archiveErrorMessage = scope === "all"
      ? "Sleeper couldn't load the full league archive."
      : "Sleeper trade history could not load. Refresh the page to retry.";
    console.warn("League archive unavailable", error);
    requestActivePageRender();
  }).finally(() => {
    if (archiveRequest?.promise === promise) archiveRequest = null;
  });
}

function selectedTradeSeason() {
  return (tradeHistoryLocation?.leagueId === String(state.leagueId) && tradeHistoryLocation.season)
    || String(state.league?.season || "");
}

function tradeLogContext(archive, season) {
  return {
    archive, season, seasons: archive.seasons.map(entry => String(entry.season)),
    entry: archive.seasons.find(entry => String(entry.season) === season),
    values: state.valueBundles?.sf?.values || state.values,
    valueNames: state.valueBundles?.names || state.valueNameMap,
    players: state.players, query: tradeLogSearch, team: tradeLogTeam,
    sort: tradeLogSort, limit: tradeLogLimit,
    focusTradeId: tradeHistoryLocation?.leagueId === String(state.leagueId) ? tradeHistoryLocation.transaction : "",
    caveat: marketCaveat(state.league),
  };
}

function paintTradeLog(host, context) {
  renderInto(host, createElement(TradeLog, { key: state.leagueId, view: tradeLogView(context) }));
}

function renderLeagueTradePage() {
  const host = document.querySelector("#league-trades-content");
  if (!host || !state.league) return;
  const season = selectedTradeSeason();
  const scope = `trades:${season}`;
  ensureLeagueArchive(scope);
  const archive = leagueArchive.snapshot;
  if (!archiveCovers(archive, scope, state.leagueId)) {
    const message = archiveErrorMessage || archiveProgressMessage || "Loading league trades…";
    if (archive?.leagueId === String(state.leagueId)) {
      paintTradeLog(host, { ...tradeLogContext(archive, season), loadingMessage: message });
    } else {
      renderInto(host, createElement(Fragment, null, createElement(LeagueBack, { leagueId: state.leagueId }),
        createElement("p", { role: "status" }, message)));
    }
    return;
  }
  if (season !== "all" && !archive.seasons.some(entry => String(entry.season) === season)) {
    renderInto(host, createElement(Fragment, null,
      createElement("p", { role: "status" }, `Season ${season} is outside this league’s available Sleeper history.`),
      createElement("button", { type: "button", "data-current-trade-season": "" }, "Show this season")));
    return;
  }
  const ctx = tradeLogContext(archive, season);
  paintTradeLog(host, ctx);
  const requested = tradeHistoryLocation;
  if (!requested?.transaction || requested.focused || requested.leagueId !== String(state.leagueId)) return;
  requestAnimationFrame(() => {
    if (requested !== tradeHistoryLocation || requested.focused || getRoom() !== "trades" || state.activePage !== "league") return;
    requested.focused = true;
    const target = document.getElementById(`trade-${requested.transaction}`);
    if (!target) return;
    const details = target.querySelector("details");
    if (details) details.open = true;
    claimRouteFocus();
    focusWithoutScroll(details?.querySelector("summary") || target, { focusVisible: roomFocusVisible() });
    target.scrollIntoView({ block: "start" });
  });
}

function redrawLeagueTradeRows() {
  const archive = leagueArchive.snapshot;
  const season = selectedTradeSeason();
  if (!archiveCovers(archive, `trades:${season}`, state.leagueId)) return;
  const host = document.querySelector("#league-trades-content");
  if (host) paintTradeLog(host, tradeLogContext(archive, season));
}

function setTradeHistorySelection(season) {
  tradeHistoryLocation = { leagueId: String(state.leagueId), season, transaction: "", focused: false };
  history.replaceState(history.state, "", deskUrlPath());
}

document.addEventListener("click", event => {
  if (event.target.closest?.("[data-current-trade-season]")) {
    setTradeHistorySelection(String(state.league.season));
    tradeLogLimit = 50;
    renderLeagueTradePage();
    return;
  }
  const more = event.target.closest?.("[data-show-more-trades]");
  if (more) {
    const last = document.querySelector("#league-trade-results .trade-log-card:last-of-type");
    tradeLogLimit = document.querySelectorAll("#league-trade-results .trade-log-card").length + 50;
    redrawLeagueTradeRows();
    const next = last?.id && document.getElementById(last.id)?.nextElementSibling;
    next?.querySelector("summary")?.focus({ preventScroll: true });
    return;
  }
  const grade = event.target.closest?.("[data-trade-date]");
  if (grade) void showTradeDateGrade(grade, leagueArchive.snapshot, redrawLeagueTradeRows);
});
document.addEventListener("input", (event) => {
  if (event.target?.id !== "league-trade-search") return;
  tradeLogSearch = event.target.value || "";
  tradeLogLimit = 50;
  if (tradeHistoryLocation?.transaction) setTradeHistorySelection(selectedTradeSeason());
  redrawLeagueTradeRows(); // Keep the search input mounted and focused.
});
document.addEventListener("change", (event) => {
  if (event.target?.id === "history-jump") {
    const target = document.getElementById(event.target.value);
    if (!target) return;
    if (target.tagName === "DETAILS") target.open = true;
    focusViewHeading(target, { focusVisible: roomFocusVisible() });
    target.scrollIntoView({ block: "start" });
    event.target.value = "";
    return;
  }
  if (event.target?.id === "league-trade-season") {
    setTradeHistorySelection(event.target.value);
    tradeLogLimit = 50;
    renderLeagueTradePage();
  } else if (event.target?.id === "league-trade-team") {
    const option = event.target.selectedOptions[0];
    tradeLogTeam = option.value ? { key: option.value, label: option.label } : null;
    tradeLogLimit = 50;
    if (tradeHistoryLocation?.transaction) setTradeHistorySelection(selectedTradeSeason());
    redrawLeagueTradeRows();
  } else if (event.target?.id === "league-trade-sort") {
    tradeLogSort = event.target.value === "gains" ? "gains" : "newest";
    tradeLogLimit = 50;
    redrawLeagueTradeRows();
  }
});

function renderActivePage() {
  pageRenderQueue.settle();
  // The full players board lives on /players only. Check a trade adds players
  // from each side's own search, so no 48-row list sits under the calculator.
  syncPlayersBoardFlag();
  if (state.leagueSwitching) {
    updateStartSit(null);
    renderLeagueHero();
    hideAppPages();
    return;
  }
  refreshProjectedPickSlots();
  syncRoomUi();
  renderLeagueHero();
  const page = state.activePage;
  const room = getRoom(page);
  const savedStatus = document.getElementById("league-room-saved");
  if (savedStatus) {
    const note = page === "league" && ["team", "trades"].includes(room)
      ? savedLeagueNote() || (leagueArchive.snapshot?.stale ? "Some records use saved data." : "") : "";
    savedStatus.hidden = !note;
    if (savedStatus.textContent !== note) savedStatus.textContent = note;
  }
  const activeTeam = page === "league" && room === "team" && weeklyLeagueActive() ? myTeamPageRoster() : null;
  updateStartSit(activeTeam ? { league: state.league, rosterId: activeTeam.rosterId, players: state.players } : null);
  // Keep the requested heading on screen while the shared progress indicator
  // is visible. Room data and archive requests need the loaded league.
  if (page === "league" && !state.league && leagueLoader.busy()) return;
  if (livePoller && !(page === "league" && room === "standings")) stopLivePolling();
  if (page === "home") {
    const ready = rankValuesReady();
    renderInto(el.pages.home, createElement(Landing, {
      rows: ready ? cachedRankRows().filter(row => row.kind === "player" && row.value > 0).slice(0, 5) : [],
      asOf: state.valueBundles?.asOf || "", navigate: navigateTool, failed: valuesLoadFailed,
    }));
    if (!ready && !valuesLoadFailed) void ensureCalcPrices();
    return;
  }
  if (page === "leagues") { renderLeagueRecent(document.querySelector("#leagues-page-content")); return; }
  if (page === "league" && room === "hub") {
    const archive = leagueArchive.snapshot;
    const host = document.querySelector("#league-hub-content");
    const heading = document.getElementById("league-hub-heading");
    if (heading) heading.textContent = state.league?.name || "My Leagues";
    const myRosterId = connectedRosterId();
    const summary = leagueHubSummary({
      league: state.league, leagueId: state.leagueId, myRosterId, weekly: weeklyLeagueActive(),
      seasons: archive?.leagueId === state.leagueId ? archive.seasons : state.leagueHistory,
      model: getSeasonModel(), transactions: state.transactions, tradesLoaded: state.transactionsLoaded,
    });
    if (host) renderInto(host, createElement(LeagueHub, {
      league: state.league, leagueId: state.leagueId, summary, myTeam: hubTeamName(), myRosterId,
      teams: matchedSleeperRosterId() ? [] : leagueTeamChoices(), caveat: marketCaveat(state.league),
      savedNote: savedLeagueNote(), loading: !(archive?.leagueId === state.leagueId || state.leagueHistory.length),
      offers: leagueOfferPanel(),
    }));
    return;
  }
  if (page === "league" && room === "standings") {
    const host = document.querySelector("#league-standings-content");
    const model = getSeasonModel();
    if (host) {
      const sim = model ? getSimulation(model) : null;
      const savedAt = state.seasonSavedAt || state.leagueSavedAt;
      const live = model?.currentWeekEntry?.isLive && !savedAt;
      renderInto(host, createElement(StandingsPage, {
        leagueId: state.leagueId, name: state.leagueName || "League", savedNote: savedAt ? savedLeagueNote(savedAt) : "",
        status: state.league?.status === "pre_draft" ? "This league hasn't drafted yet." : `${live ? "Live · " : ""}Week ${model?.currentWeek || "—"}`,
        standings: model && standingsProps(model, sim, true),
      }));
    }
    startStandingsPolling();
    return;
  }
  if (page === "league" && room === "trades") { renderLeagueTradePage(); return; }
  if (page === "league" && room === "history") {
    ensureLeagueArchive("all");
    if (state.valuePeaks === undefined) {
      state.valuePeaks = null;
      fetchPeakValues().then((peaks) => { state.valuePeaks = peaks || {}; renderActivePage(); }).catch(() => { state.valuePeaks = {}; requestActivePageRender(); });
    }
    const host = document.querySelector("#league-history-content");
    const archive = leagueArchive.snapshot;
    if (!host) return;
    if (archiveCovers(archive, "all", state.leagueId)) {
      mountLeagueHistory(host, {
        archive,
        valueNames: state.valueBundles?.names || state.valueNameMap || {},
        values: state.valueBundles?.sf?.values || state.values || {},
        players: state.players || {},
        peaks: state.valuePeaks || null,
        showLineup: showLineupAwards,
        savedNote: savedLeagueNote() || (archive.stale ? "Sleeper is unavailable. Some records use saved data." : ""),
        caveat: marketCaveat(state.league),
      });
      openRequestedArchiveChapter();
    } else {
      mountArchiveLoading(host, { leagueId: state.leagueId, leagueName: state.league?.name, progress: archiveProgressMessage, error: archiveErrorMessage, champion: recentChampion(state.leagueHistory) });
    }
    return;
  }
  if (page === "league" && room !== "team") return;
  if (page === "trades") {
    renderTradesRoom(room);
    if (room === "calculator") {
      // The published prices include the entire rankings table. Previous-season
      // stats, draft records and injury status are only shown on a profile.
      const showsPlayers = playersBoardOpen || /^\/players\/?$/.test(window.location.pathname) || Boolean(state.ranks?.selectedId);
      if (showsPlayers) {
        renderRankHost(el.ranksDashboard);
        if (!rankValuesReady() || (state.ranks?.selectedId && !playerNoteContext?.previousSeason)) void ensureRankExtras();
      } else if (!rankValuesReady() && !state.leagueId) {
        void ensureCalcPrices();
      }
    }
  } else if (state.leagueId) {
    renderLeagueRoom(room);
  } else {
    renderLeagueGuest();
  }
}

function requestActivePageRender() {
  if (!state.leagueId && state.activePage === "league") return;
  pageRenderQueue.request();
}

function typingInActivePage() {
  const active = document.activeElement;
  return isTextEntry(active) && Boolean(el.pages[state.activePage]?.contains(active));
}

function renderLeagueRoom(room) {
  renderTeamsPage();
  if (myTeamPageRoster()) renderStandingsRoom();
  else clearHost(el.standingsDashboard);
  focusLeagueRoomHeading(room);
}

function activeRankFormat() {
  return "sf";
}

function rankValuesReady() {
  const values = state.valueBundles?.sf?.values;
  return Boolean(values && Object.keys(values).length);
}

function rankNflPlayers() {
  if (state.players && Object.keys(state.players).length) return state.players;
  return playerNoteContext?.nflPlayers || {};
}

function rankOwners() {
  const owners = {};
  if (!state.leagueId) return owners;
  const me = connectedRosterId();
  for (const roster of state.normalizedRosters || []) {
    const mine = String(roster.rosterId) === me;
    const name = roster.manager?.displayName || "A team";
    for (const asset of roster.assets || []) {
      if (asset?.assetType !== "player" || !asset.assetId || owners[asset.assetId]) continue;
      owners[asset.assetId] = { name, mine };
    }
  }
  return owners;
}

function cachedRankRows() {
  const format = activeRankFormat();
  const bundle = state.valueBundles?.[format];
  const values = bundle?.values || {};
  const players = rankNflPlayers();
  const key = [
    format,
    state.valuationRevision || 0,
    Object.keys(values).length,
    Object.keys(players).length,
    playerNoteContext?.previousSeason || "",
    state.leagueId || "",
    state.normalizedRosters?.length || 0,
    connectedRosterId(),
    nextRookieDraftSeason(),
  ].join("|");
  if (rankBoardCache.key === key) return rankBoardCache.rows;
  rankBoardCache = {
    key,
    rows: buildRankBoard({
      values,
      names: state.valueBundles?.names || bundle?.nameMap || state.valueNameMap || {},
      modelPlayers: state.valueBundles?.players || {},
      nflPlayers: players,
      owners: rankOwners(),
      minPickSeason: nextRookieDraftSeason(),
    }),
  };
  return rankBoardCache.rows;
}

function leagueLoadBlocksPlayer() {
  const wanted = leagueLoader.inFlightId?.() || "";
  if (!wanted || String(state.leagueId || "") === String(wanted)) return false;
  return Boolean(state.ranks?.selectedId);
}

const rankStorage = safeStorage("localStorage");
const rankWatchlist = readRankWatchlist(rankStorage);

window.addEventListener("storage", event => {
  if (event.storageArea !== rankStorage) return;
  if (event.key === null) rankWatchlist.clear();
  else if (event.key.startsWith(RANK_WATCH_PREFIX)) {
    const id = event.key.slice(RANK_WATCH_PREFIX.length);
    if (event.newValue === null) rankWatchlist.delete(id);
    else rankWatchlist.add(id);
  } else return;
  renderRankSurfaces();
});

function toggleRankWatchlist(id) {
  const remove = rankWatchlist.has(id);
  if (remove) rankWatchlist.delete(id);
  else rankWatchlist.add(id);
  // Independent keys let two open tabs save different assets concurrently.
  try {
    if (remove) rankStorage?.removeItem(RANK_WATCH_PREFIX + id);
    else rankStorage?.setItem(RANK_WATCH_PREFIX + id, "1");
  } catch { /* Keep this visit's changes when storage is full or blocked. */ }
  renderRankSurfaces();
}

function activeRankPosition() {
  if (state.ranks.showWatchlist) return "WATCHLIST";
  return state.ranks.showPicks ? "PICK" : state.ranks.playerPosition;
}

function setRankPosition(position) {
  state.ranks.showWatchlist = position === "WATCHLIST";
  if (state.ranks.showWatchlist) return;
  state.ranks.showPicks = position === "PICK";
  if (!state.ranks.showPicks) state.ranks.playerPosition = position;
}

function rankViewModel() {
  if (!rankValuesReady() || leagueLoadBlocksPlayer()) {
    return rankView({ loading: true, failed: valuesLoadFailed && !rankValuesReady(), format: activeRankFormat() });
  }
  const view = rankView({
    rows: cachedRankRows(),
    watchlist: rankWatchlist,
    priceModel: state.valueBundles?.meta?.price,
    query: state.ranks?.query || "",
    position: activeRankPosition(),
    sort: state.ranks?.sort || "rank",
    shown: state.ranks?.shown || RANK_PAGE_SIZE,
    format: activeRankFormat(),
    leagueFormat: state.league ? "sf" : "",
    selectedId: state.ranks?.selectedId || "",
    caveat: state.league ? marketCaveat(state.league) : "",
    leagueId: state.leagueId,
    leagueOpen: Boolean(state.leagueId),
    history: state.valueHistory,
    updated: valuesFreshness(),
  });
  if (view.card?.kind === "player") {
    view.comparisonPlayers = cachedRankRows().filter(row => row.kind === "player");
    const { playerId, raw } = view.card;
    const directoryEntry = slimDirectory?.[playerId];
    if (directoryEntry) {
      view.card.injuryStatus = String(directoryEntry.injury_status || "");
      view.card.injuryStatusDate = slimDirectoryDate;
    }
    view.card.draft = lookupNflDraftPick(playerId, playerNoteContext.draftPicks, raw);
    const previous = formatSeasonStats(playerNoteContext.seasonStats?.[playerId], view.card.position);
    if (previous) view.card.note = `${playerNoteContext.previousSeason} · ${previous}`;
  }
  return view;
}

function updateRankQuery(query) {
  state.ranks.query = query;
  state.ranks.shown = RANK_PAGE_SIZE;
  clearTimeout(ranksSearchTimer);
  ranksSearchTimer = setTimeout(() => {
    if (!state.ranks.showWatchlist) state.ranks.showPicks = rankSearchShowsPicks(cachedRankRows(), state.ranks.query, state.ranks.showPicks);
    renderRankSurfaces();
    updateUrlState({ mode: "replace" });
  }, 180);
}

function updateRankSort(sort) {
  state.ranks.sort = sort;
  state.ranks.shown = RANK_PAGE_SIZE;
  renderRankSurfaces();
}

function renderRankHost(host) {
  if (!host) return;
  const view = rankViewModel();
  renderRankings(host, {
    view,
    actions: {
      search: updateRankQuery,
      sort: updateRankSort,
      toggleWatch: (id, keyboard) => {
        const index = keyboard && state.ranks.showWatchlist
          ? [...host.querySelectorAll(".rank-watch")].indexOf(document.activeElement) : -1;
        toggleRankWatchlist(id);
        if (index >= 0) {
          const buttons = host.querySelectorAll(".rank-watch");
          const target = buttons[Math.min(index, buttons.length - 1)] || host.querySelector("[data-watchlist-tab]");
          target?.focus({ preventScroll: true });
        }
      },
      position: (next = state.ranks.playerPosition) => {
        clearTimeout(ranksSearchTimer);
        if (next === "WATCHLIST" && !state.ranks.showWatchlist) state.ranks.query = "";
        if (next !== activeRankPosition()) state.ranks.shown = RANK_PAGE_SIZE;
        setRankPosition(next);
        renderRankSurfaces();
        updateUrlState({ mode: "replace" });
      },
      page: (shown, keyboard) => {
        state.ranks.shown = Math.max(RANK_PAGE_SIZE, shown);
        renderRankSurfaces();
        if (keyboard) host.querySelector(".rank-name-link")?.focus({ preventScroll: true });
        if (host.getBoundingClientRect().top < 0) host.scrollIntoView({ block: "start" });
      },
      openPlayer: (id, link) => {
        routeFocus.remember(link);
        openPlayerPage(id);
      },
      openTradeDialog: openRankAssetDialog,
      startComparisonTrade,
      returnToRankings: () => {
        const depth = history.state?.rankingsDepth;
        if (Number.isInteger(depth) && depth > 0) history.go(-depth);
        else openPlayerBoard({ history: "push" });
      },
      sharePlayer: sharePlayerPage,
    },
  });
  if (view.card?.kind === "player" && view.card?.name) {
    canonicalizePlayerUrl(view.card.playerId || view.card.assetId, view.card.name);
    syncDocumentMeta();
    focusColdPlayerHeading();
    // Only a rendered profile qualifies; a missing or loading player never does.
    const occurrence = `${view.card.assetId}|${new Date().toISOString().slice(0, 10)}`;
    queueMicrotask(() => analyticsTrack("player_profile_viewed", {}, { once: occurrence }));
  }
}

function ranksBoardVisible() {
  return state.activePage === "trades" && getRoom("trades") === "calculator";
}

// A selected player is a page of its own: the player card, no calculator and
// no board list. /player/<id> keeps that address.
function syncPlayerPageFlag() {
  syncPlayersBoardFlag();
}

function renderRankSurfaces() {
  if (ranksBoardVisible()) renderRankHost(el.ranksDashboard);
  syncPlayerPageFlag();
}

async function ensureRankExtras() {
  rankExtrasSettled = false;
  try {
    if (!rankValuesReady()) {
      await ensureValuesLoaded("");
      if (!state.leagueId) {
        const bundle = pickValueBundle(state.valueBundles, activeRankFormat());
        state.values = bundle.values || {};
        state.valueNameMap = bundle.nameMap || {};

      }
    }
    if (state.ranks?.selectedId && !playerNoteContext?.previousSeason && !rankContextPromise) {
      rankContextPromise = loadPlayerNoteContext()
        .then((ctx) => {
          if (ctx) playerNoteContext = ctx;
          return ctx;
        })
        .catch(() => null);
    }
    if (state.ranks?.selectedId) await Promise.all([rankContextPromise, loadPlayerGameStatus()]);
  } catch (err) {
    console.warn("Could not load player ranks", err);
    // Remember the miss so the next paint shows it instead of fetching again.
    // Without this, paint -> fetch -> fail -> paint ran hundreds of times a second.
    if (!rankValuesReady()) valuesLoadFailed = true;
  }
  rankExtrasSettled = true;
  rankBoardCache = { key: "", rows: [] };
  if (ranksBoardVisible()) {
    renderRankSurfaces();
    renderTradeDraft();
  }
}

async function ensureCalcPrices() {
  if (rankValuesReady()) return;
  if (!calcPricesPromise) {
    calcPricesPromise = (async () => {
      try {
        await ensureValuesLoaded("");
        if (!state.leagueId) {
          const bundle = pickValueBundle(state.valueBundles, activeRankFormat());
          state.values = bundle.values || {};
          state.valueNameMap = bundle.nameMap || {};

        }
      } catch (err) {
        console.warn("Could not load model values", err);
        // Same guard as the rankings path: remember the miss so the next paint
        // shows "Couldn't load model values · Try again". Without it, paint ->
        // fetch -> fail -> paint re-requested the price file in a tight loop
        // (about 200 requests a second) and the page sat on "Loading…".
        if (!rankValuesReady()) valuesLoadFailed = true;
      } finally {
        calcPricesPromise = null;
      }
    })();
  }
  await calcPricesPromise;
  rankBoardCache = { key: "", rows: [] };
  if (state.activePage === "home" && valuesLoadFailed) requestActivePageRender();
  if (state.activePage === "trades" && getRoom("trades") === "calculator") renderTradeDraft();
}

// The player page shows Sleeper's game status (IR, Out). That lives in the
// small slim directory (~40 KB), which otherwise loads only with a league.
// It fills gaps only: the values file's decimal ages and teams stay.
function loadPlayerGameStatus() {
  if (!state.ranks?.selectedId || slimDirectory) return Promise.resolve();
  if (!playerGameStatusPromise) {
    playerGameStatusPromise = loadSlimPlayersFile()
      .catch(() => null)
      .then((slim) => {
        playerGameStatusPromise = null;
        if (!slim || !Object.keys(slim).length) return;
        state.players = mergePlayerRecords(slim, state.players);
        rankBoardCache = { key: "", rows: [] };
        if (state.ranks?.selectedId && ranksBoardVisible()) renderRankSurfaces();
      });
  }
  return playerGameStatusPromise;
}

function openPlayerBoard({ history = "push" } = {}) {
  state.ranks.selectedId = "";
  playersBoardOpen = true;
  openRoom("trades", "calculator", { history });
  syncPlayersBoardFlag();
}

function renderTradesRoom(room) {
  // The full players board lives on /players only. Check a trade adds players
  // from each side's own search, so no 48-row list sits under the calculator.
  renderTradeDraft();
}

// Calculator buttons that re-render the trade (remove, clear, swap, restore)
// take themselves out of the page, and focus fell to <body>: a keyboard or
// screen-reader user started over from the top. Put it somewhere close.
// Keyboard only (Enter/Space give a click with detail 0): a tap never pulls
// up the phone keyboard by focusing the talk box.
const FIRST_CALC_SEARCH = "#trade-talk-input";
let calcKeyboardClick = false;
function refocusCalc(preferred, fallbackSelector) {
  if (!calcKeyboardClick) return;
  const active = document.activeElement;
  if (active && active !== document.body && document.contains(active)) return;
  const shown = (node) => node && node.isConnected && node.getClientRects().length > 0 && !node.disabled;
  const target = shown(preferred) ? preferred : el.calculatorShell?.querySelector(fallbackSelector);
  if (shown(target)) target.focus({ preventScroll: true });
}

function restoreLeagueManager(leagueId, requestedRosterId) {
  // A shared URL can choose a team to view. Only this browser's own saved
  // selection identifies its manager.
  const last = leagueId ? readLastLeague() : null;
  const savedRoster = last?.provider === "sleeper" && last.leagueId === String(leagueId) ? last.rosterId : null;
  state.pendingMeRosterId = savedRoster || null;
  state.pendingLensRosterId = requestedRosterId || null;
}

function bootFromUrl() {
  // Rewrite before anything is reported, so a cold removed-room link counts one visit.
  const legacyTarget = legacyRedirect(window.location.pathname, window.location.search);
  if (legacyTarget && typeof history?.replaceState === "function") {
    history.replaceState(history.state, "", `${legacyTarget}${window.location.hash}`);
  }
  const route = resolveLocation(window.location.pathname, window.location.search);
  bootRoute = route;
  const parsed = parseShareParams(window.location.search);
  if (parsed.invalidLeague) showInvalidLeagueLink();
  restoreLeagueManager(route.leagueId || parsed.leagueId, parsed.meRosterId);
  if (parsed.teamRosterId) state.pendingLensRosterId = parsed.teamRosterId;
  const hashToken = String(window.location.hash || "").replace(/^#/, "");
  const routeDrivesPlace = !route.unknown && !route.badLeague && !(route.name === "home" && (parsed.tab || hashToken));
  if (route.badLeague) {
    // Stay on /l/… The not-found state is painted after boot.
  } else if (route.name === "connect" && route.next) {
    const next = matchRoute(route.next);
    if (next) connectNextPlace = { page: next.page, room: next.room };
  } else if (routeDrivesPlace) {
    state.pendingPlace = { page: route.page, room: route.room };
  } else if (parsed.tab) {
    state.pendingPlace = { page: parsed.tab, room: parsed.view };
  } else if (hashToken) {
    // Old anchors like #league-hall still open the room they pointed at.
    state.pendingPlace = resolveDeskPlace({ view: hashToken });
  }
  if (parsed.week) state.pendingWeek = parsed.week;
  if (parsed.tone) state.pendingTone = parsed.tone;

  const fields = bootSearchFieldValues({ leagueFromUrl: route.leagueId || parsed.leagueId });
  applyBootFieldValue(el.sleeperUsername, fields.username);
  applyBootFieldValue(el.landingUsername, fields.username);
  applyBootFieldValue(el.leagueId, fields.leagueId);

  const routedPlayer = assetIdFromRoute(route.playerId);
  if (routedPlayer) {
    state.ranks.selectedId = routedPlayer;
    if (!state.pendingPlace) state.pendingPlace = { page: route.page, room: route.room };
  } else if (parsed.view === "ranks" && parsed.asset && !routeDrivesPlace) {
    state.ranks.selectedId = parsed.asset;
  }
  if ((route.name === "trade") && (route.give.length || route.get.length || route.badShare || route.say)) {
    applyTradeRoute(route);
  }
  if (route.name === "players") setRankPosition(rankPositionFromSearch(window.location.search) || "ALL");
  const leagueId = route.leagueId || parsed.leagueId;
  if (leagueId) {
    // /players?league=…: the league loads first, then lands on the calculator
    // room. Mark the board open now so it lands on Player Rankings, not /trade.
    if (route.name === "players" || route.legacy === "ranks") playersBoardOpen = true;
    void loadLeagueById(leagueId);
  } else if (!routeDrivesPlace && parsed.tab === "trades" && parsed.view === "ranks") {
    openPlayerBoard({ history: "silent" });
  } else if (route.legacy === "ranks" || route.name === "players") {
    openPlayerBoard({ history: "silent" });
  }
}

function activePlayerRouteId() {
  if (state.ranks?.selectedId && ranksBoardVisible()) {
    return routeIdFromAsset(state.ranks.selectedId);
  }
  return "";
}

function activeOverlay() {
  return topOverlay({
    player: Boolean(activePlayerRouteId()),
    trade: Boolean(state.selectedTradeId),
  });
}

function historyPlaceNow() {
  const playerId = activePlayerRouteId();
  return {
    tab: state.activePage,
    view: getRoom(),
    playerId,
    overlay: activeOverlay(),
    selectedTradeId: state.selectedTradeId,
    selectedTradeManagerKey: state.selectedTradeManagerKey,
    scrollY: window.scrollY || 0,
  };
}

function deskUrlPath() {
  if (state.activePage === "home") return "/";
  if (state.activePage === "leagues") return "/leagues";
  if (state.activePage === "league" && getRoom() === "trades" && tradeHistoryLocation?.leagueId === String(state.leagueId)) {
    const { leagueId, season, transaction, receipt } = tradeHistoryLocation;
    const params = new URLSearchParams();
    if (season) params.set("season", season);
    if (receipt) params.set("receipt", "1");
    return `/l/${leagueId}/trades${params.size ? `?${params}` : ""}${transaction ? `#trade-${transaction}` : ""}`;
  }
  const nextUrl = buildShareUrl({ origin: "" });
  return nextUrl || "/";
}

function prepareDeskPush() {
  if (applyingHistory) return;
  if (typeof history?.replaceState !== "function") return;
  const currentPath = archiveChapterFromUrl(window.location) || tradeHistoryFromUrl(window.location) ? window.location.href : `${window.location.pathname}${window.location.search}`;
  history.replaceState({
    ...history.state,
    ...historyPlaceNow(),
    pushed: Boolean(history.state?.pushed),
  }, "", currentPath);
}

function activeRouteElement() {
  const active = document.activeElement;
  if (!active || active === document.body || active === document.documentElement) return null;
  return active;
}

function historySnap(entry = {}) {
  return {
    overlay: String(entry.overlay || ""),
    tab: String(entry.tab || ""),
    view: String(entry.view || ""),
    playerId: String(entry.playerId || ""),
  };
}

function routePlaceNow() {
  const overlay = activeOverlay();
  const playerId = activePlayerRouteId();
  const playerName = routedPlayerName();
  const showPlayer = Boolean(playerName) && (Boolean(playerId) || overlay === "player");
  return {
    playerName: showPlayer ? playerName : "",
    playerId,
    tab: state.activePage,
    titleTab: state.activePage,
    view: getRoom(),
    overlay,
    page: state.activePage,
    playersBoard: playersBoardShown() && !showPlayer,
  };
}


function armHeadingFollow() {
  followHeadingsUntil = Date.now() + 45000;
}

function roomFocusVisible() {
  return Date.now() < routeKeyboardUntil;
}

function focusRouteHeading(selector, focusVisible = routeHeadingFocusVisible, takeover = false) {
  if (pendingPopstateFocus) return;
  if (!selector || Date.now() >= followHeadingsUntil) return;
  focusHeadingWhenPresent(document, selector, {
    stillWanted: () => Date.now() < followHeadingsUntil,
    focusVisible,
    takeover,
  });
}

function leagueRoomMove(before, after) {
  if (!before || !after) return false;
  if (before.overlay || after.overlay || before.playerId || after.playerId) return false;
  if ((before.page || before.tab) !== "league" || (after.page || after.tab) !== "league") return false;
  return String(before.view || "") !== String(after.view || "");
}

function focusLeagueRoomHeading(room) {
  if (pendingPopstateFocus) return;
  if (!appBooted || Date.now() >= followHeadingsUntil) return;
  if (room !== "team") return;
  if (state.activePage !== "league" || getRoom() !== room) return;
  const run = () => {
    if (pendingPopstateFocus || !appBooted || Date.now() >= followHeadingsUntil) return;
    if (state.activePage !== "league" || getRoom() !== room) return;
    focusHeadingWhenPresent(document, headingSelectorFor({ page: "league", view: room }), {
      stillWanted: () => Date.now() < followHeadingsUntil,
      focusVisible: roomFocusVisible(),
    });
  };
  if (routeFocusHold && routeFocusHold.token === routeFocusToken) {
    requestAnimationFrame(run);
    return;
  }
  run();
}

// Opening a player from a row or link moves focus to his name, as a route change does.
function focusOpenedPlayerHeading() {
  focusHeadingWhenPresent(document, PLAYER_HEADING_SELECTOR, { maxMs: 8000, takeover: true });
}

// Animate the stable host so a profile repaint can't restart or interrupt the trace.
function revealOpenedPlayerTrend() {
  if (window.matchMedia("(prefers-reduced-motion: no-preference)").matches) {
    el.ranksDashboard?.animate?.(
      [{ "--player-trend-inset": "100%" }, { "--player-trend-inset": "0%" }],
      { duration: 220, easing: "ease-out" },
    );
  }
}

function focusColdPlayerHeading() {
  if (!coldPlayerHeading || !appBooted) return;
  armHeadingFollow();
  focusHeadingWhenPresent(document, PLAYER_HEADING_SELECTOR, {
    onStuck() {
      if (!rankExtrasSettled) return;
      coldPlayerHeading = false;
      const message = routeAnnouncement(routePlaceNow(), {});
      if (message) announceRoute(document, message);
    },
  });
}

function claimRouteFocus() {
  routeFocusToken += 1;
  pendingPopstateFocus = 0;
  routeFocusHold = null;
  followHeadingsUntil = 0;
  return routeFocusToken;
}

function releaseRouteFocusHold() {
  routeFocusHold = null;
}

function focusHoldExempt(node) {
  if (!node) return false;
  return Boolean(node.closest?.(".site-masthead"));
}

function shownElement(node) {
  let el = node;
  while (el && el.nodeType === 1) {
    if (el.hidden) return false;
    if (typeof el.classList?.contains === "function" && el.classList.contains("hidden")) return false;
    if (typeof getComputedStyle === "function") {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") return false;
    }
    el = el.parentElement;
  }
  return Boolean(node);
}

function shownQuery(selector) {
  const nodes = document.querySelectorAll(selector);
  for (const node of nodes) {
    if (shownElement(node)) return node;
  }
  return null;
}

function visiblePageHeading() {
  const nodes = [
    document.querySelector("#route-title"),
  ];
  return nodes.find((node) => shownElement(node)) || null;
}

function focusPageHeading() {
  const heading = visiblePageHeading();
  if (!heading) return null;
  if (heading.getAttribute("tabindex") == null) heading.setAttribute("tabindex", "-1");
  focusWithoutScroll(heading, { focusVisible: routeHeadingFocusVisible });
  return heading;
}

function holdRouteFocus(token, getTarget, focusVisible = false) {
  routeFocusHold = { token, getTarget, fails: 0, focusVisible };
  requestAnimationFrame(() => restoreHeldFocus());
}

function restoreHeldFocus() {
  const hold = routeFocusHold;
  if (!hold || hold.token !== routeFocusToken) return;
  const target = hold.getTarget();
  if (!target || target.isConnected === false) return;
  if (document.activeElement === target) {
    hold.fails = 0;
    return;
  }
  if (focusHoldExempt(document.activeElement)) return;
  if (hold.fails > 4) return;
  if (target.getAttribute("tabindex") == null) target.setAttribute("tabindex", "-1");
  focusWithoutScroll(target, { focusVisible: Boolean(hold.focusVisible) });
  if (document.activeElement === target) hold.fails = 0;
  else hold.fails += 1;
}

function trackRouteSettle(promise) {
  const job = Promise.resolve(promise).finally(() => routeSettleJobs.delete(job));
  routeSettleJobs.add(job);
  return job;
}

async function waitForRouteToSettle(token) {
  const deadline = Date.now() + 5000;
  while (token === routeFocusToken && Date.now() < deadline) {
    if (!pageRenderQueue.isPending() && routeSettleJobs.size === 0) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      if (token !== routeFocusToken) return;
      if (!pageRenderQueue.isPending() && routeSettleJobs.size === 0) return;
      continue;
    }
    await Promise.race([
      routeSettleJobs.size ? Promise.all([...routeSettleJobs]) : Promise.resolve(),
      new Promise((resolve) => requestAnimationFrame(resolve)),
    ]);
  }
}

function visibleHeadingText(place) {
  const selector = headingSelectorFor(place);
  if (!selector) return "";
  return String(shownQuery(selector)?.textContent || "").replace(/\s+/g, " ").trim();
}

function clearRouteAnnouncement() {
  const node = document.getElementById("route-announcer");
  if (node && node.textContent) node.textContent = "";
}

function focusClickedRoute(before) {
  const focusVisible = routeHeadingFocusVisible;
  const takeover = historyFocusTakeover;
  armHeadingFollow();
  const place = routePlaceNow();
  const selector = headingSelectorFor(place);
  if (selector) {
    focusRouteHeading(selector, focusVisible, takeover);
    return;
  }
  const root = headingRootFor(document, place, before || {});
  if (!focusViewHeading(root, { focusVisible })) focusViewHeading(document.querySelector("main"), { focusVisible });
}

async function waitForHistoryLeague(token) {
  const deadline = Date.now() + 20000;
  while (token === routeFocusToken && state.leagueSwitching && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
}

async function focusAfterPopstate({ focus, trigger, before, token }) {
  const focusVisible = roomFocusVisible();
  if (focus === "none") {
    if (pendingPopstateFocus === token) pendingPopstateFocus = 0;
    syncRouteA11y({ focus: "none", trigger, before, settled: token, focusVisible });
    return;
  }
  await waitForRouteToSettle(token);
  if (token !== routeFocusToken) return;
  // Back to another league restores the URL before that room is on screen.
  // Wait until the restored room is the one in state, then focus its heading.
  await waitForHistoryLeague(token);
  if (token !== routeFocusToken) return;
  await new Promise((resolve) => requestAnimationFrame(resolve));
  if (token !== routeFocusToken) return;
  if (pendingPopstateFocus === token) pendingPopstateFocus = 0;
  const place = routePlaceNow();
  const selector = headingSelectorFor(place);
  // Back from a player card returns to the row or link that opened it, so a
  // keyboard or screen-reader user keeps their place in a long roster. The
  // scroll position is restored to that spot too.
  const fromCard = focus === "restore" && Boolean(before?.playerId) && !place.playerId && Boolean(trigger);
  const mode = fromCard ? "restore" : selector ? "heading" : ((!place.overlay && !place.playerId) ? "page" : focus);
  if (mode === "heading") holdRouteFocus(token, () => shownQuery(selector), focusVisible);
  else if (mode === "page") holdRouteFocus(token, () => visiblePageHeading(), focusVisible);
  historyFocusTakeover = mode === "heading";
  syncRouteA11y({ focus: mode, trigger, before, settled: token, focusVisible });
  historyFocusTakeover = false;
}

function syncRouteA11y({ focus = "none", trigger = null, before = null, settled = 0, focusVisible = roomFocusVisible() } = {}) {
  syncDocumentMeta();
  if (!appBooted || focus === "none") return;
  if (settled) {
    if (settled !== routeFocusToken) return;
  } else {
    claimRouteFocus();
  }
  routeHeadingFocusVisible = focusVisible;
  const place = routePlaceNow();
  const message = routeAnnouncement(place, before || {});
  const headingText = focus === "heading"
    ? visibleHeadingText(place)
    : focus === "page" ? String(visiblePageHeading()?.textContent || "").replace(/\s+/g, " ").trim() : "";
  if (message && message !== headingText) announceRoute(document, message);
  else if (message && headingText && message === headingText) clearRouteAnnouncement();
  if (focus === "heading") {
    focusClickedRoute(before);
    return;
  }
  if (focus === "page") {
    armHeadingFollow();
    focusPageHeading();
    return;
  }
  if (focus === "restore") restoreTriggerFocus(document, trigger || routeFocus.opener());
}

function overlayPushed(overlay) {
  const entry = history.state || {};
  if (!entry.pushed || !overlay) return false;
  if (overlay === "trade") return Boolean(entry.selectedTradeId);
  return entry.overlay === overlay;
}

function dismissRouteOverlay(overlay) {
  if (overlay === "player") {
    state.ranks.selectedId = "";
    if (state.activePage === "league" && getRoom() === "team") renderRosterSheet();
    renderRankSurfaces();
    updateUrlState({ mode: "replace" });
  }
}

function escapeRouteOverlay(event) {
  const overlay = activeOverlay();
  const action = applyEscape({
    overlay,
    pushed: overlayPushed(overlay),
    back() {
      if (typeof history.back === "function") history.back();
    },
    close() {
      dismissRouteOverlay(overlay);
    },
  });
  if (action === "none") return false;
  event.preventDefault();
  return true;
}

function updateUrlState(options = {}) {
  const result = updateUrlStateInner(options);
  syncPlayersBoardFlag();
  return result;
}

function updateUrlStateInner({ mode = "replace", force = false } = {}) {
  // A broken /t/ link keeps its address: never rewrite it to the saved draft.
  if (mode === "replace" && state.badShareLink && /^\/t\//.test(window.location.pathname || "")) {
    routeFocus.forget();
    return;
  }
  if (applyingHistory) {
    routeFocus.forget();
    return;
  }
  if (typeof history?.replaceState !== "function") {
    routeFocus.forget();
    return;
  }
  const before = historySnap(history.state || {});
  const path = deskUrlPath();
  const snapshot = historyPlaceNow();
  const currentPath = `${window.location.pathname}${window.location.search}`;
  const nextPath = String(path || "").split("?")[0] || "/";
  const here = window.location.pathname || "/";
  const pathChanged = currentPath !== path;
  const placeWrite = decideHistoryWrite({
    current: history.state || {},
    next: snapshot,
    mode: sameHistoryPlace(history.state || {}, snapshot) && currentPath === path && mode === "push" ? "push" : mode,
  });
  // Leaving a cold /t stays on the trade calculator, so the place key does not
  // change and a normal push is downgraded to replace. Force one history entry
  // so Back and Forward can restore the shared title and the app title.
  // Opening or leaving the players board stays in the calculator room too, so
  // the place key matches. It is still a new screen: Back must return to it.
  const boardFlip = /^\/players\/?$/.test(here) !== /^\/players\/?$/.test(nextPath);
  const write = (force || boardFlip) && mode === "push" && pathChanged ? "push" : placeWrite;
  const pushed = write === "push" ? true : (write === "replace" && sameHistoryPlace(history.state || {}, snapshot) && Boolean(history.state?.pushed));
  const entry = { ...snapshot, pushed, idx: routeFocus.index() + (write === "push" ? 1 : 0) };
  // Applying a recommendation updates this URL while its modal entry is active.
  // Keep Back and Escape returning to the underlying (now revised) draft.
  if (write === "replace" && history.state?.tradeAdvice && tradeAdviceOpen()) entry.tradeAdvice = true;
  // The Rankings link returns directly to the board, even after several
  // Similar values links. A cold profile has no board entry to return to.
  if (snapshot.playerId) {
    const depth = history.state?.rankingsDepth || 0;
    if (write === "push" && /^\/players\/?$/.test(here)) entry.rankingsDepth = 1;
    else if (depth && /^\/player\//.test(here)) entry.rankingsDepth = depth + (write === "push" ? 1 : 0);
  }
  // The history entry keeps whatever document.title is right now. Set the
  // rendered title first so Back cannot restore an outage title onto a team.
  syncDocumentMeta();
  if (write === "push" && typeof history.pushState === "function") {
    routeFocus.push(routeFocus.consumeArmed() || activeRouteElement());
    history.pushState(entry, "", path);
    reportRoute();
    syncRouteA11y({ focus: appBooted ? "heading" : "none", before });
    return;
  }
  if (write === "silent") {
    routeFocus.forget();
    return;
  }
  // A league is open. Keep the /l/ path, and still store the new history state.
  if (state.leagueId && nextPath === "/" && here.startsWith("/l/")) {
    routeFocus.forget();
    history.replaceState(entry, "", here);
    return;
  }
  routeFocus.forget();
  // Background league updates should preserve a link to this chapter and matchup.
  const chapter = archiveChapterFromUrl(window.location);
  const nextAddress = new URL(path, window.location.origin);
  if (chapter && nextAddress.pathname === window.location.pathname) {
    nextAddress.hash = chapter.id;
    if (chapter.matchup) nextAddress.searchParams.set("matchup", chapter.matchup);
    history.replaceState(entry, "", nextAddress.href);
  } else {
    history.replaceState(entry, "", path);
  }
  reportRoute();
  // A same-place replace (cold /t -> /trade) still has to drop the shared title.
  syncDocumentMeta();
  if (!appBooted) return;
  const after = historySnap(entry);
  const changed = before.overlay !== after.overlay
    || before.tab !== after.tab
    || before.view !== after.view
    || before.playerId !== after.playerId;
  if (!changed) return;
  if (before.overlay && !after.overlay) {
    syncRouteA11y({ focus: "restore", trigger: routeFocus.opener(), before });
    return;
  }
  syncRouteA11y({ focus: "heading", before });
}

// One pageview per route change (templated, no ids), plus landing_view when
// the route lands on the home landing. The adapter is the first-party beacon
// set at boot (createBeaconAdapter).
// The first pageview that actually reaches an adapter carries the referrer
// and UTM (modules/analytics.js), whichever call it comes from.
function reportRoute() {
  analyticsPageview(window.location.pathname);
}

function closeHistoryOverlay(kind) {
  if (applyingHistory) return false;
  if (history.state?.overlay === kind && history.state?.pushed && typeof history.back === "function") {
    history.back();
    return true;
  }
  return false;
}

function applyPlayerRoute(historyState, parsed) {
  const picked = selectionFromLocation({
    pathname: window.location.pathname,
    historyState,
    parsedAsset: parsed?.asset || "",
  });
  state.ranks.selectedId = picked.rankAssetId;
}

function applyDeskPopState(historyState) {
  // Back and Forward decide from the address: /players opens the board,
  // anything else closes it.
  playersBoardOpen = /^\/players\/?$/.test(window.location.pathname);
  const route = resolveLocation(window.location.pathname, window.location.search);
  const parsed = parseShareParams(window.location.search);
  const leagueId = route.leagueId || parsed.leagueId || "";
  const inflight = leagueLoader.inFlightId?.() || "";
  if (inflight && inflight !== String(leagueId)) {
    leagueLoader.drop();
    state.leagueSwitching = false;
    stopLeagueLoadingUi();
  }
  if (route.badLeague) {
    if (state.leagueId) unloadLeague();
    showLeagueNotFound();
    return;
  }
  hideLeagueNotFound();
  hideSleeperUnreachable();
  if (route.unknown) {
    if (state.leagueId) unloadLeague();
    state.ranks.selectedId = "";
    applyDeskPlaceFromHistory(parsed, { ...(historyState || {}), tab: "players", view: "ranks" });
    if (typeof history?.replaceState === "function") {
      history.replaceState({ ...historyPlaceNow(), pushed: false }, "", urlPath());
    }
    restoreHistoryScroll(historyState);
    return;
  }
  if (route.name === "trade") applyTradeRoute(route);
  if (leagueId && String(leagueId) !== String(state.leagueId || "")) {
    state.pendingPlace = { page: route.page || parsed.tab, room: route.room || parsed.view };
    if (!state.pendingPlace.page && parsed.tab) state.pendingPlace = { page: parsed.tab, room: parsed.view };
    if (parsed.week) state.pendingWeek = parsed.week;
    restoreLeagueManager(leagueId, parsed.meRosterId);
    if (parsed.teamRosterId) state.pendingLensRosterId = parsed.teamRosterId;
    void loadLeagueById(leagueId, { fromHistory: true });
    return;
  }
  if (!leagueId && state.leagueId) unloadLeague();
  if (!state.leagueId && !playerIdFromPathname(window.location.pathname) && !route.leagueId && route.name !== "players" && route.name !== "trade") {
    if (parsed.tab === "trades" && parsed.view === "ranks") {
      if (parsed.asset) state.ranks.selectedId = parsed.asset;
      else state.ranks.selectedId = "";
      openPlayerBoard({ history: "silent" });
      restoreHistoryScroll(historyState);
      return;
    }
  }
  if (route.name === "players" || route.legacy === "ranks") {
    setRankPosition(rankPositionFromSearch(window.location.search) || "ALL");
  }
  if (route.name === "home" || route.name === "connect") {
    state.ranks.selectedId = "";
  }
  applyDeskPlaceFromHistory(parsed, historyState);
  syncLaunchChrome();
}

function applyDeskPlaceFromHistory(parsed, historyState) {
  applyingHistory = true;
  try {
    const route = resolveLocation(window.location.pathname, window.location.search);
    const routeKnown = Boolean(route?.name) && !route.unknown;
    let nextPage = routeKnown && PAGE_IDS.includes(route.page)
      ? route.page
      : (PAGE_IDS.includes(historyState?.tab)
        ? historyState.tab
        : (PAGE_IDS.includes(parsed.tab) ? parsed.tab : DEFAULT_PAGE));
    let nextView = routeKnown
      ? (route.room || defaultRoomFor(nextPage))
      : (historyState?.view || (parsed.tab ? parsed.view : "") || defaultRoomFor(nextPage));
    if (!state.leagueId && nextPage === "league" && !route.leagueId) {
      nextPage = DEFAULT_PAGE;
      nextView = defaultRoomFor(DEFAULT_PAGE);
    }
    if (nextPage === "league" && nextView === "team") setLensRoster(parsed.teamRosterId);
    setRoom(nextPage, nextView);
    applyPlayerRoute(historyState, parsed);
    if (route.name === "home" || route.name === "connect" || route.name === "leagues" || route.unknown) {
      state.ranks.selectedId = "";
    }
    const snapshot = buildDeskHistorySnapshot(historyState || {});
    state.selectedTradeId = snapshot.selectedTradeId;
    state.selectedTradeManagerKey = snapshot.selectedTradeManagerKey;
    setActivePage(nextPage, { history: "silent", scroll: "preserve" });
    restoreHistoryScroll(snapshot);
  } finally {
    applyingHistory = false;
  }
}



function draftSideIds(side) {
  return (state.valueCalc?.[side] || []).map((item) => String(item?.assetId || "")).filter(Boolean);
}

function routedPlayerId() {
  return sleeperIdFrom(state.ranks?.selectedId);
}

function routedPlayerRow() {
  const assetId = assetIdFromRoute(routedPlayerId());
  if (!assetId) return null;
  return cachedRankRows().find((entry) => entry.assetId === assetId) || null;
}

function routedPlayerName() {
  return routedPlayerRow()?.name || "";
}

// Search snippet for a player page: the facts the page leads with, so a
// result for "<name> dynasty value" answers the question before the click.
function playerPageDescription(name) {
  const row = routedPlayerRow();
  const tag = [row?.position, row?.team || (row ? "FA" : "")].filter(Boolean).join(", ");
  const ranks = [
    Number(row?.overallRank) > 0 ? `#${row.overallRank} overall` : "",
    row?.boardRank && row.boardRank !== row.position ? row.boardRank : "",
  ].filter(Boolean).join(", ");
  if (!row || !(Number(row.value) > 0)) return `${name}: dynasty value, rank and why, in 12-team Superflex leagues with 1 point per catch.`;
  return `${name}${tag ? ` (${tag})` : ""} dynasty value: ${formatNumber(row.value)}/100${ranks ? `, ${ranks}` : ""} in 12-team Superflex with 1 point per catch. See why, the trend and similar values.`;
}

function applyTradeRoute(route) {
  counterofferOriginalKey = null;
  selectedTradeSearchSide = "";
  state.badShareLink = Boolean(route?.badShare);
  state.droppedPlayerNote = "";
  // Back from a just-shared /t/<code> lands on /trade and should stay there.
  state.sentShare = null;
  // A broken link leaves any saved draft alone, and the notice always shows.
  if (state.badShareLink) {
    state.sharedTrade = null;
    return;
  }
  // A described trade replaces the draft only once it is read, so Restore draft can undo it.
  if (route?.say && !route.give?.length && !route.get?.length) {
    state.sharedTrade = null;
    pendingTradeTalk = route.say;
    return;
  }
  // Legacy format links stay valid without changing the canonical prices.
  state.legacyValueLink = Boolean(route?.legacyFormat || route?.format === "oneQb");
  if (!route?.give?.length && !route?.get?.length) {
    state.sharedTrade = null;
    return;
  }
  let draft = emptyValueCalcState();
  const nameOf = (id) => state.valueNameMap?.[id] || id;
  for (const id of route?.give || []) draft = reduceDraft(draft, { type: "add", side: "left", asset: { assetId: id, name: nameOf(id) } });
  for (const id of route?.get || []) draft = reduceDraft(draft, { type: "add", side: "right", asset: { assetId: id, name: nameOf(id) } });
  if (!isDraftEmpty(draft) && !isDraftEmpty(state.valueCalc) && draftAssetKey(draft) !== draftAssetKey(state.valueCalc)) {
    setDraftReplaced({ draft: state.valueCalc, note: "Opened linked trade." });
  }
  storeDraft(draft);
  void loadSharedTrade(route?.shareCode, draft);
}

// Any /t/<code> link marks the draft as shared while it still matches the code:
// the address bar keeps /t/<code>, and the verdict speaks neutrally.
// A dated link also shows what the sharer saw, priced from the archived board.
// An undated stamp has no shared verdict, only today's.
// A dated stamp whose file was pruned still opens today's board, with a note.
async function loadSharedTrade(code, draft) {
  state.sharedTrade = null;
  const decoded = decodeTradeShare(code || "");
  if (!decoded) return;
  const entry = { code, decoded, key: draftAssetKey(draft), snapshot: null, snapshotState: decoded.stamp ? "loading" : "none" };
  state.sharedTrade = entry;
  // #167: t_opened is sent once per open from the first verdict render after
  // the archive lookup settles, so drift matches what the page shows.
  const settle = () => {
    entry.settled = true;
    if (state.sharedTrade === entry && el.calculatorShell?.querySelector("#value-calc-verdict")) patchTradeDraft();
  };
  if (!decoded.stamp) return settle();
  try {
    // A share can outlive the rolling history index while its dated file still exists.
    const path = snapshotPath(decoded.stamp);
    const response = path && await fetch(path);
    const snapshot = await readDatedValueSnapshot(response, decoded.stamp);
    if (snapshot) {
      entry.snapshot = snapshot;
      entry.snapshotState = "ready";
    } else {
      entry.snapshotState = "missing";
    }
  } catch {
    entry.snapshotState = "missing";
  }
  settle();
}

function activeSharedTrade(draft = state.valueCalc) {
  const entry = state.sharedTrade;
  return entry && entry.key === draftAssetKey(draft) ? entry : null;
}

function activeShareCode() {
  const sent = state.sentShare;
  if (sent && sent.key === draftAssetKey(state.valueCalc)) return sent.code;
  return activeSharedTrade()?.code || "";
}

// After Share, the sender's address bar shows the same /t/<code> they sent.
function rememberSentShare(code) {
  state.sentShare = { code, key: draftAssetKey(state.valueCalc) };
  if (typeof history?.replaceState !== "function") return;
  // A new entry, so Back returns to the /trade URL the sender was on.
  if (window.location.pathname === sharePath(code)) return;
  prepareDeskPush();
  history.pushState({ ...historyPlaceNow(), pushed: true }, "", sharePath(code));
}

function sharedOnCurrentPrices(stamp) {
  const current = priceStamp(state.valueBundles?.asOf);
  return Boolean(stamp && current && String(stamp) === current);
}

function sharedVerdictFor(view) {
  const entry = activeSharedTrade(view.draft);
  if (!entry || !state.valueBundles) return null;
  const names = {};
  for (const assetId of [...entry.decoded.give, ...entry.decoded.get]) {
    const id = assetId.slice("player:".length);
    if (assetId.startsWith("player:") && state.players?.[id]?.full_name) names[id] = state.players[id].full_name;
  }
  const today = shareSummary(entry.decoded, state.valueBundles, names);
  if (!today) return null;
  // A 1QB code was shared on 1QB prices we no longer publish. An old SF
  // snapshot is not what the sender saw, so do not print it as "Shared on".
  const legacy = Boolean(entry.decoded?.legacyFormat);
  const shared = entry.snapshot && !legacy ? shareSummary(entry.decoded, entry.snapshot, names, state.valueBundles) : null;
  const moved = Boolean(shared) && !shared.historicalPricesOnly && !sameVerdict(shared, today);
  if (entry.settled && !entry.reported) {
    entry.reported = true;
    trackTradeLinkOpened({ drift: moved });
  }
  return {
    shared: shared || (!legacy && sharedOnCurrentPrices(entry.decoded.stamp) ? today : null),
    historicalVerdictChanged: moved || Boolean(shared?.historicalPricesOnly),
    date: stampLabel(entry.decoded.stamp, { year: true }),
    legacy,
    // A link shared on today's prices is current, not "no longer saved".
    missing: !legacy && (entry.snapshotState === "missing" || (entry.snapshotState === "ready" && !shared)) && !sharedOnCurrentPrices(entry.decoded.stamp),
  };
}

function canonicalizePlayerUrl(playerId, name) {
  if (applyingHistory || typeof history?.replaceState !== "function") return;
  const route = matchRoute(window.location.pathname);
  if (route?.name !== "player") return;
  // Only tidy this player's own address (/player/9509 -> /player/9509/bijan-robinson).
  // Opening another player is a new entry; rewriting here would overwrite the
  // page you came from, and Back would skip it.
  if (route.playerId && String(route.playerId) !== String(playerId).replace(/^player:/, "")) return;
  const next = playerPathname(playerId, name);
  if (!next || next === window.location.pathname) return;
  history.replaceState(history.state, "", `${next}${window.location.search}`);
}

function restoreHistoryScroll(historyState) {
  const scrollY = scrollTopFromHistory(historyState);
  if (scrollY == null) return;
  const go = () => window.scrollTo({ top: scrollY, left: 0, behavior: "instant" });
  go();
  requestAnimationFrame(go);
}

// Ticket 018: home offers the last real league and team this browser opened.
function rememberLastLeague() {
  if (!state.leagueId) return;
  // Save a team only when it is really yours; a later visit restores it as yours.
  const me = connectedRosterId() ? getMyRoster() : null;
  writeLastLeague({
    leagueId: state.leagueId,
    leagueName: state.leagueName,
    rosterId: me?.rosterId ?? null,
    managerName: me?.manager?.displayName || "",
  });
}

document.addEventListener("click", (event) => {
  const forget = event.target?.closest?.("[data-action='forget-last-league']");
  if (!forget) return;
  event.preventDefault();
  forgetLastLeague();
  renderLeagueRecent(document.querySelector("#leagues-page-content"));
  syncPlayersBoardFlag();
  el.sleeperUsername?.focus({ preventScroll: true });
});

function syncLaunchChrome() {
  syncPlayersBoardFlag();
  const trades = document.querySelector("#trades-page");
  const league = document.querySelector("#league-page");
  // Only league pages show the league header.
  document.body.classList.toggle("trades-open", Boolean(trades && !trades.classList.contains("hidden")));
  const onOther = (trades && !trades.classList.contains("hidden")) || (league && !league.classList.contains("hidden"));
  // A missing league and a Sleeper outage are still the no-league screen:
  // one h1, and no "Your Sleeper league" subtitle.
  const bare = (leagueMissing || sleeperUnreachable) && !state.leagueId;
  const open = bare && !onOther;
  document.body.classList.toggle("launch-open", open);
}

// Every player name (idea cards, Shop results, trade sides, roster rows)
// opens that player's own page. The trade draft is untouched.
function openPlayerPage(assetId) {
  const id = String(assetId || "");
  if (!/^player:\d+$/.test(id)) return;
  const sameProfile = id === `player:${playerIdFromPathname(window.location.pathname)}`;
  prepareDeskPush();
  state.ranks.selectedId = id;
  setRoom("trades", "calculator");
  setActivePage("trades", { history: "silent", scroll: "top" });
  renderRankSurfaces();
  if (!rankValuesReady() || !playerNoteContext?.previousSeason) void ensureRankExtras();
  else void loadPlayerGameStatus();
  updateUrlState({ mode: "push" });
  syncLaunchChrome();
  syncDocumentMeta();
  window.scrollTo(0, 0);
  focusOpenedPlayerHeading();
  if (!sameProfile) revealOpenedPlayerTrend();
}

function relabelDraftNames() {
  const map = state.valueNameMap || {};
  const draft = state.valueCalc;
  if (!draft) return;
  const fix = (items) => (items || []).map((item) => {
    const name = map[item.assetId];
    if (!name || (item.name && item.name !== item.assetId)) return item;
    return { ...item, name };
  });
  const left = fix(draft.left);
  const right = fix(draft.right);
  const changed = left.some((item, index) => item !== draft.left[index]) || right.some((item, index) => item !== draft.right[index]);
  if (!changed) return;
  state.valueCalc = { ...draft, left, right };
}

function buildShareUrl(overrides = {}) {
  const page = normalizeDeskTab(overrides.tab) || state.activePage;
  const room = overrides.view || getRoom(page);
  const week = room === "awards"
    ? state.awardsWeek || state.homeWeek
    : state.homeWeek;
  const playerId = overrides.playerId ?? routedPlayerId();
  const href = pathForPlace({
    page,
    room,
    playerId,
    playerName: routedPlayerName(),
    leagueId: state.leagueId,
    lensRosterId: state.lensRosterId,
    give: draftSideIds("left"),
    get: draftSideIds("right"),
    shareCode: activeShareCode(),
    playersBoard: playersBoardShown(),
    rankPosition: activeRankPosition(),
    format: state.leagueId ? "" : activeRankFormat(),
  });
  if (href) return `${overrides.origin ?? window.location.origin}${href}`;
  return buildShareUrlFromParts({
    origin: overrides.origin ?? window.location.origin,
    pathname: "/",
    leagueId: state.leagueId,
    meRosterId: state.meRosterId,
    tab: page,
    view: room,
    week: overrides.week ?? week,
    asset: playerId ? "" : (room === "ranks" ? state.ranks?.selectedId : ""),
  });
}

// "(you)" and the You chip mark the person who connected, never whichever
// team is being viewed. A direct league link with no connected user marks
// the team they picked themselves, and nothing until they pick.
function hubTeamOptionName(roster) {
  const team = String(roster?.manager?.teamName || "").trim();
  const user = String(roster?.manager?.displayName || "").trim();
  if (team && user && team.toLowerCase() !== user.toLowerCase()) return `${team} (${user})`;
  return team || user || `Team ${roster?.rosterId}`;
}

function leagueTeamChoices() {
  return state.normalizedRosters.map((roster) => ({ id: roster.rosterId, name: hubTeamOptionName(roster) }));
}

function hubTeamName() {
  const rosterId = connectedRosterId();
  if (!rosterId) return "";
  const manager = managerForRosterId(rosterId);
  return manager?.teamName || manager?.displayName || "";
}

function matchedSleeperRosterId() {
  const userId = String(state.sleeperUser?.user_id || "");
  if (!userId) return "";
  const raw = (state.rosters || []).find((roster) => String(roster?.owner_id || "") === userId
    || (Array.isArray(roster?.co_owners) && roster.co_owners.map(String).includes(userId)));
  return raw ? String(raw.roster_id) : "";
}

function connectedRosterId() {
  return matchedSleeperRosterId() || (state.mePickedByUser && state.meRosterId != null ? String(state.meRosterId) : "");
}

function goSiteHome({ history = "push" } = {}) {
  setActivePage("home", { history, scroll: "top" });
}








function guestRouteHeading() {
  const path = String(window.location.pathname || "/").replace(/\/+$/, "") || "/";
  // The page's hidden h1 names the page on screen (the redesign's names).
  const player = state.ranks?.selectedId ? routedPlayerName() : "";
  if (player) return player;
  if (playersBoardShown()) return ROUTE_PLAYERS_TITLE;
  if (path === "/trade" || path === "/players" || state.activePage === "trades") return ROUTE_ROOM_TITLES.calculator;
  if (state.activePage === "leagues") return ROUTE_ROOM_TITLES.picker;
  return "Dynasty Ticker";
}

function routeHeadingText() {
  if (state.activePage === "league" && (state.leagueId || leagueLoader.busy())) {
    return ROUTE_ROOM_TITLES[getRoom("league")] || ROUTE_TAB_LABELS.league;
  }
  return guestRouteHeading();
}

function renderSessionSnapshot() {
  rebindUsernameInputs();
  document.body.classList.toggle("league-loaded", Boolean(state.leagueId));
  if (state.leagueSwitching) {
    renderLeagueHero();
    syncDocumentMeta();
    return;
  }
  // Cold /t/<code>: the shared-trade title stands in for the page h1.
  // A broken /t link has no shared-trade title.
  const coldShare = !state.leagueId && !state.badShareLink && /^\/t\//.test(window.location.pathname);
  document.body.classList.toggle("cold-share", coldShare);
  if (el.routeTitle) el.routeTitle.textContent = routeHeadingText();
  renderLeagueHero();
  syncDocumentMeta();
}


function renderLeagueHero() {
  const host = document.getElementById("workspace-header");
  if (!host) return;
  if (state.activePage === "home" || state.leagueSwitching || !state.leagueId || !state.league) {
    paintLeagueHero(host, { loading: state.leagueSwitching });
    return;
  }
  const league = state.league;
  const model = getSeasonModel();
  const format = describeLeagueFormat(league);
  const seasonLabel = `${league.season} season`;
  const trophy = String(league?.metadata?.trophy_winner_banner_text || "").trim();
  const eyebrow = `${seasonLabel} · ${state.normalizedRosters.length} teams · ${model?.playoffTeams || league?.settings?.playoff_teams || "?"} make playoffs`;
  const status = model?.seasonComplete
    ? "Season complete."
    : !state.seasonLoaded
      ? "Matchups are syncing from Sleeper."
      : model?.currentWeekEntry?.isLive
        ? `Live · Week ${model.currentWeek}.`
        : model?.scheduleIncomplete
          ? "Odds update after this week's games."
          : model
            ? `Next: Week ${model.currentWeek}. ${countLabel(model.remainingGames.length, "regular-season game")} left. Playoffs start Week ${model.playoffStart}.`
            : "Matchups are syncing.";
  paintLeagueHero(host, {
    eyebrow,
    title: state.leagueName,
    avatar: sleeperAvatarUrl(league.avatar),
    description: `${format}. ${status}${trophy ? ` Reigning champion: "${trophy}".` : ""}`,
  });
  syncLeagueFormatCopy();
}

function scrollLoadedWorkspaceIntoView() {
  requestAnimationFrame(() => {
    window.scrollTo({ top: 0, behavior: smoothScroll() });
  });
}

function syncRoomUi() {
  const page = state.activePage;
  const room = getRoom(page);
  el.pages[page]?.querySelectorAll("[data-room-panel]").forEach((panel) => {
    panel.classList.toggle("hidden", panel.dataset.roomPanel !== room);
  });
}










function deskRoomLabel(page, room) {
  return roomLabelFor(page, room, state.league) || room || "";
}

function collapseLeaguePicker() {
  [el.leaguePicker, el.landingLeaguePicker].forEach((host) => {
    if (!host) return;
    host.classList.add("hidden");
    renderInto(host, null);
  });
}

function handleLeaguePickClick(event) {
  const button = event.target.closest("[data-league-id]");
  if (!button) return;
  const leagueId = parseLeagueId(button.dataset.leagueId);
  if (!leagueId) return;
  if (el.leagueId) el.leagueId.value = leagueId;
  state.pendingPlace = { page: "league", room: "hub" };
  void loadLeagueById(leagueId);
}

function requestLoadLeague(event) {
  event?.preventDefault?.();
  const espnHref = espnLeagueHref(el.leagueId?.value);
  if (espnHref) { location.assign(espnHref); return; }
  const classified = classifyLeagueField(el.leagueId?.value, el.sleeperUsername?.value);
  if (classified.kind === "empty") {
    setFieldError(el.leagueId, el.leagueIdError, "Paste a Sleeper league ID or URL.");
    setStatus("");
    el.leagueId?.focus();
    return;
  }
  if (classified.kind === "league") {
    setFieldError(el.leagueId, el.leagueIdError, "");
    if (el.leagueId) el.leagueId.value = classified.leagueId;
    state.pendingPlace = { page: "league", room: "hub" };
    void loadLeagueById(classified.leagueId);
    return;
  }
  void loadLeague();
}

function retryUserLeagueSearch() {
  if (userSearchRecovery.retry()) return;
  const landingName = String(el.landingUsername?.value || "").trim();
  const railName = String(el.sleeperUsername?.value || "").trim();
  syncUsernameFields(landingName && !railName ? el.landingUsername : el.sleeperUsername);
  requestFindLeagues();
}

function requestFindLeagues(event) {
  event?.preventDefault?.();
  if (bootIsPending()) {
    const fromLanding = event?.currentTarget === el.landingUsernameForm || event?.target?.id === "landing-username";
    const source = fromLanding ? el.landingUsername : (event?.target?.id === "sleeper-username" ? el.sleeperUsername : null);
    if (source && String(source.value || "").length) syncUsernameFields(source);
    queueFindForBoot(String(source?.value || el.sleeperUsername?.value || el.landingUsername?.value || ""));
    return;
  }
  syncUsernameFields(event?.currentTarget === el.landingUsernameForm ? el.landingUsername : el.sleeperUsername);
  const input = el.sleeperUsername?.value || el.landingUsername?.value;
  const espnHref = espnLeagueHref(input);
  if (espnHref) { location.assign(espnHref); return; }
  const classified = classifyUsernameField(input);
  if (classified.kind === "empty") {
    setUsernameError("Enter a Sleeper username.");
    setStatus("");
    (el.landingUsername || el.sleeperUsername)?.focus();
    return;
  }
  setUsernameError("");
  if (classified.kind === "league") {
    if (el.leagueId) el.leagueId.value = classified.leagueId;
    state.pendingPlace = { page: "league", room: "hub" };
    void loadLeagueById(classified.leagueId);
    return;
  }
  return searchUserLeagues(classified.username);
}

async function openPlayerLeagueList(form) {
  const input = form.querySelector("input");
  const name = String(input?.value || "").trim();
  if (!name) {
    input?.focus();
    return;
  }
  if (el.sleeperUsername) el.sleeperUsername.value = name;
  await requestFindLeagues();
  const host = form.closest("[data-player-connect-slot]")?.querySelector("[data-player-league-list]");
  if (!host || !el.leaguePicker) return;
  const leagues = el.leaguePicker.childElementCount ? state.userLeagues || [] : [];
  const note = seasonSearchSoftFailNote(missedLeagueSeasons);
  const season = String(state.nflState?.league_season || state.nflState?.season || new Date().getFullYear());
  renderInto(host, leagues.length || note
    ? createElement(LeaguePicker, { leagues, season, selectedId: state.leagueId, note })
    : el.usernameError?.textContent || el.leagueStatusText?.textContent || "");
  host.hidden = !host.textContent.trim();
  host.classList.toggle("hidden", host.hidden);
}

function isPrimaryPointer(event) {
  return !(event.pointerType === "mouse" && event.button !== 0);
}

function handleLoadLeaguePointerDown(event) {
  if (!isPrimaryPointer(event) || event.currentTarget.disabled) return;
  event.preventDefault();
  passOnPointerDown(event.currentTarget);
  void requestLoadLeague(event);
}

async function searchUserLeagues(username) {
  if (userSearchPromise) return userSearchPromise;
  userSearchPromise = runUserLeagueSearch(username);
  try {
    await userSearchPromise;
  } finally {
    userSearchPromise = null;
  }
}

async function runUserLeagueSearch(username) {
  const token = ++userSearchGeneration;
  userSearchRecovery.clear();
  startFindLeaguesUi();
  missedLeagueSeasons = [];
  setStatus(`Looking up ${username} on Sleeper…`, { loading: true });
  try {
    const nflState = await apiGetWithRetry(`/state/nfl`, { timeoutMs: 8000, retries: 1 }).catch(() => state.nflState);
    if (nflState) state.nflState = nflState;
    const season = String(nflState?.league_season || nflState?.season || new Date().getUTCFullYear());
    const { user, leagues, failedSeasons = [] } = await fetchUserLeagues(sleeper, username, uniqueSeasons(season, 1));
    state.sleeperUser = user;
    searchedUserNoted = false;
    state.userLeagues = sortUserLeagues(leagues, season);
    const failed = new Set(failedSeasons.map((item) => String(item)));
    const currentFailed = failed.has(String(season));
    missedLeagueSeasons = [...failed].filter((year) => year !== String(season));
    renderLeaguePicker(state.userLeagues, season);
    if (currentFailed) {
      setUsernameError(seasonSearchHardFailField(season));
      setStatus(seasonSearchHardFailStatus(season), { error: true, retry: true });
    } else if (state.userLeagues.length === 0) {
      setUsernameError("");
      setStatus(`${username} has no football leagues on Sleeper for ${season}. Try a league ID, or check last season.`);
    } else {
      setUsernameError("");
      setStatus(`${countLabel(state.userLeagues.length, "league")} for ${user.display_name || username}.`);
      el.leaguePicker?.scrollIntoView({ behavior: smoothScroll(), block: "nearest" });
    }
  } catch (err) {
    renderLeaguePicker([]);
    const failure = describeUserSearchFailure(err, username);
    setUsernameError(failure.retry ? "" : failure.message);
    setStatus(failure.retry ? failure.message : "", { error: failure.retry, retry: failure.retry });
    if (failure.retry) userSearchRecovery.fail({ leagueId: username, token });
  } finally {
    stopFindLeaguesUi();
  }
}

function renderLeaguePicker(leagues, season) {
  const note = seasonSearchSoftFailNote(missedLeagueSeasons);
  const view = createElement(LeaguePicker, { leagues: leagues || [], season, selectedId: state.leagueId, note });
  for (const host of [el.leaguePicker, el.landingLeaguePicker]) {
    if (!host) continue;
    host.classList.toggle("hidden", !leagues?.length && !note);
    renderInto(host, view);
  }
}

function startFindLeaguesUi() {
  [el.findLeaguesBtn, el.landingFindBtn].forEach((button) => {
    if (!button) return;
    button.disabled = true;
    button.setAttribute("aria-disabled", "true");
    button.setAttribute("aria-busy", "true");
    button.classList.add("loading");
    button.textContent = "Searching…";
  });
  el.usernameSearchForm?.setAttribute("aria-busy", "true");
  el.landingUsernameForm?.setAttribute("aria-busy", "true");
}

function stopFindLeaguesUi() {
  [el.findLeaguesBtn, el.landingFindBtn].forEach((button) => {
    if (!button) return;
    button.disabled = false;
    button.setAttribute("aria-disabled", "false");
    button.removeAttribute("aria-busy");
    button.style.pointerEvents = "";
    button.classList.remove("loading");
    button.textContent = button.dataset.idleLabel || "Connect my league";
  });
  el.usernameSearchForm?.setAttribute("aria-busy", "false");
  el.landingUsernameForm?.setAttribute("aria-busy", "false");
}

async function loadLeague() {
  const classified = classifyLeagueInput(el.leagueId?.value);
  const leagueId = classified.kind === "league" ? classified.leagueId : parseLeagueId(el.leagueId?.value);
  if (!leagueId) {
    // Say what was wrong, and keep focus on the field that has the error.
    const message = String(el.leagueId?.value || "").trim()
      ? "That isn't a Sleeper league ID or league link. Paste the long number from the league's URL, or search your username above."
      : "Paste a Sleeper league ID or link, or search your username above.";
    setFieldError(el.leagueId, el.leagueIdError, message);
    setStatus(message, { error: true });
    (el.leagueId || el.sleeperUsername)?.focus();
    return;
  }
  if (el.leagueId) el.leagueId.value = leagueId;
  return loadLeagueById(leagueId);
}

function rememberPickedLeague(leagueId) {
  if (applyingHistory || typeof history?.replaceState !== "function") return;
  const nextSearch = stampPickedLeagueSearch(window.location.search, leagueId);
  if (!nextSearch) return;
  // An in-app switch pushes only after the new league loads. Pushing the
  // current league first leaves a duplicate, so the first Back does nothing.
  if (Boolean(state.leagueId) && String(state.leagueId) !== String(leagueId)) return;
  const here = window.location.pathname || "/";
  // Home has no league path. Push the place the manager is already on, or the team.
  // Do not replaceState onto "/".
  if ((here === "/" || here === "") && leagueOpenedInApp && typeof history.pushState === "function") {
    const place = historyPlaceNow();
    const picked = pathForPlace({
      ...place,
      leagueId,
      playerName: routedPlayerName(),
      give: draftSideIds("left"),
      get: draftSideIds("right"),
      shareCode: activeShareCode(),
    });
    const next = picked && picked !== urlPath() ? picked : urlPath("l", leagueId, "team");
    routeFocus.push(routeFocus.consumeArmed() || activeRouteElement());
    history.pushState({ ...place, pushed: true }, "", next);
    return;
  }
  if (leagueOpenedInApp && typeof history.pushState === "function") {
    routeFocus.push(routeFocus.consumeArmed() || activeRouteElement());
    history.pushState({ ...historyPlaceNow(), pushed: true }, "", `${window.location.pathname}${window.location.search}`);
  }
  history.replaceState(history.state, "", `${window.location.pathname}${nextSearch}`);
}

function dropFailedLeagueQuery() {
  if (applyingHistory || typeof history?.replaceState !== "function") return;
  const params = new URLSearchParams(String(window.location.search || "").replace(/^\?/, ""));
  if (!params.has("league")) return;
  params.delete("league");
  const query = params.toString();
  history.replaceState(history.state, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
}

async function loadLeagueById(leagueId, { fromHistory = false, retrying = false } = {}) {
  if (!leagueId) return;
  leagueOpenedInApp = Boolean(appBooted) && !fromHistory && !retrying;
  if (!fromHistory && !retrying) rememberPickedLeague(leagueId);
  if (shouldBlankDeskForLeagueSwitch(state.leagueId, leagueId)) blankDeskForLeagueSwitch();
  return leagueLoader.run(leagueId, (id, token) => runLeagueLoad(id, token, { fromHistory, retrying }));
}

function unloadLeague() {
  leagueArchive.cancel();
  archiveRequest = null;
  archiveErrorKey = "";
  archiveErrorMessage = "";
  resetTradeFilters();
  showLineupAwards = false;
  leagueLoader.drop();
  stopLivePolling();
  stopLeagueLoadingUi();
  state.leagueSwitching = false;
  state.leagueId = "";
  state.leagueName = "";
  state.league = null;
  state.leagueSavedAt = null;
  state.seasonSavedAt = null;
  state.seasonRowsReady = null;
  state.users = [];
  state.rosters = [];
  state.normalizedRosters = [];
  state.previousLeague = null;
  state.previousUsers = [];
  state.previousRosters = [];
  state.leagueHistory = [];
  state.meRosterId = null;
  state.mePickedByUser = false;
  state.pendingPlace = null;
  state.transactions = [];
  state.transactionsLoaded = false;
  el.identitySection?.classList.add("hidden");
  document.body.classList.remove("league-loaded");
  renderSessionSnapshot();
}

function blankDeskForLeagueSwitch() {
  state.leagueSwitching = true;
  pageRenderQueue.settle();
  stopLivePolling();
  invalidatePlayerLoads();
  startLeagueLoadingUi();
  hideAppPages();
  el.identitySection?.classList.add("hidden");
  renderSessionSnapshot();
}

async function runLeagueLoad(leagueId, token, { fromHistory = false, retrying = false } = {}) {
  const submittedUsername = el.sleeperUsername?.value;
  const previousPlace = { page: state.activePage, room: getRoom() };
  try {
    if (!leagueLoader.isCurrent(token)) return;
    leagueLoadRecovery.clear();
    paintLeagueLoadError("");
    startLeagueLoadingUi();
    stopLivePolling();
    invalidatePlayerLoads();
    hideAppPages();

    const progress = document.getElementById("league-load-message");
    const summary = document.getElementById("league-load-saved");
    const loading = name => `Loading ${name || "your league"} from Sleeper…`;
    const initialMessage = loading(leagueNameForId(state.userLeagues, leagueId));
    setStatus(initialMessage, { loading: true });
    if (progress) progress.textContent = initialMessage;
    if (summary) summary.textContent = "";
    let corePending = true;
    void readDeskSnapshot(`core:${leagueId}`).then(saved => {
      if (!corePending || !saved?.data?.league || !leagueLoader.isCurrent(token) || !leagueLoader.busy()) return;
      const { league, rosters } = saved.data;
      if (progress) progress.textContent = loading(league.name);
      if (summary) summary.textContent = `${league.season} · ${rosters?.length || league.total_rosters || "—"} teams · ${savedLeagueNote(saved.savedAt)}`;
    });
    const [coreData, nfl] = await Promise.all([
      loadLeagueCoreData(leagueId),
      apiGetWithRetry(`/state/nfl`, { timeoutMs: 8000, retries: 1 })
        .then((row) => { if (row?.season) void saveDeskSnapshot("nfl-state", row); return { data: row }; })
        .catch(() => readDeskSnapshot("nfl-state")),
    ]);
    if (!leagueLoader.isCurrent(token)) return;
    corePending = false;
    performance.mark("core-loaded");
    const { league, users, rosters, tradedPicks, drafts } = coreData;
    if (progress) progress.textContent = loading(league.name);
    if (summary) summary.textContent = savedLeagueNote(coreData.savedAt || nfl?.savedAt || null);
    const [leagueHistory, draftLoad] = await Promise.all([
      loadLeagueHistoryContext(leagueId, coreData, token),
      loadCurrentSeasonDraftContext(leagueId, league, rosters, drafts),
    ]);
    if (!leagueLoader.isCurrent(token)) return;
    const previousEntry = leagueHistory.find((entry) => !entry.isCurrent) || null;
    const previousContext = previousEntry
      ? {
          league: previousEntry.league,
          users: previousEntry.users,
          rosters: previousEntry.rosters,
        }
      : { league: null, users: [], rosters: [] };

    const sameLeague = String(state.leagueId || "") === String(leagueId);
    // Switching leagues is a new place, so Back returns to the league you left.
    const switchingLeagues = Boolean(state.leagueId) && !sameLeague && !fromHistory;
    const keepPlace = placeAfterConnect({
          activePage: state.activePage,
      tradesRoom: getRoom("trades"),
      pendingPlace: state.pendingPlace,
    });
    if (switchingLeagues && typeof history?.pushState === "function") {
      prepareDeskPush();
      routeFocus.push(routeFocus.consumeArmed() || activeRouteElement());
      history.pushState(history.state, "", `${window.location.pathname}${window.location.search}`);
    }
    state.targetAsset = null;
    state.selectedOutgoingAssetIds.clear();
    state.excludedOutgoingAssetIds.clear();
    state.customParticipantRosterIds = [];
    state.tradedPicks = [];
    state.tradedPicksLoaded = false;
    state.currentDraftContext = null;
    state.draftedPickByKey = new Map();
    state.trendingAdds = [];
    state.trendingDrops = [];
    state.trendingLoaded = false;
    state.playerMetadataFailed = false;
    if (!sameLeague) {
      resetTradeFilters();
      state.standingsView = "overall";
      state.activePage = DEFAULT_PAGE;
      state.rooms = { ...DEFAULT_ROOMS };
      state.meRosterId = null;
      state.mePickedByUser = false;
      if (el.meSelect) renderInto(el.meSelect, null);
      state.homeWeek = null;
      state.awardsWeek = null;
    }
    franchiseIndexCache = { key: "", index: null };
    leagueArchive.cancel();
    archiveRequest = null;
    archiveErrorKey = "";
    archiveErrorMessage = "";
    showLineupAwards = false;
    state.transactions = [];
    state.transactionsLoaded = false;
    state.transactionsFailed = false;
    state.transactionWeeksLoaded = 0;
    state.transactionLoadError = "";
    state.leagueHistory = [];
    state.historyTransactions = [];
    state.historyTransactionsLoaded = false;
    state.historyTransactionsFailed = false;
    state.historyTransactionLeaguesLoaded = 0;
    state.historyTransactionLoadError = "";
    resetHistoryCompareState();
    resetSeasonState();
    state.nflState = nfl?.data || null;
    state.lensRosterId = null;
    state.selectedTradeId = "";
    state.selectedTradeManagerKey = "";
    leagueTradeSideCache = { key: "", sides: [] };
    if (!sameLeague) forgetDraftPartner();
      (draftLoad?.ingested || []).forEach((row) => {
      ingestDraftSelections(row.season, row.draftDetails, row.picks, row.rosters);
    });

    state.leagueId = leagueId;
    state.leagueName = league?.name || `League ${leagueId}`;
    state.league = league;
    state.leagueSavedAt = coreData.savedAt || nfl?.savedAt || previousEntry?.savedAt || null;
    state.users = users;
    state.rosters = rosters;
    state.tradedPicks = tradedPicks;
    state.tradedPicksLoaded = coreData.tradedPicksLoaded === true;
    state.currentDraftContext = draftLoad?.context || null;
    state.players = seedPlayerDirectory();
    state.playerMetadataLoaded = Object.keys(state.players).length > 0;
    state.previousLeague = previousContext.league;
    state.previousUsers = previousContext.users;
    state.previousRosters = previousContext.rosters;
    state.leagueHistory = leagueHistory;
    state.normalizedRosters = normalizeRosters(league, rosters, users, state.players, previousContext, tradedPicks, state.currentDraftContext);
    state.leagueSwitching = false;
    collapseLeaguePicker();
    // The selected manager lives in state. A completed lookup can leave the
    // form ready for a new search without erasing text entered during loading.
    if (submittedUsername && el.sleeperUsername?.value === submittedUsername) {
      el.sleeperUsername.value = "";
      syncUsernameFields(el.sleeperUsername);
    }
    setLeagueSwitchStale(false);

    setFieldError(el.leagueId, el.leagueIdError, "");
    // No URL write yet: the landing is still showing, so it would replace the
    // route with "/" for a moment (an extra "/" pageview and landing_view).
    // showAppPages below writes the real route.
    hydrateManagerSelector({ syncUrl: false });
    if (state.pendingLensRosterId != null) {
      // Only a roster in this league; an unknown ?team= is dropped from the URL.
      if (findNormalizedRoster(state.pendingLensRosterId)) setLensRoster(state.pendingLensRosterId);
      state.pendingLensRosterId = null;
    }
    renderSessionSnapshot();
    el.identitySection?.classList.remove("hidden");
    if (state.pendingWeek) {
      state.homeWeek = state.pendingWeek;
      state.awardsWeek = state.pendingWeek;
      state.pendingWeek = null;
    }
    if (keepPlace) state.pendingPlace = keepPlace;
    primeValuationData();
    if (!leagueLoader.isCurrent(token)) return;
    // A direct History visit and Standings share current-week reads.
    state.seasonRowsReady = loadSeasonWeeks(leagueId, league, token);
    showAppPages();
    void waitForNextPaint().then(() => {
      if (leagueLoader.isCurrent(token) && state.activePage === "league") performance.mark("first-league-paint");
    });
    // Opening evidence in a new tab doesn't connect the sample league.
    if (!tradeHistoryLocation?.receipt || tradeHistoryLocation.leagueId !== String(leagueId)) {
      noteSearchedUser(leagueId);
      analyticsTrack("league_connected");
      rememberLastLeague();
    }
    scrollLoadedWorkspaceIntoView();
    const missingTeam = state.meRosterId ? "" : noTeamInLeagueCopy(state.sleeperUser);
    setStatus(
      missingTeam || `Loaded ${state.leagueName}.`,
      missingTeam ? { error: true } : { loading: true },
    );
    void state.seasonRowsReady.then(() => prefetchLeagueHistory(token));

    const playersEpoch = playerLoadEpoch;
    loadPlayersWithCache()
      .then((players) => {
        if (playersLoadStale(playersEpoch, token, leagueId)) return;
        commitPlayerDirectory(players, { epoch: playersEpoch, leagueId, hydrate: true });
        const me = connectedRosterId() ? getMyRoster() : null;
        const missingTeam = me ? "" : noTeamInLeagueCopy(state.sleeperUser);
        setStatus(
          missingTeam
            ? missingTeam
            : me
              ? `${state.leagueName} · ${me.manager?.displayName || "Your team"}`
              : `${state.leagueName} connected.`,
          missingTeam ? { error: true } : { ok: true },
        );
      })
      .catch((err) => {
        if (playersLoadStale(playersEpoch, token, leagueId) || err?.name === "AbortError") return;
        // Value names are not the Sleeper directory. A roster that still has
        // a missing name or position stays failed when both player files are blocked.
        const gaps = state.normalizedRosters.some((roster) => (roster.assets || []).some((asset) => {
          const gap = assetMetadataGap(asset);
          return gap.name || gap.position;
        }));
        if (!gaps && Object.keys(state.players).length > 0) {
          console.warn("Could not refresh NFL player metadata", err);
          return;
        }
        state.playerMetadataLoaded = false;
        state.playerMetadataFailed = true;
        requestActivePageRender();
        setStatus(
          `Loaded ${state.leagueName}, but could not pull full NFL names (${err.message}). You can still use the app.`,
          { ok: true }
        );
      });
  } catch (err) {
    if (!leagueLoader.isCurrent(token)) return;
    state.leagueSwitching = false;
    const failedPlace = state.pendingPlace;
    state.pendingPlace = null;
    const season = String(state.nflState?.league_season || state.nflState?.season || "");
    renderLeaguePicker(state.userLeagues, season);
    const failedSwitch = failedLeagueSwitch({
      currentLeagueId: state.leagueId,
      nextLeagueId: leagueId,
    });
    if (isLeagueNotFound(err) && !failedSwitch) {
      showLeagueNotFound(leagueId);
      return;
    }
    hideLeagueNotFound();
    const message = failedSwitch
      ? leagueSwitchFailureCopy({
          leagueId,
          leagueName: leagueNameForId(state.userLeagues, leagueId),
        })
      : leagueLoadErrorMessage(err);
    const unreachable = message === SLEEPER_UNREACHABLE_MESSAGE;
    // Retry after an outage opens the room the link asked for (/l/…/standings),
    // not My Team.
    if (unreachable && !state.leagueId) state.pendingPlace = failedPlace;
    setFieldError(el.leagueId, el.leagueIdError, unreachable || failedSwitch ? "" : message);
    setStatus(unreachable || failedSwitch ? "" : message, { error: true });
    const retry = !(unreachable && retrying && !state.leagueId);
    if (retry) leagueLoadRecovery.fail({ leagueId, token });
    paintLeagueLoadError(message, { retry });
    if (state.league) {
      if (failedSwitch) state.pendingPlace = previousPlace;
      showAppPages();
    }
    if (failedSwitch && state.activePage === "leagues" && isLeagueNotFound(err)) {
      setFieldError(el.leagueId, el.leagueIdError, "Sleeper could not find this league. Check its ID or link.");
      el.leagueId?.focus();
    }
    setLeagueSwitchStale(failedSwitch && state.activePage !== "leagues");
    // An outage stays on /l/… Back can return to the league that already loaded.
    // Any other dead league url still goes home.
    if (!unreachable && !state.leagueId && String(window.location.pathname || "").startsWith("/l/") && typeof history?.replaceState === "function") {
      history.replaceState({ ...historyPlaceNow(), pushed: false }, "", urlPath());
      syncDocumentMeta();
    }
  } finally {
    if (leagueLoader.isCurrent(token)) stopLeagueLoadingUi();
  }
}

function resetSeasonState() {
  state.nflState = null;
  state.seasonWeekRows = new Map();
  state.seasonRowsReady = null;
  state.seasonLoaded = false;
  state.seasonLoadError = "";
  state.seasonSavedAt = null;
  state.pickProjectionReady = false;
  projectedPickKey = "";
  projectedPlaceState = { key: "", lookup: null };
  invalidateSeasonCaches();
}

// Matchup chunks update the standings table. They do not reprice picks.
// A complete roster W-L table publishes the slots on the first paint.
// Standings and playoff odds need this season's weekly scores.
async function loadSeasonWeeks(leagueId, league, token) {
  // Future weeks carry the schedule the playoff simulation plays out.
  const playoffStart = Number(league?.settings?.playoff_week_start) || 15;
  const lastWeek = Math.min(18, Math.max(playoffStart + 2, Number(state.nflState?.week) || 1));
  const weeks = Array.from({ length: lastWeek }, (_, index) => index + 1);
  const pending = mapInChunks(weeks, 4, (week) => leagueLoader.isCurrent(token) && (
    apiGetWithRetry(sleeperLeaguePath(leagueId, `matchups/${week}`), { timeoutMs: 15000, retries: 1 })
      .then((rows) => ({ week, rows }))
  ));
  const savedKey = `matchups:${leagueId}:${league?.season || ""}`;
  const saved = await readDeskSnapshot(savedKey);
  if (!leagueLoader.isCurrent(token)) return;
  // Publish the last complete set immediately, then replace it with live rows.
  if (saved?.data) {
    for (const week of weeks) {
      if (Array.isArray(saved.data[week])) state.seasonWeekRows.set(week, saved.data[week]);
    }
    if (state.seasonWeekRows.size) {
      state.seasonSavedAt = saved.savedAt;
      state.seasonLoaded = true;
      invalidateSeasonCaches();
      requestActivePageRender();
    }
  }
  const settled = await pending;
  if (!leagueLoader.isCurrent(token)) return;
  let loaded = 0;
  const fresh = {};
  settled.forEach((result) => {
    if (result.status !== "fulfilled" || !Array.isArray(result.value?.rows)) return;
    loaded += 1;
    fresh[result.value.week] = result.value.rows;
    state.seasonWeekRows.set(Number(result.value.week), result.value.rows);
  });
  if (loaded === weeks.length) void saveDeskSnapshot(savedKey, fresh);
  // Any remaining weeks came from the snapshot and keep its saved label.
  if (loaded === state.seasonWeekRows.size) state.seasonSavedAt = null;
  loaded = state.seasonWeekRows.size;
  state.seasonLoaded = loaded > 0;
  state.seasonLoadError = loaded === weeks.length ? "" : "Some matchup weeks are unavailable from Sleeper.";
  invalidateSeasonCaches();
  settlePickProjection();
  renderSessionSnapshot();
  requestActivePageRender();
  return new Map(Object.entries(fresh).map(([week, rows]) => [Number(week), rows]));
}

function settlePickProjection() {
  if (state.pickProjectionReady) return;
  state.pickProjectionReady = true;
  projectedPickKey = "";
  projectedPlaceState = { key: "", lookup: null };
}

function invalidateSeasonCaches() {
  state.seasonModelCache = { key: "", model: null };
  state.simCache = { key: "", result: null };
}

function valuationCacheVersion() {
  const sourceVersion = state.valueBundles?.asOf
    || state.valueBundles?.modelVersion
    || "local";
  return `${sourceVersion}:${Number(state.valuationRevision || 0)}`;
}

function simSignature(model) {
  if (!model) return "";
  return [
    state.leagueId,
    model.finalThroughWeek,
    model.remainingGames.length,
    model.scheduleIncomplete ? 1 : 0,
    model.seasonComplete ? 1 : 0,
    valuationCacheVersion(),
    state.previousRosters.length,
  ].join("|");
}

function stopLivePolling() {
  livePoller?.stop();
  livePoller = null;
  state.livePolling = false;
  if (liveVisibilityBound) {
    document.removeEventListener("visibilitychange", handleLiveVisibility);
    liveVisibilityBound = false;
  }
}

function handleLiveVisibility() {
  if (!livePoller?.running) return;
  if (!document.hidden) livePoller.resume();
}

function startStandingsPolling() {
  const leagueId = String(state.leagueId || "");
  const week = Number(state.nflState?.week);
  if (!leagueId || !Number.isInteger(week) || week < 1 || week > 18
    || String(state.league?.season) !== String(state.nflState?.season)
    || state.league?.status === "complete") {
    stopLivePolling();
    return;
  }
  if (livePoller?.leagueId === leagueId && livePoller?.week === week) return;
  stopLivePolling();

  let timer = null;
  let stopped = false;
  function schedule(delay = 120000) {
    clearTimeout(timer);
    if (!stopped && !document.hidden) timer = setTimeout(poll, delay);
  }
  async function poll() {
    if (stopped || document.hidden || String(state.leagueId) !== leagueId
      || state.activePage !== "league" || getRoom("league") !== "standings") return;
    try {
      const options = { timeoutMs: 12000, retries: 0 };
      const [rows, bracket] = await Promise.all([
        apiGetWithRetry(sleeperLeaguePath(leagueId, `matchups/${week}`), options),
        week >= (Number(state.league.settings?.playoff_week_start) || 15)
          ? apiGetWithRetry(sleeperLeaguePath(leagueId, "winners_bracket"), options).catch(() => null)
          : null,
      ]);
      if (!stopped && !document.hidden && String(state.leagueId) === leagueId
        && state.activePage === "league" && getRoom("league") === "standings"
        && Array.isArray(rows)) {
        state.seasonWeekRows.set(week, rows);
        const current = state.leagueHistory.find((entry) => entry.isCurrent);
        if (current && Array.isArray(bracket)) current.winnersBracket = bracket;
        invalidateSeasonCaches();
        requestActivePageRender();
      }
    } catch (error) {
      if (!stopped) console.warn("Standings refresh unavailable", error);
    } finally {
      schedule();
    }
  }
  livePoller = {
    leagueId, week, running: true,
    stop() { stopped = true; clearTimeout(timer); },
    resume() { if (!stopped) schedule(0); },
  };
  state.livePolling = true;
  document.addEventListener("visibilitychange", handleLiveVisibility);
  liveVisibilityBound = true;
  schedule();
}

function savedLeagueNote(savedAt = state.leagueSavedAt || state.seasonSavedAt) {
  if (!savedAt) return "";
  const date = new Date(savedAt);
  const when = Number.isNaN(date.getTime()) ? "an earlier visit"
    : date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return `Showing saved data from ${when}.`;
}

async function loadLeagueCoreData(leagueId) {
  const endpointPlan = [
    { key: "league", label: "league profile", path: sleeperLeaguePath(leagueId) },
    { key: "users", label: "league managers", path: sleeperLeaguePath(leagueId, "users") },
    { key: "rosters", label: "league rosters", path: sleeperLeaguePath(leagueId, "rosters") },
    { key: "tradedPicks", label: "traded picks", path: sleeperLeaguePath(leagueId, "traded_picks"), optional: true },
    { key: "drafts", label: "league drafts", path: sleeperLeaguePath(leagueId, "drafts"), optional: true },
    { key: "winnersBracket", label: "playoff bracket", path: sleeperLeaguePath(leagueId, "winners_bracket"), optional: true },
    { key: "losersBracket", label: "consolation bracket", path: sleeperLeaguePath(leagueId, "losers_bracket"), optional: true },
  ];

  const tasks = endpointPlan.map(async (endpoint) => {
    const payload = await apiGetWithRetry(endpoint.path, { timeoutMs: 12000, retries: 1 });
    return { key: endpoint.key, payload };
  });

  const settled = await Promise.allSettled(tasks);
  const byKey = {};
  const failures = [];

  settled.forEach((result, idx) => {
    const endpoint = endpointPlan[idx];
    if (result.status === "fulfilled") {
      byKey[result.value.key] = result.value.payload;
    } else if (!endpoint.optional) {
      failures.push(`${endpoint.label} (${result.reason?.message || "unknown error"})`);
    }
  });

  if (sleeperLeagueMissing(settled[0])) throw leagueNotFoundError(leagueId);

  if (failures.length > 0) {
    // Sleeper unreachable: a league opened before still shows, marked as saved.
    const saved = await readDeskSnapshot(`core:${leagueId}`);
    if (saved?.data?.league) return { ...saved.data, savedAt: saved.savedAt };
    throw new Error(`Failed to load: ${failures.join("; ")}`);
  }

  const core = {
    finalCore: byKey.league?.status === "complete" && endpointPlan.slice(1).every(({ key }) => Array.isArray(byKey[key])),
    missingResources: endpointPlan.filter(({ optional, key }) => optional && !Array.isArray(byKey[key])).map(({ key }) => key),
    league: byKey.league,
    users: byKey.users,
    rosters: byKey.rosters,
    tradedPicksLoaded: Array.isArray(byKey.tradedPicks),
    tradedPicks: Array.isArray(byKey.tradedPicks) ? byKey.tradedPicks : [],
    drafts: Array.isArray(byKey.drafts) ? byKey.drafts : [],
    winnersBracket: Array.isArray(byKey.winnersBracket) ? byKey.winnersBracket : [],
    losersBracket: Array.isArray(byKey.losersBracket) ? byKey.losersBracket : [],
  };
  void saveDeskSnapshot(`core:${leagueId}`, core);
  return core;
}

function rankDraftCandidateStatus(status) {
  switch (normalizeDraftStatus(status)) {
    case "drafting": return 0;
    case "paused": return 1;
    case "complete": return 2;
    default: return 3;
  }
}

function normalizeDraftStatus(status) {
  return String(status || "").trim().toLowerCase();
}

function buildCurrentDraftDetailCandidateIds(league, drafts = []) {
  const leagueSeason = String(league?.season || "").trim();
  const candidateIds = [];
  const seen = new Set();
  const push = (draftId) => {
    const normalized = String(draftId || "").trim();
    if (!normalized || seen.has(normalized)) return;
    seen.add(normalized);
    candidateIds.push(normalized);
  };

  drafts
    .filter((draft) => String(draft?.season || "").trim() === leagueSeason)
    .slice()
    .sort((left, right) => {
      const statusDiff = rankDraftCandidateStatus(left?.status) - rankDraftCandidateStatus(right?.status);
      if (statusDiff !== 0) return statusDiff;
      return Number(right?.last_picked || 0) - Number(left?.last_picked || 0);
    })
    .forEach((draft) => push(draft?.draft_id));

  push(league?.draft_id);
  return candidateIds;
}

function buildUsedDraftPickIndex(draftDetails, draftPicks = []) {
  const season = String(draftDetails?.season || "").trim();
  const slotMap = draftDetails?.slot_to_roster_id && typeof draftDetails.slot_to_roster_id === "object"
    ? draftDetails.slot_to_roster_id
    : {};
  const usedPickKeys = new Set();
  const usedSlotKeys = new Set();

  (Array.isArray(draftPicks) ? draftPicks : []).forEach((pick) => {
    const playerId = String(pick?.player_id || "").trim();
    const round = Number(pick?.round);
    const slot = Number(pick?.draft_slot);
    if (!playerId || !Number.isFinite(round)) return;

    if (Number.isFinite(slot)) {
      usedSlotKeys.add(`${round}:${slot}`);
      const originalOwnerKey = normalizeRosterIdKey(slotMap[String(slot)] ?? slotMap[slot]);
      if (season && originalOwnerKey) {
        usedPickKeys.add(buildOwnedPickKey(season, round, originalOwnerKey));
      }
    }
  });

  return { usedPickKeys, usedSlotKeys };
}

function buildCurrentDraftContext(league, rosters, draftDetails, draftPicks = []) {
  const leagueSeason = String(league?.season || "").trim();
  const draftSeason = String(draftDetails?.season || "").trim();
  if (!leagueSeason || !draftSeason || draftSeason !== leagueSeason) return null;

  const slotByRosterId = new Map();
  const slotMap = draftDetails?.slot_to_roster_id && typeof draftDetails.slot_to_roster_id === "object"
    ? draftDetails.slot_to_roster_id
    : {};

  Object.entries(slotMap).forEach(([slotToken, rosterId]) => {
    const slot = Number(slotToken);
    const rosterKey = normalizeRosterIdKey(rosterId);
    if (!Number.isFinite(slot) || !rosterKey) return;
    slotByRosterId.set(rosterKey, slot);
  });

  if (slotByRosterId.size === 0) {
    const rosterIdByOwnerId = new Map(
      rosters
        .map((roster) => [normalizeRosterIdKey(roster.owner_id), normalizeRosterIdKey(roster.roster_id)])
        .filter(([ownerId, rosterId]) => ownerId && rosterId)
    );
    const draftOrder = draftDetails?.draft_order && typeof draftDetails.draft_order === "object"
      ? draftDetails.draft_order
      : {};

    Object.entries(draftOrder).forEach(([ownerId, slotToken]) => {
      const slot = Number(slotToken);
      const rosterKey = rosterIdByOwnerId.get(normalizeRosterIdKey(ownerId));
      if (!Number.isFinite(slot) || !rosterKey) return;
      slotByRosterId.set(rosterKey, slot);
    });
  }

  const status = normalizeDraftStatus(draftDetails?.status);
  const { usedPickKeys, usedSlotKeys } = buildUsedDraftPickIndex(draftDetails, draftPicks);
  if (slotByRosterId.size === 0 && status !== "complete" && usedPickKeys.size === 0 && usedSlotKeys.size === 0) {
    return null;
  }

  const slotValues = [...slotByRosterId.values()];
  return {
    draftId: String(draftDetails?.draft_id || ""),
    season: draftSeason,
    status,
    rounds: Number(draftDetails?.settings?.rounds) || 0,
    totalSlots: Math.max(
      Number(draftDetails?.settings?.teams) || 0,
      Number(league?.total_rosters) || 0,
      rosters.length,
      ...slotValues
    ),
    slotByRosterId,
    usedPickKeys,
    usedSlotKeys,
  };
}

function ingestDraftSelections(season, draftDetails, draftPicks, rosters = []) {
  if (!(state.draftedPickByKey instanceof Map)) state.draftedPickByKey = new Map();
  const indexed = indexDraftSelections({
    season: String(season || draftDetails?.season || ""),
    slotToRosterId: slotToRosterIdFromDraft(draftDetails, rosters),
    ownerKeyByRosterId: ownerKeyByRosterIdFromRosters(rosters),
    picks: Array.isArray(draftPicks) ? draftPicks : [],
  });
  mergeDraftSelectionIndex(state.draftedPickByKey, indexed);
}

async function loadCurrentSeasonDraftContext(leagueId, league, rosters, drafts = []) {
  const candidateIds = buildCurrentDraftDetailCandidateIds(league, drafts);
  const ingested = [];
  let context = null;
  for (const draftId of candidateIds) {
    try {
      const [draftDetails, draftPicks] = await Promise.all([
        apiGetWithRetry(`/draft/${draftId}`, { timeoutMs: 12000, retries: 1 }),
        apiGetWithRetry(`/draft/${draftId}/picks`, { timeoutMs: 12000, retries: 1 }).catch(() => []),
      ]);
      const picks = Array.isArray(draftPicks) ? draftPicks : [];
      ingested.push({
        season: draftDetails?.season || league?.season,
        draftDetails,
        picks,
        rosters,
      });
      if (!context) context = buildCurrentDraftContext(league, rosters, draftDetails, picks);
      if (context) break;
    } catch (err) {
      console.warn(`Could not load draft details for ${draftId}`, err);
    }
  }

  return { context, ingested };
}

function buildLeagueHistoryEntry(leagueId, coreData, isCurrent = false) {
  return {
    leagueId: String(leagueId || coreData?.league?.league_id || ""),
    season: String(coreData?.league?.season || ""),
    isCurrent,
    league: coreData?.league || null,
    savedAt: coreData?.savedAt,
    missingResources: coreData?.missingResources || [],
    users: Array.isArray(coreData?.users) ? coreData.users : [],
    rosters: Array.isArray(coreData?.rosters) ? coreData.rosters : [],
    tradedPicks: Array.isArray(coreData?.tradedPicks) ? coreData.tradedPicks : [],
    drafts: Array.isArray(coreData?.drafts) ? coreData.drafts : [],
    winnersBracket: Array.isArray(coreData?.winnersBracket) ? coreData.winnersBracket : [],
    losersBracket: Array.isArray(coreData?.losersBracket) ? coreData.losersBracket : [],
  };
}

async function loadLeagueHistoryContext(currentLeagueId, currentCoreData, token) {
  const entries = [buildLeagueHistoryEntry(currentLeagueId, currentCoreData, true)];
  // Only last season is needed for current-week priors and roster comparisons.
  // The archive owns discovery of the rest of the chain, including truncation.
  const id = previousLeagueId(currentCoreData.league.previous_league_id);
  if (!id || id === String(currentLeagueId)) return entries;
  try {
    const saved = await readDeskSnapshot(`core:${id}`);
    if (!leagueLoader.isCurrent(token)) return entries;
    const core = saved?.data?.finalCore ? saved.data : await loadLeagueCoreData(id);
    entries.push(buildLeagueHistoryEntry(id, core));
  } catch (err) {
    console.warn("Previous season unavailable from Sleeper", err);
  }
  return entries;
}

function prefetchLeagueHistory(token) {
  if (!leagueLoader.isCurrent(token) || state.leagueSavedAt || state.seasonSavedAt || navigator.connection?.saveData) return;
  const start = () => {
    if (!leagueLoader.isCurrent(token) || document.hidden || state.activePage !== "league") return;
    if (["trades", "history"].includes(getRoom("league"))) return;
    if (archiveRequest) {
      if (archiveRequest.scope === "recent") archiveRequest.promise.then(() => prefetchLeagueHistory(token), () => {});
      return;
    }
    ensureLeagueArchive("all");
  };
  if (window.requestIdleCallback) window.requestIdleCallback(start);
  else setTimeout(start, 500);
}

function invalidatePlayerLoads() {
  playerLoadEpoch += 1;
  playerLoadAbort?.abort();
  playerLoadAbort = null;
  playersInflight = null;
  playersInflightEpoch = -1;
}

function playersLoadStale(epoch, token, leagueId) {
  return epoch !== playerLoadEpoch
    || !leagueLoader.isCurrent(token)
    || String(state.leagueId) !== String(leagueId);
}

function cancelledPlayerLoad() {
  const error = new Error("Players load cancelled");
  error.name = "AbortError";
  return error;
}

function playersCacheAdapters() {
  if (!playersIdb) playersIdb = createPlayersIdb();
  return {
    localStorage: safeStorage("localStorage"),
    idb: playersIdb,
    key: PLAYERS_CACHE_KEY,
  };
}

function createPlayersIdb() {
  const dbName = "dynasty-ticker";
  const storeName = "kv";
  let opening = null;
  function open() {
    if (opening) return opening;
    opening = new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined" || typeof indexedDB.open !== "function") {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      const request = indexedDB.open(dbName, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(storeName)) db.createObjectStore(storeName);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("IndexedDB open failed"));
    });
    return opening;
  }
  return {
    async get(key) {
      const db = await open();
      return new Promise((resolve, reject) => {
        const request = db.transaction(storeName, "readonly").objectStore(storeName).get(key);
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error || new Error("IndexedDB read failed"));
      });
    },
    async set(key, value) {
      const db = await open();
      return new Promise((resolve, reject) => {
        const request = db.transaction(storeName, "readwrite").objectStore(storeName).put(value, key);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error || new Error("IndexedDB write failed"));
      });
    },
  };
}

async function loadPlayersWithCache() {
  if (playersInflight && playersInflightEpoch === playerLoadEpoch) return playersInflight;
  const epoch = playerLoadEpoch;
  playerLoadAbort?.abort();
  const controller = new AbortController();
  playerLoadAbort = controller;
  const job = fetchPlayersForCache(epoch, controller.signal);
  playersInflight = job;
  playersInflightEpoch = epoch;
  try {
    return await job;
  } finally {
    if (playersInflight === job) playersInflight = null;
    if (playerLoadAbort === controller) playerLoadAbort = null;
  }
}

function seedPlayerDirectory() {
  const names = {
    ...(state.valueBundles?.names || {}),
    ...(state.valueNameMap || {}),
  };
  const fromValues = playersFromValueSnapshot(state.valueBundles?.players, names);
  const fromSlim = slimDirectory || {};
  return mergePlayerRecords(mergePlayerRecords(fromValues, fromSlim), state.players);
}

function commitPlayerDirectory(players, { failed = false, epoch = playerLoadEpoch, leagueId = state.leagueId, hydrate = false } = {}) {
  if (epoch !== playerLoadEpoch) return;
  if (leagueId && state.leagueId && String(leagueId) !== String(state.leagueId)) return;
  state.players = mergePlayerRecords(state.players, players);
  if (Object.keys(state.players).length > 0) {
    state.playerMetadataLoaded = true;
    state.playerMetadataFailed = false;
  } else if (failed) {
    state.playerMetadataLoaded = false;
    state.playerMetadataFailed = true;
  }
  if (!state.league || !state.rosters?.length) return;
  refreshPlayerPositionRanks();
  state.normalizedRosters = normalizeRosters(state.league, state.rosters, state.users, state.players, {
    league: state.previousLeague,
    users: state.previousUsers,
    rosters: state.previousRosters,
  }, state.tradedPicks, state.currentDraftContext);
  invalidateSeasonCaches();
  if (hydrate) hydrateManagerSelector();
  requestActivePageRender();
}

function loadSlimPlayersFile() {
  if (slimDirectory && Object.keys(slimDirectory).length) return Promise.resolve(slimDirectory);
  if (!slimDirectoryPromise) {
    slimDirectoryPromise = fetch(NFL_PLAYERS_SLIM_PATH, { cache: "default", signal: AbortSignal.timeout?.(10000) })
      .then((response) => (response?.ok ? response.json() : null))
      .then((payload) => {
        const players = playersFromSlimFile(payload);
        if (!Object.keys(players).length) {
          // An empty or blocked file must not stick, so Retry can fetch it again.
          slimDirectoryPromise = null;
          return players;
        }
        slimDirectory = players;
        slimGeneratedAt = Date.parse(payload?.generatedAt);
        slimDirectoryDate = Number.isFinite(slimGeneratedAt)
          ? new Date(slimGeneratedAt).toLocaleDateString(undefined, { dateStyle: "medium" }) : "";
        if (state.leagueId) commitPlayerDirectory(players, { hydrate: false });
        return players;
      })
      .catch((err) => {
        console.warn("Could not load slim player file", err);
        slimDirectoryPromise = null;
        return null;
      });
  }
  return slimDirectoryPromise;
}

function coversLeagueRosters(players) {
  return state.rosters.every(roster => ["players", "reserve", "taxi", "starters"].every(key =>
    (roster[key] || []).every(id => !id || id === "0" || Object.hasOwn(players, id))));
}

async function fetchPlayersForCache(epoch, signal) {
  // The browser revalidates the small published file. The six-hour local cache
  // only holds Sleeper's much larger fallback, never a partial roster.
  const slim = await loadSlimPlayersFile();
  if (epoch !== playerLoadEpoch || signal.aborted) throw cancelledPlayerLoad();
  const now = Date.now();
  if (slim && now - slimGeneratedAt <= SLIM_MAX_AGE_MS && coversLeagueRosters(slim)) return slim;

  const fromCache = await loadPlayersCacheEntry(playersCacheAdapters()).catch(() => null);
  if (epoch !== playerLoadEpoch || signal.aborted) throw cancelledPlayerLoad();
  if (playersCacheIsFresh(fromCache, now, { ttlMs: PLAYERS_CACHE_TTL_MS }) && coversLeagueRosters(fromCache.players)) {
    return slimPlayersMap(fromCache.players);
  }

  const raw = await apiGetWithRetry(`/players/nfl`, {
    timeoutMs: 30000,
    retries: 1,
    cache: "default",
    signal,
  });
  if (epoch !== playerLoadEpoch || signal.aborted) throw cancelledPlayerLoad();
  const downloaded = slimPlayersMap(raw);
  try {
    await savePlayersCacheEntry({ players: downloaded, savedAt: now, stateKey: null }, playersCacheAdapters());
  } catch (err) {
    console.warn("Could not save players cache", err);
  }
  return downloaded;
}


function resetHistoryCompareState() {
  state.historyMatchups = [];
  state.historyMatchupsLoaded = false;
  state.historyMatchupsFailed = false;
  state.historyMatchupLeaguesLoaded = 0;
  state.historyMatchupLoadError = "";
  state.historyCompare = {
    mode: "seasons",
    leftSeason: "",
    rightSeason: "",
    leftManagerKey: "",
    rightManagerKey: "",
  };
}

function waitForNextPaint() {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame !== "function") {
      setTimeout(resolve, 0);
      return;
    }
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve);
    });
  });
}

function applyMeSelectValue(rosterId) {
  if (!el.meSelect || rosterId == null || rosterId === "") return;
  const token = String(rosterId);
  el.meSelect.value = token;
  const index = [...el.meSelect.options].findIndex((option) => option.value === token);
  if (index >= 0) {
    el.meSelect.selectedIndex = index;
    el.meSelect.options[index].selected = true;
  }
}

function hydrateManagerSelector({ syncUrl = true } = {}) {
  if (!el.meSelect) return;
  const epoch = ++managerSelectorHydrateEpoch;
  managerSelectorHydrating = true;
  const chosen = resolveDefaultMeRoster({
    rosters: state.normalizedRosters,
    pendingMeRosterId: state.pendingMeRosterId,
    selectedRosterId: el.meSelect.value || state.meRosterId,
    sleeperUser: state.sleeperUser,
    rawRosters: state.rosters,
    userPickedMe: state.mePickedByUser,
  });
  const restoredMine = chosen && state.pendingMeRosterId != null && String(chosen.rosterId) === String(state.pendingMeRosterId);
  state.pendingMeRosterId = null;
  renderInto(el.meSelect, createElement(ManagerOptions, { rosters: state.normalizedRosters, selected: chosen?.rosterId }));
  el.meSelect.value = chosen ? String(chosen.rosterId) : "";
  if (chosen) {
    state.meRosterId = chosen.rosterId;
    if (restoredMine) state.mePickedByUser = true;
    applyMeSelectValue(chosen.rosterId);
  } else {
    state.meRosterId = null;
  }
  pruneSelectedOutgoingAssets();
  pruneExcludedOutgoingAssets();
  renderSessionSnapshot();
  requestActivePageRender();
  if (syncUrl) updateUrlState({ mode: "replace" });
  requestAnimationFrame(() => {
    if (epoch !== managerSelectorHydrateEpoch) return;
    if (chosen) applyMeSelectValue(chosen.rosterId);
    managerSelectorHydrating = false;
  });
}

function currentMeRosterId() {
  const fromState = Number(state.meRosterId);
  if (Number.isFinite(fromState) && fromState > 0) return fromState;
  const fromSelect = Number(el.meSelect?.value);
  if (Number.isFinite(fromSelect) && fromSelect > 0) return fromSelect;
  return null;
}

function getMyRoster() {
  const meRosterId = currentMeRosterId();
  if (!meRosterId) return null;
  state.meRosterId = meRosterId;
  return state.normalizedRosters.find((roster) => Number(roster.rosterId) === meRosterId) || null;
}

function getLensRoster() {
  if (state.lensRosterId != null) {
    const lens = state.normalizedRosters.find((roster) => Number(roster.rosterId) === Number(state.lensRosterId));
    if (lens) return lens;
  }
  return getMyRoster();
}

// The lens is the roster the app is viewing on Teams and the trade log.
// Null means "follow my team", so switching identity also resets the lens.
function setLensRoster(rosterId) {
  const next = Number(rosterId);
  state.lensRosterId = Number.isFinite(next) && next > 0 && next !== Number(connectedRosterId()) ? next : null;
  if (state.weeklyValue) state.weeklyValue.selectedPlayerId = "";
}

function isViewingOtherRoster(roster) {
  const mine = connectedRosterId();
  return Boolean(roster && mine) && String(roster.rosterId) !== mine;
}

function findNormalizedRoster(rosterId) {
  return state.normalizedRosters.find((roster) => String(roster.rosterId) === String(rosterId)) || null;
}

function assetMetadataGap(asset) {
  if (!asset || asset.assetType !== "player") return { name: false, position: false, team: false };
  const playerId = playerIdFromAssetId(asset.assetId);
  const named = playerDisplayName(playerId, asset.raw, state.valueNameMap) || String(asset.name || "").trim();
  const bare = !named || /^Player\s+\d+$/i.test(named);
  return {
    name: bare,
    position: !playerPositionForAsset(asset),
    team: !String(asset.raw?.team || "").trim(),
  };
}

function rosterGradeReady(roster) {
  const players = (roster?.assets || []).filter((asset) => asset.assetType === "player");
  if (!players.length) return false;
  return players.every((asset) => {
    const gap = assetMetadataGap(asset);
    return !gap.name && !gap.position;
  });
}

// A roster with no players (most often before the league's draft) has nothing
// to score. Say so instead of "Scoring your roster…" forever.
function rosterHasNoPlayers(roster) {
  return Boolean(roster) && !(roster.assets || []).some((asset) => asset.assetType === "player");
}

function emptyRosterLine() {
  return state.league?.status === "pre_draft"
    ? "This league hasn't drafted yet."
    : "No players on this roster.";
}

function pricesReady() {
  return Boolean(state.values && Object.keys(state.values).length > 0);
}

function retryPlayerMetadata(event) {
  event?.preventDefault?.();
  if (!state.leagueId || !state.playerMetadataFailed) return;
  const leagueId = state.leagueId;
  const epoch = playerLoadEpoch;
  state.playerMetadataFailed = false;
  requestActivePageRender();
  loadPlayersWithCache()
    .then((players) => {
      if (epoch !== playerLoadEpoch || String(state.leagueId) !== String(leagueId)) return;
      if (players && Object.keys(players).length) {
        commitPlayerDirectory(players, { epoch, leagueId, hydrate: true });
      }
      if (epoch !== playerLoadEpoch || String(state.leagueId) !== String(leagueId)) return;
      const gaps = state.normalizedRosters.some((roster) => (roster.assets || []).some((asset) => {
        const gap = assetMetadataGap(asset);
        return gap.name || gap.position;
      }));
      if (!gaps) return;
      state.playerMetadataLoaded = false;
      state.playerMetadataFailed = true;
      requestActivePageRender();
    })
    .catch((err) => {
      if (epoch !== playerLoadEpoch || String(state.leagueId) !== String(leagueId) || err?.name === "AbortError") return;
      const gaps = state.normalizedRosters.some((roster) => (roster.assets || []).some((asset) => {
        const gap = assetMetadataGap(asset);
        return gap.name || gap.position;
      }));
      if (!gaps && Object.keys(state.players).length > 0) return;
      state.playerMetadataLoaded = false;
      state.playerMetadataFailed = true;
      requestActivePageRender();
    });
}

function renderRosterDirectory(roster) {
  const values = state.values;
  const players = roster.assets
    .filter((asset) => asset.assetType === "player")
    .slice()
    .sort((a, b) => getAssetValue(b, values) - getAssetValue(a, values) || String(a.name).localeCompare(String(b.name)));
  const picks = roster.assets.filter((asset) => asset.assetType === "pick");
  const showPicks = leagueUsesFuturePicks(state.league) || picks.length > 0;
  if (el.rosterSheetHeading) el.rosterSheetHeading.textContent = roster.manager.displayName;
  const namingGap = players.some((asset) => {
    const gap = assetMetadataGap(asset);
    return gap.name || gap.position;
  });
  const loadingPlayers = namingGap && !state.playerMetadataFailed;
  const failedPlayers = state.playerMetadataFailed && players.some((asset) => assetMetadataGap(asset).name);
  renderInto(el.rosterSheet, createElement(RosterDirectory, {
    loading: loadingPlayers, failed: failedPlayers, picks: showPicks ? picks.map(asset => pickRow(asset, values)) : null,
    players: players.map(asset => ({
      id: facePlayerId(asset), gap: assetMetadataGap(asset), name: asset.name || "…",
      position: formatPlayerPositionLabel(asset), team: asset.raw?.team || "", value: renderAssetValuePlain(asset, values),
    })),
  }));
}

function weeklyLeagueActive() {
  const league = state.league;
  if (!league || ["pre_draft", "drafting", "complete"].includes(league.status) || Number(league.settings?.best_ball) === 1) return false;
  if (!state.nflState) return true;
  return String(league.season) === String(state.nflState.season) && state.nflState.season_type === "regular";
}

// My Team shows a team the user chose (or is), never the select's default.
function myTeamPageRoster() {
  return state.lensRosterId != null || connectedRosterId() ? getLensRoster() : null;
}

function renderPowerDashboard() {
  const host = el.powerDashboard;
  if (!host) return;
  const roster = myTeamPageRoster();
  const heading = document.getElementById("power-heading");
  if (heading) heading.textContent = roster ? "Position ranks" : "Select your team";
  let props;
  if (!roster || !state.normalizedRosters.length) {
    props = { teams: leagueTeamChoices(), status: "No rosters available." };
  } else if (rosterHasNoPlayers(roster)) {
    props = { status: emptyRosterLine() };
  } else if (!rosterGradeReady(roster) || !pricesReady()) {
    props = state.playerMetadataFailed ? { status: "Player details unavailable. Reload for position ranks." }
      : { status: "Ranking your roster…", loading: true };
  } else {
    const { profiles, context } = getLeaguePowerBoard();
    const profile = profiles.find(entry => String(entry.rosterId) === String(roster.rosterId))
      || buildTeamPowerProfile({ roster, values: state.values, league: state.league, context });
    props = { positions: profile.positionSummaries };
  }
  renderInto(host, createElement(PowerDashboard, props));
}


// ---------------------------------------------------------------------------
// Season engine glue: model, priors, simulation, and shared helpers
// ---------------------------------------------------------------------------

function getSeasonModel() {
  if (!state.league) return null;
  const key = [
    state.leagueId,
    weekRowsFingerprint(state.seasonWeekRows),
    state.seasonLoaded,
    state.rosters.length,
    state.users.length,
    state.nflState?.week ?? "na",
  ].join("|");
  if (state.seasonModelCache.key === key && state.seasonModelCache.model) return state.seasonModelCache.model;
  const model = buildSeasonModel({
    league: state.league,
    rosters: state.rosters,
    users: state.users,
    weekRows: state.seasonWeekRows,
    nflState: state.nflState,
  });
  state.seasonModelCache = { key, model };
  return model;
}

function getSimulation(model) {
  if (!model || model.scheduleIncomplete || model.seasonComplete) return null;
  if (!state.seasonLoaded && model.remainingGames.length === 0 && !model.seasonComplete) return null;
  const key = simSignature(model);
  if (state.simCache.key === key) return state.simCache.result;
  let result = null;
  try {
    const options = { priors: buildSimPriors(model), iterations: SIM_ITERATIONS, seed: 20260911 };
    if (model.regularSeasonComplete) {
      const bracket = state.leagueHistory.find((entry) => entry.isCurrent)?.winnersBracket || [];
      if (!Number(state.league?.settings?.playoff_round_type)) result = simulatePublishedPlayoffs(model, bracket, options);
    } else result = simulateSeason(model, options);
  } catch (err) {
    console.warn("Playoff simulation failed", err);
  }
  state.simCache = { key, result };
  lastSimSignature = key;
  return result;
}

function buildSimPriors(model) {
  const priors = new Map();
  const previousRows = (state.previousRosters || [])
    .map((roster) => {
      const settings = roster?.settings || {};
      const games = Number(settings.wins || 0) + Number(settings.losses || 0) + Number(settings.ties || 0);
      return {
        ownerId: roster?.owner_id != null ? String(roster.owner_id) : "",
        rosterId: String(roster?.roster_id),
        games,
        pf: sleeperPoints(settings.fpts, settings.fpts_decimal) ?? 0,
      };
    })
    .filter((row) => row.games > 0 && row.pf > 0);
  const previousLeaguePpg = previousRows.length
    ? previousRows.reduce((sum, row) => sum + row.pf, 0) / previousRows.reduce((sum, row) => sum + row.games, 0)
    : 0;
  const baseline = model.finalRegularWeeks >= 3 && model.leagueAverage > 0
    ? model.leagueAverage
    : previousLeaguePpg || model.leagueAverage || 125;

  const strength = state.normalizedRosters.length
    ? getCachedLeagueStrengthBaseline({ league: state.league, rosters: state.normalizedRosters, values: state.values })
    : null;
  const metricsByKey = new Map();
  strength?.metricsByRosterId.forEach((metrics, rosterId) => metricsByKey.set(String(rosterId), metrics));
  const starterValues = [...metricsByKey.values()].map((metrics) => metrics.starterValue);

  model.standings.forEach((team) => {
    const metrics = metricsByKey.get(String(team.rosterId));
    const percentile = metrics && starterValues.length > 1 ? percentileFromValues(starterValues, metrics.starterValue) : 0.5;
    const previous = previousRows.find((row) => row.ownerId && row.ownerId === team.ownerId)
      || previousRows.find((row) => row.rosterId === String(team.rosterId));
    const previousPpg = previous ? previous.pf / previous.games : null;
    priors.set(team.rosterId, blendSimPrior({ baseline, previousPpg, valuePercentile: percentile }));
  });
  return priors;
}




function managerForRosterId(rosterId) {
  const roster = findNormalizedRoster(rosterId);
  if (roster) return roster.manager;
  const team = getSeasonModel()?.teams.get(String(rosterId));
  if (team) return { displayName: team.name, avatar: team.avatar, teamName: team.teamName };
  const identity = resolveRosterIdentity(getFranchiseIndex(), { leagueId: state.leagueId, rosterId });
  return { displayName: identity.managerName, avatar: null };
}

function leagueRoomEmptyState(host, copy) {
  if (!host) return false;
  if (!state.leagueId) {
    paintLeagueEmpty(host, connectCopy(copy), true);
    return false;
  }
  if (!state.league || state.normalizedRosters.length === 0) {
    paintLeagueEmpty(host, copy, false);
    return false;
  }
  return true;
}

function connectCopy(copy) {
  const text = String(copy || "").trim();
  if (!text) return "Connect my league to open this.";
  return text
    .replace(/^Load a league to /i, "Connect my league to ")
    .replace(/^Connect a league to /i, "Connect my league to ")
    .replace(/^Connect Sleeper to /i, "Connect my league to ");
}

function clearHost(host) {
  if (host) unmountFrom(host);
}

function renderLeagueGuest() {
  if (el.powerDashboard) paintGuestTeam(el.powerDashboard);
  clearHost(el.standingsDashboard);
  clearHost(el.rosterSheet);
  document.querySelector("#roster-sheet-section")?.classList.add("hidden");
  if (el.rosterSheetHeading) el.rosterSheetHeading.textContent = "Roster";
}

function standingsProps(model, sim, showMyTeam) {
  const entry = state.leagueHistory.find(item => item.isCurrent);
  return {
    model, sim, showMyTeam, myRosterId: connectedRosterId(), teams: leagueTeamChoices(), managerForRosterId,
    leagueId: state.leagueId, leagueStatus: state.league?.status, seasonType: state.nflState?.season_type,
    multiWeek: Boolean(Number(state.league?.settings?.playoff_round_type)), standingsView: state.standingsView,
    seasonLoadError: state.seasonLoadError, bracket: entry?.winnersBracket || [],
    snapshot: entry && (model.seasonComplete || model.regularSeasonComplete) ? buildSeasonSnapshot(entry) : null,
  };
}

function renderStandingsRoom() {
  if (!leagueRoomEmptyState(el.standingsDashboard, "Load a league to open the standings.")) return;
  const model = getSeasonModel();
  if (model) renderInto(el.standingsDashboard, createElement(Standings, standingsProps(model, getSimulation(model), false)));
}

function renderTeamsPage() {
  syncLeagueFormatCopy();
  const generation = ++teamsPaintGeneration;
  if (myTeamPageRoster() && !peekLeaguePowerBoard()) {
    // Cold board solves every roster. Let the Teams tab paint before that work.
    void trackRouteSettle(finishTeamsPagePaint(generation));
    return;
  }
  renderPowerDashboard();
  renderRosterSheet();
  renderTeamExtras();
}

// Ticket 037: who this team is, and its player superlatives.
// Draft and waiver history for the superlatives. Loads the archive's recent
// seasons (cached after the first visit); the cards wait until it lands.
function teamAcquisitions(rosterId) {
  const archive = leagueArchive.snapshot;
  if (archiveCovers(archive, "recent", state.leagueId)) return rosterAcquisitions(archive, rosterId);
  ensureLeagueArchive("recent");
  return null;
}

function renderTeamExtras() {
  const header = document.querySelector("#team-header");
  const section = document.querySelector("#team-superlatives-section");
  const host = document.querySelector("#team-superlatives");
  // Same rule as the roster card: a team the user chose (or is), never the
  // team select's default. Unpicked, the page asks instead of showing Team 1.
  const roster = myTeamPageRoster();
  const move = document.getElementById("team-move");
  const mine = roster && String(roster.rosterId) === String(connectedRosterId());
  if (move) renderInto(move, mine ? leagueOfferPanel(true) : null);
  if (!roster) {
    if (header) renderInto(header, state.leagueId ? createElement(LeagueBack, { leagueId: state.leagueId }) : null);
    section?.classList.add("hidden");
    return;
  }
  const model = getSeasonModel();
  const standing = model?.teams?.get?.(String(roster.rosterId));
  const manager = roster.manager || {};
  if (header) {
    const record = standing?.recordLabel && (standing.wins + standing.losses + standing.ties) > 0
      ? `${standing.recordLabel} · ${ordinal(standing.rank)} of ${model.standings.length}`
      : "";
    const teams = state.normalizedRosters.map(r => ({ id: r.rosterId, name: r.manager.displayName }))
      .sort((a,b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }));
    renderInto(header, createElement(TeamHeader, {
      leagueId: state.leagueId, manager, record, teams, rosterId: String(roster.rosterId),
      mine: connectedRosterId(), viewingOther: isViewingOtherRoster(roster),
    }));
  }
  if (!host || !section) return;
  const playerIds = (roster.assets || []).filter((asset) => asset.assetType === "player").map((asset) => playerIdFromAssetId(asset.assetId)).filter(Boolean);
  const bundlePlayers = state.valueBundles?.players || {};
  const ages = {};
  playerIds.concat(latestStartersFor(state.seasonWeekRows, roster.rosterId, model?.finalThroughWeek)).forEach((id) => {
    const age = Number(bundlePlayers[`player:${id}`]?.age ?? state.players?.[id]?.age);
    if (age > 0) ages[id] = age;
  });
  const names = withPlayerDirectoryNames(state.valueBundles?.names || state.valueNameMap || {}, state.players);
  const cards = buildTeamSuperlatives({
    rosterId: roster.rosterId,
    rosterPlayerIds: playerIds,
    weekRows: state.seasonWeekRows,
    throughWeek: model?.finalThroughWeek,
    values: state.valueBundles?.sf?.values || state.values || {},
    names,
    ages,
    history: state.valueHistory,
    latestStarters: latestStartersFor(state.seasonWeekRows, roster.rosterId, model?.finalThroughWeek),
    acquisitions: teamAcquisitions(roster.rosterId),
    ownerLabel: String(roster.rosterId) === String(connectedRosterId() ?? "") ? "" : (manager.teamName || manager.displayName || "this team"),
  });
  section.classList.toggle("hidden", cards.length === 0);
  renderInto(host, createElement(TeamHighlights, { cards, key: roster.rosterId }));
}

function teamsRosterVisible() {
  return state.activePage === "league" && getRoom("league") === "team";
}

async function finishTeamsPagePaint(generation) {
  await waitForNextPaint();
  if (generation !== teamsPaintGeneration || !teamsRosterVisible()) return;
  try {
    getLeaguePowerBoard();
    if (generation !== teamsPaintGeneration || !teamsRosterVisible()) return;
    renderPowerDashboard();
    renderRosterSheet();
    renderTeamExtras();
  } catch (err) {
    console.warn("Teams page failed to rank rosters", err);
  }
}

function syncLeagueFormatCopy() {
  const teamsHint = document.querySelector("#teams-tab-hint");
  if (teamsHint) teamsHint.textContent = "Roster, standings, playoff odds";
  const powerCopy = document.querySelector("#power-section-copy");
  if (powerCopy) {
    powerCopy.textContent = "Roster value, picks, and position ranks for the selected roster.";
  }
}

// Fantasy points per player this season from Sleeper matchups (players_points),
// final weeks only, wherever he was rostered. Null until matchups load.
let seasonPointsCache = { key: "", value: null };
function seasonPlayerPoints() {
  const model = getSeasonModel();
  const through = Number(model?.finalThroughWeek) || 0;
  if (!state.seasonLoaded || through < 1 || state.seasonLoadError) return null;
  const key = `${state.leagueId}|${weekRowsFingerprint(state.seasonWeekRows)}|${through}`;
  if (seasonPointsCache.key === key) return seasonPointsCache.value;
  const points = new Map();
  for (const [week, rows] of state.seasonWeekRows) {
    if (Number(week) > through) continue;
    for (const row of rows || []) {
      for (const [playerId, value] of Object.entries(row?.players_points || {})) {
        if (Number.isFinite(Number(value))) points.set(String(playerId), (points.get(String(playerId)) || 0) + Number(value));
      }
    }
  }
  seasonPointsCache = { key, value: { points, through } };
  return seasonPointsCache.value;
}

function renderRosterSheet() {
  const section = document.querySelector("#roster-sheet-section");
  const roster = myTeamPageRoster();
  if (!state.leagueId || !roster) {
    section?.classList.add("hidden");
    if (el.rosterSheet) renderInto(el.rosterSheet, null);
    return;
  }
  section?.classList.remove("hidden");
  if (!el.rosterSheet) return;
  if (!rosterGradeReady(roster) || !pricesReady()) {
    renderRosterDirectory(roster);
    return;
  }
  const values = state.values;
  const strength = evaluateRosterStrength(roster, values, state.league);
  const picks = roster.assets
    .filter((asset) => asset.assetType === "pick")
    .sort((a, b) => {
      const seasonDiff = Number(a.raw?.season) - Number(b.raw?.season);
      if (seasonDiff) return seasonDiff;
      const roundDiff = Number(a.raw?.round) - Number(b.raw?.round);
      if (roundDiff) return roundDiff;
      return compareOwnedPickValue(
        { asset: a, value: getAssetValue(a, values) },
        { asset: b, value: getAssetValue(b, values) },
      );
    });
  const showPicks = leagueUsesFuturePicks(state.league) || picks.length > 0;
  if (el.rosterSheetHeading) el.rosterSheetHeading.textContent = "Lineup";
  const summary = summarizeRosterAssets(roster, values);
  // Whole roster by position (ticket 037). The slot is where Sleeper has him
  // now (Start, Bench, IR, Taxi), not a lineup we chose by value.
  const sleeperRoster = (state.rosters || []).find((row) => String(row?.roster_id) === String(roster.rosterId)) || {};
  const idSet = (list) => new Set((Array.isArray(list) ? list : []).map(String));
  const started = idSet(sleeperRoster.starters);
  const reserve = idSet(sleeperRoster.reserve);
  const taxi = idSet(sleeperRoster.taxi);
  const sleeperSlot = (asset) => {
    const id = playerIdFromAssetId(asset.assetId);
    if (started.has(id)) return "Start";
    if (reserve.has(id)) return "IR";
    if (taxi.has(id)) return "Taxi";
    return "Bench";
  };
  const POSITION_ORDER = ["QB", "RB", "WR", "TE"];
  const positionGroups = new Map();
  roster.assets
    .filter((asset) => asset.assetType === "player")
    .sort((a, b) => getAssetValue(b, values) - getAssetValue(a, values))
    .forEach((asset) => {
      const pos = state.valueBundles?.players?.[asset.assetId]?.position || playerPositionForAsset(asset);
      const key = POSITION_ORDER.includes(pos) ? pos : "Other";
      if (!positionGroups.has(key)) positionGroups.set(key, []);
      positionGroups.get(key).push(asset);
    });
  const groupOrder = [...POSITION_ORDER, "Other"].filter((key) => positionGroups.has(key));
  const seasonPoints = seasonPlayerPoints();
  function playerRow(asset) {
    const id = playerIdFromAssetId(asset.assetId);
    const age = Number(state.valueBundles?.players?.[asset.assetId]?.age) || playerAgeForAsset(asset);
    const value = getAssetValue(asset, values);
    const priced = !isEstimatedAsset(asset, values);
    return {
      id, assetId: asset.assetId, slot: sleeperSlot(asset), name: asset.name, nickname: roster.nicknames?.[id],
      flagged: isInjuryFlaggedAsset(asset), injury: plainRosterStatus(asset.raw?.injury_status),
      meta: [formatPlayerPositionLabel(asset), asset.raw?.team, Number.isFinite(age) && age > 0 ? `${age.toFixed(1)}y` : ""].filter(Boolean).join(" · "),
      value, tier: priced && tierForValue(value, values), trend: priced && playerValueTrend(state.valueHistory, asset.assetId, "sf"),
      points: seasonPoints && formatPoints(seasonPoints.points.get(id) || 0),
    };
  }
  const league = teamStripRanks(roster, values);
  const rank = place => league && place ? `${ordinal(place)} of ${league.teams}` : "";
  const age = value => Number.isFinite(value) ? `${value.toFixed(1)}y` : "N/A";
  const stats = [
    { label: "Total value", value: formatNumber(strength.totalValue), note: rank(league?.totalRank) },
    { label: "Starters", value: formatNumber(strength.starterValue), note: rank(league?.starterRank) },
    { label: "Bench", value: formatNumber(strength.benchValue), note: rank(league?.benchRank) },
  ];
  if (showPicks) stats.push({ label: "Draft picks", value: formatNumber(summary.pickValue), note: rank(league?.pickRank) });
  stats.push({ label: "Starter age", value: age(league?.starterAge), note: league && Number.isFinite(league.leagueStarterAge) ? `League avg ${age(league.leagueStarterAge)}` : "" });
  renderInto(el.rosterSheet, createElement(RosterSheet, {
    stats, freshness: valuesFreshness(), caveat: marketCaveat(state.league),
    groups: groupOrder.map(position => ({ position, players: positionGroups.get(position).map(playerRow) })),
    picks: showPicks ? picks.map(asset => pickRow(asset, values)) : null,
  }));
}

// ---------------------------------------------------------------------------
// Awards
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Trade calculator: one draft, with or without a league
// ---------------------------------------------------------------------------

// The draft that Clear, Review trade, or a new partner replaced. It lives in
// session storage beside the draft, so a reload still offers Restore draft.
function readReplacedDraft() {
  try {
    const raw = globalThis.sessionStorage?.getItem(REPLACED_DRAFT_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    const draft = restoreDraft(saved?.draft || "");
    return draft && !isDraftEmpty(draft) ? { draft, note: String(saved?.note || "") } : null;
  } catch {
    return null;
  }
}

// A linked draft can be replaced before values arrive. Save the names we
// know now, then resolve again at render time for older or incomplete saves.
function namedDraft(draft) {
  if (!draft) return null;
  const names = draftBasis().nameMap;
  const side = items => items.map(item => ({ ...item, name: draftItemDisplayName(item, names) }));
  return { ...draft, left: side(draft.left), right: side(draft.right) };
}

function setDraftReplaced(next) {
  draftReplaced = next ? { ...next, draft: namedDraft(next.draft) } : null;
  try {
    if (draftReplaced) {
      globalThis.sessionStorage?.setItem(REPLACED_DRAFT_KEY, JSON.stringify({ draft: serializeDraft(draftReplaced.draft), note: draftReplaced.note || "" }));
    } else {
      globalThis.sessionStorage?.removeItem(REPLACED_DRAFT_KEY);
    }
  } catch {
    // Blocked storage: Restore draft still works until the tab reloads.
  }
}

// Which column each recently removed asset was in, so "add Nabers back"
// puts him back where he was instead of the default column.
const removedSides = new Map();
function rememberRemovedSides(before, after) {
  const still = new Set([...(after?.left || []), ...(after?.right || [])].map((item) => item.assetId));
  for (const side of ["left", "right"]) {
    for (const item of before?.[side] || []) {
      if (item?.assetId && !still.has(item.assetId)) {
        removedSides.delete(item.assetId);
        removedSides.set(item.assetId, side);
      }
    }
  }
  while (removedSides.size > 24) removedSides.delete(removedSides.keys().next().value);
}

// Talk confirmations and unanswered choices describe a specific trade. An
// outside edit invalidates them and ends that sequence of undoable talk edits.
function storeDraft(next, fromTalk = false) {
  draftAddition = null;
  if (!fromTalk && (tradeTalkLog.length || tradeTalkUndo.length) && talkDraftKey(state.valueCalc) !== talkDraftKey(next)) {
    tradeTalkLog = [];
    tradeTalkUndo = [];
    patchTradeTalkLog();
    showTalkToast([]);
  }
  state.valueCalc = next;
  writeStoredDraft(next);
}

function setDraft(next, { keepNotice = false, fromTalk = false } = {}) {
  // "Restore draft / Keep new" goes away on the next change to the trade.
  if (!keepNotice) setDraftReplaced(null);
  // The first edit of a received /t trade gets its own history entry, so Back
  // returns to the trade that was shared instead of leaving the site.
  const leavingShared = Boolean(activeSharedTrade(state.valueCalc)) && !activeSharedTrade(next);
  // An add from a player page or the rankings opens Trade Calculator as a new place
  // (addDraftFromPlayers already saved the page it came from).
  const pushNow = leavingShared || draftPushNext;
  draftPushNext = false;
  if (leavingShared) prepareDeskPush();
  rememberRemovedSides(state.valueCalc, next);
  storeDraft(next, fromTalk);
  if (state.activePage === "trades" && getRoom("trades") === "calculator") {
    updateUrlState(pushNow ? { mode: "push", force: true } : { mode: "replace" });
  }
}

function replaceDraft(next, note, { fromTalk = false } = {}) {
  selectedTradeSearchSide = "";
  const current = state.valueCalc;
  setDraftReplaced(!isDraftEmpty(current) && draftAssetKey(current) !== draftAssetKey(next)
    ? { draft: current, note }
    : null);
  setDraft(next, { keepNotice: true, fromTalk });
}

// Roster ids repeat across leagues, so a browse preference from one league means nothing in another.
function forgetDraftPartner() {
  if (state.valueCalc?.partnerRosterId == null) return;
  setDraft({ ...state.valueCalc, partnerRosterId: null });
}

// Trade Calculator is never team-specific (owner, Nov 19, 2026): a connected
// league adds no team names, ownership, browse or Team impact here. It prices
// the same published snapshot either way.
function draftBasis() {
  const format = activeRankFormat();
  if (draftBasisCache.bundles !== state.valueBundles || draftBasisCache.format !== format || !draftBasisCache.basis) {
    const bundle = pickValueBundle(state.valueBundles, format);
    draftBasisCache = {
      bundles: state.valueBundles,
      format,
      basis: {
        connected: false,
        format,
        values: bundle.values || {},
        nameMap: bundle.nameMap || {},
        catalog: null,
      },
    };
  }
  return draftBasisCache.basis;
}

function draftAssetFor(item, context) {
  const row = context?.items.get(String(item.uid));
  if (row?.asset) return row.asset;
  const id = String(item.assetId || "");
  if (id.startsWith("player:")) {
    const playerId = id.slice("player:".length);
    const raw = state.players?.[playerId] || playerNoteContext?.nflPlayers?.[playerId] || {};
    return { assetId: id, name: item.name, assetType: "player", raw };
  }
  return { assetId: id, name: item.name, assetType: "pick", raw: {} };
}

function buildDraftView() {
  const basis = draftBasis();
  const draft = state.valueCalc;
  // Only a team the user actually is (Sleeper account or their pick). The
  // manager select's default first option is not "you".
  const me = basis.connected && connectedRosterId() ? getMyRoster() : null;
  const context = basis.connected
    ? resolveDraftContext({ draft, rosters: state.normalizedRosters, meRosterId: me ? me.rosterId : null, leagueId: state.leagueId })
    : null;
  const priced = new Map();
  [...draft.left, ...draft.right].forEach((item) => {
    const asset = draftAssetFor(item, context);
    priced.set(String(item.uid), { asset, ...draftMarketPrice(asset, basis) });
  });
  const priceOf = (item) => priced.get(String(item.uid))?.value || 0;
  const partner = context?.partnerRosterId ? findNormalizedRoster(context.partnerRosterId) : null;
  // Keep unpriced items in the draft but out of both totals and asset counts.
  const prices = items => items.filter(item => !priced.get(String(item.uid)).estimated).map(priceOf);
  const model = draftVerdictModel(prices(draft.left), prices(draft.right));
  return {
    basis,
    draft,
    me,
    context,
    priced,
    missingPrices: [...priced.values()].some((row) => row.estimated),
    priceOf,
    partner,
    model,
    give: model.give,
    get: model.get,
  };
}

function draftValuesReady() {
  return Object.keys(draftBasis().values || {}).length > 0;
}

// A player id from the URL that is not a real player: say so, drop it, no verdict.
function dropUnknownDraftPlayers() {
  const shared = activeSharedTrade();
  // Retain every shared asset, including pieces excluded from the current totals.
  if (shared) return;
  const known = (assetId) => {
    const id = String(assetId || "").replace(/^player:/, "");
    return Boolean(state.players?.[id] || draftNamesDirectory?.[id] || state.valueBundles?.sf?.values?.[assetId] != null
      || state.valueNameMap?.[assetId]);
  };
  const isPlayer = (item) => /^player:/.test(String(item?.assetId || ""));
  const bad = [...(state.valueCalc?.left || []), ...(state.valueCalc?.right || [])].filter((item) => isPlayer(item) && !known(item.assetId));
  if (!bad.length) return;
  // A missing current value is common on older links. Only a player-directory
  // lookup can distinguish an unpriced player from a mistyped Sleeper id.
  if (!draftNamesDirectory) {
    requestDraftPlayerNames();
    return;
  }
  const ids = new Set(bad.map((item) => item.uid));
  storeDraft({
    ...state.valueCalc,
    left: (state.valueCalc.left || []).filter((item) => !ids.has(item.uid)),
    right: (state.valueCalc.right || []).filter((item) => !ids.has(item.uid)),
  });
  const names = bad.map((item) => String(item.assetId).replace(/^player:/, "")).join(", ");
  state.droppedPlayerNote = `Player not found (${names}). We removed it from the trade.`;
  updateUrlState({ mode: "replace" });
}

// A background render (prices, player notes) rewrites the calculator. If focus
// sat on one of its headings, put it back on the new one instead of <body>.
function renderTradeDraft() {
  const host = el.calculatorShell;
  const focused = document.activeElement;
  const heldHeading = host && focused && host.contains(focused) && /^H[1-3]$/.test(focused.tagName)
    ? { tag: focused.tagName, id: focused.id, text: focused.textContent }
    : null;
  paintTradeDraft();
  if (!heldHeading || document.activeElement !== document.body) return;
  const next = (heldHeading.id && document.getElementById(heldHeading.id))
    || [...host.querySelectorAll(heldHeading.tag)].find((node) => node.textContent === heldHeading.text)
    || host.querySelector("h1, h2");
  if (!next) return;
  if (next.getAttribute("tabindex") == null) next.setAttribute("tabindex", "-1");
  focusWithoutScroll(next, { focusVisible: routeHeadingFocusVisible });
}

function paintTradeDraft() {
  const host = el.calculatorShell;
  if (!host) return;
  if (state.badShareLink) {
    host.dataset.sharedView = "";
    renderInto(host, createElement(BrokenShare));
    return;
  }
  if (!draftValuesReady()) {
    renderInto(host, createElement(TradeLoading, {
      failed: valuesLoadFailed, kept: !isDraftEmpty(state.valueCalc),
    }));
    if (!valuesLoadFailed && !state.leagueId) void ensureCalcPrices();
    return;
  }
  dropUnknownDraftPlayers();
  const view = buildDraftView();
  const entry = activeSharedTrade(view.draft);
  host.dataset.sharedView = entry ? "1" : "";
  const both = view.draft.left.length > 0 && view.draft.right.length > 0;
  const comparison = both || entry ? draftComparison(view) : null;
  if (comparison && !comparison.incomplete) noteTradeChecked(view.draft);
  const verdict = view.model.verdict;
  const evenUp = comparison?.leading && !comparison.incomplete ? findEvenUpOptions(view) : null;
  const labels = { Give: `${draftReceivingTeam("left")} receives`, Get: `${draftReceivingTeam("right")} receives` };
  const freshness = valuesFreshness();
  const archive = entry && sharedVerdictFor(view);
  const incompleteMessage = view.missingPrices ? missingDraftPrices(view) : "";
  const shared = entry ? {
    code: entry.code,
    dated: Boolean(entry.decoded.stamp && (archive?.historicalVerdictChanged || archive?.missing || archive?.legacy)),
    notes: [incompleteMessage, archive?.legacy && "1QB link, repriced for Superflex.", freshness?.stale && freshness.label].filter(Boolean),
    historicalDate: archive?.shared ? archive.date : "",
    history: sharedHistoryLines(archive),
  } : null;
  const explanation = comparison && !comparison.incomplete
    ? tradeValueExplanation(view.model, comparison.packages.find(pkg => pkg.side === "left").rows,
      comparison.packages.find(pkg => pkg.side === "right").rows) : "";
  const notice = draftNoticeText({ note: draftReplaced?.note, saved: namedDraft(draftReplaced?.draft) });
  renderInto(host, createElement(Calculator, {
    shared, freshness, notice, comparison, explanation, incompleteMessage,
    addition: draftAddition?.draft === view.draft && performance.now() < draftAddition.expiresAt ? draftAddition : null,
    legacy: state.legacyValueLink, dropped: state.droppedPlayerNote,
    ready: tradeAdviceReady(view), hasAssets: !isDraftEmpty(view.draft),
    canShare: Boolean(draftShareCode(view)), maxSide: SHARE_MAX_SIDE,
    oversized: [view.draft.left, view.draft.right].some(side => side.length > SHARE_MAX_SIDE),
    turn: tradeTalkLog[0], connected: Boolean(state.leagueId), credit: view.model.adjustment,
    panes: entry ? [] : ["right", "left"].map(side => tradePaneData(side, view)),
    search: { placeholder: tradeSearchPlaceholder(), maxLength: TRADE_TALK_MAX,
      receivingSide: tradeSearchSide(), suggest: query => smartTradeMatches(query, view), onTyping: cancelPendingTalkChoice },
    scale: explanation ? tradeFairness(verdict) : null, verdictLabel: verdictCopy(verdict).label,
    slots: comparison ? draftPickSlots(view) : [],
    counter: evenUp ? evenUpOptionsCopy(evenUp, draftReceivingTeam(verdict.gap > 0 ? "left" : "right"), labels) : "",
    receipts: { offer: [view.draft.left, view.draft.right].map(side => side.map(item => item.assetId)),
      basis: view.basis, players: state.valueBundles.players },
  }));
  syncTradeStickyTop();
  if (pendingTradeTalk && !shared) {
    const say = pendingTradeTalk;
    pendingTradeTalk = "";
    queueMicrotask(() => runTradeTalk(say));
  }
}

function draftComparison(view) {
  const names = withPlayerDirectoryNames(view.basis.nameMap, state.players);
  const rows = side => view.draft[side].map(item => {
    const pick = isGenericPickAssetId(item.assetId);
    const name = pick ? formatGenericPickAssetLabel(item.assetId) : draftItemDisplayName(item, names);
    if (!name) requestDraftPlayerNames();
    return { assetId: item.assetId, name: name || `Player ${playerIdFromAssetId(item.assetId)}`, value: view.priceOf(item), unpriced: view.priced.get(item.uid)?.estimated };
  });
  return sharedPackages({ left: rows("left"), right: rows("right"), model: view.model });
}

// Side headers stick under whatever page chrome is pinned at this width.
function syncTradeStickyTop() {
  const host = el.calculatorShell;
  if (!host) return;
  let top = 0;
  for (const node of document.querySelectorAll(".site-masthead")) {
    const cs = getComputedStyle(node);
    if ((cs.position !== "sticky" && cs.position !== "fixed") || !node.offsetHeight) continue;
    top = Math.max(top, (parseFloat(cs.top) || 0) + node.offsetHeight);
  }
  host.style.setProperty("--trade-sticky-top", `${Math.round(top)}px`);
}
window.addEventListener("resize", () => syncTradeStickyTop(), { passive: true });

// ---------------------------------------------------------------------------
// Describe-a-trade box. Rules in trade-talk.js read the sentence; the draft,
// prices and verdict are the calculator's own.
// ---------------------------------------------------------------------------

function tradeSearchSide() {
  if (selectedTradeSearchSide) return selectedTradeSearchSide;
  return state.valueCalc.right.length && !state.valueCalc.left.length ? "left" : "right";
}

function tradeSearchPlaceholder() {
  if (!selectedTradeSearchSide) return "Gibbs for Nabers + 1st";
  return `Player or pick for ${tradeSearchSide() === "left" ? "Team 2" : "Team 1"}`;
}

// "Browse" a team: with the box empty, the list shows that team's roster
// (priced players and picks, by value), minus pieces already in the trade.
function partnerRosterRows(view) {
  const partnerId = view.context?.partnerRosterId ?? view.draft?.partnerRosterId;
  if (!view.basis.connected || partnerId == null || partnerId === "") return [];
  const roster = findNormalizedRoster(partnerId);
  if (!roster) return [];
  const taken = new Set([...(view.draft.left || []), ...(view.draft.right || [])].map((item) => String(item.assetId)));
  return (roster.assets || [])
    .filter((asset) => !taken.has(String(asset.assetId)) && (asset.assetType === "pick" || isTradeEligibleAsset(asset)))
    .map((asset) => ({ assetId: asset.assetId, name: asset.name, value: getAssetValue(asset, view.basis.values), assetType: asset.assetType === "pick" ? "pick" : "player", leagueId: asset.assetType === "pick" ? state.leagueId : "" }))
    .filter((row) => row.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 25);
}

function smartTradeMatches(query, view) {
  const names = withPlayerDirectoryNames(view.basis.nameMap, state.players);
  const matches = query ? listValueCalcAssets(view.basis.values, names, { query, limit: 0, minSeason: nextRookieDraftSeason() }) : partnerRosterRows(view);
  const rows = matches.filter(asset => !valueCalcHasAsset(view.draft, asset)).slice(0, 20).map(asset => {
    const player = asset.assetType === "player" ? playerRecordFor(asset.assetId) : null;
    return { ...asset, playerId: facePlayerId(asset), detail: [player?.position, player?.team, formatNumber(asset.value)].filter(Boolean).join(" · ") };
  });
  return { rows, matches: matches.length };
}

function cancelPendingTalkChoice() {
  if (tradeTalkLog[0]?.pendingPlan) {
    tradeTalkLog = [];
    patchTradeTalkLog();
  }
}

function pickSmartTradeAsset(target) {
  if (!target?.dataset?.assetId) return;
  const added = addDraftAsset(target.dataset.side, { assetId: target.dataset.assetId, name: target.dataset.name, assetType: target.dataset.kind, leagueId: target.dataset.leagueId || "" });
  if (!added) return;
  patchTradeDraft();
  announceDraftEdit(`Added ${target.dataset.name} to ${draftReceivingTeam(target.dataset.side)}.`);
  const input = document.getElementById("trade-talk-input");
  if (input) { input.value = ""; tradeSearch.current?.refresh(); input.focus({ preventScroll: true }); }
}

// Remove, Clear, Swap and Restore change the trade silently for a screen
// reader: the row or button is just gone. Say what happened and the new verdict.
function announceDraftEdit(lead) {
  const sentence = isDraftEmpty(state.valueCalc)
    ? ""
    : String(el.calculatorShell?.querySelector(".editor-verdict h3")?.textContent || "").replace(/\s+/g, " ").trim();
  showTalkToast([lead, sentence].filter(Boolean));
}

let talkToastTimer = 0;
function showTalkToast(lines) {
  const toast = el.calculatorShell?.querySelector("#talk-toast");
  if (!toast) return;
  clearTimeout(talkToastTimer);
  const text = (lines || []).join(" ");
  toast.textContent = text;
  toast.hidden = !text;
  if (text) talkToastTimer = setTimeout(() => { toast.hidden = true; }, 3500);
}

// Follow-ups are offered only when the parser would actually add something.
function tradeTalkNext(view) {
  const { draft } = view;
  const season = nextRookieDraftSeason();
  const ctx = tradeTalkContext(view);
  const candidates = [];
  const gap = Number(view.model?.verdict?.gap) || 0;
  const more = tradeAdviceReady(view) ? verdictCopy(view.model.verdict).more : null;
  if (more != null && more > EVEN_UP_OFFER_ABOVE && gap) {
    // The text follow-up must add the same piece the calculator rescored.
    const option = findEvenUpOptions(view)?.find(({ choice }) => choice.closes);
    if (option) {
      const name = option.kind === "pick" ? `a ${option.choice.name}` : option.choice.name;
      candidates.push(gap > 0 ? `give ${name}` : `they add ${name}`);
    }
  }
  const givePlayer = draft.left.find((item) => item.assetType !== "pick");
  if (givePlayer && !draft.right.length) candidates.push(`what could I get for ${givePlayer.name}`);
  if (Boolean(draft.left.length) !== Boolean(draft.right.length)) candidates.push(`add my ${season + 1} 2nd`);
  const inDraft = new Set([...draft.left, ...draft.right].map((item) => String(item.assetId)));
  const keep = [];
  for (const text of candidates) {
    if (keep.length >= 3) break;
    const plan = parseTradeTalk(text, ctx);
    if (plan.misses.length || plan.asks.length) continue;
    if (plan.intent !== "shop" && !plan.adds.length) continue;
    if (plan.adds.some((add) => !isGenericPickAssetId(add.asset.assetId) && inDraft.has(String(add.asset.assetId)))) continue;
    keep.push(text);
  }
  if (draft.left.length || draft.right.length) keep.push("clear");
  return keep;
}

function patchTradeTalkLog() {
  const log = el.calculatorShell?.querySelector("#talk-log");
  if (log) paintTradeDraft();
}

function tradeTalkContext(view) {
  const { basis, draft } = view;
  const names = withPlayerDirectoryNames(basis.nameMap, state.players);
  const catalog = [];
  const seen = new Set();
  if (basis.connected) {
    for (const roster of state.normalizedRosters || []) {
      for (const asset of roster.assets || []) {
        if (!isTradeEligibleAsset(asset)) continue;
        const pick = asset.assetType === "pick";
        const name = pick ? asset.name : tradeRowName(asset, names);
        if (!name) continue;
        seen.add(asset.assetId);
        catalog.push({
          assetId: asset.assetId,
          name,
          assetType: pick ? "pick" : "player",
          value: Number(draftMarketPrice(asset, basis).value) || 0,
          ownerRosterId: roster.rosterId,
          originalRosterId: pick ? asset.raw?.original_owner ?? null : null,
          season: pick ? Number(asset.raw?.season) || null : null,
          round: pick ? Number(asset.raw?.round) || null : null,
          leagueId: isLeaguePickAssetId(asset.assetId) ? String(state.leagueId) : "",
        });
      }
    }
  }
  listValueCalcAssets(basis.values, names, { limit: 0, kinds: ["player"] }).forEach((row) => {
    if (seen.has(row.assetId)) return;
    catalog.push({ ...row, ownerRosterId: null });
  });
  const me = view.me;
  return {
    catalog,
    pickIds: new Set(Object.keys(basis.values || {}).filter((id) => id.startsWith("pick:"))),
    managers: basis.connected
      ? (state.normalizedRosters || []).map((roster) => ({
        rosterId: roster.rosterId,
        displayName: roster.manager?.displayName || "",
        teamName: roster.manager?.teamName || "",
      }))
      : [],
    meRosterId: me ? me.rosterId : null,
    partnerRosterId: view.context?.partnerRosterId ?? draft.partnerRosterId ?? null,
    // A typed piece with no side lands where Enter on a search match would.
    defaultSide: tradeSearchSide(),
    removedSides: Object.fromEntries(removedSides),
    season: nextRookieDraftSeason(),
    connected: basis.connected,
    draft,
  };
}

function runTradeTalk(text, pendingPlan = null) {
  const say = String(text || "").trim().slice(0, TRADE_TALK_MAX);
  if (!say) return;
  if (!draftValuesReady()) {
    pendingTradeTalk = say;
    renderTradeDraft();
    return;
  }
  if (TRADE_TALK_UNDO.test(say.toLowerCase().replace(/[.!?]+$/, "").trim())) {
    undoTradeTalk(say);
    return;
  }
  const view = buildDraftView();
  const ctx = tradeTalkContext(view);
  const plan = pendingPlan || parseTradeTalk(say, ctx);
  const result = applyTradeTalk(state.valueCalc, plan);
  // "What could I get for Bijan?" never replaces the trade being built. It
  // lists returns priced near him.
  if (!result.held && plan.intent === "shop" && plan.adds.length && !isDraftEmpty(state.valueCalc)) {
    const target = plan.adds[0].asset;
    const { value, estimated } = draftMarketPrice(target, view.basis);
    const neighbors = priceNeighbors(ctx.catalog, value, {
      exclude: [target, ...state.valueCalc.left, ...state.valueCalc.right].map((item) => item.assetId),
    });
    tradeTalkLog = [{
      say,
      lines: [estimated ? `No price for ${target.name}.`
        : `${target.name} · ${formatNumber(value)}`],
      groups: neighbors.length ? [{ title: "Similarly valued players", chips: neighbors.map((row) => ({ ...row, side: "right" })) }] : [],
      next: [],
      sticky: true,
    }];
    renderTradeDraft();
    return;
  }
  const changed = draftAssetKey(result.draft) !== draftAssetKey(state.valueCalc)
    || result.draft.partnerRosterId !== state.valueCalc.partnerRosterId;
  if (changed) {
    tradeTalkUndo = recordTalkEdit(tradeTalkUndo, say, state.valueCalc, result.draft);
    if (plan.intent === "clear") replaceDraft(result.draft, "Cleared both sides.", { fromTalk: true });
    else if (plan.replace) replaceDraft(result.draft, "", { fromTalk: true });
    else {
      setDraft(result.draft, { fromTalk: true });
      if (result.added.length) showDraftReceipt(result.draft, result.added.map(item => item.uid));
    }
  }
  const after = buildDraftView();
  // Name the sides the way the columns do: "Team 2 receives: Gibbs".
  const giveLabel = `${draftReceivingTeam("left")} receives`;
  const getLabel = `${draftReceivingTeam("right")} receives`;
  const lines = tradeTalkReply(plan, result, { giveLabel, getLabel });
  // "Trade with X" while the other side holds someone else's players: the
  // trade stays with that owner. Say so instead of claiming the switch.
  const heldBy = after.context?.partnerRosterId;
  if (plan.intent === "partner" && heldBy != null && String(heldBy) !== String(plan.partnerRosterId)) {
    const owner = findNormalizedRoster(heldBy)?.manager?.displayName || "another team";
    lines.splice(0, lines.length, `Remove ${owner}’s players to switch partners.`);
  }
  // A choice resolves the pending request. It never adds an isolated piece
  // to the live draft before every requested name has been resolved.
  const choose = result.held && plan.asks.length && !plan.misses.length;
  const groups = (choose ? plan.asks : []).map((ask) => ({
    title: `${draftReceivingTeam(ask.side || plan.defaultSide)} receives · ${ask.question || `Which one for “${ask.text}”?`}`,
    // "Which Chase?" choices carry position, team and price so the two read apart.
    chips: ask.options.map((option) => {
      const id = String(option.assetId || "");
      const record = id.startsWith("player:")
        ? (state.valueBundles?.players?.[id] || state.players?.[id.slice("player:".length)] || {})
        : {};
      const meta = [record.position, record.team].filter(Boolean).join(" · ");
      const value = Number(after.basis.values?.[id]);
      return {
        ...option,
        resolve: true,
        side: ask.side || plan.defaultSide,
        label: meta ? `${option.name} · ${meta}` : option.name,
        value: Number.isFinite(value) && value > 0 ? value : option.value,
      };
    }),
  }));
  const bothSides = after.draft.left.length > 0 && after.draft.right.length > 0;
  const connectLine = plan.unknownPartner && !after.basis.connected
    ? `Connect to see ${plan.unknownPartner}’s roster.`
    : "";
  if (!result.held && plan.intent === "shop" && after.missingPrices) {
    lines.push(missingDraftPrices(after));
  } else if (!result.held && plan.intent === "shop" && after.give > 0) {
    const partnerId = after.context?.partnerRosterId ?? null;
    const neighbors = priceNeighbors(ctx.catalog, after.give, {
      exclude: [...after.draft.left, ...after.draft.right].map((item) => item.assetId),
      ownerRosterId: partnerId,
      notOwnerRosterId: partnerId == null ? ctx.meRosterId : null,
    });
    const partnerName = partnerId != null ? findNormalizedRoster(partnerId)?.manager?.displayName : "";
    if (neighbors.length) {
      lines.push(`Trade value: ${formatNumber(after.give)}.`);
      groups.push({
        title: partnerName ? `Similar values on ${partnerName}’s roster` : "Similarly valued players",
        chips: neighbors.map((row) => ({ ...row, side: "right" })),
      });
    } else if (partnerName) {
      lines.push(`No single player on ${partnerName}’s roster is close to ${formatNumber(after.give)}.`);
    } else {
      lines.push(`No single player is close to ${formatNumber(after.give)}. Try a package.`);
    }
  }
  if (!bothSides && plan.intent === "verdict") {
    lines.push("Add a player or pick to each side.");
  }
  // "Is this fair?" gets the answer in the reply, the same line the verdict shows.
  if (!result.held && bothSides && plan.asked && after.model?.verdict) {
    const { headline } = draftComparison(after);
    lines.push(headline);
  }
  // A question needs an answer, so its reply stays on screen instead of a toast over it.
  const sticky = !changed || plan.misses.length > 0 || plan.notes.length > 0 || plan.asks.length > 0
    || Boolean(plan.unknownPartner) || plan.intent === "shop" || plan.intent === "verdict";
  tradeTalkLog = [{
    say,
    lines,
    sticky,
    groups,
    connectLine,
    pendingPlan: choose ? plan : null,
    next: plan.sidesGuessed && bothSides
      ? [...tradeTalkNext(after).filter((text) => text !== "clear").slice(0, 2), "flip sides"]
      : tradeTalkNext(after),
  }];
  analyticsTrack("trade_described", { intent: plan.intent });
  patchTradeDraft();
  patchTradeTalkLog();
  showTalkToast(sticky ? [] : lines);
  const input = document.getElementById("trade-talk-input");
  if (input) {
    input.value = result.held ? say : "";
    tradeSearch.current?.dismiss();
  }
}

function chooseTradeTalkAsset(target) {
  const turn = tradeTalkLog[0];
  const plan = turn?.pendingPlan;
  const index = Number(target.closest(".talk-choice")?.dataset.choiceIndex);
  const ask = plan?.asks[index];
  const asset = ask?.options.find(option => option.assetId === target.dataset.assetId);
  if (!asset) return;
  runTradeTalk(turn.say, {
    ...plan,
    asks: plan.asks.filter((_, i) => i !== index),
    adds: [...plan.adds, { side: ask.side || plan.defaultSide, asset }],
  });
}

// Undo only takes back the talk box's own last change. If the trade was edited
// another way since then, rolling back would erase that work, so it says so.
function undoTradeTalk(say) {
  const { history, message: line, previous } = undoTalkEdit(tradeTalkUndo, state.valueCalc);
  tradeTalkUndo = history;
  const undone = Boolean(previous);
  if (previous) setDraft(previous, { fromTalk: true });
  tradeTalkLog = [{ say, lines: [line], sticky: !undone, groups: [], next: tradeTalkNext(buildDraftView()) }];
  patchTradeDraft();
  patchTradeTalkLog();
  showTalkToast(undone ? [line] : []);
}

function addTalkChip(target) {
  const side = target.dataset.side === "right" ? "right" : "left";
  const before = state.valueCalc;
  const added = addDraftAsset(side, {
    assetId: target.dataset.assetId,
    name: target.dataset.name,
    assetType: target.dataset.kind === "pick" ? "pick" : "player",
    leagueId: target.dataset.leagueId || "",
  }, { fromTalk: true });
  const after = buildDraftView();
  const label = draftReceivingTeam(side);
  const line = added ? `Added ${target.dataset.name} to ${label}.` : `${target.dataset.name} is already in the trade.`;
  if (added) tradeTalkUndo = recordTalkEdit(tradeTalkUndo, `add ${target.dataset.name}`, before, state.valueCalc);
  tradeTalkLog = [{ say: target.dataset.name, lines: [line], sticky: false, groups: [], next: tradeTalkNext(after) }];
  patchTradeDraft();
  patchTradeTalkLog();
  showTalkToast([line]);
}

function handleTradeTalkSubmit(event) {
  const form = event.target?.closest?.("[data-trade-talk]");
  if (!form || !el.workspace?.contains(form)) return false;
  event.preventDefault();
  const input = form.querySelector("#trade-talk-input");
  const say = input?.value || "";
  if (input) { input.value = ""; tradeSearch.current?.refresh(); }
  runTradeTalk(say);
  return true;
}


// Taps and background data refresh everything except the search boxes, so the
// keyboard stays up on phones and iPads.
function patchTradeDraft() {
  renderTradeDraft();
  if (tradeAdviceOpen()) {
    const view = buildDraftView();
    if (tradeAdviceReady(view)) openTradeAdvice(tradeAdviceSections(view));
    else closeTradeAdvice();
  }
}

// ---------------------------------------------------------------------------
// Trade advice panel (ticket 030): the calculator's own verdict, even-up
// search and team impact, gathered in one place. No AI.
function tradeAdviceReady(view) {
  return !view.missingPrices && view.draft.left.length > 0 && view.draft.right.length > 0;
}

function tradeAdviceSections(view) {
  const { verdict } = view.model;
  const teamNames = { Give: `${draftReceivingTeam("left")} receives`, Get: `${draftReceivingTeam("right")} receives` };
  const copy = verdictCopy(verdict);
  const more = copy.more;
  const fair = more != null && more <= EVEN_UP_OFFER_ABOVE;
  const options = fair ? null : findEvenUpOptions(view);
  // The button adds the best single option: one that closes, else the nearest.
  const found = options ? options.map((option) => option.choice).sort((x, y) => (Number(Boolean(y.closes)) - Number(Boolean(x.closes))) || (x.miss - y.miss))[0] : null;
  // A pick that barely moves the gap is not advice: offer it only when it
  // closes the gap or narrows it by at least 10 points.
  const helps = found && (found.closes || !Number.isFinite(Number(found.pct)) || more == null || more - Number(found.pct) >= 10);
  const choice = helps ? found : null;
  // findEvenUpPick adds to the Give (left) column when that side is short.
  const side = verdict.gap > 0 ? "left" : "right";
  const short = draftReceivingTeam(side);
  const evenUp = choice ? {
    side, sideLabel: short, assetId: choice.assetId, name: choice.name,
    outcome: verdictLineNamed(choice.verdict, teamNames),
  } : null;
  return buildTradeAdvice({ verdictLine: verdictLineNamed(verdict, teamNames), fair, evenUp,
    context: { draft: view.draft, priceOf: view.priceOf, values: view.basis.values, teamNames,
      receivers: { left: draftReceivingTeam("left"), right: draftReceivingTeam("right") },
      players: state.valueBundles?.players, replacements: state.valueBundles?.meta?.price?.seasonReplacement },
    alreadyClose: copy.tier === "edge", lighter: short });
}

onTradeAdviceBack(() => {
  // Back over the panel's history entry: keep the URL on the current trade.
  if (state.activePage === "trades" && getRoom("trades") === "calculator") updateUrlState({ mode: "replace" });
});

document.addEventListener("click", (event) => {
  const target = event.target.closest?.("[data-action^='trade-advice-']");
  if (!target) return;
  const view = buildDraftView();
  switch (target.dataset.action) {
    case "trade-advice-open":
      if (!tradeAdviceReady(view)) return;
      openTradeAdvice(tradeAdviceSections(view), { trigger: target });
      break;
    case "trade-advice-apply":
      if (addDraftAsset(target.dataset.side === "right" ? "right" : "left", {
        assetId: target.dataset.assetId, name: target.dataset.name,
      })) patchTradeDraft(); // repaints the panel with the new verdict
      break;
    default:
      break;
  }
});

function draftReceivingTeam(side) {
  return side === "right" ? "Team 1" : "Team 2";
}

// A routed or shared draft is built from ids before names load. Resolve the
// name at paint time: picks use the canonical label (e.g. "2027 Early 1st"),
// players from the board, then the Sleeper directory. "" means still loading.
function draftItemDisplayName(item, names) {
  const id = String(item?.assetId || "");
  if (isGenericPickAssetId(id)) return formatGenericPickAssetLabel(id);
  const own = String(item?.name || "").trim();
  if (own && own !== id && !/^(?:player|pick):/.test(own) && !/^\d+$/.test(own)) return own;
  if (isLeaguePickAssetId(id)) return formatGenericPickAssetLabel(id);
  return playerDisplayName(id, state.players?.[playerIdFromAssetId(id)], names);
}

let draftNamesRequested = false;
let draftNamesDirectory = null;
let draftNamesSettled = false;
function requestDraftPlayerNames() {
  if (draftNamesRequested) return;
  draftNamesRequested = true;
  const epoch = playerLoadEpoch;
  void loadPlayersWithCache()
    .then((players) => {
      if (!players || !Object.keys(players).length) return;
      draftNamesDirectory = players;
      if (epoch !== playerLoadEpoch) return;
      state.players = mergePlayerRecords(state.players, players);
    })
    .catch(() => {})
    .finally(() => {
      draftNamesSettled = true;
      if (el.calculatorShell?.querySelector(".calc-grid, .shared-glance")) patchTradeDraft();
    });
}

function tradePaneData(side, view) {
  const names = withPlayerDirectoryNames(view.basis.nameMap, state.players);
  const tokens = view.draft[side].map(item => {
    const price = view.priced.get(String(item.uid));
    const name = draftItemDisplayName(item, names);
    if (!name) requestDraftPlayerNames();
    else if (item.name !== name && !Object.isFrozen(item)) item.name = name;
    return {
      uid: item.uid, assetId: item.assetId, name,
      fallback: draftNamesSettled ? `Sleeper player ${String(item.assetId).replace(/^player:/, "")}` : "",
      playerId: facePlayerId(item), meta: draftItemMeta({ ...item, name }),
      price: price?.estimated ? "No price yet" : formatNumber(price?.value),
      unpriced: price?.estimated,
    };
  });
  const adjustment = view.model.adjustment;
  const extra = adjustment && adjustment.side === side ? roundPrice(adjustment.amount) : 0;
  const listed = side === "left" ? view.give : view.get;
  return { side, tokens, team: draftReceivingTeam(side),
    extraLabel: STAR_PREMIUM_KEY, extra: extra ? formatNumber(extra) : "",
    total: tokens.some(item => !item.unpriced) ? formatNumber(listed + extra) : "" };
}

// Position and NFL team for a priced player, from the value snapshot (or the
// Sleeper directory). Search rows use it when no roster supplies one.
function playerRecordFor(assetId) {
  const id = String(assetId || "").replace(/^player:/, "");
  return state.valueBundles?.players?.[`player:${id}`] || state.players?.[id] || {};
}

function draftItemMeta(item) {
  if (item.assetType === "pick" || String(item.assetId || "").startsWith("pick:")) {
    const season = parsePickAssetId(item.assetId)?.season || item.season || "";
    return season && !String(item.name || "").includes(String(season)) ? `${season} pick` : "";
  }
  const record = playerRecordFor(facePlayerId(item));
  // One decimal, as on Player Rankings and the player page (24.6, not 24.59).
  const age = Number(record.age);
  return [record.position, record.team, age > 0 ? `${age.toFixed(1)} yr` : ""].filter(Boolean).join(" · ");
}

function nextRookieDraftSeason() {
  return tradablePickSeason(state.nflState);
}

// In Sleeper the next three drafts are tradable after this season's rookie
// draft. A later pick value can appear on an older board but cannot be sent today.
const EVEN_UP_NEAR_DRAFTS = 3;
function findEvenUpPick(view) {
  const first = nextRookieDraftSeason();
  const taken = new Set([...view.draft.left, ...view.draft.right].map(item => item.assetId));
  const picks = listGenericPicks(view.basis.values, view.basis.nameMap, {
    minSeason: first, includeWholeRounds: true,
  }).filter((pick) => Number(pick.season) < first + EVEN_UP_NEAR_DRAFTS && !taken.has(pick.assetId));
  return evenUpTradePick({
    giveValues: view.draft.left.map(view.priceOf).filter(Boolean),
    getValues: view.draft.right.map(view.priceOf).filter(Boolean),
    picks,
  });
}

// Use the reference format's number of starting spots to size the player pool.
// Each suggestion must still close the actual package after adding the player.
function findEvenUpOptions(view) {
  const pick = findEvenUpPick(view);
  const need = Math.abs(view.model.verdict.gap);
  const names = withPlayerDirectoryNames(view.basis.nameMap, state.players);
  const players = listValueCalcAssets(view.basis.values, names, { kinds: ["player"], limit: 0 });
  const { teams, ...slots } = state.valueBundles?.meta?.price?.lineup || {};
  const starterCount = teams * Object.values(slots).reduce((sum, count) => sum + count, 0);
  // Older or partial boards may not contain the full reference pool.
  const minPlayer = players[starterCount - 1]?.value ?? 35;
  let player = null;
  if (need >= minPlayer) {
    const taken = new Set([...view.draft.left, ...view.draft.right].map(item => item.assetId));
    const candidates = players.filter(row => row.value >= minPlayer && row.value >= need * 0.3
      && row.value <= need * 4 && !taken.has(row.assetId));
    player = evenUpTradePick({
      giveValues: view.draft.left.map(view.priceOf).filter(Boolean),
      getValues: view.draft.right.map(view.priceOf).filter(Boolean),
      picks: candidates,
    });
  }
  const options = [];
  if (pick) options.push({ kind: "pick", choice: pick });
  // A player is offered only when he alone makes it fair.
  if (player?.closes) options.push({ kind: "player", choice: player });
  return options.length ? options : null;
}

// trade_checked fires once per distinct give/get pair that reaches a verdict.
// The key stays in memory; only { mode } is sent.
function startSharedCounteroffer() {
  counterofferOriginalKey = draftAssetKey(state.valueCalc);
  analyticsTrack("counteroffer_started");
}

function noteTradeChecked(draft) {
  const side = (rows) => rows.map((row) => String(row.assetId || row.uid || "")).sort().join(",");
  const mode = state.leagueId ? "league" : "public";
  const once = `${side(draft.left)}|${side(draft.right)}|${new Date().toISOString().slice(0, 10)}`;
  if (counterofferOriginalKey !== null && counterofferOriginalKey !== draftAssetKey(draft)) {
    counterofferOriginalKey = null;
    queueMicrotask(() => analyticsTrack("counteroffer_checked"));
  }
  // setActivePage renders the verdict before it writes the URL. Send after the
  // current task's URL write so the event carries the route it was checked on
  // (/trade or /t/:code), not the page the user came from.
  queueMicrotask(() => analyticsTrack("trade_checked", { mode }, { once }));
}

function missingDraftPrices(view) {
  const directory = withPlayerDirectoryNames(view.basis.nameMap, state.players);
  const missing = [...view.draft.left, ...view.draft.right]
    .filter((item) => view.priced.get(String(item.uid))?.estimated);
  const pick = missing.length === 1 && parsePickAssetId(missing[0].assetId);
  if (pick) return `No price for ${pick.season} ${ordinal(pick.round)}-round picks yet, so it isn't counted.`;
  const names = missing.map(item => draftItemDisplayName(item, directory) || "Unknown player");
  const list = new Intl.ListFormat("en").format([...new Set(names)]);
  return `No price yet for ${list}. ${missing.length === 1 ? "This asset isn't" : "These assets aren't"} counted.`;
}

// A shared-link slot change edits a copy via setDraft, keeping the original in Back history.
function pickSlotOptions(item, basis) {
  if (!isGenericPickAssetId(item.assetId)) return [];
  const { season, round } = parsePickAssetId(item.assetId);
  return ["any", ...VALUE_CALC_BUCKETS].map(bucket => ({
    id: `pick:${season}:r${round}:${bucket}`,
    label: bucket === "any" ? "Unspecified" : formatPickBucketLabel(bucket),
  })).filter(choice => basis.values[choice.id] > 0);
}

function draftPickSlots(view) {
  const slots = ["right", "left"].flatMap(side => view.draft[side].flatMap(item => {
    const choices = pickSlotOptions(item, view.basis);
    if (choices.length < 2 || !choices.some(choice => choice.id === item.assetId)) return [];
    const { season, round } = parsePickAssetId(item.assetId);
    return [{ side, item, choices, label: `${season} ${ordinal(round)}` }];
  }));
  return slots.map(({ side, item, choices, label }) => {
    const onBoth = slots.some(slot => slot.side !== side && slot.label === label);
    const context = onBoth ? ` · ${draftReceivingTeam(side)}` : "";
    return { side, uid: item.uid, assetId: item.assetId, choices, label: `${label} range${context}`,
      ariaLabel: `${label} range for ${draftReceivingTeam(side)}` };
  });
}

function sharedHistoryLines(shared) {
  if (!shared || shared.legacy || !shared.date) return [];
  const archive = shared.shared;
  if (!archive) return shared.missing ? [missingBoardNote(shared.date)] : [];
  const line = archive.historicalPricesOnly ? "The original package adjustment is unavailable." : sharedVerdictLine(archive);
  const packageLine = key => {
    const pieces = archive[key];
    const prices = pieces.map(row => `${row.name} (${row.unpriced ? "not counted" : formatNumber(row.value)})`);
    const credit = archive.credit?.side === key ? archive.credit.amount : 0;
    if (credit) prices.push(`${formatNumber(credit)} best-player bonus`);
    const total = archive[`${key}Total`] + credit;
    const team = draftReceivingTeam(key === "give" ? "left" : "right");
    return `${team} receives ${prices.join(" + ")}` + (pieces.some(row => !row.unpriced) ? ` = ${formatNumber(total)}` : "");
  };
  return [line, packageLine("give"), packageLine("get"),
    archive.sourceValueScale === 10000 ? "Original prices divided by 100 for display." : ""].filter(Boolean);
}

// Ids and scoring only. A league pick shares as the generic pick it was priced as.
function draftShareCode(view) {
  const original = activeSharedTrade(view.draft)?.code;
  if (original) return original;
  const ids = (items) => items.map((item) => shareAssetIdFor(item, view.priced));
  return encodeTradeShare({
    give: ids(view.draft.left),
    get: ids(view.draft.right),
    format: "sf",
    asOf: state.valueBundles?.asOf || "",
  });
}

const SHARE_STATUS_MS = 4000;
let shareStatusTimer = 0;
let shareInFlight = false;
let shareToastTimer = 0;

// A toast the user can see wherever the button sits (the inline status can scroll away).
function showShareToast(text) {
  if (typeof document === "undefined" || !document.body) return;
  let toast = document.getElementById("share-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "share-toast";
    toast.className = "share-toast";
    // Visual only: the share button's own status line already announces it,
    // so a second live region made screen readers say "Link copied" twice.
    toast.setAttribute("aria-hidden", "true");
    document.body.appendChild(toast);
  }
  toast.textContent = text;
  toast.classList.add("is-visible");
  clearTimeout(shareToastTimer);
  shareToastTimer = setTimeout(() => toast.classList.remove("is-visible"), SHARE_STATUS_MS);
}

// A double click shares once.
// Player page: the native share sheet on phones, else copy the link, else
// show it to copy by hand. The address is the page's own /player/<id>/<slug>,
// without ?league= (that is the sharer's league, not the player's).
let playerShareTimer = 0;
async function sharePlayerPage(button) {
  const status = button?.closest(".player-detail-actions")?.querySelector(".player-share-status");
  const say = (text, keep = false) => {
    if (!status) return;
    status.textContent = text;
    clearTimeout(playerShareTimer);
    if (text && !keep) playerShareTimer = setTimeout(() => { if (status.isConnected && status.textContent === text) status.textContent = ""; }, SHARE_STATUS_MS);
  };
  const url = new URL(window.location.pathname, window.location.origin).href;
  const name = button?.dataset.name || "This player";
  const text = button?.dataset.value ? `${name}: ${button.dataset.value}/100 dynasty value (12-team Superflex, 1 point per catch) on Dynasty Ticker.` : `${name} on Dynasty Ticker.`;
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title: `${name} · Dynasty Ticker`, text, url });
      say("Shared.");
      showShareToast("Shared");
      return;
    } catch (error) {
      if (error?.name === "AbortError") {
        say("");
        return;
      }
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    say("Link copied.");
    showShareToast("Link copied");
  } catch {
    say(`Copy this link: ${url}`, true);
  }
}

async function shareDraftTrade(button) {
  if (shareInFlight) return;
  shareInFlight = true;
  try {
    await shareDraftTradeOnce(button);
  } finally {
    shareInFlight = false;
  }
}

async function shareDraftTradeOnce(button) {
  const view = buildDraftView();
  const code = draftShareCode(view);
  const status = button?.closest(".calc-actions")?.querySelector(".calc-share-status");
  const say = (text) => {
    if (!status) return;
    status.textContent = text;
    clearTimeout(shareStatusTimer);
    // "Link copied." and "Shared." clear after about 4s. A link to copy by hand stays.
    if (text && !text.startsWith("Copy this link")) {
      shareStatusTimer = setTimeout(() => {
        if (status.isConnected && status.textContent === text) status.textContent = "";
      }, SHARE_STATUS_MS);
    }
  };
  if (!code) {
    say("This trade can't be shared yet.");
    return;
  }
  const url = new URL(sharePath(code), window.location.origin).href;
  rememberSentShare(code);
  if (typeof navigator.share === "function") {
    const text = shareMessage(decodeTradeShare(code), state.valueBundles, activeSharedTrade(view.draft)?.snapshot);
    try {
      await navigator.share({ title: "Dynasty Ticker trade check", text, url });
      trackShareTapped("webshare");
      say("Shared.");
      showShareToast("Shared");
      return;
    } catch (error) {
      if (error?.name === "AbortError") {
        say("");
        return;
      }
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    trackShareTapped("copy");
    say("Link copied.");
    showShareToast("Link copied");
  } catch {
    say(`Copy this link: ${url}`);
  }
}

function showDraftReceipt(draft, uids) {
  cancelPendingPass();
  // Only explicit adds carry this transient cue. Persisted or restored drafts have none.
  draftAddition = { draft, uids: new Set(uids), expiresAt: performance.now() + 1200 };
}

function addDraftAsset(side, asset, { fromTalk = false } = {}) {
  const receivingSide = side === "right" ? "right" : "left";
  const next = reduceDraft(state.valueCalc, { type: "add", side: receivingSide, asset });
  if (next === state.valueCalc) return false;
  setDraft(next, { fromTalk });
  showDraftReceipt(next, [next[receivingSide].at(-1).uid]);
  return true;
}

function rankedAsset(assetId) {
  for (const row of cachedRankRows()) {
    if (row.assetId === assetId) return row;
    const slot = row.spread?.find(item => item.assetId === assetId);
    if (slot) return { ...row, ...slot };
  }
  return null;
}

function openRankAssetDialog(assetId, inspectPick = false) {
  const row = rankedAsset(assetId);
  const dialog = document.getElementById("rank-asset-dialog");
  if (!row || !dialog) return;
  const heading = dialog.querySelector("h2");
  const content = dialog.querySelector("[data-rank-asset-content]");
  heading.textContent = row.name;
  if (inspectPick) {
    renderRankAssetDialog(content, row, { kind: "pick", chooseTeam: () => openRankAssetDialog(assetId) });
  } else {
    const view = buildDraftView();
    if (valueCalcHasAsset(view.draft, row)) {
      const side = view.draft.right.some(item => item.assetId === row.assetId) ? "right" : "left";
      renderRankAssetDialog(content, row, { kind: "selected", team: draftReceivingTeam(side) });
    } else {
      heading.textContent = `Who receives ${row.name}?`;
      const sides = ["right", "left"].map(side => ({
        side,
        team: draftReceivingTeam(side),
        names: view.draft[side].map(item => draftItemDisplayName(item, view.basis.nameMap) || "Unknown player"),
      }));
      renderRankAssetDialog(content, row, { kind: "choose", sides, add: (side, keyboard) => {
        addDraftFromPlayers(assetId, side);
        if (keyboard) focusWhenShown("#calculator-section .calc-heading h1", { heading: true });
      } });
    }
  }
  if (!dialog.open) dialog.showModal();
  heading.focus({ preventScroll: true });
}

function startComparisonTrade(teamOnePlayerId, teamTwoPlayerId) {
  const first = rankedAsset(teamOnePlayerId);
  const second = rankedAsset(teamTwoPlayerId);
  if (first?.kind !== "player" || second?.kind !== "player" || first.assetId === second.assetId || !(first.value > 0 && second.value > 0)) return;
  // The calculator's right side is Team 1; its left side is Team 2.
  let next = emptyValueCalcState();
  for (const [side, player] of [["right", first], ["left", second]]) {
    next = reduceDraft(next, { type: "add", side, asset: { assetId: player.assetId, name: player.name, assetType: "player" } });
  }
  prepareDeskPush();
  state.ranks.selectedId = "";
  playersBoardOpen = false;
  selectedTradeSearchSide = "";
  state.sentShare = null;
  state.sharedTrade = null;
  state.badShareLink = false;
  counterofferOriginalKey = null;
  if (draftAssetKey(state.valueCalc) !== draftAssetKey(next)) {
    draftPushNext = true;
    replaceDraft(next, "Opened the player comparison.");
  } else {
    updateUrlState({ mode: "push", force: true });
  }
  openRoom("trades", "calculator", { history: "silent" });
  focusWhenShown("#calculator-section .calc-heading h1", { heading: true });
}

function addDraftFromPlayers(assetId, side) {
  const row = rankedAsset(assetId);
  if (!row || !["right", "left"].includes(side)) return;
  document.getElementById("rank-asset-dialog").close();
  // Save the ranking or profile as the Back destination before opening the offer.
  prepareDeskPush();
  draftPushNext = true;
  state.ranks.selectedId = "";
  selectedTradeSearchSide = "";
  playersBoardOpen = false;
  const added = addDraftAsset(side, { assetId, name: row.name, assetType: row.kind });
  draftPushNext = false;
  openRoom("trades", "calculator");
  patchTradeDraft();
  if (added) announceDraftEdit(`Added ${row.name} to ${draftReceivingTeam(side)}.`);
}

function openCalculatorWith(rosterId) {
  const partner = Number(rosterId);
  const draft = state.valueCalc;
  const context = resolveDraftContext({ draft, rosters: state.normalizedRosters, meRosterId: currentMeRosterId(), leagueId: state.leagueId });
  const otherTeamOnGet = draft.right.some((item) => String(context.items.get(String(item.uid))?.ownerRosterId ?? "") !== String(partner));
  if (otherTeamOnGet) {
    const name = findNormalizedRoster(partner)?.manager?.displayName || "that team";
    replaceDraft({ ...emptyValueCalcState(), partnerRosterId: partner }, `Started a new trade with ${name}.`);
  } else {
    setDraft({ ...draft, partnerRosterId: partner });
  }
  openRoom("trades", "calculator");
}

function openReviewedTrade(encoded) {
  let payload = null;
  try {
    payload = JSON.parse(decodeURIComponent(String(encoded || "")));
  } catch {
    payload = null;
  }
  if (!payload) return;
  const next = draftFromReview(payload, {
    rosters: state.normalizedRosters,
    leagueId: state.leagueId,
    nameFor: (assetId) => state.valueNameMap?.[assetId] || "",
  });
  const partnerName = findNormalizedRoster(next.partnerRosterId)?.manager?.displayName || "";
  replaceDraft(next, partnerName ? `Opened the trade with ${partnerName}.` : "Opened that trade.");
  openRoom("trades", "calculator");
}

function openConnectPrompt() {
  if (!state.leagueId && state.activePage === "trades") {
    state.pendingPlace = { page: state.activePage, room: getRoom(state.activePage) };
  }
  focusUsernameSearch();
}

// ---------------------------------------------------------------------------
// Workspace event delegation
// ---------------------------------------------------------------------------

function handleWorkspaceKeydown(event) {
  if (event.isComposing) return;
  // Clickable rows (Standings) are role="link": Enter opens them like a click.
  const row = event.target?.closest?.('[role="link"][data-action]');
  if (row && row === event.target && event.key === "Enter") {
    event.preventDefault();
    row.click();
    return;
  }
  if (event.key !== "Enter" && event.key !== " ") return;
  const target = event.target.closest("[data-action][role='button']");
  if (!target || event.target !== target || !el.workspace?.contains(target)) return;
  event.preventDefault();
  target.click();
}

function handleWorkspacePointerDown(event) {
  if (event.target?.closest?.("[data-action=smart-add]")) { event.preventDefault(); return; }
  // Keep the list in place until the side button receives its click.
  if (event.target?.closest?.("[data-action=smart-focus]") && document.activeElement?.id === "trade-talk-input") {
    event.preventDefault();
    return;
  }
}

// After a keyboard press re-renders the button away, move focus to what
// replaced it once it is on screen (renders can be queued). Gives up after
// ~1.5s, and never steals focus the user has already moved.
function focusWhenShown(selector, { heading = false } = {}) {
  const started = Date.now();
  const tick = () => {
    const active = document.activeElement;
    if (active && active !== document.body && document.contains(active)) return;
    const node = [].concat(selector).map((one) => document.querySelector(one)).find((hit) => hit && hit.getClientRects().length);
    if (node) {
      if (heading && /^H\d$/.test(node.tagName) && node.getAttribute("tabindex") == null) node.setAttribute("tabindex", "-1");
      node.focus({ preventScroll: true });
      return;
    }
    if (Date.now() - started < 1500) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

async function copyAlmanacReceipt(button) {
  const actions = button.closest(".almanac-actions");
  const status = actions?.querySelector(".almanac-copy-status");
  const receipt = button.dataset.almanacReceipt;
  if (!status || !receipt || !state.leagueId) return;
  const source = new URL(`/l/${encodeURIComponent(state.leagueId)}/history`, window.location.origin);
  if (button.dataset.receiptMatchup) source.searchParams.set("matchup", button.dataset.receiptMatchup);
  if (button.dataset.receiptChapter) source.hash = button.dataset.receiptChapter;
  const text = `${receipt}\n${source.href}`;
  const copied = await copyTextToClipboard(text);
  if (!button.isConnected) return;
  actions.querySelector("textarea")?.remove();
  status.textContent = copied ? "Copied to clipboard." : "Select and copy your receipt.";
  if (!copied) {
    const field = document.createElement("textarea");
    field.readOnly = true;
    field.setAttribute("aria-label", "Group chat receipt");
    field.value = text;
    actions.append(field);
    field.focus();
    field.select();
  }
}

function handleWorkspaceClick(event) {
  const target = event.target.closest("[data-action]");
  const inWorkspace = Boolean(target && el.workspace?.contains(target));
  if (!target || !inWorkspace) return;
  if (target.dataset.action === "league-home") return;
  const action = target.dataset.action;
  calcKeyboardClick = event.detail === 0;
  switch (action) {
    case "retry-almanac":
      leagueArchive.cancel();
      archiveRequest = null;
      archiveErrorKey = "";
      renderActivePage();
      break;
    case "copy-almanac-receipt":
      void copyAlmanacReceipt(target);
      break;
    case "smart-focus": {
      selectedTradeSearchSide = target.dataset.side === "left" ? "left" : "right";
      const input = document.getElementById("trade-talk-input");
      if (input) {
        paintTradeDraft();
        if (document.activeElement === input) tradeSearch.current?.refresh();
        else input.focus();
      }
      break;
    }
    case "talk-choose":
      chooseTradeTalkAsset(target);
      break;
    case "smart-add":
      pickSmartTradeAsset(target);
      break;
    case "go": {
      openRoom(target.dataset.page, target.dataset.room);
      break;
    }
    case "open-public-ranks":
      state.ranks.selectedId = "";
      openPlayerBoard();
      break;
    case "retry-player-metadata":
      retryPlayerMetadata(event);
      break;
    case "find-my-leagues":
      if (leagueMissing || sleeperUnreachable) {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        openLandingFromMissingLeague();
        break;
      }
      if (bootIsPending()) {
        queueFindForBoot(String(el.sleeperUsername?.value || el.landingUsername?.value || ""));
        break;
      }
      focusUsernameSearch();
      break;
    case "player-back":
      if (backTarget({ pushed: Boolean(history.state?.pushed) }) === "history" && typeof history.back === "function") {
        history.back();
        break;
      }
      goSiteHome({ history: "push" });
      break;
    case "open-player": {
      // A real link (Most traded players) still opens a new tab on a
      // modified click; a plain click stays in the app and keeps the league.
      if (target.tagName === "A" && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button)) break;
      event.preventDefault();
      openPlayerPage(target.dataset.assetId);
      break;
    }
    case "compute-lineup-awards": {
      if (state.activePage === "league" && getRoom("league") === "history") {
        showLineupAwards = true;
        requestActivePageRender();
        // The button is replaced by the results: read them next.
        if (event.detail === 0) focusWhenShown('[data-lineup-award="best"]', { heading: true });
      }
      break;
    }
    case "standings-view": {
      state.standingsView = target.dataset.view === "division" ? "division" : "overall";
      if (state.activePage === "league" && getRoom("league") === "standings") renderActivePage();
      else renderStandingsRoom();
      break;
    }
    case "set-lens": {
      setLensRoster(target.dataset.rosterId);
      renderActivePage();
      updateUrlState({ mode: "replace" });
      break;
    }
    case "lens-me": {
      const keyboard = event.detail === 0;
      setLensRoster(null);
      renderActivePage();
      updateUrlState({ mode: "replace" });
      // "Back to my team" is gone once you're back: keep focus on the team picker.
      if (keyboard) focusWhenShown(['[data-change="lens-roster"]', "#league-team-heading"], { heading: true });
      break;
    }
    case "set-lens-teams": {
      setLensRoster(target.dataset.rosterId);
      if (teamsRosterVisible()) {
        renderActivePage();
        updateUrlState({ mode: "replace" });
      } else openRoom("league", "team");
      el.powerSection?.scrollIntoView({ behavior: smoothScroll(), block: "start" });
      break;
    }
    case "retry-values": {
      valuesLoadFailed = false;
      paintTradeDraft();
      if (ranksBoardVisible()) renderRankSurfaces();
      void ensureRankExtras();
      break;
    }
    case "calc-with": {
      openCalculatorWith(target.dataset.rosterId);
      break;
    }
    case "review-trade": {
      openReviewedTrade(target.dataset.trade);
      break;
    }
    case "talk-example": {
      runTradeTalk(target.dataset.say || "");
      break;
    }
    case "talk-add": {
      addTalkChip(target);
      break;
    }
    case "value-remove": {
      const side = target.dataset.side;
      const removeButtons = [...(el.calculatorShell?.querySelectorAll(`[data-action="value-remove"][data-side="${side}"]`) || [])];
      const index = removeButtons.indexOf(target);
      const removedName = String(target.getAttribute("aria-label") || "").replace(/^Remove\s+/, "").trim();
      setDraft(reduceDraft(state.valueCalc, { type: "remove", side, uid: target.dataset.uid }));
      patchTradeDraft();
      announceDraftEdit(removedName ? `Removed ${removedName}.` : "Removed.");
      // The row (and its × button) is gone: land on the row that took its
      // place, else the one above, else that side's search box.
      const left = [...(el.calculatorShell?.querySelectorAll(`[data-action="value-remove"][data-side="${side}"]`) || [])];
      refocusCalc(left[index] || left[index - 1] || el.calculatorShell?.querySelector(`[data-action="smart-focus"][data-side="${side}"]`), FIRST_CALC_SEARCH);
      break;
    }
    case "trade-share": {
      void shareDraftTrade(target);
      break;
    }
    case "shared-edit": {
      startSharedCounteroffer();
      // Open the same pieces in the full calculator (search, talk box, + Add,
      // Swap, Clear). The shared view had no search box, so "editing" there
      // could only remove pieces and + Add focused nothing. The share is
      // dropped first so the URL becomes /trade?give=…&get=… and Back
      // returns to the /t link.
      state.sharedTrade = null;
      state.sentShare = null;
      writeStoredDraft(state.valueCalc);
      renderTradeDraft();
      updateUrlState({ mode: "push", force: true });
      document.getElementById("trade-talk-input")?.focus({ preventScroll: true });
      break;
    }
    case "shared-check-own": {
      counterofferOriginalKey = null;
      event?.preventDefault?.();
      // Drop the share before the draft write. setDraft would otherwise
      // replace /t with /trade, and Back would leave the app.
      state.sharedTrade = null;
      state.sentShare = null;
      if (!draftReplaced) setDraftReplaced({ draft: state.valueCalc, note: "Cleared both sides." });
      storeDraft(reduceDraft(state.valueCalc, { type: "clear" }));
      renderTradeDraft();
      updateUrlState({ mode: "push", force: true });
      document.getElementById("trade-talk-input")?.focus();
      break;
    }
    case "value-clear": {
      counterofferOriginalKey = null;
      if (isDraftEmpty(state.valueCalc)) break;
      replaceDraft(reduceDraft(state.valueCalc, { type: "clear" }), "Cleared both sides.");
      patchTradeDraft();
      const search = document.getElementById("trade-talk-input");
      if (search) {
        search.value = "";
        tradeSearch.current?.refresh();
      }
      announceDraftEdit("Cleared both sides. Restore draft brings it back.");
      // The button is gone with the trade. Restore draft is the likely next key.
      refocusCalc(el.calculatorShell?.querySelector('[data-action="draft-restore"]'), FIRST_CALC_SEARCH);
      break;
    }
    case "draft-swap": {
      setDraft(reduceDraft(state.valueCalc, { type: "swap" }));
      renderTradeDraft();
      announceDraftEdit("Swapped sides.");
      refocusCalc(el.calculatorShell?.querySelector('[data-action="draft-swap"]'), FIRST_CALC_SEARCH);
      break;
    }
    case "draft-restore": {
      if (!draftReplaced) return;
      const previous = draftReplaced.draft;
      setDraftReplaced(isDraftEmpty(state.valueCalc) ? null : { draft: state.valueCalc, note: "Switched drafts." });
      setDraft(previous, { keepNotice: true });
      renderTradeDraft();
      announceDraftEdit("Restored your draft.");
      refocusCalc(null, FIRST_CALC_SEARCH);
      break;
    }
    case "draft-dismiss": {
      setDraftReplaced(null);
      patchTradeDraft();
      refocusCalc(null, FIRST_CALC_SEARCH);
      break;
    }
    case "draft-connect": {
      openConnectPrompt();
      break;
    }
    case "draft-use-league-pick": {
      const uid = target.dataset.uid;
      const item = [...state.valueCalc.left, ...state.valueCalc.right].find((entry) => String(entry.uid) === String(uid));
      const asset = (state.normalizedRosters || []).flatMap((roster) => roster.assets || []).find((entry) => entry.assetId === target.dataset.assetId);
      if (!item || !asset) break;
      setDraft(useLeaguePick(state.valueCalc, uid, asset, state.leagueId));
      renderTradeDraft();
      break;
    }
    case "calc-copy": {
      copyTextToClipboard(target.dataset.offer || "").then((copied) => {
        const feedback = document.querySelector("#calc-copy-feedback");
        if (!feedback) return;
        feedback.textContent = copied ? "Copied" : "Copy failed";
        feedback.classList.remove("hidden");
        setTimeout(() => feedback.classList.add("hidden"), 1600);
      });
      break;
    }
    default:
      break;
  }
}

function handleWorkspaceChange(event) {
  const target = event.target.closest("[data-change]");
  if (!target) return;
  switch (target.dataset.change) {
    case "lens-roster": {
      setLensRoster(target.value);
      renderActivePage();
      updateUrlState({ mode: "replace" });
      break;
    }
    case "pick-slot": {
      const { side, uid } = target.dataset;
      const draft = state.valueCalc;
      const item = draft[side]?.find(entry => entry.uid === uid);
      if (!item || !pickSlotOptions(item, draftBasis()).some(choice => choice.id === target.value)) break;
      const assetId = target.value;
      const name = draftBasis().nameMap[assetId] || formatGenericPickAssetLabel(assetId);
      const shared = activeSharedTrade(draft);
      if (shared) startSharedCounteroffer();
      setDraft(reduceDraft(draft, { type: "change-pick", side, uid: item.uid, assetId, name }));
      // setDraft saved the original share in history. Returning the pick to
      // its original range in this copy should leave the editor open.
      if (shared) {
        state.sharedTrade = null;
        state.sentShare = null;
      }
      patchTradeDraft();
      const select = el.calculatorShell?.querySelector(`[data-change="pick-slot"][data-uid="${CSS.escape(uid)}"]`);
      if (select) {
        select.closest("details").open = true;
        select.focus();
      }
      announceDraftEdit(`Changed pick to ${name}.`);
      break;
    }
    case "draft-partner": {
      const partner = Number(target.value);
      setDraft({ ...state.valueCalc, partnerRosterId: Number.isFinite(partner) && partner > 0 ? partner : null });
      patchTradeDraft();
      // Show the chosen team's roster in the add box.
      const input = document.getElementById("trade-talk-input");
      if (input && partner > 0) {
        input.value = "";
        input.focus({ preventScroll: true });
        tradeSearch.current?.refresh();
      }
      break;
    }
    default:
      break;
  }
}

// ---------------------------------------------------------------------------
// History: Hall, Seasons, Records
// ---------------------------------------------------------------------------

function buildSeasonSnapshot(entry, tradeBucket = null) {
  if (!entry?.league || !Array.isArray(entry.rosters) || entry.rosters.length === 0) return null;
  const standings = buildSeasonStandings(entry);
  if (standings.length === 0) return null;

  const regularLeader = standings.slice().sort(compareRegularSeasonRows)[0] || null;
  const pointsLeader = standings.slice().sort((a, b) => b.points - a.points || compareRegularSeasonRows(a, b))[0] || null;
  const potentialPointsLeader = standings.slice().sort((a, b) => b.potentialPoints - a.potentialPoints || compareRegularSeasonRows(a, b))[0] || null;
  const champion = standings.find((row) => row.playoffFinish === 1)
    || (!entry.isCurrent ? standings[0] : null);
  const runnerUp = standings.find((row) => row.playoffFinish === 2) || null;
  const cellar = standings[standings.length - 1] || null;
  const points = standings.map((row) => row.points).filter((value) => Number.isFinite(value) && value > 0);
  const maxPoints = points.length ? Math.max(...points) : 0;
  const minPoints = points.length ? Math.min(...points) : 0;
  const scoringSpread = Math.max(0, maxPoints - minPoints);
  const parityScore = maxPoints > 0 ? clamp(Math.round(100 - (scoringSpread / maxPoints * 100)), 1, 99) : 0;
  const consolationWinner = buildConsolationWinner(entry);
  const status = String(entry.league?.status || "").replace(/_/g, " ");

  return {
    leagueId: String(entry.leagueId || ""),
    season: String(entry.season || entry.league?.season || ""),
    isCurrent: Boolean(entry.isCurrent),
    isComplete: String(entry.league?.status || "").toLowerCase() === "complete",
    statusLabel: status || (entry.isCurrent ? "current" : "archived"),
    standings,
    champion,
    runnerUp,
    regularLeader,
    pointsLeader,
    potentialPointsLeader,
    consolationWinner,
    cellar,
    scoringAverage: points.length ? Math.round(average(points)) : 0,
    scoringSpread: Math.round(scoringSpread),
    parityScore,
    tradeCount: tradeBucket?.tradeCount || 0,
    movedAssetCount: tradeBucket?.movedAssetCount || 0,
    movedValue: roundPrice(tradeBucket?.movedValue || 0),
    tradedPickCount: Array.isArray(entry.tradedPicks) ? entry.tradedPicks.length : 0,
    playoffTeams: Number(entry.league?.settings?.playoff_teams || 0),
    rosterCount: standings.length,
  };
}

function buildSeasonStandings(entry) {
  const userById = new Map((entry.users || []).map((user) => [String(user.user_id), user]));
  const bracketFinishMap = buildBracketFinishMap(entry.winnersBracket);
  const rows = (entry.rosters || []).map((roster) => {
    const rosterId = normalizeRosterIdKey(roster?.roster_id);
    const identity = resolveRosterIdentity(getFranchiseIndex(), {
      userId: ownerIdFromRoster(roster),
      leagueId: entry.leagueId,
      rosterId,
    });
    const user = identity.userId ? userById.get(identity.userId) : null;
    const managerName = displayNameForUser(user, identity.managerName);
    const explicitRank = extractRosterFinishRank(roster);
    return {
      roster,
      rosterId,
      userId: identity.userId,
      managerKey: identity.managerKey,
      managerName,
      wins: Number(roster?.settings?.wins || 0),
      losses: Number(roster?.settings?.losses || 0),
      ties: Number(roster?.settings?.ties || 0),
      points: extractRosterDecimalStat(roster, "fpts", "fpts_decimal"),
      potentialPoints: extractRosterDecimalStat(roster, "ppts", "ppts_decimal"),
      pointsAgainst: extractRosterDecimalStat(roster, "fpts_against", "fpts_against_decimal"),
      playoffFinish: bracketFinishMap.get(rosterId) || null,
      explicitRank,
      regularRank: null,
      finishRank: null,
    };
  });

  rows.slice().sort(compareRegularSeasonRows).forEach((row, index) => {
    row.regularRank = index + 1;
  });
  rows.forEach((row) => {
    row.finishRank = row.playoffFinish || row.explicitRank || row.regularRank || null;
  });

  return rows.sort(compareSeasonFinishRows);
}

function buildBracketFinishMap(winnersBracket = []) {
  const finishMap = new Map();
  winnersBracket.forEach((match) => {
    const place = Number(match?.p);
    if (!Number.isFinite(place) || place <= 0) return;
    const winnerId = normalizeRosterIdKey(match?.w);
    const loserId = normalizeRosterIdKey(match?.l);
    if (winnerId) finishMap.set(winnerId, Math.min(finishMap.get(winnerId) || place, place));
    if (loserId) finishMap.set(loserId, Math.min(finishMap.get(loserId) || place + 1, place + 1));
  });
  return finishMap;
}

function buildConsolationWinner(entry) {
  const titleMatch = (entry.losersBracket || []).find((match) => Number(match?.p) === 1 && match?.w != null);
  if (!titleMatch) return null;
  return getHistoryRosterInfo(entry.leagueId, titleMatch.w);
}

function compareRegularSeasonRows(a, b) {
  return b.wins - a.wins
    || a.losses - b.losses
    || b.ties - a.ties
    || b.points - a.points
    || b.potentialPoints - a.potentialPoints
    || Number(a.rosterId) - Number(b.rosterId)
    || String(a.rosterId).localeCompare(String(b.rosterId));
}

function compareSeasonFinishRows(a, b) {
  return (a.finishRank || 999) - (b.finishRank || 999)
    || compareRegularSeasonRows(a, b);
}

function getHistoryEntryByLeagueId(leagueId) {
  const key = String(leagueId || "");
  return state.leagueHistory.find((entry) => String(entry.leagueId) === key) || null;
}

function getHistoryRosterInfo(leagueId, rosterId) {
  const rosterKey = normalizeRosterIdKey(rosterId);
  if (!rosterKey) return null;
  const entry = getHistoryEntryByLeagueId(leagueId) || (String(leagueId || "") === String(state.leagueId) ? state.leagueHistory.find((item) => item.isCurrent) : null);
  const source = entry || {
    leagueId: state.leagueId,
    users: state.users,
    rosters: state.rosters,
  };
  const roster = (source.rosters || []).find((item) => normalizeRosterIdKey(item?.roster_id) === rosterKey);
  const identity = resolveRosterIdentity(getFranchiseIndex(), {
    userId: ownerIdFromRoster(roster),
    leagueId: source.leagueId || leagueId,
    rosterId: rosterKey,
  });
  if (identity.userId) {
    return {
      rosterId: rosterKey,
      userId: identity.userId,
      managerKey: identity.managerKey,
      managerName: identity.managerName,
    };
  }
  if (!roster) {
    const currentRoster = state.normalizedRosters.find((item) => normalizeRosterIdKey(item.rosterId) === rosterKey);
    if (currentRoster) {
      return {
        rosterId: rosterKey,
        userId: currentRoster.manager.userId,
        managerKey: buildManagerKey(currentRoster.manager.userId, state.leagueId, rosterKey),
        managerName: currentRoster.manager.displayName,
      };
    }
  }
  return {
    rosterId: rosterKey,
    userId: identity.userId,
    managerKey: identity.managerKey,
    managerName: identity.managerName,
  };
}

function franchiseCacheKey() {
  return [
    state.leagueId,
    (state.rosters || []).map((roster) => `${roster.roster_id}:${roster.owner_id}`).join(","),
    (state.leagueHistory || []).map((entry) => (
      `${entry.leagueId}:${(entry.rosters || []).map((roster) => `${roster.roster_id}:${roster.owner_id}`).join("-")}`
    )).join("|"),
  ].join("::");
}

function getFranchiseIndex() {
  const key = franchiseCacheKey();
  if (franchiseIndexCache.key === key && franchiseIndexCache.index) return franchiseIndexCache.index;
  const users = [
    ...(state.users || []),
    ...(state.leagueHistory || []).flatMap((entry) => entry.users || []),
  ];
  const index = buildFranchiseIndex({
    currentRosters: state.rosters,
    historyEntries: state.leagueHistory,
    users,
    currentLeagueId: state.leagueId,
  });
  franchiseIndexCache = { key, index };
  return index;
}

function buildManagerKey(userId, leagueId, rosterId) {
  return resolveRosterIdentity(getFranchiseIndex(), { userId, leagueId, rosterId }).managerKey;
}

function extractRosterDecimalStat(roster, wholeKey, decimalKey) {
  const settings = roster?.settings || {};
  return sleeperPoints(settings[wholeKey], settings[decimalKey]) ?? 0;
}

function average(values) {
  const numericValues = values.filter(Number.isFinite);
  if (numericValues.length === 0) return 0;
  return numericValues.reduce((sum, value) => sum + value, 0) / numericValues.length;
}

function buildLeaguePowerContext({ league, rosters, values, metricsByRosterId = null }) {
  const resolvedMetrics = metricsByRosterId || new Map();
  if (!metricsByRosterId) {
    rosters.forEach((roster) => {
      resolvedMetrics.set(roster.rosterId, evaluateRosterStrength(roster, values, league));
    });
  }

  const ranks = rankRosterMetrics(resolvedMetrics);
  // Count mandatory seats even if a roster leaves one empty. For a flex
  // seat, use the position actually selected by the optimal dynasty lineup.
  const occupied = new Map();
  for (const { lineup } of resolvedMetrics.values()) {
    for (const { slot, asset } of lineup) {
      const allowed = getAllowedPositionsForSlot(slot);
      const position = allowed.size === 1 ? allowed.values().next().value
        : playerPositionsForAsset(asset).find(pos => allowed.has(pos));
      if (position) occupied.set(position, (occupied.get(position) || 0) + 1);
    }
  }
  const positions = ["QB", "RB", "WR", "TE"].filter(position => occupied.has(position));
  const positionPools = new Map();
  const pickValues = rosters.map((roster) => summarizeRosterAssets(roster, values).pickValue);
  const positionValuesByPosition = new Map();

  positions.forEach((position) => {
    const seats = occupied.get(position);
    const demand = Math.max(1, Math.round(seats / rosters.length));
    const rooms = rosters.map(roster => rankedPositionPrices(roster, values, position));
    positionPools.set(position, { demand, cutoff: positionalStarterCutoff(rooms, seats) });
    positionValuesByPosition.set(position, rooms.map(room => sumPositionStarters(room, demand)));
  });

  return {
    league,
    rosters,
    values,
    metricsByRosterId: resolvedMetrics,
    ranks,
    totalTeams: rosters.length,
    starterValues: [...resolvedMetrics.values()].map((metrics) => metrics.starterValue),
    benchValues: [...resolvedMetrics.values()].map((metrics) => metrics.benchValue),
    totalValues: [...resolvedMetrics.values()].map((metrics) => metrics.totalValue),
    pickValues,
    positions,
    positionValuesByPosition,
    positionPools,
  };
}

function buildTeamPowerProfile({ roster, values, league, context, metrics = null, rank = null }) {
  const resolvedMetrics = metrics || context.metricsByRosterId.get(roster.rosterId) || evaluateRosterStrength(roster, values, league);
  const resolvedRank = rank || context.ranks.get(roster.rosterId) || context.totalTeams;
  const assetSummary = summarizeRosterAssets(roster, values);
  const positionSummaries = context.positions.map((position) =>
    buildPositionPowerSummary(roster, values, context, position)
  );
  const strongestPosition = positionSummaries.slice().sort((a, b) => b.percentile - a.percentile)[0] || null;
  const weakestPosition = positionSummaries
    .filter((row) => !row.covered)
    .sort((a, b) => a.percentile - b.percentile)[0] || null;
  const starterPercentile = percentileFromValues(context.starterValues, resolvedMetrics.starterValue);
  const benchPercentile = percentileFromValues(context.benchValues, resolvedMetrics.benchValue);
  const totalPercentile = percentileFromValues(context.totalValues, resolvedMetrics.totalValue);
  const pickPercentile = percentileFromValues(context.pickValues, assetSummary.pickValue);
  const rankPercentile = context.totalTeams > 1 ? (context.totalTeams - resolvedRank) / (context.totalTeams - 1) : 1;
  const balancePercentile = positionSummaries.length
    ? positionSummaries.reduce((sum, entry) => sum + entry.percentile, 0) / positionSummaries.length
    : 0.5;
  const timelineScore = calculateTimelineScore(assetSummary);
  const score = clamp(Math.round(
    44
      + starterPercentile * 30
      + rankPercentile * 8
      + totalPercentile * 10
      + benchPercentile * 4
      + pickPercentile * 3
      + balancePercentile * 2
      + timelineScore * 2
  ), 35, 99);
  const lane = classifyPowerLane({ rank: resolvedRank, totalTeams: context.totalTeams, score, assetSummary, pickPercentile });
  const grade = formatPowerGrade(score);

  return {
    rosterId: roster.rosterId,
    managerName: roster.manager.displayName,
    score,
    grade: grade.label,
    tierClass: grade.className,
    rank: resolvedRank,
    totalTeams: context.totalTeams,
    lane,
    laneLabel: lane.label,
    starterPercentile,
    pickPercentile,
    timelineScore,
    metrics: resolvedMetrics,
    assetSummary,
    positionSummaries,
    strongestPosition,
    weakestPosition,
    badges: buildPowerBadges({ score, lane, assetSummary, strongestPosition, weakestPosition }),
    componentLabels: {
      starter: `${ordinal(Math.round(starterPercentile * 100))} percentile`,
      bench: `${ordinal(Math.round(benchPercentile * 100))} percentile`,
      timeline: assetSummary.averageAge ? `${assetSummary.youthCount} youth / ${assetSummary.veteranCount} vets` : "age data limited",
    },
  };
}

function summarizeRosterAssets(roster, values) {
  const playerEntries = roster.assets
    .filter((asset) => asset.assetType === "player" && isTradeEligibleAsset(asset))
    .map((asset) => ({ asset, value: getAssetValue(asset, values) }))
    .filter((entry) => Number.isFinite(entry.value))
    .sort((a, b) => b.value - a.value || a.asset.name.localeCompare(b.asset.name));
  const pickEntries = roster.assets
    .filter((asset) => asset.assetType === "pick")
    .map((asset) => ({ asset, value: getAssetValue(asset, values) }))
    .filter((entry) => Number.isFinite(entry.value))
    .sort(compareOwnedPickValue);
  const topWeightedAgeEntries = playerEntries.slice(0, 12).filter((entry) => Number.isFinite(playerAgeForAsset(entry.asset)));
  const totalAgeWeight = topWeightedAgeEntries.reduce((sum, entry) => sum + Math.max(0.01, entry.value), 0);
  const averageAge = totalAgeWeight > 0
    ? topWeightedAgeEntries.reduce((sum, entry) => sum + playerAgeForAsset(entry.asset) * Math.max(0.01, entry.value), 0) / totalAgeWeight
    : null;
  const teamStack = buildTopTeamStack(playerEntries);

  return {
    playerValue: playerEntries.reduce((sum, entry) => sum + entry.value, 0),
    pickValue: pickEntries.reduce((sum, entry) => sum + entry.value, 0),
    playerCount: playerEntries.length,
    pickCount: pickEntries.length,
    firstRoundPickCount: pickEntries.filter((entry) => isFirstRoundPick(entry.asset)).length,
    youthCount: playerEntries.filter((entry) => isYouthAsset(entry.asset)).length,
    veteranCount: playerEntries.filter((entry) => isVeteranAsset(entry.asset)).length,
    injuredCount: playerEntries.filter((entry) => isInjuryFlaggedAsset(entry.asset)).length,
    averageAge,
    averageAgeLabel: Number.isFinite(averageAge) ? `${averageAge.toFixed(1)}y` : "N/A",
    topPlayers: playerEntries.slice(0, 5),
    topPicks: pickEntries.slice(0, 4),
    leadFirst: chooseLeadPick(pickEntries.filter((entry) => isFirstRoundPick(entry.asset))),
    teamStack,
  };
}

function buildTopTeamStack(playerEntries) {
  const byTeam = new Map();
  playerEntries.slice(0, 14).forEach((entry) => {
    const team = String(entry.asset.raw?.team || "").trim().toUpperCase();
    if (!team || team === "FA") return;
    if (!byTeam.has(team)) byTeam.set(team, []);
    byTeam.get(team).push(entry);
  });
  const stacks = [...byTeam.entries()]
    .map(([team, entries]) => ({
      team,
      entries,
      value: entries.reduce((sum, entry) => sum + entry.value, 0),
    }))
    .filter((stack) => stack.entries.length >= 2)
    .sort((a, b) => b.value - a.value || b.entries.length - a.entries.length);
  return stacks[0] || null;
}

function isInjuryFlaggedAsset(asset) {
  if (asset.assetType !== "player") return false;
  const injuryStatus = String(asset.raw?.injury_status || "").trim();
  const status = String(asset.raw?.status || "").trim().toLowerCase();
  return Boolean(injuryStatus) || status.includes("injured") || status.includes("ir") || status.includes("pup");
}

function rankedPositionPrices(roster, values, position) {
  return roster.assets
    .filter(asset => asset.assetType === "player" && playerPositionsForAsset(asset).includes(position))
    .map(asset => getAssetValue(asset, values))
    .filter(value => Number.isFinite(value) && value > 0)
    .sort((a, b) => b - a);
}

function sumPositionStarters(prices, demand) {
  return prices.slice(0, demand).reduce((sum, value) => sum + value, 0);
}

function buildPositionPowerSummary(roster, values, context, position) {
  const { demand, cutoff } = context.positionPools.get(position);
  const prices = rankedPositionPrices(roster, values, position);
  const value = sumPositionStarters(prices, demand);
  const covered = prices.length >= demand && prices[demand - 1] >= cutoff;
  const percentile = percentileFromValues(context.positionValuesByPosition.get(position) || [], value);
  const rank = rankValueDescending(context.positionValuesByPosition.get(position) || [], value);
  // The rank decides the word. A covered room used to read "stable" even at
  // 12th of 12, beside a Next move that says to upgrade it.
  // Plain words: "edge" alone did not say what it was an edge in.
  const label = percentile >= 0.72
    ? "Strength"
    : percentile <= 0.42
      ? (covered ? "Starters covered, upgrade target" : "Upgrade target")
      : "Middle of the league";
  return {
    position,
    value,
    covered,
    percentile,
    rank,
    rankLabel: `${ordinal(rank)} / ${context.totalTeams}`,
    label: `${label} · starters worth ${formatNumber(value)}`,
  };
}

function percentileFromValues(values, value) {
  const numericValues = values.filter(Number.isFinite);
  if (numericValues.length === 0 || !Number.isFinite(value)) return 0.5;
  if (numericValues.length === 1) return 1;
  const minValue = Math.min(...numericValues);
  const maxValue = Math.max(...numericValues);
  if (minValue === maxValue) return maxValue <= 0 ? 0 : 0.5;
  const belowOrEqual = numericValues.filter((entry) => entry <= value).length;
  return clamp(belowOrEqual / numericValues.length, 0, 1);
}

function rankValueDescending(values, value) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => b - a);
  const index = sorted.findIndex((entry) => entry <= value);
  return index >= 0 ? index + 1 : sorted.length || 1;
}

function calculateTimelineScore(assetSummary) {
  if (!Number.isFinite(assetSummary.averageAge)) return 0.5;
  const ageScore = clamp((28.8 - assetSummary.averageAge) / 7, 0, 1);
  const youthScore = clamp(assetSummary.youthCount / Math.max(5, assetSummary.playerCount * 0.28), 0, 1);
  return ageScore * 0.55 + youthScore * 0.45;
}

function classifyPowerLane({ rank, totalTeams, score, assetSummary, pickPercentile }) {
  const topTier = Math.max(1, Math.ceil(totalTeams / 3));
  const bottomTierStart = Math.max(1, totalTeams - topTier + 1);

  if (rank <= topTier && score >= 82) {
    if (assetSummary.averageAge >= 27.8 && pickPercentile <= 0.35) {
      return { id: "fragile-contender", label: "Contender, thin depth" };
    }
    return { id: "contender", label: "Contender" };
  }
  if (rank >= bottomTierStart && (pickPercentile >= 0.58 || assetSummary.youthCount >= assetSummary.veteranCount)) {
    return { id: "rebuild", label: "Rebuilding well" };
  }
  if (score >= 78) return { id: "playoff-hunter", label: "Playoff team" };
  return { id: "middle", label: "Middle of the pack" };
}








function describeLeagueFormat(league) {
  return marketCaveat(league) || "12-team Superflex dynasty · 1 point per catch";
}



function isTradeEligibleAsset(asset) {
  if (!asset) return false;
  if (asset.assetType === "pick") return true;
  if (asset.assetType !== "player") return false;

  const positions = playerPositionsForAsset(asset);
  if (positions.length === 0) return true;
  return !positions.some((position) => position === "K" || position === "DEF");
}

function pruneSelectedOutgoingAssets() {
  const meRoster = getMyRoster();
  if (!meRoster) {
    state.selectedOutgoingAssetIds.clear();
    return;
  }

  const validAssetIds = new Set(meRoster.assets.filter(isTradeEligibleAsset).map((asset) => asset.assetId));
  state.selectedOutgoingAssetIds = new Set(
    [...state.selectedOutgoingAssetIds].filter(
      (assetId) => validAssetIds.has(assetId) && !state.excludedOutgoingAssetIds.has(assetId)
    )
  );
}

function pruneExcludedOutgoingAssets() {
  const meRoster = getMyRoster();
  if (!meRoster) {
    state.excludedOutgoingAssetIds.clear();
    return;
  }

  const validAssetIds = new Set(meRoster.assets.filter(isTradeEligibleAsset).map((asset) => asset.assetId));
  state.excludedOutgoingAssetIds = new Set(
    [...state.excludedOutgoingAssetIds].filter((assetId) => validAssetIds.has(assetId))
  );
}


















// --- Shop a player -------------------------------------------------------










function enrichTradeIdea({ idea, myRoster, theirRoster, values, leagueStrengthBaseline, includePowerUpgrade = true }) {
  const impactAnalysis = leagueStrengthBaseline
    ? buildTradeImpactAnalysis({
      baseline: leagueStrengthBaseline,
      league: state.league,
      rosters: state.normalizedRosters,
      myRoster,
      theirRoster,
      myAssets: idea.myAssets,
      theirAssets: idea.theirAssets,
      values,
    })
    : null;
  if (!includePowerUpgrade) {
    return {
      ...idea,
      impactAnalysis,
      powerUpgrade: null,
    };
  }
  const powerUpgrade = leagueStrengthBaseline
    ? buildTradePowerUpgrade({
      baseline: leagueStrengthBaseline,
      league: state.league,
      rosters: state.normalizedRosters,
      myRoster,
      myAssets: idea.myAssets,
      theirAssets: idea.theirAssets,
      values,
    })
    : null;
  const enriched = {
    ...idea,
    closestEvenPick: findClosestValuationPick(
      idea.evenValue,
      values,
      state.valueNameMap
    ),
    impactAnalysis,
    powerUpgrade,
  };

  return {
    ...enriched,
    tags: enriched.tags?.length ? enriched.tags : buildFallbackTradeTags(enriched),
    summary: enriched.summary || buildFallbackTradeSummary(enriched),
    pitch: enriched.pitch || buildFallbackTradePitch(enriched),
  };
}

function formatAssetNameList(assets) {
  return assets.map((asset) => asset.name).join(", ");
}

function leagueBoardCacheKey(rosters = state.normalizedRosters) {
  const rosterSig = (rosters || [])
    .map((roster) => `${roster.rosterId}:${(roster.assets || []).map((asset) => asset.assetId).join(",")}`)
    .join("|");
  return [
    state.league?.league_id || state.leagueId || "",
    valuationCacheVersion(),
    state.playerMetadataLoaded ? "players" : "names",
    rosterSig,
  ].join("::");
}

function peekLeaguePowerBoard() {
  const key = leagueBoardCacheKey();
  if (powerBoardCache.key === key && powerBoardCache.profiles && powerBoardCache.context) return powerBoardCache;
  return null;
}

function getLeaguePowerBoard() {
  if (!state.league || state.normalizedRosters.length === 0) {
    return { key: "", profiles: [], context: null };
  }
  const key = leagueBoardCacheKey();
  if (powerBoardCache.key === key && powerBoardCache.profiles && powerBoardCache.context) return powerBoardCache;
  const baseline = getCachedLeagueStrengthBaseline({
    league: state.league,
    rosters: state.normalizedRosters,
    values: state.values,
  });
  const context = buildLeaguePowerContext({
    league: state.league,
    rosters: state.normalizedRosters,
    values: state.values,
    metricsByRosterId: baseline.metricsByRosterId,
  });
  const profiles = state.normalizedRosters
    .map((roster) => buildTeamPowerProfile({
      roster,
      values: state.values,
      league: state.league,
      context,
      metrics: baseline.metricsByRosterId.get(roster.rosterId),
      rank: context.ranks.get(roster.rosterId),
    }))
    .sort((a, b) => b.score - a.score || a.rank - b.rank || a.managerName.localeCompare(b.managerName));
  powerBoardCache.key = key;
  powerBoardCache.profiles = profiles;
  powerBoardCache.context = context;
  return powerBoardCache;
}

function getCachedLeagueStrengthBaseline({ league, rosters, values } = {}) {
  const resolvedLeague = league || state.league;
  const resolvedRosters = rosters || state.normalizedRosters;
  const resolvedValues = values || state.values;
  const rosterSig = (resolvedRosters || [])
    .map((roster) => `${roster.rosterId}:${(roster.assets || []).map((asset) => asset.assetId).join(",")}`)
    .join("|");
  const key = [
    resolvedLeague?.league_id || state.leagueId || "",
    valuationCacheVersion(),
    state.playerMetadataLoaded ? "players" : "names",
    rosterSig,
  ].join("::");
  if (leagueStrengthCache.key === key && leagueStrengthCache.baseline) return leagueStrengthCache.baseline;
  const baseline = buildLeagueStrengthBaseline({
    league: resolvedLeague,
    rosters: resolvedRosters,
    values: resolvedValues,
  });
  leagueStrengthCache.key = key;
  leagueStrengthCache.baseline = baseline;
  return baseline;
}

// My Team stat strip: each total ranked against the league, from the same
// baseline the trade team impact uses, so "Starters 1st" means the same thing.
function teamStripRanks(roster, values) {
  const rosters = state.normalizedRosters || [];
  if (rosters.length < 2) return null;
  const baseline = getCachedLeagueStrengthBaseline({ league: state.league, rosters, values });
  const rows = rosters.map((team) => {
    const metrics = baseline.metricsByRosterId.get(team.rosterId);
    const ages = (metrics?.lineup || []).map((entry) => entry.asset && playerAgeForAsset(entry.asset)).filter(Number.isFinite);
    return {
      rosterId: String(team.rosterId),
      total: Number(metrics?.totalValue) || 0,
      bench: Number(metrics?.benchValue) || 0,
      picks: summarizeRosterAssets(team, values).pickValue,
      starterAge: ages.length ? ages.reduce((sum, value) => sum + value, 0) / ages.length : NaN,
    };
  });
  const rankBy = (key) => {
    const order = rows.slice().sort((a, b) => b[key] - a[key]);
    return order.findIndex((row) => row.rosterId === String(roster.rosterId)) + 1 || null;
  };
  const mine = rows.find((row) => row.rosterId === String(roster.rosterId));
  const ages = rows.map((row) => row.starterAge).filter(Number.isFinite);
  return {
    teams: rosters.length,
    starterRank: baseline.ranks.get(roster.rosterId) || null,
    totalRank: rankBy("total"),
    benchRank: rankBy("bench"),
    pickRank: rankBy("picks"),
    starterAge: mine?.starterAge,
    leagueStarterAge: ages.length ? ages.reduce((sum, value) => sum + value, 0) / ages.length : NaN,
  };
}

function buildLeagueStrengthBaseline({ league, rosters, values }) {
  const metricsByRosterId = new Map();
  rosters.forEach((roster) => {
    metricsByRosterId.set(roster.rosterId, evaluateRosterStrength(roster, values, league));
  });

  return {
    metricsByRosterId,
    ranks: rankRosterMetrics(metricsByRosterId),
  };
}

function buildTradeImpactAnalysis({ baseline, league, rosters, myRoster, theirRoster, myAssets, theirAssets, values }) {
  const totalTeams = rosters.length || state.normalizedRosters.length || 0;
  const myBeforeMetrics = baseline.metricsByRosterId.get(myRoster.rosterId);
  const theirBeforeMetrics = baseline.metricsByRosterId.get(theirRoster.rosterId);
  const myAfterRoster = buildRosterAfterTrade(myRoster, theirAssets, myAssets);
  const theirAfterRoster = buildRosterAfterTrade(theirRoster, myAssets, theirAssets);
  const myAfterMetrics = evaluateRosterStrength(myAfterRoster, values, league);
  const theirAfterMetrics = evaluateRosterStrength(theirAfterRoster, values, league);

  const afterMetricsByRosterId = new Map(baseline.metricsByRosterId);
  afterMetricsByRosterId.set(myRoster.rosterId, myAfterMetrics);
  afterMetricsByRosterId.set(theirRoster.rosterId, theirAfterMetrics);

  const afterRanks = rankRosterMetrics(afterMetricsByRosterId);
  const mySide = buildTradeImpactSide({
    title: "You",
    managerName: myRoster.manager.displayName,
    beforeMetrics: myBeforeMetrics,
    afterMetrics: myAfterMetrics,
    beforeRank: baseline.ranks.get(myRoster.rosterId) || state.normalizedRosters.length,
    afterRank: afterRanks.get(myRoster.rosterId) || state.normalizedRosters.length,
    totalTeams,
  });
  const theirSide = buildTradeImpactSide({
    title: "Them",
    managerName: theirRoster.manager.displayName,
    beforeMetrics: theirBeforeMetrics,
    afterMetrics: theirAfterMetrics,
    beforeRank: baseline.ranks.get(theirRoster.rosterId) || state.normalizedRosters.length,
    afterRank: afterRanks.get(theirRoster.rosterId) || state.normalizedRosters.length,
    totalTeams,
  });

  return {
    mySide,
    theirSide,
    overallSummary: buildOverallTradeImpactSummary(mySide, theirSide),
  };
}

function buildTradePowerUpgrade({ baseline, league, rosters, myRoster, myAssets, theirAssets, values }) {
  const beforeContext = buildLeaguePowerContext({
    league,
    rosters,
    values,
    metricsByRosterId: baseline.metricsByRosterId,
  });
  const beforeProfile = buildTeamPowerProfile({
    roster: myRoster,
    values,
    league,
    context: beforeContext,
    metrics: baseline.metricsByRosterId.get(myRoster.rosterId),
    rank: baseline.ranks.get(myRoster.rosterId),
  });
  const afterRoster = buildRosterAfterTrade(myRoster, theirAssets, myAssets);
  const afterMetricsByRosterId = new Map(baseline.metricsByRosterId);
  afterMetricsByRosterId.set(myRoster.rosterId, evaluateRosterStrength(afterRoster, values, league));
  const afterRanks = rankRosterMetrics(afterMetricsByRosterId);
  const afterContext = buildLeaguePowerContext({
    league,
    rosters,
    values,
    metricsByRosterId: afterMetricsByRosterId,
  });
  const afterProfile = buildTeamPowerProfile({
    roster: afterRoster,
    values,
    league,
    context: afterContext,
    metrics: afterMetricsByRosterId.get(myRoster.rosterId),
    rank: afterRanks.get(myRoster.rosterId),
  });
  const delta = afterProfile.score - beforeProfile.score;

  return {
    before: beforeProfile,
    after: afterProfile,
    delta,
    xp: calculateTradeXp({ beforeProfile, afterProfile, delta }),
    badges: buildTradePowerBadges({ beforeProfile, afterProfile, delta, myAssets, theirAssets }),
    summary: buildTradePowerSummary({ beforeProfile, afterProfile, delta }),
  };
}



function formatPowerGrade(score) {
  if (score >= 95) return { label: "S", className: "elite" };
  if (score >= 90) return { label: "A+", className: "elite" };
  if (score >= 84) return { label: "A", className: "strong" };
  if (score >= 78) return { label: "B+", className: "strong" };
  if (score >= 70) return { label: "B", className: "" };
  if (score >= 62) return { label: "C", className: "watch" };
  return { label: "D", className: "watch" };
}

function buildPowerBadges({ score, lane, assetSummary, strongestPosition, weakestPosition }) {
  const badges = [lane.label];
  if (score >= 90) badges.push("Title Threat");
  if (strongestPosition?.percentile >= 0.75) badges.push(`${strongestPosition.position} Edge`);
  if (weakestPosition?.percentile <= 0.28) badges.push(`${weakestPosition.position} Quest`);
  if (assetSummary.firstRoundPickCount >= 3) badges.push("Pick Hoarder");
  if (assetSummary.youthCount >= 7) badges.push("Youth Core");
  if (assetSummary.teamStack) badges.push(`${assetSummary.teamStack.team} Stack`);
  return [...new Set(badges)].slice(0, 5);
}

function calculateTradeXp({ beforeProfile, afterProfile, delta }) {
  const rankGain = Math.max(0, beforeProfile.rank - afterProfile.rank);
  const starterGain = Math.max(0, afterProfile.metrics.starterValue - beforeProfile.metrics.starterValue);
  const base = delta > 0 ? 120 : 45;
  return Math.round(base + Math.max(0, delta) * 95 + rankGain * 160 + Math.min(900, starterGain * 18));
}

function buildTradePowerBadges({ beforeProfile, afterProfile, delta, myAssets, theirAssets }) {
  const badges = [];
  if (delta >= 5) badges.push("Major Power-Up");
  if (delta > 0 && delta < 5) badges.push("Roster Buff");
  if (afterProfile.rank < beforeProfile.rank) badges.push(`Rank +${beforeProfile.rank - afterProfile.rank}`);
  if (afterProfile.metrics.starterValue > beforeProfile.metrics.starterValue + 3) badges.push("Lineup Boost");
  if (afterProfile.assetSummary.pickValue > beforeProfile.assetSummary.pickValue + 8) badges.push("Draft picks up");
  if (theirAssets.length < myAssets.length) badges.push("Consolidation");
  if (theirAssets.length > myAssets.length) badges.push("Depth Gain");
  if (afterProfile.weakestPosition?.position !== beforeProfile.weakestPosition?.position) badges.push("Hole Patched");
  if (badges.length === 0) badges.push(delta >= 0 ? "Clean Value" : "Risk-Reward");
  return badges.slice(0, 5);
}

function buildTradePowerSummary({ beforeProfile, afterProfile, delta }) {
  const parts = [];
  parts.push(delta > 0
    ? `adds ${delta} power point${delta === 1 ? "" : "s"}`
    : delta < 0
      ? `costs ${Math.abs(delta)} power point${Math.abs(delta) === 1 ? "" : "s"}`
      : ("keeps your power score flat"));

  if (afterProfile.rank < beforeProfile.rank) {
    parts.push(`lineup rank climbs from ${ordinal(beforeProfile.rank)} to ${ordinal(afterProfile.rank)}`);
  } else if (afterProfile.rank > beforeProfile.rank) {
    parts.push(`lineup rank falls from ${ordinal(beforeProfile.rank)} to ${ordinal(afterProfile.rank)}`);
  } else {
    parts.push(`lineup rank stays ${ordinal(afterProfile.rank)}`);
  }

  const starterDelta = roundPrice(afterProfile.metrics.starterValue - beforeProfile.metrics.starterValue);
  if (starterDelta !== 0) {
    parts.push(`starters ${starterDelta > 0 ? "gain" : "lose"} ${formatNumber(Math.abs(starterDelta))}`);
  }

  return `This trade ${parts.join(", ")}.`;
}

function buildTradeImpactSide({ title, managerName, beforeMetrics, afterMetrics, beforeRank, afterRank, totalTeams }) {
  const starterDelta = roundPrice(afterMetrics.starterValue - beforeMetrics.starterValue);
  const benchDelta = roundPrice(afterMetrics.benchValue - beforeMetrics.benchValue);
  const totalDelta = roundPrice(afterMetrics.totalValue - beforeMetrics.totalValue);
  const verdict = classifyTradeImpact({ starterDelta, beforeRank, afterRank, totalDelta });

  return {
    title,
    managerName,
    verdictLabel: verdict.label,
    verdictClass: verdict.className,
    summary: buildTradeImpactSummary({ beforeRank, afterRank, starterDelta, benchDelta, totalDelta }),
    detailSummary: `${managerName} • ${formatStarterRank(beforeRank, totalTeams)} to ${formatStarterRank(afterRank, totalTeams)} starting lineup`,
    before: {
      ...beforeMetrics,
      rank: beforeRank,
      totalTeams,
    },
    after: {
      ...afterMetrics,
      rank: afterRank,
      totalTeams,
    },
  };
}

function formatStarterRank(rank, totalTeams) {
  if (!Number.isFinite(rank)) return "";
  if (!Number.isFinite(totalTeams) || totalTeams <= 0) return ordinal(rank);
  return `${ordinal(rank)}/${totalTeams}`;
}

function classifyTradeImpact({ starterDelta, beforeRank, afterRank, totalDelta }) {
  if (afterRank < beforeRank || starterDelta >= 3.5) {
    return { label: "Stronger starting lineup", className: "good" };
  }
  if (afterRank > beforeRank || starterDelta <= -3.5) {
    return { label: "Weaker starting lineup", className: "bad" };
  }
  if (totalDelta >= 3.5) {
    return { label: "More total value", className: "good" };
  }
  if (totalDelta <= -3.5) {
    return { label: "Paying a premium", className: "bad" };
  }
  return { label: "Mostly neutral", className: "" };
}

function buildTradeImpactSummary({ beforeRank, afterRank, starterDelta, benchDelta, totalDelta }) {
  const notes = [];

  if (afterRank < beforeRank) {
    notes.push(`starting lineup climbs from ${ordinal(beforeRank)} to ${ordinal(afterRank)}`);
  } else if (afterRank > beforeRank) {
    notes.push(`starting lineup falls from ${ordinal(beforeRank)} to ${ordinal(afterRank)}`);
  } else {
    notes.push(`starting lineup stays ${ordinal(afterRank)}`);
  }

  notes.push(buildDeltaPhrase("starters", starterDelta));
  notes.push(buildDeltaPhrase("bench", benchDelta));
  notes.push(buildDeltaPhrase("total value", totalDelta));

  const text = notes.slice(0, 3).join(", ");
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

function buildDeltaPhrase(label, delta) {
  if (delta === 0) return `${label} flat`;
  return `${label} ${delta > 0 ? "up" : "down"} ${formatNumber(Math.abs(delta))}`;
}

function buildOverallTradeImpactSummary(mySide, theirSide) {
  const myImproved = mySide.after.rank < mySide.before.rank || mySide.after.starterValue > mySide.before.starterValue;
  const theirImproved = theirSide.after.rank < theirSide.before.rank || theirSide.after.starterValue > theirSide.before.starterValue;

  if (myImproved && !theirImproved) {
    return `This trade strengthens your starting lineup while making theirs weaker or thinner.`;
  }
  if (!myImproved && theirImproved) {
    return `This trade helps their starting lineup more than yours, even if the value stays close.`;
  }
  if (myImproved && theirImproved) {
    return `This trade improves both starting lineups, so the deal is more about which team values the target archetype most.`;
  }
  return `Neither starting lineup changes much. This is mostly a value or depth move for both sides.`;
}

function buildRosterAfterTrade(roster, incomingAssets, outgoingAssets) {
  const outgoingIds = new Set(outgoingAssets.map((asset) => asset.assetId));
  return {
    ...roster,
    assets: [
      ...roster.assets.filter((asset) => !outgoingIds.has(asset.assetId)),
      ...incomingAssets,
    ],
  };
}

function evaluateRosterStrength(roster, values, league) {
  const starterSlots = getStarterRosterSlots(league);
  const lineupResult = buildOptimalStartingLineup(roster.assets, starterSlots, values);

  return {
    lineup: lineupResult.starters,
    starterValue: lineupResult.starterValue,
    benchValue: lineupResult.benchValue,
    benchHighlights: lineupResult.benchAssets.slice(0, 5),
    totalValue: roundPrice(roster.assets.reduce((sum, asset) => sum + getAssetValue(asset, values), 0)),
  };
}

function rankRosterMetrics(metricsByRosterId) {
  const ranked = [...metricsByRosterId.entries()].sort((left, right) => {
    const strengthComparison = compareRosterStrength(left[1], right[1]);
    if (strengthComparison !== 0) return strengthComparison;
    return Number(left[0]) - Number(right[0]);
  });

  return ranked.reduce((acc, [rosterId], index) => {
    acc.set(rosterId, index + 1);
    return acc;
  }, new Map());
}

function compareRosterStrength(left, right) {
  if (right.starterValue !== left.starterValue) return right.starterValue - left.starterValue;
  if (right.benchValue !== left.benchValue) return right.benchValue - left.benchValue;
  return right.totalValue - left.totalValue;
}

function buildOptimalStartingLineup(assets, starterSlots, values) {
  const playerEntries = assets
    .filter((asset) => asset.assetType === "player")
    .map((asset) => ({ asset, value: getAssetValue(asset, values) }))
    .sort((a, b) => b.value - a.value);

  const candidates = buildLineupCandidatePool(playerEntries, starterSlots);
  const slotEntries = starterSlots
    .map((slot, index) => ({ slot, index }))
    .sort((left, right) => {
      const eligibleDiff = countEligibleCandidates(candidates, left.slot) - countEligibleCandidates(candidates, right.slot);
      if (eligibleDiff !== 0) return eligibleDiff;
      return getSlotFlexWeight(left.slot) - getSlotFlexWeight(right.slot);
    });

  const bestPlan = chooseBestLineup(
    slotEntries,
    candidates,
    (candidate, slot) => assetCanFillRosterSlot(candidate.asset, slot),
  ) || chooseGreedyLineup(slotEntries, candidates);
  const starters = bestPlan.picks
    .map((candidateIndex, slotIndex) => ({
      slot: slotEntries[slotIndex].slot,
      originalIndex: slotEntries[slotIndex].index,
      asset: candidateIndex == null ? null : candidates[candidateIndex].asset,
    }))
    .sort((left, right) => left.originalIndex - right.originalIndex)
    .map(({ slot, asset }) => ({ slot, asset }));

  const starterIds = new Set(starters.filter((entry) => entry.asset).map((entry) => entry.asset.assetId));
  const benchAssets = playerEntries
    .filter((entry) => !starterIds.has(entry.asset.assetId))
    .map((entry) => entry.asset);

  return {
    starters,
    starterValue: roundPrice(starters.reduce((sum, entry) => sum + (entry.asset ? getAssetValue(entry.asset, values) : 0), 0)),
    benchAssets,
    benchValue: roundPrice(benchAssets.reduce((sum, asset) => sum + getAssetValue(asset, values), 0)),
  };
}

function chooseGreedyLineup(slotEntries, candidates) {
  const usedCandidateIndexes = new Set();
  const picks = [];
  let score = 0;

  for (const slotEntry of slotEntries) {
    let bestCandidateIndex = null;
    for (let candidateIndex = 0; candidateIndex < candidates.length; candidateIndex += 1) {
      if (usedCandidateIndexes.has(candidateIndex)) continue;
      if (!assetCanFillRosterSlot(candidates[candidateIndex].asset, slotEntry.slot)) continue;
      if (bestCandidateIndex == null || candidates[candidateIndex].value > candidates[bestCandidateIndex].value) {
        bestCandidateIndex = candidateIndex;
      }
    }

    if (bestCandidateIndex == null) {
      picks.push(null);
      continue;
    }

    usedCandidateIndexes.add(bestCandidateIndex);
    picks.push(bestCandidateIndex);
    score += candidates[bestCandidateIndex].value;
  }

  return { score, picks };
}

function buildLineupCandidatePool(playerEntries, starterSlots) {
  const candidateMap = new Map();
  const maxPerSlot = Math.min(
    playerEntries.length,
    Math.max(LINEUP_CANDIDATE_FLOOR, starterSlots.length + LINEUP_CANDIDATE_BUFFER)
  );

  starterSlots.forEach((slot) => {
    playerEntries
      .filter((entry) => assetCanFillRosterSlot(entry.asset, slot))
      .slice(0, maxPerSlot)
      .forEach((entry) => {
        candidateMap.set(entry.asset.assetId, entry);
      });
  });

  return [...candidateMap.values()].sort((a, b) => b.value - a.value);
}

function countEligibleCandidates(candidates, slot) {
  return candidates.reduce((count, candidate) => count + (assetCanFillRosterSlot(candidate.asset, slot) ? 1 : 0), 0);
}

function getStarterRosterSlots(league) {
  const defaultSlots = ["QB", "RB", "RB", "WR", "WR", "TE", "FLEX", "SUPER_FLEX"];
  const starterlessSlots = new Set(["BN", "BENCH", "IR", "TAXI", "RESERVE", "PUP", "NA"]);
  const rosterPositions = Array.isArray(league?.roster_positions) && league.roster_positions.length > 0
    ? league.roster_positions
    : defaultSlots;

  return rosterPositions
    .map(normalizeRosterSlot)
    .filter((slot) => slot && !starterlessSlots.has(slot));
}

function normalizeRosterSlot(slot) {
  return String(slot || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_")
    .replace(/-/g, "_");
}

function getSlotFlexWeight(slot) {
  return getAllowedPositionsForSlot(slot).size;
}

function getAllowedPositionsForSlot(slot) {
  const normalizedSlot = normalizeRosterSlot(slot);
  const explicitSlotMap = {
    FLEX: ["RB", "WR", "TE"],
    WRT: ["RB", "WR", "TE"],
    WRRB_FLEX: ["RB", "WR"],
    WRRB: ["RB", "WR"],
    RBWR_FLEX: ["RB", "WR"],
    REC_FLEX: ["WR", "TE"],
    WRTE_FLEX: ["WR", "TE"],
    SUPER_FLEX: ["QB", "RB", "WR", "TE"],
    OP: ["QB", "RB", "WR", "TE"],
    IDP_FLEX: ["DL", "DE", "DT", "LB", "DB", "CB", "S"],
    DL_LB_FLEX: ["DL", "DE", "DT", "LB"],
    DB_FLEX: ["DB", "CB", "S"],
    DL_DB_FLEX: ["DL", "DE", "DT", "DB", "CB", "S"],
  };

  if (explicitSlotMap[normalizedSlot]) return new Set(explicitSlotMap[normalizedSlot]);
  if (normalizedSlot.includes("/")) {
    return new Set(
      normalizedSlot
        .split("/")
        .flatMap((part) => [...getAllowedPositionsForSlot(part)])
    );
  }

  return new Set([normalizedSlot]);
}

function playerPositionsForAsset(asset) {
  const fantasyPositions = Array.isArray(asset?.raw?.fantasy_positions) ? asset.raw.fantasy_positions : [];
  const rawPositions = fantasyPositions.length > 0 ? fantasyPositions : [asset?.raw?.position].filter(Boolean);
  return rawPositions.map((position) => normalizePlayerPosition(position));
}

function normalizePlayerPosition(position) {
  const normalized = String(position || "").trim().toUpperCase();
  if (normalized === "D/ST" || normalized === "DST") return "DEF";
  return normalized;
}

function assetCanFillRosterSlot(asset, slot) {
  if (asset.assetType !== "player") return false;
  const playerPositions = playerPositionsForAsset(asset);
  const allowedPositions = getAllowedPositionsForSlot(slot);
  return playerPositions.some((position) => allowedPositions.has(position));
}

function plainRosterStatus(status) {
  const key = String(status || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (key === "ir" || key === "injured_reserve") return "Injured reserve";
  return String(status || "").trim();
}

function formatRosterSlotLabel(slot) {
  const labels = {
    SUPER_FLEX: "Superflex",
    SUPERFLEX: "Superflex",
    SF: "Superflex",
    BN: "Bench",
    BENCH: "Bench",
    IR: "Injured reserve",
    REC_FLEX: "Rec Flex",
    WRRB_FLEX: "RB/WR",
    RBWR_FLEX: "RB/WR",
    WRTE_FLEX: "WR/TE",
    FLEX: "Flex",
  };
  const key = String(slot || "").trim().toUpperCase();
  return labels[key] || String(slot || "").replace(/_/g, " ");
}

function findClosestValuationPick(targetValue, values, valueNameMap) {
  if (!Number.isFinite(targetValue) || targetValue <= 0) return null;

  const catalog = state.pickValueCatalog.length > 0
    ? state.pickValueCatalog
    : buildPickValuationCatalog(values, valueNameMap);
  let closestPick = null;

  catalog.forEach((pick) => {
    const gap = Math.abs(pick.value - targetValue);
    if (!closestPick || gap < closestPick.gap || (gap === closestPick.gap && pick.value > closestPick.value)) {
      closestPick = {
        ...pick,
        gap,
      };
    }
  });

  return closestPick;
}

function buildFallbackTradeTags(idea) {
  const tags = [];
  if (idea.powerUpgrade?.delta >= 5) tags.push("Power Spike");
  if (idea.powerUpgrade?.delta > 0) tags.push("Upgrade");
  if (idea.theirAssets?.length < idea.myAssets?.length) tags.push("Consolidation");
  if (idea.theirAssets?.length > idea.myAssets?.length) tags.push("Depth Return");
  if (idea.theirAssets?.some(isFirstRoundPick) || idea.myAssets?.some(isFirstRoundPick)) tags.push("Pick Leverage");
  if (idea.pctDiff <= oldPctToMore(6)) tags.push("Tight Value");
  if (tags.length === 0) tags.push("Close in value");
  return [...new Set(tags)].slice(0, 4);
}

function buildFallbackTradeSummary(idea) {
  if (idea.powerUpgrade?.summary) return idea.powerUpgrade.summary;
  const incoming = formatAssetNameList(idea.theirAssets || []);
  const outgoing = formatAssetNameList(idea.myAssets || []);
  return `${outgoing} turns into ${incoming}; after adjustments one side is worth ${idea.pctDiff}% more.`;
}

function buildFallbackTradePitch(idea) {
  const incoming = formatAssetNameList(idea.theirAssets || []);
  const outgoing = formatAssetNameList(idea.myAssets || []);
  if (idea.powerUpgrade?.delta > 0) {
    return `I can move ${outgoing} because ${incoming} gives my roster a cleaner weekly build without pushing the value out of range.`;
  }
  return `This is close enough on value to be a real conversation, but I would treat it as a preference deal rather than a must-send offer.`;
}

function isVeteranAsset(asset) {
  if (asset.assetType !== "player") return false;
  const age = playerAgeForAsset(asset);
  const position = playerPositionForAsset(asset);
  if (!Number.isFinite(age)) return false;
  if (position === "RB") return age >= 26;
  return age >= 28;
}

function setButtonLoading(button, isLoading, loadingText = "Loading…") {
  if (!button) return;
  if (!button.dataset.defaultLabel) button.dataset.defaultLabel = button.textContent;
  button.disabled = isLoading;
  button.classList.toggle("loading", isLoading);
  button.textContent = isLoading ? loadingText : button.dataset.defaultLabel;
}

function valuesFreshness(now = new Date()) {
  return valuesUpdatedStatus(valuationStamp(state.valueBundles), now);
}

function pickRow(asset, values) {
  return {
    id: asset.assetId, name: asset.name || "Pick", season: String(asset.raw?.season || ""),
    hint: isEstimatedAsset(asset, values) ? "" : futureRoundPriceHint(asset, state.league?.season),
    value: renderAssetValuePlain(asset, values),
  };
}

function renderAssetValuePlain(asset, values = state.values) {
  if (!values || Object.keys(values).length === 0) return "…";
  return isEstimatedAsset(asset, values) ? "Unavailable" : formatNumber(getAssetValue(asset, values));
}

function getPlayerPositionRankLabel(asset) {
  if (asset?.assetType !== "player") return "";
  return state.playerPositionRankByAssetId[asset.assetId] || "";
}

function formatPlayerPositionLabel(asset) {
  return getPlayerPositionRankLabel(asset) || playerPositionForAsset(asset) || "Player";
}

function refreshPlayerPositionRanks() {
  const values = state.values && Object.keys(state.values).length ? state.values : formatMarketValues();
  const names = state.valueNameMap || state.valueBundles?.names || {};
  const nflPlayers = state.players && Object.keys(state.players).length
    ? state.players
    : (playerNoteContext.nflPlayers || {});
  const listed = [];
  Object.entries(values || {}).forEach(([assetId, value]) => {
    if (!String(assetId).startsWith("player:") || !Number.isFinite(value)) return;
    const playerId = assetId.slice("player:".length);
    const player = nflPlayers[playerId];
    const name = player?.full_name
      || `${(player?.first_name || "").trim()} ${(player?.last_name || "").trim()}`.trim()
      || names[assetId]
      || assetId;
    listed.push({ assetId, playerId, name, value, position: state.valueBundles?.players?.[assetId]?.position });
  });
  const nextRankMap = {};
  buildPositionBoard(listed, nflPlayers).forEach((row) => {
    if (row.position && row.positionRank) nextRankMap[row.assetId] = row.boardRank;
  });
  state.playerPositionRankByAssetId = nextRankMap;
}

function isYouthAsset(asset) {
  if (asset.assetType !== "player") return false;
  const age = playerAgeForAsset(asset);
  return Number.isFinite(age) && age <= 24;
}

function isFirstRoundPick(asset) {
  return asset.assetType === "pick" && Number(asset.raw?.round) === 1;
}

function normalizeRosterIdKey(value) {
  if (value == null || value === "") return null;
  return String(value);
}

function playerAssetsForRoster(roster, players) {
  return (roster.players || []).map((playerId) => {
    const p = players[playerId] || {};
    const name = playerDisplayName(playerId, p, state.valueNameMap);
    return {
      assetId: `player:${playerId}`,
      name,
      assetType: "player",
      raw: p,
    };
  });
}

// Slots come from projectPickSlots once the table is final. Roster settings
// are that table when every roster has wins, losses, and points. Week rows
// are used only when Sleeper did not send that table. A partial week chunk
// is not a place. Starter value breaks only a tied record.
let projectedPlaceState = { key: "", lookup: null };
let projectedPickKey = "";

function settledPickStandings(rosters, strengthByRosterId = null) {
  if (!state.pickProjectionReady) return { settled: false, rosters };
  if (rosterRecordsReady(rosters)) {
    return { settled: true, rosters, rows: [], strengthByRosterId };
  }
  const model = getSeasonModel();
  return {
    settled: true,
    rosters,
    rows: model?.hasComputedGames ? model.standings : [],
    strengthByRosterId,
  };
}

function lookupFromSlots(slots) {
  const byRosterId = new Map();
  slots?.forEach((row, id) => {
    byRosterId.set(id, { rank: row.rank, total: row.total, label: row.placeLabel });
  });
  return { byRosterId, total: slots?.size || 0 };
}

function projectedPlaceKey() {
  const settings = (state.rosters || []).map((roster) => [
    roster?.roster_id,
    roster?.settings?.wins,
    roster?.settings?.losses,
    roster?.settings?.ties,
    roster?.settings?.fpts,
    roster?.settings?.fpts_decimal,
    roster?.settings?.fpts_against,
    roster?.settings?.fpts_against_decimal,
  ].join(":")).join(",");
  return [
    state.leagueId,
    weekRowsFingerprint(state.seasonWeekRows),
    state.nflState?.week ?? "",
    state.nflState?.season_type ?? "",
    state.seasonLoaded ? 1 : 0,
    state.playerMetadataLoaded ? 1 : 0,
    valuationCacheVersion(),
    settings,
  ].join("|");
}

function rosterStrengthById(rosters = state.normalizedRosters) {
  if (!state.values || Object.keys(state.values).length === 0) return null;
  const map = new Map();
  (rosters || []).forEach((roster) => {
    const playerAssets = (roster.assets || []).filter((asset) => asset.assetType === "player");
    const metrics = evaluateRosterStrength({ assets: playerAssets }, state.values, state.league);
    const id = roster.rosterId ?? roster.roster_id;
    map.set(String(id), {
      starterValue: metrics.starterValue,
      benchValue: metrics.benchValue,
    });
  });
  return map.size ? map : null;
}

function currentProjectedPlaceLookup() {
  if (!state.pickProjectionReady) return { byRosterId: new Map(), total: 0 };
  const key = projectedPlaceKey();
  if (projectedPlaceState.key === key && projectedPlaceState.lookup) return projectedPlaceState.lookup;
  const slots = projectPickSlots(state.league, settledPickStandings(state.rosters, rosterStrengthById()));
  const lookup = lookupFromSlots(slots);
  projectedPlaceState = { key, lookup };
  return lookup;
}

function pickProjectionContext(placeLookup, previousContext = null) {
  const userById = new Map((state.users || []).map((user) => [String(user.user_id), user]));
  const rosterById = new Map((state.rosters || []).map((roster) => [String(roster.roster_id), roster]));
  const previousLeague = previousContext?.league ?? state.previousLeague;
  const previousRosters = previousContext?.rosters ?? state.previousRosters;
  return {
    userById,
    rosterById,
    previousFinishLookup: buildPreviousFinishLookup(previousLeague, previousRosters),
    currentDraftContext: state.currentDraftContext,
    previousLeague,
    placeLookup,
    rosterCount: state.rosters.length,
  };
}

function buildProjectedPickAsset(pick, ctx) {
  const finishInfo = resolvePreviousFinishInfo(pick.original_owner, ctx.rosterById, ctx.previousFinishLookup);
  const assignedDraftSlot = resolveAssignedDraftSlot(
    pick,
    ctx.currentDraftContext,
    finishInfo,
    ctx.previousLeague,
  );
  if (isConsumedDraftPick(pick, ctx.currentDraftContext, assignedDraftSlot)) return null;
  const place = currentPlaceForOwner(pick.original_owner, ctx.placeLookup);
  const projection = resolvePickProjection({
    season: pick.season,
    round: pick.round,
    leagueSeason: state.league?.season,
    place,
    assignedSlot: assignedDraftSlot?.slot,
    assignedTotal: assignedDraftSlot?.totalSlots || place?.total || ctx.rosterCount,
  });
  const pickBucket = projection.valueBucket;
  return {
    assetId: `pick:${pick.season}:r${pick.round}:${pick.original_owner || "any"}`,
    valueAssetId: buildPickValueAssetId(pick, pickBucket),
    valueBucket: pickBucket,
    name: formatPickName(pick, {
      userById: ctx.userById,
      rosterById: ctx.rosterById,
      assignedDraftSlot,
      currentPlaceLookup: ctx.placeLookup,
    }),
    assetType: "pick",
    raw: {
      ...pick,
      assignedDraftSlot: assignedDraftSlot?.slot ?? null,
      assignedDraftSlotLabel: assignedDraftSlot?.label ?? null,
      projectedDraftSlot: projection.slot,
    },
  };
}

// Week chunks must not reprice slots. The first settled table is the only lead.
function refreshProjectedPickSlots() {
  if (!state.league || !state.normalizedRosters?.length || !state.rosters?.length) return false;
  if (!state.pickProjectionReady) return false;
  const key = projectedPlaceKey();
  if (key === projectedPickKey) return false;
  const ctx = pickProjectionContext(currentProjectedPlaceLookup());
  state.normalizedRosters.forEach((roster) => {
    roster.assets = (roster.assets || []).flatMap((asset) => {
      if (asset.assetType !== "pick") return [asset];
      const next = buildProjectedPickAsset(asset.raw, ctx);
      return next ? [next] : [];
    });
  });
  projectedPickKey = key;
  powerBoardCache.key = "";
  return true;
}

function normalizeRosters(league, rosters, users, players, previousContext = { league: null, users: [], rosters: [] }, tradedPicks = [], currentDraftContext = null) {
  if (!state.pickProjectionReady && rosterRecordsReady(rosters)) settlePickProjection();
  const userById = new Map(users.map((u) => [String(u.user_id), u]));
  const rosterById = new Map(rosters.map((roster) => [String(roster.roster_id), roster]));
  const previousFinishLookup = buildPreviousFinishLookup(previousContext.league, previousContext.rosters);
  const ownedPicksByRoster = buildOwnedPicksByRoster(league, rosters, tradedPicks, state.pickValueCatalog, currentDraftContext);
  const playerAssetsByRoster = new Map();
  const strengthByRosterId = new Map();
  const valuesReady = state.values && Object.keys(state.values).length > 0;
  rosters.forEach((roster) => {
    const playerAssets = playerAssetsForRoster(roster, players);
    playerAssetsByRoster.set(String(roster.roster_id), playerAssets);
    if (!valuesReady) return;
    const metrics = evaluateRosterStrength({ assets: playerAssets }, state.values, league);
    strengthByRosterId.set(String(roster.roster_id), {
      starterValue: metrics.starterValue,
      benchValue: metrics.benchValue,
    });
  });
  const slots = projectPickSlots(
    league,
    settledPickStandings(rosters, strengthByRosterId.size ? strengthByRosterId : null),
  );
  const placeLookup = lookupFromSlots(slots);
  const placeKey = projectedPlaceKey();
  projectedPlaceState = { key: slots ? placeKey : "", lookup: placeLookup };
  projectedPickKey = slots ? placeKey : "";
  const pickCtx = {
    userById,
    rosterById,
    previousFinishLookup,
    currentDraftContext,
    previousLeague: previousContext?.league,
    placeLookup,
    rosterCount: rosters.length,
  };

  return rosters.map((roster) => {
    const identity = resolveRosterIdentity(getFranchiseIndex(), {
      userId: ownerIdFromRoster(roster),
      leagueId: league?.league_id || state.leagueId,
      rosterId: roster.roster_id,
    });
    const owner = userById.get(identity.userId) || userById.get(String(roster.owner_id)) || {};
    const playerAssets = playerAssetsByRoster.get(String(roster.roster_id)) || [];

    const pickAssets = (ownedPicksByRoster.get(String(roster.roster_id)) || []).flatMap((pick) => {
      const asset = buildProjectedPickAsset(pick, pickCtx);
      return asset ? [asset] : [];
    });

    const nicknames = {};
    Object.entries(roster?.metadata || {}).forEach(([key, value]) => {
      if (key.startsWith("p_nick_") && typeof value === "string" && value.trim()) {
        nicknames[key.slice("p_nick_".length)] = value.trim();
      }
    });

    return {
      rosterId: roster.roster_id,
      manager: {
        userId: identity.userId || roster.owner_id || "unknown",
        displayName: displayNameForUser(owner, identity.managerName),
        teamName: String(owner?.metadata?.team_name || "").trim(),
        avatar: owner?.avatar || null,
      },
      division: Number(roster?.settings?.division) || 0,
      nicknames,
      assets: [...playerAssets, ...pickAssets],
    };
  });
}

function displayNameForUser(user, fallback) {
  if (!user) return fallback;
  return user.display_name || user.username || fallback;
}

function extractRosterPoints(roster) {
  const settings = roster?.settings || {};
  if (settings.fpts == null) return null;
  return sleeperPoints(settings.fpts, settings.fpts_decimal);
}

function buildPreviousFinishLookup(previousLeague, previousRosters = []) {
  if (!previousLeague || previousRosters.length === 0) {
    return { byRosterId: new Map(), byUserId: new Map() };
  }

  const season = String(previousLeague.season || "previous season");
  const ranked = previousRosters
    .map((roster) => ({
      rosterId: String(roster.roster_id),
      ownerId: roster.owner_id != null ? String(roster.owner_id) : null,
      explicitRank: extractRosterFinishRank(roster),
      wins: Number(roster?.settings?.wins || 0),
      losses: Number(roster?.settings?.losses || 0),
      ties: Number(roster?.settings?.ties || 0),
      points: extractRosterPoints(roster),
      pointsAgainst: pointsAgainstFromSettings(roster?.settings),
    }))
    .sort((a, b) => {
      if (Number.isFinite(a.explicitRank) && Number.isFinite(b.explicitRank)) return a.explicitRank - b.explicitRank;
      if (Number.isFinite(a.explicitRank)) return -1;
      if (Number.isFinite(b.explicitRank)) return 1;
      return compareRosterRecord(a, b);
    });

  const byRosterId = new Map();
  const byUserId = new Map();
  const totalTeams = ranked.length;
  ranked.forEach((entry, index) => {
    const finishRank = Number.isFinite(entry.explicitRank) ? entry.explicitRank : index + 1;
    const bucket = determineFirstRoundBucket(finishRank, totalTeams);
    const tierLabel = describeFinishTier(finishRank, totalTeams);
    const info = {
      rank: finishRank,
      season,
      totalTeams,
      bucket,
      tierLabel,
    };
    byRosterId.set(entry.rosterId, info);
    if (entry.ownerId) byUserId.set(entry.ownerId, info);
  });

  return { byRosterId, byUserId };
}

function extractRosterFinishRank(roster) {
  const settings = roster?.settings || {};
  const candidates = [settings.rank, settings.final_rank, settings.standings_rank];
  for (const candidate of candidates) {
    const numeric = Number(candidate);
    if (Number.isFinite(numeric) && numeric > 0) return numeric;
  }
  return null;
}

function determineFirstRoundBucket(finishRank, totalTeams) {
  if (!Number.isFinite(finishRank) || !Number.isFinite(totalTeams) || totalTeams <= 0) return "any";
  const tierSize = Math.max(1, Math.floor(totalTeams / 3));
  if (finishRank <= tierSize) return "late";
  if (finishRank > totalTeams - tierSize) return "early";
  return "mid";
}

function describeFinishTier(finishRank, totalTeams) {
  if (!Number.isFinite(finishRank) || !Number.isFinite(totalTeams) || totalTeams <= 0) return "previous finish";
  const tierSize = Math.max(1, Math.floor(totalTeams / 3));
  const middleSize = Math.max(1, totalTeams - tierSize * 2);
  if (finishRank <= tierSize) return `top ${tierSize}`;
  if (finishRank > totalTeams - tierSize) return `bottom ${tierSize}`;
  return `middle ${middleSize}`;
}

function resolvePickOwnerName(originalOwner, rosterById, userById) {
  if (originalOwner == null) return null;

  const ownerKey = String(originalOwner);
  const roster = rosterById.get(ownerKey);
  if (roster) {
    const identity = resolveRosterIdentity(getFranchiseIndex(), {
      userId: ownerIdFromRoster(roster),
      leagueId: state.leagueId,
      rosterId: roster.roster_id,
    });
    const owner = identity.userId
      ? userById.get(identity.userId)
      : (roster.owner_id != null ? userById.get(String(roster.owner_id)) : null);
    return String(owner?.metadata?.team_name || "").trim() || displayNameForUser(owner, identity.managerName);
  }

  const user = userById.get(ownerKey);
  if (user) return displayNameForUser(user, "Unknown team");
  return /^\d{1,3}$/.test(ownerKey) ? `Team ${ownerKey}` : null;
}

function resolvePreviousFinishInfo(originalOwner, rosterById, previousFinishLookup) {
  if (originalOwner == null) return null;

  const ownerKey = String(originalOwner);
  if (previousFinishLookup.byRosterId.has(ownerKey)) return previousFinishLookup.byRosterId.get(ownerKey);
  if (previousFinishLookup.byUserId.has(ownerKey)) return previousFinishLookup.byUserId.get(ownerKey);

  const roster = rosterById.get(ownerKey);
  if (!roster) return null;

  const rosterKey = String(roster.roster_id);
  if (previousFinishLookup.byRosterId.has(rosterKey)) return previousFinishLookup.byRosterId.get(rosterKey);

  const ownerId = roster.owner_id != null ? String(roster.owner_id) : null;
  if (ownerId && previousFinishLookup.byUserId.has(ownerId)) return previousFinishLookup.byUserId.get(ownerId);
  return null;
}

function formatAssignedPickSlot(round, slot, totalSlots = 0) {
  const roundNumber = Number(round);
  const slotNumber = Number(slot);
  if (!Number.isFinite(roundNumber) || !Number.isFinite(slotNumber)) return "";
  const padWidth = Math.max(2, String(Math.max(0, totalSlots)).length);
  return `${roundNumber}.${String(slotNumber).padStart(padWidth, "0")}`;
}

function resolveAssignedDraftSlot(pick, currentDraftContext, finishInfo = null, previousLeague = null) {
  const rosterKey = normalizeRosterIdKey(pick?.original_owner);
  if (rosterKey && currentDraftContext && String(pick?.season || "") === String(currentDraftContext.season || "")) {
    const slot = currentDraftContext.slotByRosterId?.get(rosterKey);
    if (Number.isFinite(slot)) {
      return {
        slot,
        totalSlots: Number(currentDraftContext.totalSlots) || 0,
        label: formatAssignedPickSlot(pick?.round, slot, currentDraftContext.totalSlots),
      };
    }
  }

  const pickSeason = Number(pick?.season);
  const previousSeason = Number(previousLeague?.season);
  const finishRank = Number(finishInfo?.rank);
  const totalTeams = Number(finishInfo?.totalTeams);
  if (
    Number.isFinite(pickSeason)
    && Number.isFinite(previousSeason)
    && pickSeason === previousSeason + 1
    && Number.isFinite(finishRank)
    && Number.isFinite(totalTeams)
    && totalTeams > 0
  ) {
    const slot = totalTeams - finishRank + 1;
    if (Number.isFinite(slot) && slot >= 1 && slot <= totalTeams) {
      return {
        slot,
        totalSlots: totalTeams,
        label: formatAssignedPickSlot(pick?.round, slot, totalTeams),
      };
    }
  }

  return null;
}

function buildPickValueAssetId(pick, pickBucket = "any") {
  const bucket = normalizePickBucket(pickBucket);
  return `pick:${pick.season}:r${pick.round}:${bucket}`;
}

function formatPickName(pick, {
  userById,
  rosterById,
  assignedDraftSlot = null,
  currentPlaceLookup = null,
} = {}) {
  const ownerName = resolvePickOwnerName(pick.original_owner, rosterById, userById);
  const place = currentPlaceForOwner(pick.original_owner, currentPlaceLookup);
  const projection = resolvePickProjection({
    season: pick.season,
    round: pick.round,
    leagueSeason: state.league?.season,
    place,
    assignedSlot: assignedDraftSlot?.slot,
    assignedTotal: assignedDraftSlot?.totalSlots || place?.total,
  });
  return formatPickLabel({
    season: pick.season,
    round: pick.round,
    bucket: projection.nameBucket,
    ownerName,
    rank: projection.rank,
    total: projection.total,
    slot: projection.slot,
  });
}

async function loadValues() {
  // Historical trend data is optional. A slow archive must not hold up current prices.
  void fetchPriceHistory().then((history) => {
    state.valueHistory = history;
    if (history && rankValuesReady() && (teamsRosterVisible() || playersBoardOpen || state.ranks?.selectedId)) {
      requestActivePageRender();
    }
  }).catch((error) => console.warn("Could not load price trends", error));
  state.valueBundles = await fetchValuationBundles();
  return pickValueBundle(state.valueBundles, "sf");
}

function primeValuationData() {
  const format = "sf";
  if (state.valueBundles?.sf?.values && Object.keys(state.valueBundles.sf.values).length > 0) {
    applyValuationBundle(pickValueBundle(state.valueBundles, format));
    return;
  }
  ensureValuesLoaded("").catch((err) => {
    console.warn("Could not preload valuation data", err);
  });
}

async function ensureValuesLoaded(optionalUrl = "") {
  if (optionalUrl) {
    return applyValuationBundle(await loadValues(), { rerender: false });
  }
  if (
    Object.keys(state.values).length > 0
    && state.pickValueCatalog.length > 0
  ) {
    return { values: state.values, nameMap: state.valueNameMap };
  }

  if (!state.valuationsPromise) {
    state.valuationsPromise = loadValues("")
      .then((bundle) => applyValuationBundle(bundle))
      .catch((err) => {
        state.valuationsPromise = null;
        throw err;
      });
  }

  return state.valuationsPromise;
}

function applyValuationBundle(bundle, { rerender = true } = {}) {
  valuesLoadFailed = false;
  state.valuationRevision = Number(state.valuationRevision || 0) + 1;
  state.values = bundle?.values && typeof bundle.values === "object" ? bundle.values : {};
  state.valueNameMap = bundle?.nameMap && typeof bundle.nameMap === "object" ? bundle.nameMap : {};
  state.players = seedPlayerDirectory();
  if (Object.keys(state.players).length > 0) {
    state.playerMetadataLoaded = true;
    state.playerMetadataFailed = false;
  }
  refreshPlayerPositionRanks();
  state.pickValueCatalog = buildPickValuationCatalog(state.values, state.valueNameMap);

  if (state.league && state.rosters.length > 0 && state.users.length > 0) {
    state.normalizedRosters = normalizeRosters(
      state.league,
      state.rosters,
      state.users,
      state.players,
      {
        league: state.previousLeague,
        users: state.previousUsers,
        rosters: state.previousRosters,
      },
      state.tradedPicks,
      state.currentDraftContext
    );
    pruneSelectedOutgoingAssets();
    pruneExcludedOutgoingAssets();
  }

  relabelDraftNames();
  if (rerender) {
    requestActivePageRender();
    renderSessionSnapshot();
  }

  return {
    values: state.values,
    nameMap: state.valueNameMap,
  };
}

function showLeagueNotFound(leagueId = "") {
  leagueMissing = true;
  const reason = document.getElementById("missing-league-reason");
  if (reason) reason.textContent = leagueId ? `Sleeper has no league with ID "${leagueId}".` : "This link has no valid league ID.";
  hideSleeperUnreachable();
  hideAppPages();
  stopLeagueLoadingUi();
  paintLeagueLoadError("");
  setStatus("");
  const panel = document.getElementById("league-missing");
  if (panel) {
    panel.hidden = false;
    panel.classList.remove("hidden");
  }
  syncLaunchChrome();
  syncDocumentMeta();
  dropFailedLeagueQuery();
  document.getElementById("league-missing-title")?.focus();
}

function openLandingFromMissingLeague() {
  state.pendingPlace = null;
  navigateTool("/leagues");
  el.sleeperUsername?.focus({ preventScroll: true });
}

function hideLeagueNotFound() {
  const was = leagueMissing;
  leagueMissing = false;
  const panel = document.getElementById("league-missing");
  if (panel) {
    panel.hidden = true;
    panel.classList.add("hidden");
  }
  if (was) {
    syncLaunchChrome();
    syncDocumentMeta();
  }
}

function showInvalidLeagueLink() {
  const message = INVALID_LEAGUE_LINK_MESSAGE;
  setFieldError(el.leagueId, el.leagueIdError, message);
  setStatus(message, { error: true });
  paintLeagueLoadError(message, { retry: false });
}

function showSleeperUnreachable(retry) {
  sleeperUnreachable = true;
  const title = document.getElementById("sleeper-down-title");
  const note = document.getElementById("sleeper-down-note");
  const button = document.getElementById("sleeper-down-retry");
  if (title) title.textContent = retry ? "Sleeper didn't answer." : "Still no answer.";
  if (note) note.textContent = retry ? "Your league is fine; try again in a minute." : "Check sleeper.com, or come back later.";
  if (button) button.hidden = !retry;
  // Same as a missing league: the outage panel is the page. A league page left
  // behind it reads "Loading your league…" after the load has already failed.
  hideAppPages();
  stopLeagueLoadingUi();
  const missing = document.getElementById("league-missing");
  if (missing) {
    missing.hidden = true;
    missing.classList.add("hidden");
  }
  const panel = document.getElementById("sleeper-down");
  if (panel) {
    panel.hidden = false;
    panel.classList.remove("hidden");
  }
  syncLaunchChrome();
  syncDocumentMeta();
  dropFailedLeagueQuery();
  document.getElementById("sleeper-down-title")?.focus();
}

function hideSleeperUnreachable() {
  if (!sleeperUnreachable) {
    const panel = document.getElementById("sleeper-down");
    if (panel) {
      panel.hidden = true;
      panel.classList.add("hidden");
    }
    return;
  }
  sleeperUnreachable = false;
  leagueLoadRecovery.clear();
  const panel = document.getElementById("sleeper-down");
  if (panel) {
    panel.hidden = true;
    panel.classList.add("hidden");
  }
  syncLaunchChrome();
  syncDocumentMeta();
}

function paintLeagueLoadError(message = "", { retry = true } = {}) {
  const text = String(message || "");
  const loaded = document.body.classList.contains("league-loaded");
  if (text === SLEEPER_UNREACHABLE_MESSAGE && !loaded) {
    showSleeperUnreachable(retry);
    return;
  }
  hideSleeperUnreachable();
  const desk = document.getElementById("desk-load-alert");
  const deskText = document.getElementById("desk-load-alert-text");
  const retryButton = document.getElementById("desk-load-retry");
  if (desk) desk.classList.toggle("hidden", !text);
  if (deskText) deskText.textContent = text;
  if (retryButton) retryButton.hidden = !retry;
}

function retryFailedLeagueLoad(event) {
  event?.preventDefault?.();
  leagueLoadRecovery.retry();
}

function dismissFailedLeagueLoad(event) {
  event?.preventDefault?.();
  leagueLoadRecovery.clear();
  paintLeagueLoadError("");
  setLeagueSwitchStale(false);
}

function setLeagueSwitchStale(on) {
  const stale = Boolean(on);
  document.body.classList.toggle("league-switch-stale", stale);
  ["workspace-header", "ui-pages"].forEach((id) => {
    const node = document.getElementById(id);
    if (!node) return;
    if (stale) node.setAttribute("aria-busy", "true");
    else node.removeAttribute("aria-busy");
  });
}

function setStatus(message, { ok = false, loading = false, error = false, retry = false } = {}) {
  if (el.leagueStatusText) el.leagueStatusText.textContent = message;
  if (el.leagueStatus) {
    const tone = error ? "error" : ok ? "ok" : loading ? "loading" : "muted";
    el.leagueStatus.className = `status ${tone}${message ? "" : " hidden"}`;
  }
  el.leagueStatusLoader?.classList.toggle("hidden", !loading);
  el.leagueStatusRetry?.classList.toggle("hidden", !retry);
  if (el.landingSearchStatus) {
    el.landingSearchStatus.classList.toggle("hidden", !retry);
    if (el.landingSearchStatusText) el.landingSearchStatusText.textContent = retry ? message : "";
  }
}

function setFieldError(input, errorEl, message) {
  const invalid = Boolean(message);
  if (input) {
    input.classList.toggle("is-invalid", invalid);
    input.setAttribute("aria-invalid", String(invalid));
  }
  if (!errorEl) return;
  errorEl.textContent = message || "";
  errorEl.hidden = !invalid;
}

function setUsernameError(message) {
  setFieldError(el.sleeperUsername, el.usernameError, message);
  setFieldError(el.landingUsername, el.landingUsernameError, message);
}

function rebindUsernameInputs() {
  [
    ["sleeperUsername", "sleeper-username"],
    ["landingUsername", "landing-username"],
  ].forEach(([key, id]) => {
    const cached = el[key];
    const live = document.getElementById(id);
    if (!live || live === cached) return;
    if (cached?.isConnected === false && String(cached.value || "").length && !String(live.value || "").length) {
      live.value = cached.value;
      const active = document.activeElement;
      const shouldFocus = !routeFocusHold && (!active || active === cached || active === document.body || active === document.documentElement);
      if (shouldFocus) {
        live.focus();
        try {
          live.setSelectionRange(cached.selectionStart ?? live.value.length, cached.selectionEnd ?? live.value.length);
        } catch {
          // The value is back even when this input type has no caret.
        }
      }
    }
    el[key] = live;
  });
  [
    ["usernameSearchForm", "username-search-form"],
    ["landingUsernameForm", "landing-username-form"],
  ].forEach(([key, id]) => {
    const cached = el[key];
    const live = document.getElementById(id);
    if (!live || live === cached) return;
    if (cached?.isConnected === false) live.addEventListener("submit", requestFindLeagues);
    el[key] = live;
  });
}

function syncUsernameFields(source) {
  rebindUsernameInputs();
  const value = String(source?.value || "");
  if (el.sleeperUsername && el.sleeperUsername !== source) el.sleeperUsername.value = value;
  if (el.landingUsername && el.landingUsername !== source) el.landingUsername.value = value;
}

// The Sleeper username box lives on My Leagues (/leagues).
function focusUsernameSearch() {
  rebindUsernameInputs();
  if (state.activePage !== "leagues") navigateTool("/leagues");
  const target = el.sleeperUsername || el.leagueId;
  target?.focus();
  target?.scrollIntoView({ behavior: smoothScroll(), block: "center" });
}

// A cold /t/<code> arrives with a trade-specific <title> and meta from the
// server (trade-page). Read once, on the first sync (before anything rewrites
// the title), and keep it while the page still shows that link (L1).
function serverShareMeta() {
  if (serverShareMeta.value === undefined) {
    serverShareMeta.value = /^\/t\/[^/]+\/?$/.test(window.location.pathname) && /[·|] Dynasty Ticker$/.test(document.title)
      ? { path: window.location.pathname, title: document.title }
      : null;
  }
  return serverShareMeta.value;
}

function syncDocumentMeta() {
  // A /t/ share page keeps the canonical its server page set.
  if (!/^\/t\//.test(window.location.pathname)) applyCanonical(document, window.location.pathname);
  if (leagueMissing) {
    applyDocumentMeta(document, {
      title: "We couldn't find that league · Dynasty Ticker",
      description: "The link may be wrong, or the league was deleted.",
    });
    return;
  }
  if (sleeperUnreachable) {
    applyDocumentMeta(document, {
      title: "Couldn't reach Sleeper · Dynasty Ticker",
      description: "Sleeper didn't answer. Your league is safe, so try again in a moment.",
    });
    return;
  }
  // A /t/ link that doesn't decode: the page says so, and so does the tab.
  if (state.badShareLink && /^\/t\//.test(window.location.pathname) && !state.leagueId) {
    applyDocumentMeta(document, {
      title: "Broken trade link · Dynasty Ticker",
      description: "Part of this trade link is missing. Ask for a new link, or check the trade yourself.",
    });
    return;
  }
  const shareMeta = serverShareMeta();
  if (shareMeta && window.location.pathname === shareMeta.path && !state.leagueId) {
    holdDocumentTitle(document, shareMeta.title);
    return;
  }
  if (state.leagueSwitching) {
    applyDocumentMeta(document, {
      title: "Loading league · Dynasty Ticker",
      description: "Opening a Sleeper league.",
    });
    return;
  }
  const place = routePlaceNow();
  // /player/<id> for an id we have no price for: say so, not "Trade Calculator".
  const missingPlayer = Boolean(activePlayerRouteId()) && !place.playerName && cachedRankRows().length > 0;
  const pickPage = activePlayerRouteId().startsWith("pick:");
  const leaguePage = /^\/(?:connect|leagues|l)(?:\/|$)/.test(window.location.pathname);
  applyNoIndex(document, missingPlayer || pickPage || leaguePage);
  if (missingPlayer) {
    applyDocumentMeta(document, {
      title: "Player not found · Dynasty Ticker",
      description: "We have no dynasty value for this player right now. See every priced player in Player Rankings.",
    });
    if (el.routeTitle) el.routeTitle.textContent = "Player not found";
    return;
  }
  const routedTitle = routeDocumentTitle({
    leagueName: state.leagueName,
    playerName: place.playerName,
    tab: place.titleTab,
    room: place.view,
    playersBoard: place.playersBoard,
  });
  const room = state.leagueId ? getRoom() : "";
  // Players board and player pages live in the trades room but are not the calculator.
  const boardDescription = place.playerName
    ? playerPageDescription(place.playerName)
    : place.playersBoard ? "Every player and pick, ranked for 12-team Superflex dynasty with 1 point per catch." : "";
  const description = boardDescription || buildPageDescription({
      page: state.leagueId ? state.activePage : (place.titleTab || ""),
      leagueName: state.leagueName,
      loaded: Boolean(state.leagueId),
      room,
      league: state.league,
    });
  applyDocumentMeta(document, {
    title: routedTitle || buildDocumentTitle({
      page: state.leagueId ? state.activePage : "",
      leagueName: state.leagueName,
      loaded: Boolean(state.leagueId),
      room,
      league: state.league,
    }),
    description,
  });
  if (el.routeTitle) el.routeTitle.textContent = routeHeadingText();
  // The guest header names the screen. Opening or leaving the board changes it.
  if (el.mobileChromeTitle && !state.leagueId && !document.body.classList.contains("cold-share")) {
    el.mobileChromeTitle.textContent = guestRouteHeading();
  }
}

async function loadPlayerNoteContext() {
  const nflState = state.nflState || await apiGetWithRetry(`/state/nfl`, { timeoutMs: 8000, retries: 1 }).catch(() => null);
  if (nflState) state.nflState = nflState;
  const currentSeason = String(nflState?.league_season || nflState?.season || new Date().getUTCFullYear());
  const previousSeason = String(nflState?.previous_season || Number(currentSeason) - 1 || new Date().getUTCFullYear() - 1);
  const cachedPlayers = state.players || {};
  const notePlayersEpoch = playerLoadEpoch;
  const [nflPlayers, seasonStats, draftPicks] = await Promise.all([
    Object.keys(cachedPlayers).length || !state.leagueId
      ? Promise.resolve(cachedPlayers)
      : loadPlayersWithCache().then((players) => {
        if (notePlayersEpoch !== playerLoadEpoch) return state.players || {};
        if (players && Object.keys(players).length) state.players = players;
        return players || {};
      }).catch(() => ({})),
    loadSeasonStats(previousSeason).catch(() => ({})),
    fetchNflDraftPicks().catch(() => ({})),
  ]);
  return { nflPlayers, seasonStats, draftPicks, currentSeason, previousSeason };
}

// Player notes read only these fields. A finished season's stats never
// change, so a slim copy is kept in the browser instead of re-downloading
// Sleeper's ~1.2 MB file on every Players visit.
const NOTE_STAT_FIELDS = ["gp", "gms_active", "pts_ppr", "pass_yd", "pass_td", "pass_int", "rush_yd", "rush_td", "rec", "rec_yd", "rec_td", "fgm", "fga"];
const SEASON_STATS_KEY = "dt-season-stats-v1";

function slimSeasonStats(stats) {
  const slim = {};
  for (const [playerId, row] of Object.entries(stats || {})) {
    if (!row || typeof row !== "object") continue;
    const kept = {};
    for (const field of NOTE_STAT_FIELDS) {
      const value = Number(row[field]);
      if (row[field] != null && Number.isFinite(value)) kept[field] = value;
    }
    if (Object.keys(kept).length) slim[playerId] = kept;
  }
  return slim;
}

function readSavedSeasonStats(year) {
  try {
    const raw = safeStorage("localStorage")?.getItem(`${SEASON_STATS_KEY}:${year}`);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === "object" && Object.keys(parsed).length ? parsed : null;
  } catch { return null; }
}

function saveSeasonStats(year, slim) {
  try {
    const storage = safeStorage("localStorage");
    if (!storage) return;
    // One finished season at a time: drop older copies first.
    for (let index = storage.length - 1; index >= 0; index -= 1) {
      const key = storage.key(index);
      if (key?.startsWith(`${SEASON_STATS_KEY}:`) && key !== `${SEASON_STATS_KEY}:${year}`) storage.removeItem(key);
    }
    storage.setItem(`${SEASON_STATS_KEY}:${year}`, JSON.stringify(slim));
  } catch { /* Storage full or blocked: memory cache still works this visit. */ }
}

async function loadSeasonStats(season) {
  const year = String(season || "").trim();
  if (!year) return {};
  if (seasonStatsCache.season === year && seasonStatsCache.stats) {
    return seasonStatsCache.stats;
  }
  // Only Sleeper's NFL state says a season is over; the calendar year can be
  // ahead of it in January.
  const currentSeason = Number(state.nflState?.league_season || state.nflState?.season);
  const finished = Number.isFinite(currentSeason) && Number(year) < currentSeason;
  const saved = finished ? readSavedSeasonStats(year) : null;
  if (saved) {
    seasonStatsCache = { season: year, stats: saved };
    return saved;
  }
  const stats = await apiGet(`/stats/nfl/regular/${encodeURIComponent(year)}`, { timeoutMs: 20000 });
  const payload = slimSeasonStats(stats && typeof stats === "object" ? stats : {});
  if (finished) saveSeasonStats(year, payload);
  seasonStatsCache = { season: year, stats: payload };
  return payload;
}

function formatMarketValues() {
  const format = "sf";
  const selected = state.valueBundles?.[format]?.values;
  return selected && Object.keys(selected).length ? selected : state.values;
}

function startLeagueLoadingUi() {
  if (el.loadLeagueBtn) {
    el.loadLeagueBtn.disabled = true;
    el.loadLeagueBtn.classList.add("loading");
    el.loadLeagueBtn.textContent = "Loading…";
  }
  el.leagueLoadForm?.setAttribute("aria-busy", "true");
  document.body.classList.add("league-loading");
  el.leagueLoadProgress?.classList.remove("hidden");
}

function stopLeagueLoadingUi() {
  document.body.classList.remove("league-loading");
  el.leagueLoadForm?.setAttribute("aria-busy", "false");
  el.leagueLoadProgress?.classList.add("hidden");
  if (!el.loadLeagueBtn) return;
  el.loadLeagueBtn.disabled = false;
  el.loadLeagueBtn.classList.remove("loading");
  el.loadLeagueBtn.textContent = "Open league";
}
