export function NotFound() {
  return (
    <div className="legal-shell">
      <main className="legal-card">
        <h1>This page doesn't exist</h1>
        <p>The link may be old or mistyped. Try one of these:</p>
        <div className="landing-actions">
          <a className="legal-btn" href="/leagues">My League</a>
          <a className="legal-btn" href="/trade">Trade calculator</a>
          <a className="legal-btn" href="/players">Rankings</a>
        </div>
      </main>
    </div>
  );
}
