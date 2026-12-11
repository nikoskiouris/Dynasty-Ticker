// Ground a model's lookup in the actual players and picks the manager named.
// The model handles free-form requests; explicit trade sides and later additions
// override an interpretation that would price a different offer.
const hasExclusion = /\b(?:not|never|without|except|cannot|can[’']t|don[’']t|won[’']t|wouldn[’']t)\b/i;

function offerInTurn(question, mentions) {
  // Negated offers and excluded players need the model to interpret the request.
  if (hasExclusion.test(question)) return;
  const give = [];
  const get = [];
  const unassigned = [];
  let previousEnd = 0;
  let previousSide;
  for (const mention of mentions) {
    const before = question.slice(previousEnd, mention.start).toLowerCase().trim();
    const name = mention.text;
    let side;
    if (/\b(?:they|he|she|the other manager)\s+(?:have |has )?(?:offered|offer(?:s)?|sent|send(?:s)?|gave|gives?)\s*$/.test(before)) side = get;
    else if (/\b(?:give(?: up)?|giving(?: up)?|offer(?:ing)?|send(?:ing)?|trade(?: away)?|add to)\s*$/.test(before)) side = give;
    else if (/\b(?:want(?: to (?:get|acquire))?|target(?:ing)?|receiv(?:e|ing)|get|getting|acquire)\s*$/.test(before)) side = get;
    else if (before === "for" || before.endsWith(" in exchange for")) side = previousSide === get ? give : get;
    else if (/^(?:and|plus|,|\+)$/.test(before)) side = previousSide;
    (side || unassigned).push(name);
    previousSide = side;
    previousEnd = mention.end;
  }
  // An unlabelled name is the other side only when the manager described an
  // exchange ("Parker for Bijan"). "I want Gibbs or Bijan" names two targets.
  if (unassigned.length && !/\b(?:for|to get|to acquire|in return)\b/i.test(question)) return;
  if (!give.length && get.length && unassigned.length) give.push(...unassigned);
  else if (!get.length && give.length && unassigned.length) get.push(...unassigned);
  else if (unassigned.length) return;
  if (give.length && get.length) return { give, get };
}

function updateOffer(question, mentions, prior) {
  const offer = mentions.length >= 2 && offerInTurn(question, mentions);
  if (offer) return offer;
  if (!prior || !mentions.length || !/\b(?:add|throw in|include|toss in)\b/i.test(question) ||
      /\b(?:instead|replace|remove|swap|without|not|don[’']t)\b/i.test(question)) return;
  const side = /\b(?:they|their side|the other (?:side|manager)|i (?:get|receive))\b/i.test(question) ? "get" : "give";
  return { ...prior, [side]: [...prior[side], ...mentions.map(mention => mention.text)] };
}

export function selectChatLookup(plan, input, run) {
  const turns = input.filter(message => message.role === "user");
  const question = turns.at(-1).content;
  const mentions = run.mentions(question);
  const names = mentions.map(mention => mention.text);
  let prior;
  let previousSubject;
  for (const turn of turns.slice(0, -1)) {
    const found = run.mentions(turn.content);
    const offer = updateOffer(turn.content, found, prior);
    if (offer || found.length) prior = offer;
    if (found.length) previousSubject = found.length === 1 && found[0].assetId?.startsWith("player:") ? found[0] : null;
  }
  const offer = updateOffer(question, mentions, prior);
  if (offer) return ["evaluate_trade", offer];
  const refersBack = /\b(?:he|him|his|that player)\b/i.test(question);
  const contextNames = refersBack && previousSubject && !mentions.some(m => m.assetId === previousSubject.assetId)
    ? [previousSubject.text, ...names] : names;
  if (!hasExclusion.test(question) && contextNames.length >= 2 && /\b(?:rank|ranked|higher|lower|ahead|behind|compare|versus|vs|worth more)\b/i.test(question)) {
    return ["lookup_assets", { names: contextNames }];
  }
  if (!hasExclusion.test(question) && contextNames.length === 1 && /\b(?:returns?|sell|shop|fetch|get(?: back)? for|back for)\b/i.test(question)) {
    return ["find_trade_returns", { asset: contextNames[0] }];
  }
  // Only an explicit reference can bypass model routing.
  if (plan === undefined) return null;
  switch (plan?.intent) {
    case "compare_player_values": return ["lookup_assets", { names: refersBack && plan.assets?.length > contextNames.length
      ? plan.assets : contextNames.length ? contextNames : plan.assets }];
    case "sell_one_asset": return ["find_trade_returns", { asset: names.length === 1 ? names[0] : plan.assets?.[0] }];
    case "price_trade_offer":
      if (plan.give?.length && plan.get?.length) return ["evaluate_trade", { give: plan.give, get: plan.get }];
      break;
    case "browse_rankings": return ["browse_rankings", { position: plan.position, team: plan.team }];
  }
  // Preserve a concrete reference even when the model selected general discussion.
  if (contextNames.length) return ["lookup_assets", { names: contextNames }];
  if (prior && /\b(?:that offer|that trade|enough|still fair|my side)\b/i.test(question)) return ["evaluate_trade", prior];
  return null;
}
