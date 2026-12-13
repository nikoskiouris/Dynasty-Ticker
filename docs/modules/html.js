export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

export function formatNumber(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return "—";
  return numberFormat.format(Math.abs(numeric) < 0.005 ? 0 : numeric);
}

export function playersAndPicksLabel(count) {
  const n = Math.max(0, Math.round(Number(count) || 0));
  return n === 1 ? "1 player or pick" : `${formatNumber(n)} players & picks`;
}

// "1 game", "3 games". many defaults to one + "s".
export function countLabel(count, one, many = `${one}s`) {
  const n = Number(count) || 0;
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

export function formatSignedNumber(value) {
  const numericValue = Number(value) || 0;
  return `${numericValue > 0 ? "+" : ""}${formatNumber(numericValue)}`;
}

function ordinalLabel(rank) {
  const value = Number(rank);
  if (!Number.isFinite(value)) return "";
  const rounded = Math.trunc(value);
  const mod100 = rounded % 100;
  if (mod100 >= 10 && mod100 <= 20) return `${rounded}th`;
  const suffix = { 1: "st", 2: "nd", 3: "rd" }[rounded % 10] || "th";
  return `${rounded}${suffix}`;
}

export function formatStarterRankLabel(rank, totalTeams) {
  const label = ordinalLabel(rank);
  if (!label) return "";
  const total = Number(totalTeams);
  if (!Number.isFinite(total) || total <= 0) return label;
  return `${label}/${total}`;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export async function copyTextToClipboard(text, clipboard = globalThis.navigator?.clipboard, doc = globalThis.document) {
  try {
    if (clipboard?.writeText) {
      await clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the legacy path.
  }
  if (!doc?.body) return false;
  try {
    const tempInput = doc.createElement("textarea");
    tempInput.value = text;
    tempInput.setAttribute("readonly", "");
    tempInput.style.position = "absolute";
    tempInput.style.left = "-9999px";
    doc.body.appendChild(tempInput);
    tempInput.select();
    const copied = doc.execCommand("copy");
    doc.body.removeChild(tempInput);
    return copied;
  } catch {
    return false;
  }
}

// "a QB", "a WR", "a TE", but "an RB": the article follows how it is said.
export function withArticle(word) {
  const text = String(word || "").trim();
  if (!text) return "";
  // Letters read by name that start with a vowel sound: A, E, F, H, I, L, M, N, O, R, S, X.
  const spelled = /^[A-Z]{2,}$/.test(text) ? /^[AEFHILMNORSX]/.test(text) : /^[aeiou]/i.test(text);
  return `${spelled ? "an" : "a"} ${text}`;
}

// "Sam" -> "Sam's", "Chris" -> "Chris'".
export function ownerPossessive(name) {
  const clean = String(name || "").trim();
  if (!clean) return "";
  return /s$/i.test(clean) ? `${clean}'` : `${clean}'s`;
}
