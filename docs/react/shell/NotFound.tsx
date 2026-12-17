import { SiteFooter } from "./SiteFooter";


export function NotFound() {
  return (
    <div className="legal-shell">
      <main className="legal-card">
        <h1>Page not found</h1>
        <div className="landing-actions">
          <a className="legal-btn" href="/players">
            Back to rankings
          </a>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
