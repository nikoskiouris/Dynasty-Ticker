export function LuckTip({ text, medianGames }: { text: string; medianGames: boolean }) {
  return (
    <details className="standings-legend">
      <summary>What these mean</summary>
      <p><strong>Luck</strong> shows wins above or below what your weekly scores would earn against every team.</p>
      {text && <p>{text}</p>}
      <p><strong>All-play</strong> is your record if you played every other team each week.</p>
      {medianGames && <p>Records include games against the weekly median. Luck uses head-to-head wins only.</p>}
    </details>
  );
}
