import { chatEvidence, chatActionsForAnswer } from "../lib/dynasty-chat-actions.js";
import OpenAI from "openai";
import { tradeAssessmentAnswer, tradeAssessmentFormat } from "../lib/dynasty-chat-trade.js";
import { selectChatLookup } from "../lib/dynasty-chat-lookup.js";
import { createDynastyToolRunner } from "../lib/dynasty-chat-tools.js";

export const config = {
  path: "/api/dynasty-chat",
  rateLimit: { action: "rate_limit", aggregateBy: ["ip", "domain"], windowSize: 60, windowLimit: 8 },
};

const MAX_BODY_BYTES = 64 * 1024;
const MAX_REPLY_LENGTH = 6000;

const list = { type: "array", items: { type: "string" } };
const lookupFormat = {
  type: "json_schema", json_schema: {
    name: "dynasty_lookup", strict: true,
    schema: {
      type: "object", additionalProperties: false,
      properties: {
        intent: { type: "string", enum: ["compare_player_values", "sell_one_asset", "price_trade_offer", "browse_rankings", "general_question"] },
        assets: list, give: list, get: list,
        position: { type: "string", enum: ["ALL", "QB", "RB", "WR", "TE", "PICK"] },
        team: { type: "string" },
      },
      required: ["intent", "assets", "give", "get", "position", "team"],
    },
  },
};

const routeInstructions = `Select the board lookup for the manager's latest question. Resolve pronouns and changes to a prior offer from conversation history. Keep player names as the manager wrote them; do not add missing details to draft picks.
For a price, value explanation or comparison ("why is one player ranked higher than the other?"), use compare_player_values with every named asset in assets.
For possible returns or completed trades for one outgoing asset, use sell_one_asset with that asset in assets.
To evaluate or balance an offer, including "what if I add ...?", use price_trade_offer. Put everything the manager sends in give and everything the manager receives in get.
For top rankings or a positional/team list, use browse_rankings with position and team. For a general discussion that needs no specific asset prices or facts, use general_question.
Use [] for unused lists, ALL for an unspecified position, and an empty team for no team filter.`;

const writingGuidance = {
  lookup_assets: "Use the published ordering. For a comparison, name the biggest board-value contribution and report its horizon and difference. These are points on the dynasty valuation scale. Avoid speculation about teams, talent, or leadership.",
  find_trade_returns: "Identify who the manager sends. Give a straight-swap example and a player-plus-pick example where available. Describe a completed trade in the third person as a public league example with its date, when available. The person asking has not provided their own past transactions. Keep that example distinct from possible returns; another manager's willingness to accept is unknown.",
  evaluate_trade: "Start with the give and get sides and the adjusted gap. If an addition would help, give a concrete player or pick and the revised verdict for the complete package. Treat additions as separate alternatives.",
  browse_rankings: "Name the leading relevant assets, values and board ranks. Keep the requested filter.",
  general_question: "Answer general dynasty football strategy or terminology conversationally. Redirect unrelated questions briefly. If the manager wants a specific price or comparison, ask for the details you need.",
};

function runtimeVariable(name) {
  return globalThis.Netlify?.env.get(name) || process.env[name];
}

function reply(status, body, headers) {
  return Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });
}

async function readMessages(request) {
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) throw new RangeError();
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request.body || []) {
    bytes += chunk.length;
    if (bytes > MAX_BODY_BYTES) throw new RangeError();
    chunks.push(chunk);
  }
  const { messages } = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 9 || messages.length % 2 !== 1) {
    throw new TypeError();
  }
  return messages.map((message, index) => {
    const role = index % 2 === 0 ? "user" : "assistant";
    const limit = role === "user" ? 1200 : MAX_REPLY_LENGTH;
    if (message?.role !== role || typeof message.content !== "string" || !message.content.trim() || message.content.length > limit) {
      throw new TypeError();
    }
    return { role, content: message.content.trim() };
  });
}

