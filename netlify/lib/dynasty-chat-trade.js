// The model decides which counteroffers and explanation fit the conversation.
// Only the calculator writes prices, sides, totals and verdicts into the reply.
function optionId(addition) {
  return addition.asset.assetId.startsWith("pick:") ? "pick" : "player";
}

export function tradeAssessmentFormat(trade, question) {
  const options = trade.alternativeAdditions.map(optionId);
  const asksForAdd = /\b(?:how much more|what (?:else|more)|what (?:do|should|can) i add|need to (?:add|give)|balance|even (?:it|this) up)\b/i.test(question);
  if (!options.length || !asksForAdd) options.push("as_offered");
  if (trade.alternativeAdditions.length > 1) options.push("both_alternatives");
  const details = ["package_totals", "individual_prices"];
  if (trade.rosterSpaceCredit) details.push("explain_roster_credit");
  return {
    type: "json_schema", json_schema: {
      name: "trade_assessment", strict: true, schema: {
        type: "object", additionalProperties: false,
        properties: {
          highlight: { type: "string", enum: options },
          detail: { type: "string", enum: details },
          preferenceQuestion: { type: "string", description: "Optional short question about the manager’s roster or pick preferences. Empty string for a direct calculation." },
        },
        required: ["highlight", "detail", "preferenceQuestion"],
      },
    },
  };
}

function packageName(assets, listPrices) {
  return assets.map(asset => listPrices ? `${asset.name} (${asset.value})` : asset.name).join(" + ");
}

function qualitativeQuestion(text) {
  if (typeof text !== "string") return "";
  const q = text.trim();
  if (q.length > 150 || !/^[\p{L} ’',-]+\?$/u.test(q)) return "";
  if (!/^(?:would you (?:rather|prefer)|do you (?:prefer|want)|are you (?:comfortable|trying|prioritizing|building|contending|rebuilding|looking)|which (?:assets?|players?|picks?) would you prefer)\b/i.test(q)) return "";
  if (/\b(?:because|since|given|though|worth|valu\w*|price\w*|dollars?|cents?|percent\w*|cost\w*|points?|scores?|grades?|verdict|gap|more than|less than|ahead|behind|short|equal|match|close\w*|even|unfair|fair|lopsided|balance\w*|total\w*|adjust\w*|overpay\w*|underpay\w*|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred\w*|thousand\w*|first|second|third|fourth|fifth|double|half)\b/i.test(q)) return "";
  return q;
}

export function tradeAssessmentAnswer(trade, assessment) {
  const listPrices = assessment.detail === "individual_prices";
  const give = packageName(trade.give, listPrices);
  const get = packageName(trade.get, listPrices);
  const credit = trade.rosterSpaceCredit;
  const weighting = credit ? "Adjusted for roster space" : "At listed values";
  const gap = !trade.lighterSide ? "the sides match" : trade.lighterSide === "give"
    ? `your offer is ${trade.adjustedGap} points short` : `you’re offering ${trade.adjustedGap} points more than you’d receive`;
  const sections = [
    `Giving ${give} for ${get} rates ${trade.calculatorVerdict} on Dynasty Ticker. ${weighting}, you give ${trade.adjustedGive} and receive ${trade.adjustedGet}, so ${gap}.`,
  ];
  if (credit && assessment.detail === "explain_roster_credit") {
    sections.push(`The calculator adds ${credit.amount} points of roster-space credit to the ${credit.side === "give" ? "package you give" : "package you receive"}.`);
  }
  const additions = trade.alternativeAdditions.filter(add =>
    assessment.highlight === "both_alternatives" || assessment.highlight === optionId(add));
  if (additions.length) {
    sections.push(additions.map(({ asset, addTo, revised }, index) => {
      const prefix = index ? "Alternatively, adding" : "Adding";
      const side = addTo === "give" ? "your offer" : "the return";
      return `${prefix} ${asset.name} to ${side} brings the calculator verdict to ${revised.calculatorVerdict} (${revised.adjustedGive} given, ${revised.adjustedGet} received).`;
    }).join(" "));
  }
  const question = qualitativeQuestion(assessment.preferenceQuestion);
  if (question) sections.push(question);
  return { answer: sections.join("\n\n"), addedAssetIds: additions.map(add => add.asset.assetId) };
}
