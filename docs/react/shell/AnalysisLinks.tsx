// Vite embeds only public titles and routes, independent of the daily board.
declare const __ANALYSIS_LINKS__: { path: string; title: string; playerId?: string }[];
const links = __ANALYSIS_LINKS__;

export function AnalysisLink({ slug, children }: { slug: string; children: string }) {
  const item = links.find(item => item.path === "/analysis/" + slug);
  return item ? <a href={item.path}>{children}</a> : null;
}

export function LatestAnalysis() {
  if (!links.length) return null;
  return (
    <section className="latest-analysis" aria-label="Latest analysis">
      <h2>Latest analysis</h2>
      <div>
        {links.slice(0, 2).map(item => <a key={item.path} href={item.path}>{item.title}</a>)}
      </div>
      <a href="/analysis">View all →</a>
    </section>
  );
}

export function PlayerStudy({ id }: { id: string }) {
  const story = links.find(item => item.playerId === id);
  return story ? <p>Player study · <a href={story.path}>{story.title}</a></p> : null;
}
