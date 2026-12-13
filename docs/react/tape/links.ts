// Completed trades report picks by year and round only. Never silently
// substitute that generic price for an explicitly slotted calculator pick.
export function tapeHref(asset: string, offer: string[] = []) {
  const query = new URLSearchParams({ asset });
  if (offer.length) query.set("offer", offer.join(","));
  return "/tape?" + query;
}

export function offerLinks(sides: string[][], names: Record<string, string>) {
  if (!sides.flat().every(id => /^(player:\d+|pick:\d{4}:r\d+:any)$/.test(id))) return [];
  return sides.flatMap((side, i) => {
    const id = side[0];
    const opposite = sides[1 - i];
    if (side.length !== 1 || !names[id] || !opposite.length || opposite.includes(id)) return [];
    return [{ name: names[id], href: tapeHref(id, opposite) }];
  });
}
