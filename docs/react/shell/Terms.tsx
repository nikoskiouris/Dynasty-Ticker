export function Terms() {
  return (
    <div className="legal-shell">
      <main className="legal-card legal-prose">
        <h1 id="values-and-odds">Terms and licenses</h1>
        <p>
          We adapt <a href="https://github.com/nflverse/nflverse-data">nflverse data</a> (
          <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>) into player and pick
          estimates. Draft data comes from{" "}
          <a href="https://www.pro-football-reference.com/draft/">Pro Football Reference</a> and schedules
          from <a href="https://github.com/nflverse/nflverse-data/releases/tag/schedules">Lee Sharpe</a>.
        </p>
      </main>
      <footer className="legal-foot">
        <a href="/methodology">Value methodology</a>
        <a href="/privacy">Privacy</a>
      </footer>
    </div>
  );
}
