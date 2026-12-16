// These are fixed readings of the board. The trade links deliberately carry
// assets only, so that opening the calculator gets the current board.
const archive = "https://github.com/nikoskiouris/Dynasty-Ticker/blob/596dc49e3834c5c99926e60656ca8f3ec22a115b";
const injuries = { label: "December 16 Sleeper player and injury directory", href: archive + "/docs/data/nfl_players_slim.json" };
const board = { label: "December 16 values, projections and player breakdowns", href: archive + "/docs/data/player_values.json" };
const adjustment = { label: "Calculator roster-space formula", href: archive + "/docs/modules/package-value.js" };

export const trades = [
  {
    slug: "jahmyr-gibbs-for-walker-and-mccaffrey",
    type: "Worked trade",
    title: "Jahmyr Gibbs for Kenneth Walker III and Christian McCaffrey",
    description: "Who starts next to Gibbs? On the December 16 board, a teammate projected for 61.5 PPR points over four games would draw level with the pair.",
    snapshot: "2026-12-16",
    modelVersion: "dynasty-football-v1",
    sources: [
      board,
      injuries,
      adjustment,
      { label: "December 13 archived prices", href: archive + "/docs/data/price-history/202612130253.json" },
    ],
    related: [
      { label: "Price the two backs for Gibbs in the live calculator", href: "/trade?give=8151,4034&get=9221" },
      { label: "Jahmyr Gibbs in Rankings", href: "/player/9221/jahmyr-gibbs" },
    ],
    sections: [
      {
        heading: "Fill both starting spots before you decide",
        paragraphs: [
          "If you trade Walker and McCaffrey for Gibbs, who moves up from your bench? Put that player’s name next to Gibbs and compare both lineups for the weeks your league still plays. This proposed deal is close enough for that fourth player to decide it.",
          "The December 16 forecast gives Walker 82.3 PPR points and McCaffrey 82.1 over their four remaining games. Together that’s 164.4. Subtract Gibbs’s 102.9 and you need 61.5 from the other starter to break even. Above that line, take Gibbs for the stretch run. Below it, keep the pair if both would start.",
          "Sleeper listed Gibbs as questionable on December 16. Confirm his availability before relying on that threshold. Use the same calendar on both sides. If your playoffs end before the NFL regular season, redo the subtraction with just the weeks you can use. Leave out any game after your championship.",
        ],
      },
      {
        heading: "Why the calculator puts Gibbs ahead",
        paragraphs: [
          "Now switch from PPR scoring to dynasty value points. Walker (39.19) and McCaffrey (38.68) lead Gibbs (75.39) by 2.48 before the roster-space adjustment. Gibbs leads Walker by 36.20, less than the 38.68 McCaffrey contributes as the extra player. The calculator gives the Gibbs side 10% of that smaller gap, or 3.62.",
          "That moves the Gibbs side ahead by 1.14. The verdict stays Even because the gap is within 5% of the lower total. The calculator has no information about the teammate you identified above.",
        ],
        table: {
          caption: "December 16 dynasty value points",
          headers: ["Side", "Listed", "Credit", "Adjusted"],
          rows: [
            ["Gibbs", "75.39", "+3.62", "79.01"],
            ["Walker + McCaffrey", "77.87", "0.00", "77.87"],
          ],
        },
      },
      {
        heading: "How much should a small lead matter?",
        paragraphs: [
          "On December 13, the same calculator example gave the pair 86.53 against 85.22 for Gibbs after credit. The lead changed hands in three days while the verdict stayed Even. Asking for another asset every time the lead flips would make this deal hard to close.",
          "For a team already looking ahead, split the December 16 prices by season. The pair’s edge for the rest of 2026 was 7.47 value points (24.40 against 16.93). Gibbs held a 4.99-point edge for 2027–28 (58.46 against 53.47). If you can afford to lose those extra starts now, the future edge gives you a reason to consolidate even with a thin bench.",
        ],
      },
    ],
  },
  {
    slug: "puka-nacua-for-nabers-and-a-second",
    type: "Worked trade",
    title: "Would you take Malik Nabers and a 2027 second for Puka Nacua?",
    description: "A 0.83-point roster-space credit reverses the lead. Check why the two receivers have such different short-term estimates before you choose a side.",
    snapshot: "2026-12-16",
    modelVersion: "dynasty-football-v1",
    sources: [
      board,
      injuries,
      adjustment,
      { label: "How the model handles missing weekly projections", href: archive + "/player-values/inseason.py" },
    ],
    related: [
      { label: "Price the unknown second in the live calculator", href: "/trade?give=11632,pick:2027:r2:any&get=9493" },
      { label: "Try the same deal with a late second", href: "/trade?give=11632,pick:2027:r2:late&get=9493" },
      { label: "Puka Nacua’s current profile", href: "/player/9493/puka-nacua" },
      { label: "Malik Nabers’s current profile", href: "/player/11632/malik-nabers" },
    ],
    sections: [
      {
        heading: "What the second buys",
        paragraphs: [
          "Start with an offer of Nabers and a 2027 second whose slot is unknown. Nabers is worth 32.53 on the December 16 board. At 8.65, the pick covers the full 8.27 gap to Nacua and leaves 0.38 to spare.",
          "Nacua has the highest listed price, so his side receives 10% of the smaller gap. Here that’s his 8.27 advantage over Nabers. Rounded to 0.83, that credit gives his side a 0.45 lead. Both comparisons fall inside the calculator’s Even band.",
        ],
        table: {
          caption: "December 16 dynasty value points with the slot unknown",
          headers: ["Side", "Listed", "Credit", "Adjusted"],
          rows: [
            ["Nacua", "40.80", "+0.83", "41.63"],
            ["Nabers + second", "41.18", "0.00", "41.18"],
          ],
        },
      },
      {
        heading: "Check the missing weeks",
        paragraphs: [
          "The two prices draw on different evidence. The board includes Sleeper projections for all four remaining games for Nabers and none for Nacua. Sleeper also listed Nacua on injured reserve that day. For uncovered games, the model uses a scoring pace based on prior projections and observed production. It multiplies that pace by 0.56 for a player on injured reserve. Its 28.7 remaining PPR points for Nacua fall below the receiver replacement level of 37.175. Nabers projects for 60.8.",
          "That puts all 40.80 of Nacua’s value points in 2027–28. Nabers has 6.78 this season and 25.75 in the next two. Even adding the second’s 8.65 to Nabers’s future value leaves that package 6.40 behind Nacua for a manager who can ignore the rest of 2026.",
          "If you need a starter now, check active status and weekly forecasts before taking Nabers for the projected gain. Check for activation before counting on any Nacua starts. If either receiver would spend the stretch run on your bench, keep Nacua unless you have a specific use for the second.",
        ],
      },
      {
        heading: "Recalculate the credit if the slot firms up",
        paragraphs: [
          "A late second is worth 7.03, so the pick becomes the smaller gap. The credit shrinks to 0.70. Nacua’s side now totals 41.50 against 39.56, a lead of about 4.9%. An early second at 9.46 puts the package ahead at 41.99 against 41.63.",
          "Both versions still read Even. If you are giving up Nacua, ask which roster the pick came from before settling on the return. The slot can move the margin more than the roster-space credit does.",
        ],
      },
    ],
  },
  {
    slug: "justin-jefferson-for-egbuka-and-a-first",
    type: "Worked trade",
    title: "Justin Jefferson for Emeka Egbuka and a 2027 first",
    description: "A real Sleeper deal looks Even with a late first. If the slot is still open, see what happens when you ask for a second back with Jefferson.",
    snapshot: "2026-12-16",
    modelVersion: "dynasty-football-v1",
    sources: [
      { label: "November 29 archive of completed Sleeper trades", href: archive + "/docs/data/trade-receipts.json" },
      { label: "How Trade Tape records the pick year and round", href: archive + "/player-values/research/sleeper_exchanges.py" },
      board,
      adjustment,
    ],
    related: [
      { label: "Price the recorded deal in the live calculator", href: "/trade?give=12514,pick:2027:r1:any&get=6794" },
      { label: "Try it with a late first", href: "/trade?give=12514,pick:2027:r1:late&get=6794" },
      { label: "Try the counteroffer with a second coming back", href: "/trade?give=12514,pick:2027:r1:any&get=6794,pick:2027:r2:any" },
      { label: "Look up recent Jefferson trades on Tape", href: "/tape?asset=player%3A6794" },
    ],
    sections: [
      {
        heading: "What would you pay for the upgrade?",
        paragraphs: [
          "On November 25, 2026, a Sleeper manager gave up Emeka Egbuka and a 2027 first for Justin Jefferson. Trade Tape recorded the deal as transaction 1431350172067074048. We know the round. The archive leaves out whose record determines the slot, a detail that could change the price of this trade by more than the gap between the receivers.",
          "Consider the offer again on the December 16 board. Jefferson projects for 71.2 PPR points over four remaining games, Egbuka for 40.6. That’s a potential gain of 30.6 if you would start either receiver every week. If Egbuka is on your bench, compare Jefferson with the starter he would displace before deciding to spend a first.",
        ],
      },
      {
        heading: "When the pick overtakes the player",
        paragraphs: [
          "Jefferson lists at 35.55 dynasty value points. Egbuka (22.62) plus an unknown first (21.39) totals 44.01. Jefferson’s 12.93 lead over Egbuka is smaller than the pick’s value, so his side earns 10% of 12.93 in roster-space credit. That adds 1.29 and still leaves the package 7.17 ahead.",
          "With an early first at 29.38, the pick becomes the most valuable piece on Egbuka’s side. Jefferson leads it by only 6.17, so the credit falls to 0.62. A more expensive pick increases the cost of the package and reduces the credit you get for consolidating.",
        ],
        table: {
          caption: "December 16 adjusted totals for the November trade",
          headers: ["First", "Egbuka + pick", "Jefferson", "Grade"],
          rows: [
            ["Unknown", "44.01", "36.84", "Unfair"],
            ["Early", "52.00", "36.17", "Lopsided"],
            ["Middle", "43.55", "36.84", "Unfair"],
            ["Late", "36.49", "36.84", "Even"],
          ],
        },
      },
      {
        heading: "Ask for a second back if the slot is uncertain",
        paragraphs: [
          "A late first at 13.87 puts the two sides within 0.35 after credit. That’s the version to pursue if Jefferson would improve your playoff lineup. The managers in November may have had a good read on the slot. The later board can’t tell us what they knew then.",
          "For a first with an uncertain slot, try a counteroffer. Ask for Jefferson and a 2027 second. At the whole-round price of 8.65, that second brings Jefferson’s side to 44.20 before credit. The supporting pieces now differ by 12.74 (21.39 minus 8.65), so the credit is 1.27. The adjusted comparison is 45.47 against 44.01, in the Even range.",
          "Only the original deal appears in that receipt. If your first could land early, even the proposed second leaves you giving up 52.00 for 44.82. Keep the pick or ask for more before accepting that risk.",
        ],
      },
    ],
  },
  {
    slug: "jeremiyah-love-for-a-2027-first",
    type: "Worked trade",
    title: "Jeremiyah Love for a 2027 first, as recorded on Trade Tape",
    description: "A completed Sleeper deal looks Even with the draft slot unknown. The early and late scenarios each grade Lopsided, in opposite directions.",
    snapshot: "2026-12-16",
    modelVersion: "dynasty-football-v1",
    sources: [
      { label: "November 29 archive of completed Sleeper trades", href: archive + "/docs/data/trade-receipts.json" },
      { label: "Which trade details the archive keeps", href: archive + "/player-values/research/sleeper_exchanges.py" },
      board,
      { label: "Calculator verdict thresholds", href: archive + "/docs/modules/value-calc.js" },
    ],
    related: [
      { label: "Price Love for an unknown first in the live calculator", href: "/trade?give=pick:2027:r1:any&get=13287" },
      { label: "Try an early first", href: "/trade?give=pick:2027:r1:early&get=13287" },
      { label: "Try a late first", href: "/trade?give=pick:2027:r1:late&get=13287" },
      { label: "Jeremiyah Love’s current profile", href: "/player/13287/jeremiyah-love" },
    ],
    sections: [
      {
        heading: "What actually changed hands",
        paragraphs: [
          "On October 10, 2026, a Sleeper league recorded Jeremiyah Love for a 2027 first, with no other assets in the exchange. You can find transaction 1414732169464582144 in the November 29 Trade Tape archive. Older trades drop out of the live feed after 60 days.",
          "The record preserves the year and round. It leaves out the original roster behind the pick, so we can’t recover the expected draft slot from this receipt. Here’s what the same offer would have looked like on December 16. These later estimates tell us nothing about the prices the managers saw in October.",
        ],
      },
      {
        heading: "Why an unknown first differs from a middle first",
        paragraphs: [
          "Love lists at 22.39. The board averages the early, middle and late groups to get 21.39 for an unknown first. With one asset each, neither side earns roster-space credit. The listed and adjusted totals are identical, and Love’s 1.00 lead is about 4.7% of the pick’s value.",
          "Choose a middle first instead and the pick drops to 20.93. That small change puts Love about 7% ahead, enough for Close. The early and late cases show the bigger risk in settling on a single price.",
        ],
        table: {
          caption: "December 16 scenarios with Love fixed at 22.39",
          headers: ["First", "Value", "Lead", "Grade"],
          rows: [
            ["Unknown", "21.39", "Love by 1.00", "Even"],
            ["Early", "29.38", "Pick by 6.99", "Lopsided"],
            ["Middle", "20.93", "Love by 1.46", "Close"],
            ["Late", "13.87", "Love by 8.52", "Lopsided"],
          ],
        },
      },
      {
        heading: "Would you move your own first?",
        paragraphs: [
          "If your roster could still earn an early pick, keep the first until you know how your league sets draft order. If the original roster is locked into the late group, the December board makes a strong case for taking Love straight up. When the range is wide, waiting for the slot to settle may be worth more than bargaining over a small add-on.",
          "There’s another reason to be careful with this example. Less than 44 minutes later the same league recorded another exchange of Love for a 2027 first (transaction 1414741424758419456). The records can’t establish whether it was the same pick. Count this as evidence from one league. It gives no estimate of how often another manager would accept.",
        ],
      },
    ],
  },
];
