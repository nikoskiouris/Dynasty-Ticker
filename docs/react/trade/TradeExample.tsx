import { AnalysisLink } from "../shell/AnalysisLinks";
// Historical example from price-history/202612130253.json. Keep the explanation
// tied to this board even as the calculator moves on to newer prices.
export function TradeExample() {
  return (
    <article className="trade-example">
      <div>
        <p className="trade-example-date">
          Trade example · <time dateTime="2026-12-13">Dec 13, 2026</time> · 12-team Superflex PPR
        </p>
        <h2>Would you trade two running backs for Jahmyr Gibbs?</h2>
        <p>
          Kenneth Walker III (43.65) and Christian McCaffrey (42.88) total <strong>86.53</strong>.
          Gibbs is worth <strong>81.44</strong>. On listed values alone, the pair’s
          6.25% lead would put this trade in the <strong>Close</strong> range.
        </p>
        <p>
          If you have one starting spot open, Gibbs concentrates more value in that spot.
          If both backs would start, the pair could fill two holes in your lineup.
        </p>
        <AnalysisLink slug="jahmyr-gibbs-for-walker-and-mccaffrey">See how the lead changed on December 16</AnalysisLink>
        <a href="/trade?give=8151,4034&amp;get=9221">Try this trade at today’s prices</a>
      </div>
      <div className="trade-example-math">
        <h3>How the open roster spot changes the grade</h3>
        <p>
          Gibbs leads Walker by 37.79 points. McCaffrey adds 42.88 on the other side.
          The roster-space credit is 10% of the smaller gap, so the Gibbs side gets{" "}
          <strong>3.78</strong> extra points.
        </p>
        <p>
          That brings the Gibbs side to <strong>85.22</strong>, within 5% of 86.53.
          The calculator grades the trade <strong>Even</strong>.
          Gibbs keeps his listed value of 81.44.
        </p>
        <a href="/methodology">How we value players and trades</a>
      </div>
    </article>
  );
}
