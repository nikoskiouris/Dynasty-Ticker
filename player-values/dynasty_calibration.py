"""Football-only calibration from projected to realized three-season lineup surplus."""

from bisect import bisect_right

# Fit at the 2018 and 2020 preseason and Week 13 cutoffs. X is predicted
# discounted marginal PPR, Y is mean achieved discounted marginal PPR.
FOOTBALL_KNOTS = (
    (0.0, 0.0), (3.51, 4.76), (17.56, 34.16), (44.13, 62.44),
    (78.44, 99.68), (127.52, 124.91), (196.13, 192.01),
    (271.79, 257.96), (396.02, 344.93),
)
# Median top calibrated preseason forecast in the 2018 and 2020 development
# boards. See research/utility-scale.md for the football outcomes and units.
CEILING_SURPLUS = 361.37


def football_score(surplus):
    return round(min(100.0, max(0.0, 100 * surplus / CEILING_SURPLUS)), 2)


def calibrated_football(projected):
    if projected <= 0:
        return 0.0
    high = bisect_right(FOOTBALL_KNOTS, (projected, float("inf")))
    if high == len(FOOTBALL_KNOTS):
        x, y = FOOTBALL_KNOTS[-1]
        return projected * y / x
    x0, y0 = FOOTBALL_KNOTS[high - 1]
    x1, y1 = FOOTBALL_KNOTS[high]
    return y0 + (projected - x0) * (y1 - y0) / (x1 - x0)
