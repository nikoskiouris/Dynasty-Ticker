// Pin the component splits, projections and prices together. Price-history
// files alone cannot reconstruct the allocation of value between seasons.
const revision = "https://github.com/nikoskiouris/Dynasty-Ticker/blob/596dc49e3834c5c99926e60656ca8f3ec22a115b";
const injuries = { label: "December 16 Sleeper player and injury directory", href: revision + "/docs/data/nfl_players_slim.json" };
const board = { label: "December 16 board with Sleeper inputs and value breakdowns", href: revision + "/docs/data/player_values.json" };
const study = {
  type: "Player study",
  snapshot: "2026-12-16",
  modelVersion: "dynasty-football-v1",
};

export const profiles = [
  {
    ...study,
    slug: "jahmyr-gibbs",
    playerId: "9221",
    title: "Is Jahmyr Gibbs worth a first on top of Bijan Robinson?",
    description: "Gibbs led Robinson by 15.16 value points. A contender could justify adding a late 2027 first, but an uncertain draft slot changes the offer.",
    sources: [
      board,
      injuries,
      { label: "How the calculator credits the best asset", href: revision + "/docs/modules/package-value.js" },
      { label: "Historical rookie pick estimates", href: revision + "/player-values/README.md#rookie-picks" },
    ],
    related: [
      { label: "Jahmyr Gibbs in Rankings", href: "/player/9221/jahmyr-gibbs" },
      { label: "Price Robinson and a late first for Gibbs today", href: "/trade?give=9509,pick:2027:r1:late&get=9221" },
      { label: "Try the same offer with the slot unknown", href: "/trade?give=9509,pick:2027:r1:any&get=9221" },
    ],
    sections: [
      {
        heading: "What you gain in one starting spot",
        paragraphs: [
          "Gibbs and Robinson were the two highest-priced running backs on December 16. Moving from Robinson to Gibbs would have added a projected 23.1 PPR points across the four remaining NFL games. Gibbs projected for 102.9, Robinson for 79.8.",
          "That gap explains only part of the price. The model assigned Gibbs a lead of 5.56 value points this season and another 9.60 over the following two. Even a manager out of the playoffs has a reason to hold him.",
        ],
        table: {
          caption: "Dynasty value points by season",
          headers: ["Back", "Rest of 2026", "2027–28", "Total"],
          rows: [
            ["Gibbs", "16.93", "58.46", "75.39"],
            ["Robinson", "11.37", "48.86", "60.23"],
          ],
        },
      },
      {
        heading: "Which first would you give up?",
        paragraphs: [
          "Try building the offer with a late 2027 first. At 13.87, that pick puts Robinson’s side at 74.10. The calculator adds 1.39 to Gibbs for roster space, bringing his side to 76.78. That falls in the Even range. A team starting Robinson every week could reasonably pay this price to improve an already strong position.",
          "Now remove the assumption about the slot. The unslotted first costs 21.39 and the package jumps to 81.62. The best-player gap of 15.16 now limits the credit to 1.52. Gibbs’ side reaches 76.91, leaving the package ahead by 4.71.",
        ],
      },
      {
        heading: "Check whose pick is moving",
        paragraphs: [
          "Trace the first back to the roster that determines its slot. A contender can hold another team’s early pick. At the early price of 29.38, Robinson and the pick total 89.61. Keep the package at that price or ask for value back.",
          "For a rebuild, look past the Even verdict on the late pick. You would give up a pick worth 13.87 for a 9.60 edge in the backs’ future values. The pick also covers a different stretch of time. It prices a rookie’s first three seasons starting in 2027, while the player estimates stop in 2028. A team willing to wait has good reason to keep Robinson and the pick.",
        ],
      },
    ],
  },
  {
    ...study,
    slug: "josh-jacobs",
    playerId: "5850",
    title: "Josh Jacobs or De’Von Achane at the same price?",
    description: "Both backs cost 12.07 on December 16. The case for buying Jacobs depends on who would leave your lineup and which weeks you can still use.",
    sources: [
      board,
      injuries,
      { label: "Reserve adjustment in the forecast", href: revision + "/player-values/inseason.py" },
      { label: "How missing weekly projections affect the forecast", href: revision + "/player-values/research/inseason-forecast.md" },
    ],
    related: [
      { label: "Josh Jacobs in Rankings", href: "/player/5850/josh-jacobs" },
      { label: "Compare Achane and Jacobs at current prices", href: "/trade?give=9226&get=5850" },
      { label: "See recent Jacobs trades on Tape", href: "/tape?asset=player%3A5850" },
    ],
    sections: [
      {
        heading: "A trade that moves value into December",
        paragraphs: [
          "A straight swap from Achane to Jacobs would move 7.75 value points from the next two seasons into the remaining games of 2026. You could make that trade without changing your roster’s total value by a hundredth.",
          "Jacobs projected for 54.2 PPR points across four games. Achane’s 13.1 fell below the running back replacement level of 37.2, so the model assigned all his value to 2027 and 2028.",
        ],
        table: {
          caption: "How the model split the 12.07 value points",
          headers: ["Back", "Rest of 2026", "2027–28"],
          rows: [
            ["Jacobs", "7.75", "4.32"],
            ["Achane", "0.00", "12.07"],
          ],
        },
      },
      {
        heading: "Who comes out of your lineup?",
        paragraphs: [
          "Subtracting Achane’s forecast from Jacobs’ gives a tempting 41.1 PPR points. But Sleeper listed Achane on injured reserve on December 16. Until he returns, use the active back you would start in his place.",
          "If Breece Hall would have started instead, his 44.5 projected points leave Jacobs a 9.7-point advantage. With D’Andre Swift already penciled in at 54.1, the upgrade shrinks to 0.1. In Swift’s case, keep Achane unless a particular playoff matchup gives you a reason to start Jacobs.",
        ],
      },
      {
        heading: "Check the forecast before moving Achane",
        paragraphs: [
          "Sleeper supplied four forward game projections for Jacobs and none for Achane on this board. With no covered games, the model uses the scoring pace from prior projections and observed production, reduced to 56% while on injured reserve. That estimate gives no date for a return.",
          "Check the next lineup deadline and any new weekly projection. If Jacobs fills an actual hole in a playoff lineup, the swap can help both managers. If you have already been eliminated, keeping the larger 2027–28 estimate costs you no remaining playoff starts.",
        ],
      },
    ],
  },
  {
    ...study,
    slug: "carnell-tate",
    playerId: "13279",
    title: "Would you trade Carnell Tate for Ashton Jeanty?",
    description: "A completed Sleeper deal offers a way to weigh Tate’s recent scoring against Jeanty’s longer-term edge. Start with the two lineup spots that change.",
    sources: [
      board,
      { label: "November 29 Trade Tape archive · transaction 1430269235719847936", href: revision + "/docs/data/trade-receipts.json" },
      { label: "How the most recent four team games enter the projection", href: revision + "/player-values/research/inseason-forecast.md" },
    ],
    related: [
      { label: "Carnell Tate in Rankings", href: "/player/13279/carnell-tate" },
      { label: "Price Tate for Jeanty today", href: "/trade?give=13279&get=12527" },
      { label: "Compare recent Tate returns on Tape", href: "/tape?asset=player%3A13279" },
    ],
    sections: [
      {
        heading: "How much of the recent scoring should carry forward?",
        paragraphs: [
          "Tate scored 89.8 of his 167.1 PPR points in Tennessee’s last four games through Week 14. Repeating that stretch over the next four would give him 29.7 more points than the model’s 60.1 forecast.",
          "The recent games already count twice in the model’s estimate of his scoring pace. Sleeper’s weekly projections, totaling 61.92 for the remaining games, get three quarters of the weight in the final forecast. To justify paying for a repeat of that 89.8, you’d need a reason to expect more than the weekly projections suggest.",
        ],
      },
      {
        heading: "A straight swap from Trade Tape",
        paragraphs: [
          "On November 22, 2026, a Sleeper manager exchanged Tate for Jeanty straight up. Reprice those players on December 16 and Tate leads by 1.57 value points for the rest of the season. Jeanty’s 9.30-point advantage over the next two years puts him ahead by 7.73 overall. These figures describe the later board. The trade record tells us only what changed hands.",
          "Both future estimates include a contribution from NFL draft position. Draft history explains 7.68 of Tate’s 24.02 future points, compared with 2.06 of Jeanty’s 33.32. Tate has more of his price riding on how receivers drafted in his round have historically developed.",
        ],
        table: {
          caption: "December 16 value points for the two players",
          headers: ["Player", "Rest of 2026", "2027–28", "Total"],
          rows: [
            ["Tate", "6.93", "24.02", "30.95"],
            ["Jeanty", "5.36", "33.32", "38.68"],
          ],
        },
      },
      {
        heading: "Rebuild both starting spots",
        paragraphs: [
          "For a lineup check, pair Tate’s 60.1 projected PPR points with Zach Charbonnet’s 47.0 at running back. That gives 107.1. If Jameson Williams can replace Tate, his 51.2 plus Jeanty’s 57.0 gives 108.2 over the same four games.",
          "With that depth, taking Jeanty preserves the short-term forecast and buys the larger future estimate. A thin receiver room changes the decision. Subtract the points lost at receiver from the gain at running back before asking whether you can afford the trade during a playoff run.",
        ],
      },
    ],
  },
  {
    ...study,
    slug: "jeremiyah-love",
    playerId: "13287",
    title: "How much of Jeremiyah Love’s price comes from the draft?",
    description: "NFL draft history accounts for 20.64 of Love’s 22.39 points. See why those numbers can coexist with a modest scoring forecast and what to monitor next.",
    sources: [
      board,
      injuries,
      { label: "Rookie weights and allocation of the final score", href: revision + "/player-values/dynasty_value.py" },
      { label: "Historical production by draft round and position", href: revision + "/player-values/research/production-evidence.md#rookie-opportunity" },
    ],
    related: [
      { label: "Jeremiyah Love in Rankings", href: "/player/13287/jeremiyah-love" },
      { label: "Compare Love and Warren at current prices", href: "/trade?give=13287&get=8228" },
      { label: "See recent Love trades on Tape", href: "/tape?asset=player%3A13287" },
    ],
    sections: [
      {
        heading: "What does 22.39 buy?",
        paragraphs: [
          "Love had 53.4 PPR points in six appearances through Arizona’s first 13 games. His remaining forecast of 30.9 fell short of the 37.2 points a replacement back could supply. That left his entire dynasty value tied to the next two seasons. Sleeper listed him on injured reserve on December 16 despite providing weekly projections. Check activation before penciling him into a lineup.",
          "The model credited only 1.75 value points to his future production estimate based on his own record and comparable players. The other 20.64 came from the history of first-round running backs. A manager buying Love at this price is relying heavily on how earlier prospects developed.",
        ],
        table: {
          caption: "Value points for the rest of 2026 and the two parts of the 2027–28 forecast",
          headers: ["Back", "2026", "Production", "Draft"],
          rows: [
            ["Love", "0.00", "1.75", "20.64"],
            ["Warren", "4.89", "17.19", "0.00"],
          ],
        },
      },
      {
        heading: "Why half the weight explains 92% of the price",
        paragraphs: [
          "Love went third overall. The model groups him with other first-round backs. In the 2000–2016 NFL draft classes, those backs averaged 3.57 PPR points above replacement per scheduled game in their second seasons and 4.82 in their third. Players who never beat replacement count as zero in those averages.",
          "Draft history starts at 65% of the rookie forecast for future seasons. With six appearances, Love’s weight drops to about 50.9% under the model’s rule of subtracting 40 percentage points over 17 appearances. That weight multiplies a much larger estimate than the one based on his production. After the model combines the estimates and allocates the score, draft history accounts for 92.2% of the total.",
        ],
      },
      {
        heading: "What to watch as Love plays more games",
        paragraphs: [
          "Check whether the future production portion grows as the draft weight falls. More appearances reduce that weight even if a player scores very little. Love can lose value while playing more often if the new evidence falls short of what his draft round implied.",
          "If you need a starter, Jaylen Warren cost just 0.31 less at 22.08 and projected for 50.5 PPR points over the same four games. Taking Love instead makes more sense if you can leave him on the bench and accept the uncertainty around his future role.",
        ],
      },
    ],
  },
];
