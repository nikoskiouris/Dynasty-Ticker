// The comparisons below use the 20:17 UTC refresh, including the component
// breakdowns in player_values.json. Keep this revision pinned as prices move.
const revision = "https://github.com/nikoskiouris/Dynasty-Ticker/blob/596dc49e3834c5c99926e60656ca8f3ec22a115b";
const injuries = { label: "December 16 Sleeper player and injury directory", href: revision + "/docs/data/nfl_players_slim.json" };
const board = { label: "December 16 values and season splits", href: revision + "/docs/data/player_values.json" };
const receipts = { label: "Completed Sleeper trades through November 29", href: revision + "/docs/data/trade-receipts.json" };

export const guides = [
  {
    slug: "pricing-a-2027-first",
    type: "Guide",
    title: "How to price a 2027 first when the slot is unknown",
    description: "A first looks almost even for Garrett Wilson. Trace the pick back to its original roster and see how much of the deal depends on where it lands.",
    snapshot: "2026-12-16",
    modelVersion: "dynasty-football-v1",
    sources: [
      board,
      receipts,
      { label: "Historical rookie selection groups", href: revision + "/player-values/fit_rookie_picks.py" },
      { label: "Pick averages and time discount", href: revision + "/player-values/rookie_picks.py" },
    ],
    related: [
      { label: "Compare Wilson with an unknown 2027 first", href: "/trade?give=8146&get=pick:2027:r1:any" },
      { label: "Try the late first instead", href: "/trade?give=8146&get=pick:2027:r1:late" },
      { label: "Browse current rookie picks", href: "/players?pos=picks" },
    ],
    sections: [
      {
        heading: "Whose first is it?",
        paragraphs: [
          "On October 25, 2026, a Sleeper manager traded Garrett Wilson straight up for a 2027 first (transaction 1420199824740954112). Neither side gets a roster-space credit in a straight swap. Before you make the same trade, ask which team originally owned the pick. A contender can offer its own first or one it acquired from a struggling team. The manager across the table can be the same in both cases.",
          "Look up how your league sets its rookie order. If it uses potential points for non-playoff teams, check those standings. If playoff finishes decide the last few slots, see which outcomes are still possible for the original team. Keep the slot unknown until you can rule something out.",
        ],
      },
      {
        heading: "Run the deal at both ends of the round",
        paragraphs: [
          "Wilson carried 21.74 value points on December 16. The generic first trailed him by just 0.35. Moving from the late group to the early group changed the offer by 15.51 points without changing a single player.",
          "The generic first sits 0.46 above the middle group. Each group covers four slots, and the early group gains more over the middle than the late group gives back. Calling every uncertain pick a mid first loses that difference.",
        ],
        table: {
          caption: "2027 first versus Garrett Wilson at 21.74 value points",
          headers: ["Possible slot", "Pick value", "Pick minus Wilson"],
          rows: [
            ["Unknown", "21.39", "−0.35"],
            ["Early · 1–4", "29.38", "+7.64"],
            ["Middle · 5–8", "20.93", "−0.81"],
            ["Late · 9–12", "13.87", "−7.87"],
          ],
        },
      },
      {
        heading: "What the average can tell you",
        paragraphs: [
          "The model follows the first three seasons of quarterbacks, backs, receivers and tight ends drafted from 2000 through 2018. It uses NFL selection order as a proxy for fantasy order. That misses cases where Superflex managers take quarterbacks earlier or a particular class runs short of starters.",
          "The first-round groups averaged 119.128, 84.876 and 56.248 discounted PPR points above replacement. Average those three figures, discount the 259 days from this board to September 1, 2027 at the model’s 15% annual rate, then divide by 3.6137 PPR points per value point. That gives 21.39. Nothing in that calculation knows who owns the pick.",
        ],
      },
      {
        heading: "Decide what you can afford to lose",
        paragraphs: [
          "If the original team can only finish in the middle or late group, both estimates fall short of Wilson. Keep him if he starts for you. His projected edge this season alone accounts for 6.25 of his 21.74 points, and the pick can’t fill that start.",
          "If Wilson sits behind your regulars, the 15.49 points tied to his next two seasons merit more attention. Consider the pick if the early group is still realistic and you can live with the late outcome. If the deal works only with an early finish, ask for a specific earlier pick or wait for the order to settle.",
        ],
      },
    ],
  },
  {
    slug: "two-for-one-roster-space",
    type: "Guide",
    title: "When should a roster spot change a two-for-one trade?",
    description: "Two completed deals show how the same roster-space rule can pull a trade into the Even range or push it out. Check the starter and the cut before you decide.",
    snapshot: "2026-12-16",
    modelVersion: "dynasty-football-v1",
    sources: [
      board,
      receipts,
      injuries,
      { label: "Roster-space calculation", href: revision + "/docs/modules/package-value.js" },
      { label: "Trade verdict thresholds", href: revision + "/docs/modules/value-calc.js" },
    ],
    related: [
      { label: "Price the C.J. Stroud trade", href: "/trade?give=10232,13286&get=9758" },
      { label: "Price the George Pickens trade", href: "/trade?give=12506,13294&get=8137" },
    ],
    sections: [
      {
        heading: "Write down the player you would cut",
        paragraphs: [
          "If you send one player and get two back with a full bench, write the outgoing player and the likely cut on the same side of your notes. Then draw up your best legal lineup after the trade. Which new player starts? Who loses that start? Can you still cover the position you traded away?",
          "The calculator can’t see that cut. It gives the side getting the highest-priced asset a credit when the other side gets more in supporting pieces. Take the gap between the best assets and the gap between everything else. The credit is 10% of the smaller gap, rounded to hundredths. It changes the comparison once. The underlying player prices stay put.",
        ],
      },
      {
        heading: "The credit can change the grade in either direction",
        paragraphs: [
          "These two Sleeper exchanges took place in November 2026. We repriced both on the December 16 board. The calculator divides the difference by the smaller total and calls a gap within 5% Even.",
          "On November 24, C.J. Stroud went for Jadarian Price and Michael Wilson. Stroud’s 35.37 led Price’s 21.48 by 13.89. Wilson supplied the other 15.91. The smaller gap gave Stroud a 1.39 credit, cutting the pair’s lead from 5.71% to 1.71%.",
          "On November 19, George Pickens went for Harold Fannin Jr. and Makai Lemon. Pickens at 39.51 already led the pair. His 15.80 advantage over Fannin at 23.71 exceeded Lemon’s 14.21, so the supporting piece set the 1.42 credit. Pickens’ lead grew from 4.19% to 7.94%.",
        ],
        table: {
          caption: "Listed and adjusted value points, with the single player first",
          headers: ["Player", "Listed", "With credit"],
          rows: [
            ["Stroud", "35.37 vs 37.39", "36.76 vs 37.39"],
            ["Pickens", "39.51 vs 37.92", "40.93 vs 37.92"],
          ],
        },
      },
      {
        heading: "Decide whether the extra spot helps you",
        paragraphs: [
          "Stroud moves from Close to Even against the pair. If you lack a second starting quarterback in Superflex, lean toward Stroud. He carried 5.62 value points for the rest of 2026. Price and Wilson each had zero projected advantage over the model’s replacement starter for that stretch. Sleeper listed both on injured reserve on December 16. Check for activation before counting on either for a start.",
          "Pickens moves from Even to Close. If you can replace Pickens at receiver and Fannin takes over a weak tight end spot, the pair deserves a closer look. If Fannin would sit and Lemon would force a cut, keep Pickens and ask for a pick in place of the bench player.",
          "Use the credit as a prompt to name the roster move. If you have an empty spot and both arrivals improve your lineup, put more weight on the listed totals. If a useful player has to go, check whether you could trade him separately before agreeing. Counting his full price as a loss on top of the credit can charge you twice for the same constraint.",
        ],
      },
    ],
  },
  {
    slug: "reading-trade-tape",
    type: "Guide",
    title: "How to read Trade Tape without guessing acceptance odds",
    description: "Follow a 2027 third through Jacoby Brissett’s completed trades. See why some deals disappear from the chart and what a tied return actually tells you.",
    snapshot: "2026-12-16",
    modelVersion: "dynasty-football-v1",
    sources: [
      receipts,
      board,
      { label: "Trade eligibility and dates", href: revision + "/docs/react/tape/sample.ts" },
      { label: "Solo trades and offer comparisons", href: revision + "/docs/react/tape/Market.tsx" },
    ],
    related: [
      { label: "Compare a 2027 third on Brissett’s Tape", href: "/tape?asset=player:3257&offer=pick:2027:r3:any" },
      { label: "Price Brissett against the pick", href: "/trade?give=pick:2027:r3:any&get=3257" },
    ],
    sections: [
      {
        heading: "Start with the offer you might actually send",
        paragraphs: [
          "Would a 2027 third buy Jacoby Brissett? The useful first question is whether anyone has traded that exact package. Open Brissett in Trade Tape and compare the pick. Select a bar near the offer to bring its trade to the top of the list. Check the date, each asset and which side included the quarterback.",
          "We used the 60-day window ending at the December 16, 2026 board refresh. The saved Sleeper sample stopped on November 29, so it tells us nothing about deals completed after that date. The 24 Brissett trades in the window came from 24 leagues and ran from October 21 through November 26. Live counts change as older trades expire.",
        ],
      },
      {
        heading: "Why 24 trades produced 12 bars",
        paragraphs: [
          "Choose Solo to isolate the trades where Brissett went out alone. The return can still contain several assets. On November 25 a manager sent Brissett and a 2028 third for a 2027 second. Counting the entire second as the price of Brissett would give him credit for the extra third too.",
          "One solo trade on November 9 returned a 2027 fourth and fifth. The board ends at round four. The receipt remains visible, but the chart skips the whole return because the fifth has no price. Treating it as free would understate the package.",
        ],
        table: {
          caption: "Which Brissett trades reached the chart?",
          headers: ["Selection", "Deals", "What changed"],
          rows: [
            ["All", "24", "Brissett on either side"],
            ["Solo", "13", "11 bundles removed"],
            ["Priced solo", "12", "One unpriced fifth"],
          ],
        },
      },
      {
        heading: "Read the ties before raising your bid",
        paragraphs: [
          "At 5.44 value points, the 2027 third sat above six returns, tied four and trailed two. The bars use the December 16 prices before any roster-space credit. They can move when prices refresh even if nobody makes another trade.",
          "All four ties were straight swaps for a 2027 third, on November 12, 20, 22 and 26. The receipts record year and round only. Each seller could have had a different expectation about where the pick would land.",
          "Those four trades give you a concrete opening offer. You can’t divide by 12 to get acceptance odds. We don’t see the offers managers declined, ignored or never received, and the leagues in the sample may have very different quarterback depth.",
        ],
      },
      {
        heading: "Check what the other manager gives up",
        paragraphs: [
          "Before moving up to a second, check the seller’s next Superflex option and any change in Brissett’s role since the last receipt. If trading him creates a lineup hole, ask whether a playable replacement would help more than a higher pick. If the chart has gone quiet, keep the last comparable deal’s date beside your offer and set your ceiling from your own alternatives.",
        ],
      },
    ],
  },
];
