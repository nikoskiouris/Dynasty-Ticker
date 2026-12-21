import { AnalysisLink } from "../shell/AnalysisLinks";
// Dated editorial example. Both price and factor splits come from
// docs/data/player_values.json at 95a8f1c and b505947, independent of today's board.
export function MarketNote() {
  return (
    <article className="market-note" id="market-note" tabIndex={-1}>
      <div>
        <p className="market-note-date">
          Rankings analysis · <time dateTime="2026-12-06">Dec 6</time>–<time dateTime="2026-12-13">13, 2026</time>
        </p>
        <h2>Why Josh Jacobs gained 4.39 points</h2>
        <p>
          <a href="/player/5850/josh-jacobs">Josh Jacobs</a> rose from <strong>6.58 to 10.97</strong> on our
          Superflex board. Our five-game projection for Jacobs rose from 53.1 to 58.5 PPR points while the
          replacement starter fell from 49.5 to 44.4. That wider gap lifted his rest-of-season value by
          4.90 points, even as his value for the next two seasons slipped by 0.51.
        </p>
        <p>
          For a contender, the key question is who Jacobs would replace. If your flex already projects close
          to his 58.5 PPR points over those five games, you’d capture little of that gain. A rebuilding team
          had even less reason to pay the higher price.
        </p>
        <p><AnalysisLink slug="josh-jacobs-december-move">Compare Jacobs with Etienne and Charbonnet</AnalysisLink></p>
        <a href="/methodology#players">How we value a starting lineup</a>
      </div>
    </article>
  );
}
