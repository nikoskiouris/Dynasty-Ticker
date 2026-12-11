import { pathForPlace, sleeperIdFrom, tradeHref } from "../../docs/modules/history-route.js";
import { parsePickPhrase, normalizePlayerName } from "../../docs/modules/asset-language.js";
import { parsePickAssetId } from "../../docs/modules/values.js";

function names(assets) {
  return assets.map(asset => asset.name).join(" + ");
}

function shortPackage(assets) {
  const first = names(assets.slice(0, 2));
  return assets.length > 2 ? `${first} + ${assets.length - 2} more` : first;
}

function trade(label, give, get, subjects) {
  return { label, href: tradeHref(give.map(asset => asset.assetId), get.map(asset => asset.assetId)), subjects };
}

// Feed each answer a few distinct choices from the board. The same records
// supply every profile, calculator and receipt link exposed to the visitor.
export function chatEvidence(toolName, data) {
  const actions = [];
  const facts = [];
  if (data.error) return { facts: [`Lookup could not resolve the question: ${JSON.stringify(data)}`], actions };

  facts.push(`Board: ${data.format}, as of ${data.asOf?.slice(0, 10)}. Values are on a 0–100 scale.`);
  if (toolName === "evaluate_trade") {
    const { give, get } = data;
    facts.push(`Manager gives ${names(give)} (listed total ${data.listedGive}) to get ${names(get)} (listed total ${data.listedGet}).`);
    facts.push(`Calculator: ${data.calculatorVerdict}. Adjusted gap: ${data.adjustedGap}, lower side: ${data.lighterSide || "neither"}.`);
    actions.push(trade(`Price ${shortPackage(give)} for ${shortPackage(get)}`, give, get, []));
    for (const { addTo, asset, revised } of data.alternativeAdditions) {
      const giving = addTo === "give";
      facts.push(`Alternative: add ${asset.name} (listed ${asset.value}) to what the manager ${giving ? "gives" : "gets"}. Revised calculator verdict: ${revised.calculatorVerdict}; adjusted give ${revised.adjustedGive}, adjusted get ${revised.adjustedGet} including roster-space credit.`);
      actions.push(trade(`${giving ? "Give" : "Get"} ${asset.name} too`, giving ? [...give, asset] : give, giving ? get : [...get, asset], [asset]));
    }
  } else if (toolName === "find_trade_returns") {
    const { outgoing } = data;
    facts.push(`Manager would SEND ${outgoing.name} (listed ${outgoing.value}). The following are possible returns for that player.`);
    for (const player of data.comparablePlayers.slice(0, 1)) {
      facts.push(`Possible straight swap: receive ${player.name} (${player.value}). Calculator: ${player.calculatorVerdict}.`);
      actions.push(trade(`Get ${player.name}`, [outgoing], [player], [player]));
    }
    for (const { incoming, calculatorVerdict, adjustedGive, adjustedGet } of data.comparablePackages.slice(0, 1)) {
      facts.push(`Possible package: receive ${names(incoming)}. Calculator: ${calculatorVerdict}, adjusted give ${adjustedGive}, adjusted receive ${adjustedGet}.`);
      actions.push(trade(`Get ${shortPackage(incoming)}`, [outgoing], incoming, incoming));
    }
    for (const { leagueId, transactionId, date, incoming } of (data.completedTrades || []).slice(0, 1)) {
      facts.push(`Historical example from a different manager in a public Sleeper league, ${date}: that other manager sent ${outgoing.name} and received ${names(incoming)}. The visitor’s transaction history is unknown. Pick slots were unreported.`);
      if (/^\d+$/.test(leagueId) && /^\d+$/.test(transactionId)) {
        actions.push({
          label: `Completed trade · ${date} · ${shortPackage(incoming)}`,
          href: `/l/${leagueId}/trades?receipt=1#trade-${transactionId}`, subjects: incoming.slice(0, 1),
        });
      }
    }
  } else {
    const assets = toolName === "lookup_assets" ? data.assets : data.top;
    for (const asset of assets) {
      facts.push(`${asset.name}: board value ${asset.value}, overall rank ${asset.overallRank ?? "unranked"}, ${asset.positionRank || asset.position}.`);
      if (asset.projection && !data.comparison) facts.push(`${asset.name} projections: ${JSON.stringify(asset.projection)}.`);
      if (asset.pickSlotValues) facts.push(`${asset.name} slot prices: ${JSON.stringify(asset.pickSlotValues)}.`);
      if (sleeperIdFrom(asset.assetId)) actions.push({
        label: `${asset.name} profile`, href: pathForPlace({ playerId: asset.assetId, playerName: asset.name }), subjects: [asset],
      });
    }
    if (data.comparison) {
      const { higherValued, lowerValued, valueGap, factorDifferences } = data.comparison;
      facts.push(`${higherValued} leads ${lowerValued} by ${valueGap} board points.`);
      for (const f of factorDifferences) facts.push(`${f.factor} contribution to dynasty value: ${higherValued} ${f.higherPoints}, ${lowerValued} ${f.lowerPoints}, difference ${f.advantageForHigher} on the board-value scale.`);
    }
    if (toolName === "browse_rankings") facts.push(`${data.totalMatches} assets match the filters.`);
  }
  return { facts, actions, asOf: data.asOf };
}

// Parse a whole pick phrase so "early 2028 first-round pick" and "2028 early 1st"
// resolve to the same asset. A nearby 2027 first or a late pick is a different offer.
const pickPhrase = /(?:\b(?:20\d{2}|[1-5](?:st|nd|rd|th)|first|second|third|fourth|fifth|early|mid|middle|late|round|rounder|pick|in|the|of|draft|rookie)\b[\s-]*)+/gi;
function mentioned(subject, text) {
  const pick = parsePickAssetId(subject.assetId);
  if (pick) return (text.match(pickPhrase) || []).some(phrase => {
    const found = parsePickPhrase(phrase);
    return found?.seasonGiven && found.season === Number(pick.season) &&
      found.round === pick.round && (found.bucket || "any") === pick.bucket;
  });
  const words = ` ${normalizePlayerName(text)} `;
  const name = normalizePlayerName(subject.name);
  const surname = name.split(" ").at(-1);
  return words.includes(` ${name} `) || (surname.length > 2 && words.includes(` ${surname} `));
}

export function chatActionsForAnswer(candidates, answer) {
  const clauses = answer.replace(/\b(St|Jr|Sr)\./gi, "$1").split(/[;!?\n]|\.(?=\s|$)/);
  const relevant = candidates.filter(({ subjects }) =>
    clauses.some(text => subjects.every(subject => mentioned(subject, text))));
  return relevant.slice(0, 4).map(({ label, href }) => ({ label, href }));
}
