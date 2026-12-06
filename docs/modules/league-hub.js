import { leagueStories } from "./league-stories.js";
import { ordinal } from './standings.js';

import { leagueFormat } from './league-format.js';
export { leagueFormat };

// A regular-season leader is not a champion. Only a completed title match counts.
export function recentChampion(seasons = []) {
  for (const entry of [...seasons].sort((a, b) => Number(b.season || b.league?.season) - Number(a.season || a.league?.season))) {
    if (entry.league?.status !== 'complete') continue;
    const final = (entry.winnersBracket || []).find(row => Number(row.p) === 1 && row.w != null);
    if (!final) continue;
    const roster = (entry.rosters || []).find(row => String(row.roster_id) === String(final.w));
    const user = (entry.users || []).find(row => String(row.user_id) === String(roster?.owner_id));
    return { season: entry.season || entry.league?.season, name: user?.metadata?.team_name || user?.display_name || user?.username || `Roster ${final.w}`, avatar: user?.avatar || '' };
  }
  return null;
}

export function leagueHubSummary({ league, leagueId, seasons = [], myRosterId = '', model = null, transactions = [], tradesLoaded = false, weekly = false } = {}) {
  if (!league) return null;
  const id = encodeURIComponent(leagueId || league.league_id);
  const format = leagueFormat(league);
  const story = leagueStories({ seasons })[0];
  const winner = recentChampion(seasons);
  const years = seasons
    .filter(row => !['pre_draft', 'drafting'].includes(row.league?.status))
    .map(row => Number(row.season ?? row.league?.season))
    .filter(year => Number.isInteger(year) && year > 0);
  const yearRange = years.length > 1 ? `${Math.min(...years)}–${Math.max(...years)}` : years[0] || league.season;
  const recent = transactions.filter(row => row.type === 'trade' && row.status === 'complete' && Number(row.status_updated || row.created) >= Date.now() - 30 * 86400000).length;
  const mine = myRosterId ? model?.teams?.get?.(String(myRosterId)) : null;
  const standingsTeaser = mine?.recordLabel && mine?.rank && Number(model?.finalThroughWeek) > 0
    ? `${mine.recordLabel} · ${ordinal(mine.rank)} through week ${model.finalThroughWeek}`
    : model?.finalThroughWeek ? `Through week ${model.finalThroughWeek}` : 'Records and playoff odds';
  const links = [
    ['team', weekly ? 'Lineup' : 'My Team', weekly ? 'Compare starters and bench' : 'Roster and position ranks'],
    ['standings', 'Standings', standingsTeaser],
    ['trades', 'Trades', tradesLoaded ? `${recent} ${recent === 1 ? 'trade' : 'trades'} in 30 days` : 'Past deals and trade grades'],
    ['history', 'History', 'Champions, records and rivalries'],
  ];
  return { id, format: format.chip, story, winner, yearRange, links };
}
