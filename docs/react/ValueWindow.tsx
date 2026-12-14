import { useEffect, useState } from "react";
import { fetchValuationBundles } from "../modules/values.js";

// Read the board season even around New Year, when NFL and calendar years differ.
export function ValueWindow({ season }: { season?: number | string }) {
  const [year, setYear] = useState(Number(season));
  useEffect(() => {
    if (season) return;
    let active = true;
    fetchValuationBundles().then(board => {
      if (active) setYear(board.season);
    }).catch(() => {});
    return () => { active = false; };
  }, [season]);
  return (
    <a className="value-window" href="/methodology">
      Value window: {year ? `rest of ${year} + ${year + 1}–${year + 2}` : "rest of this season + next two"}
    </a>
  );
}
