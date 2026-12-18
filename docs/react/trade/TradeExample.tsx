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
        <h2>Gibbs for Walker and McCaffrey</h2>
        <p>
          Kenneth Walker III (43.65) and Christian McCaffrey (42.88) totaled <strong>86.53</strong>.
          That was 6.25% above Jahmyr Gibbs (81.44) before the roster-space credit.
        </p>
        <AnalysisLink slug="jahmyr-gibbs-for-walker-and-mccaffrey">See how the lead changed on December 16</AnalysisLink>
        <a href="/trade?give=8151,4034&amp;get=9221">Try this trade at today’s prices</a>
      </div>
      <div className="trade-example-math">
        <h3>Why the trade graded Even</h3>
        <p>
          Gibbs led Walker by 37.79, less than McCaffrey’s 42.88. The credit was 10% of that
          smaller gap, or 3.78. It brought the Gibbs side to <strong>85.22</strong>, within 5% of the pair.
          Gibbs kept his listed value.
        </p>
        <a href="/methodology">How we value players and trades</a>
      </div>
    </article>
  );
}