export default async function dynastyChat(request) {
  const apiKey = runtimeVariable("OPENAI_API_KEY");
  if (request.method === "GET") {
    return reply(200, {
      available: Boolean(apiKey),
      providerLabel: runtimeVariable("DYNASTY_CHAT_PROVIDER_LABEL") || "OpenAI",
    });
  }
  if (request.method !== "POST") return reply(405, { error: "Use GET for chat availability or POST to send a question." }, { allow: "GET, POST" });
  const origin = request.headers.get("origin");
  if ((origin && origin !== new URL(request.url).origin) || request.headers.get("sec-fetch-site") === "cross-site") {
    return reply(403, { error: "Open chat on Dynasty Ticker to send a message." });
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return reply(415, { error: "Send messages as JSON." });
  }

  let input;
  try {
    input = await readMessages(request);
  } catch (error) {
    return error instanceof RangeError
      ? reply(413, { error: "This conversation is too long. Start a new chat." })
      : reply(400, { error: "Send a question of up to 1,200 characters with the recent chat history." });
  }
  if (!apiKey) return reply(503, { code: "not_configured", error: "AI chat is currently unavailable." });
  const client = new OpenAI({ apiKey, baseURL: runtimeVariable("OPENAI_BASE_URL"), maxRetries: 0 });
  const model = runtimeVariable("OPENAI_MODEL") || "gpt-4.1-mini";
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(45_000)]);
  try {
    // A fully specified board query needs only the writing call. For other
    // questions the model selects the lookup before explaining the result.
    const run = await createDynastyToolRunner();
    let lookup = selectChatLookup(undefined, input, run);
    if (!lookup) {
      const route = await client.chat.completions.create({
        model, store: false, max_completion_tokens: 350, response_format: lookupFormat,
        messages: [{ role: "system", content: routeInstructions }, ...input],
      }, { signal });
      const choice = route.choices[0];
      if (choice?.message.refusal) return reply(200, { answer: choice.message.refusal });
      if (choice?.finish_reason !== "stop") return reply(502, { error: "Chat couldn't finish reading the question. Try again." });
      let plan = null;
      try { plan = JSON.parse(choice.message.content); } catch { /* Recover from explicit board references. */ }
      lookup = selectChatLookup(plan, input, run);
    }
    let evidence = { facts: [], actions: [] };
    let pricedTrade;
    if (lookup) {
      const data = await run(...lookup);
      if (lookup[0] === "evaluate_trade" && !data.error) pricedTrade = data;
      evidence = chatEvidence(lookup[0], data);
    }
    const instructions = [
      "You are Dynasty Ticker's conversational dynasty football assistant. Answer the latest question in at most 90 words and two to four short sentences of plain English. Lead with the concrete answer. Avoid Markdown, repetition, and restating the question. Use only the supplied board facts for player values, ranks, football facts, trades and amounts. For an ambiguous asset or missing pick year ask one clarifying question. If a fact is unavailable, say so. Keep players and offer sides consistent across follow-ups. Never write URLs.",
      pricedTrade
        ? "Choose the calculator assessment that best addresses the manager. For an offer they just changed, highlight as_offered to assess the revised deal unless they ask for another piece. If they want to bridge a gap, choose the available pick or player they prefer, or both_alternatives if either would help. Choose individual_prices for a per-piece breakdown, or explain_roster_credit when it accounts for a gap. The site will render the selected assessment directly from the calculator. When a personal roster or draft-capital preference would help weigh the options, write one short, open preference question in your own words. For a direct price check, return an empty preferenceQuestion. Keep any numbers, valuations, player names or claims of fact out of the preference question."
        : writingGuidance[lookup?.[0] || "general_question"],
      ...evidence.facts,
    ].join("\n");
    const completion = await client.chat.completions.create({
      model, store: false, max_completion_tokens: 350,
      ...(pricedTrade ? { response_format: tradeAssessmentFormat(pricedTrade, input.at(-1).content) } : {}),
      messages: [{ role: "system", content: instructions }, ...input],
    }, { signal });
    const result = completion.choices[0];
    if (result?.message.refusal) return reply(200, { answer: result.message.refusal });
    const content = result?.message.content?.trim();
    if (result?.finish_reason !== "stop" || !content || content.length > MAX_REPLY_LENGTH) {
      return reply(502, { error: "Chat couldn't finish the answer. Try a shorter question." });
    }
    if (pricedTrade) {
      const { answer, addedAssetIds } = tradeAssessmentAnswer(pricedTrade, JSON.parse(content));
      const actions = evidence.actions.filter(({ subjects }) => subjects.every(asset => addedAssetIds.includes(asset.assetId)))
        .map(({ label, href }) => ({ label, href }));
      return reply(200, { answer, actions, asOf: evidence.asOf });
    }
    const actions = chatActionsForAnswer(evidence.actions, content);
    return reply(200, { answer: content, asOf: evidence.asOf, ...(actions.length ? { actions } : {}) });
  } catch (error) {
    if (signal.aborted) return reply(504, { error: "Chat took too long. Try again." });
    if (Number.isInteger(error?.status)) {
      console.error("Dynasty chat provider error", error.status, error.request_id);
      if (error.status === 401 || error.status === 403 ||
          ["model_not_found", "insufficient_quota", "credit_balance_exhausted", "billing_hard_limit_reached"].includes(error.code)) {
        return reply(503, { code: "provider_unavailable", error: "AI chat is currently unavailable." });
      }
      if (error.status === 429) return reply(503, { error: "AI chat is at capacity. Try again later." });
    }
    return reply(502, { error: "Chat couldn't complete the request. Try again shortly." });
  }
}
