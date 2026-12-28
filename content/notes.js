// Keep the data and the code interpreting it pinned even as the live board and Real Trades roll forward.
const repo = "https://github.com/nikoskiouris/Dynasty-Ticker/blob";
const dec6 = `${repo}/95a8f1c655fec02f15f7560d4543925ec995be2d`;
const dec13 = `${repo}/b5059476b3e0d331a79add9224661587536a51c4`;
const nov29 = `${repo}/5d94badd54599b32d692dc2f63f9ebe971bb22f7`;

export const notes = [
  {
    slug: "josh-jacobs-december-move",
    type: "Market note",
    title: "Why Josh Jacobs gained 4.39 points in a week",
    description: "Josh Jacobs jumped from 6.58 to 10.97 in December. Compare two possible starters to see how much of that gain a contender could actually use.",
    snapshot: "2026-12-13",
    modelVersion: "dynasty-football-v1",
    sources: [
      { label: "December 6 projections and values", href: `${dec6}/docs/data/player_values.json` },
      { label: "December 13 projections and values", href: `${dec13}/docs/data/player_values.json` },
      { label: "How the model splits a player’s price", href: `${dec13}/player-values/dynasty_value.py#L250-L273` },
    ],
    related: [
      { label: "Josh Jacobs in Rankings", href: "/player/5850/josh-jacobs" },
      { label: "Compare Etienne and Jacobs at current prices", href: "/trade?give=7543&get=5850" },
    ],
    sections: [
      {
        heading: "The bar for a starter fell",
        paragraphs: [
          "On both December 6 and December 13, 2026, our forecast for Green Bay’s Josh Jacobs covered five remaining games. Our estimate, which incorporates Sleeper projections and completed games, improved by 5.4 PPR points. His advantage over a replacement starter grew by almost twice that much.",
          "In our 12-team Superflex PPR lineup, the replacement level estimates what the next available starter could contribute over the remaining schedule. That number fell by 5.1 PPR points. Together, those changes widened Jacobs’ edge from about 3.6 to 14.1 PPR points. Nearly half the widening came from the rest of the board.",
        ],
        table: {
          caption: "Remaining regular-season PPR points, rounded to one decimal",
          headers: ["Projection", "Dec 6", "Dec 13"],
          rows: [
            ["Jacobs", "53.1", "58.5"],
            ["RB replacement", "49.5", "44.4"],
            ["Jacobs’ edge", "3.6", "14.1"],
          ],
        },
      },
      {
        heading: "What happened to the next two seasons?",
        paragraphs: [
          "The model combines the lineup edge with a discounted forecast for future seasons. It adjusts the total using historical outcomes and then divides the resulting price among the factors in proportion to their contributions.",
          "The portion of Jacobs’ price tied to the rest of 2026 climbed from 1.90 to 6.80 value points. The portion tied to 2027 and 2028 fell from 4.68 to 4.17. Subtract that 0.51 decline from the 4.90 gain and you get the full 4.39 move. A manager rebuilding for next year had little reason to raise a bid on that evidence.",
        ],
      },
      {
        heading: "Whose start would Jacobs take?",
        paragraphs: [
          "On December 13, Travis Etienne Jr. cost 10.34, just 0.63 less than Jacobs. Both had five games left. Starting Jacobs instead of Etienne, projected for 43.9 PPR points, would have improved the forecast by 14.6. That made a swap attractive to a contender. A rebuilding manager taking Etienne would get a 6.17-point edge in the model’s future value, 10.34 against 4.17.",
          "Now put Zach Charbonnet in that starting spot. His five-game projection was 59.5. Jacobs would have trailed him by a point. If Charbonnet could already start every week, paying for the full 14.1-point advantage over replacement would make little sense.",
          "Before sending the offer, list the weeks your league still plays. Cross off any game after your championship and any start Jacobs would spend on your bench. Compare the remaining starts with your actual alternatives. A season total can overstate the help you’ll get in the playoffs.",
        ],
      },
    ],
  },
  {
    slug: "2027-first-trade-tape",
    type: "Market note",
    title: "What a 2027 first bought in 42 one-for-one trades",
    description: "The median player traded for a 2027 first was worth 8.62 points more than the generic pick. How much of that gap survives an early-slot comparison?",
    snapshot: "2026-11-29",
    modelVersion: "dynasty-football-v1",
    sources: [
      { label: "November 29 Real Trades receipts", href: `${nov29}/docs/data/trade-receipts.json` },
      { label: "November 29 names and values at 19:58 UTC", href: `${nov29}/docs/data/player_values.json` },
      { label: "Real Trades collection window", href: `${nov29}/scripts/refresh_trade_receipts.py` },
      { label: "Sleeper league and trade selection rules", href: `${nov29}/player-values/research/sleeper_exchanges.py` },
    ],
    related: [
      { label: "See recent trades for a 2027 first", href: "/tape?asset=pick%3A2027%3Ar1%3Aany" },
      { label: "Compare George Kittle with an early first today", href: "/trade?give=pick:2027:r1:early&get=4217" },
    ],
    sections: [
      {
        heading: "The two trades in the middle",
        paragraphs: [
          "A manager traded a 2027 first straight up for George Kittle on November 15. Another got Jameson Williams on November 24. We priced all 42 one-for-one player returns in our sample on the November 29 board. Those two deals fell right in the middle.",
          "Kittle was worth 28.78 and Williams 30.92. Their average gives a median return of 29.85 value points. The model priced an unknown-slot first at 21.23. That 8.62-point gap makes a first look especially valuable as trade currency. There’s a catch. Managers could see the standings when they dealt, and our receipts record only the pick’s year and round.",
        ],
      },
      {
        heading: "The same 42 deals, four ways to price the pick",
        paragraphs: [
          "Hold every player price fixed and change only the pick used for comparison. At the generic price, 31 of the 42 returns exceeded the pick’s value. Use the early-first price and the median gap shrinks to 0.69 points. Exactly half the returns still beat the pick.",
          "Kittle illustrates the risk. He led a generic first by 7.55 points and trailed an early first by 0.38. We don’t know where that particular first would land. These comparisons show how much depends on the slot.",
        ],
        table: {
          caption: "Player returns above each November 29 pick value",
          headers: ["2027 first", "Value", "Above"],
          rows: [
            ["Unknown", "21.23", "31 of 42"],
            ["Early", "29.16", "21 of 42"],
            ["Middle", "20.77", "33 of 42"],
            ["Late", "13.77", "38 of 42"],
          ],
        },
      },
      {
        heading: "How to check the sample",
        paragraphs: [
          "Start with the 1,587 completed Sleeper trades in the archive from September 30 through November 29, 2026. The 60-day window closed at 21:14 UTC. These are 12-team Superflex PPR dynasty leagues. Keep only deals with one asset on each side, a 2027 first and a single player. This leaves 42 transactions across 37 leagues. The Solo filter in Real Trades also allows packages coming back for the pick, so it covers a wider set.",
          "Match each player ID to the November 29 board at 19:58 UTC, then sort those values. All 42 had a price. Counting each player only once leaves 35 players and moves the median down to 28.78. Repeat trades alone can’t explain the gap.",
          "These leagues may differ from yours, and the board includes information that arrived after these trades. This comparison tells us what the returns were worth on November 29. It can’t grade each decision at the time or tell us how many managers turned down similar offers.",
        ],
      },
      {
        heading: "Before you spend a first",
        paragraphs: [
          "Check who originally owned the pick and how your league sets rookie draft order. If that team could earn an early pick, run the offer at that price as well. When the advantage disappears, ask whether the player solves a starting need large enough to justify giving up that upside. If he would sit, keep shopping the pick.",
        ],
      },
    ],
  },
];
