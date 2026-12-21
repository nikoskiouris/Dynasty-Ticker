# Publishing an analysis

The site reads `manifest.js` at build time. The writing lives alongside it in guides, trades, notes and profiles. Keep private information out of this public repository, even in drafts.

1. Start with a decision a manager can make. Write a new entry in the matching file. Use a unique lower-case slug and a useful description. Missing publication records default to a draft needing editorial review.
2. Pin the data and relevant code to the exact Git commit in Sources. Check the board timestamp and model version. Historical prices alone cannot recover an injury designation or a player's season split. Link the matching directory and full board when using those inputs.
3. For a completed trade, check the acceptance date, duplicate transactions, pick precision and sample window. Explain any missing pieces. State which board you used to reprice the deal. For a calculator example, verify both listed totals, the roster-space credit and the verdict. Keep live tool links separate from those fixed figures.
4. After review, add an explicit record to `publication` with status `published`, author ID, ISO publication and update dates and optionally a next slug. Keep the first edition dates intact. Newest posts lead the Rankings links, with manifest order breaking ties. A numeric Sleeper ID in the article’s `playerId` field also links it from that profile.
5. Run `npm run serve`. Check the raw response and the signed-out page, including the links to the calculator or Tape. Check the sitemap and the response for a draft URL. The build writes exact rewrites to `dist/_redirects` and a fallback sitemap. The live sitemap function applies the same publication rules to the latest board.

## Maintenance

Revisit the affected guide when the model, pick bands, trade filters or source coverage change. For a factual correction, keep the original source and publication date, explain the change in the article and advance its update date. A new market window deserves a new comparison. The daily price refresh leaves every published example intact.

The first edition credits Niko Skiouris on the articles and Dynasty Ticker as publisher. The approved bio and the support address have separate publication settings in the manifest. Only use an address intended for public display. Never include a reader’s private data in a public issue.
