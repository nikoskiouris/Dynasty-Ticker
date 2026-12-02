import { escapeHtml } from './html.js';
import { lastLeagueHref, readLastLeague } from './last-league.js';

// Optional return link below the username search. Redrawn from the saved record
// every time the page opens, so "Forget this league" (or opening another
// league) never leaves a stale link behind.
export function renderLeagueRecent(root = document) {
  const controls = root?.querySelector?.('#league-entry-controls');
  if (!controls) return;
  controls.querySelector('.league-recent')?.remove();
  const last = readLastLeague();
  if (last) controls.insertAdjacentHTML('beforeend', `<div class="league-recent"><span>Last opened</span><a href="${escapeHtml(lastLeagueHref(last))}">${escapeHtml(last.leagueName || 'Return to your league')}</a><button type="button" class="link-btn" data-action="forget-last-league">Forget this league</button></div>`);
}

export function moveLeagueControls(host) {
  if (host?.dataset.controlsMounted) { renderLeagueRecent(host); return; }
  if (!host) return;
  host.dataset.controlsMounted = '1';
  host.innerHTML = `<div id="league-entry-controls"></div>`;
  const controls = host.querySelector('#league-entry-controls');
  const source = document.querySelector('#username-search-form')?.closest('.league-module');
  if (source) controls.append(source);
  ['identity-section', 'disconnect-btn'].forEach(id => {
    const node = document.getElementById(id);
    if (node) controls.append(node);
  });
  const label = document.querySelector('label[for="sleeper-username"]');
  if (label) label.textContent = 'Sleeper username';
  const button = document.getElementById('find-leagues-btn');
  if (button) { button.dataset.idleLabel = 'Find leagues'; if (button.dataset.bootLoading !== '1') button.textContent = 'Find leagues'; }
  const summary = document.querySelector('#league-id-fallback summary');
  if (summary) summary.textContent = 'Use a Sleeper league ID or link';
  renderLeagueRecent(host);
}
