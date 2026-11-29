"""Match archived DynastyProcess 2QB expert ranks to player IDs."""
import re
import unicodedata
from collections import defaultdict
from datetime import date, timedelta

POSITIONS = {"QB", "RB", "WR", "TE"}
MAX_AGE = timedelta(days=10)


def name_key(name):
    plain = unicodedata.normalize("NFKD", name.lower()).encode("ascii", "ignore").decode()
    base = re.sub(r"[^a-z0-9]", "", plain)
    return re.sub(r"(?:jr|sr|iii|ii|iv)$", "", base)


def parse_expert_values(value_rows, id_rows, model_rows, as_of):
    """Match dated ranks by stable player ID, using unique name/position as a fallback."""
    by_fp, by_name = defaultdict(set), defaultdict(set)
    for row in id_rows:
        sid, fp = row["sleeper_id"], row["fantasypros_id"]
        if sid.isdigit():
            if fp.isdigit():
                by_fp[fp].add(sid)
            by_name[name_key(row["name"]), row["position"]].add(sid)
    for sid, player in model_rows.items():
        by_name[name_key(player["name"]), player["pos"]].add(sid)

    values = defaultdict(set)
    for row in value_rows:
        pos, raw = row["pos"], row["value_2qb"]
        if pos not in POSITIONS or not raw.isdigit() or int(raw) <= 0:
            continue
        published = date.fromisoformat(row["scrape_date"])
        if not timedelta(0) <= as_of.date() - published <= MAX_AGE:
            continue
        matches = by_fp[row["fp_id"]] or by_name[name_key(row["player"]), pos]
        if len(matches) == 1:
            values[next(iter(matches))].add(int(raw))
    return {sid: next(iter(scores)) for sid, scores in values.items() if len(scores) == 1}
