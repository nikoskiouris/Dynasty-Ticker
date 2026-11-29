"""Rookie draft-slot estimates from realized NFL outcomes."""
from datetime import date
from statistics import mean

from dynasty_calibration import football_score
from dynasty_value import DISCOUNT

# Mean observed, discounted three-season PPR above replacement. Twelve groups
# of four slots from the first 48 eligible selections in each NFL draft.
# Reproduce these constants with fit_rookie_picks.py (2000–2018 draft classes).
SLOT_SURPLUS = ((119.128, 84.876, 56.248), (38.362, 38.362, 28.526),
                (28.526, 22.675, 14.994), (8.0, 4.382, 4.382))
ROUND_NAMES = ("1st", "2nd", "3rd", "4th")


def rookie_pick_board(first_year, as_of):
    today = date.fromisoformat(as_of[:10])
    result = {}
    for year in range(first_year, first_year + 3):
        # September 1 is the same fixed approximation of rookie season start
        # for every class; even the nearest class waits if games are months away.
        wait = max(0, (date(year, 9, 1) - today).days / 365.2425)
        discount = DISCOUNT ** wait
        for round_no, bands in enumerate(SLOT_SURPLUS, start=1):
            for slot, expectation in zip(("early", "mid", "late", "any"), (*bands, mean(bands))):
                label = f"{year} {ROUND_NAMES[round_no - 1]}"
                if slot != "any":
                    label += f" ({slot.title()})"
                result[f"pick:{year}:r{round_no}:{slot}"] = {
                    "name": label, "value": football_score(expectation * discount),
                }
    return result
