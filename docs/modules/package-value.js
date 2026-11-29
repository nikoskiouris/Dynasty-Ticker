import { priceHundredths } from "./price-units.js";

export function finiteAssetValue(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : 0;
}

function packageTotals(values) {
  const prices = (Array.isArray(values) ? values : []).map(value => priceHundredths(finiteAssetValue(value)));
  const best = Math.max(0, ...prices);
  const total = prices.reduce((sum, price) => sum + price, 0);
  return { best, total, other: total - best };
}

// Roster-space heuristic. If one side receives the best asset and the other
// receives more value in supporting pieces, credit 10% of the smaller gap.
// Work in hundredths so the itemized totals and the displayed credit agree.
export function calculatePackageAdjustment({ myValues, theirValues }) {
  const mine = packageTotals(myValues);
  const theirs = packageTotals(theirValues);
  const bestGap = mine.best - theirs.best;
  const supportingGap = theirs.other - mine.other;
  const credit = Math.sign(bestGap) === Math.sign(supportingGap)
    ? Math.round(Math.min(Math.abs(bestGap), Math.abs(supportingGap)) / 10) : 0;
  const side = credit ? (bestGap > 0 ? "my" : "their") : null;
  return {
    myBaseValue: mine.total / 100,
    theirBaseValue: theirs.total / 100,
    myAdjustedValue: (mine.total + (side === "my" ? credit : 0)) / 100,
    theirAdjustedValue: (theirs.total + (side === "their" ? credit : 0)) / 100,
    packageAdjustment: credit / 100,
    packageAdjustmentSide: side,
  };
}
