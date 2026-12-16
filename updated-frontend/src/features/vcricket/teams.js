// Team colours and short names for virtual cricket. Virtual teams are named by
// the odds server (e.g. "Mumbai Strikers (e)"), so both are worked out from the
// name: the same team always gets the same colour, and two sides never share one.

const PALETTE = ["#7c3aed", "#ec4899", "#f59e0b", "#0ea5e9", "#22c55e", "#ef4444", "#eab308", "#14b8a6", "#f97316", "#6366f1"];

const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** The kit colour of each side. */
export function teamColors(home, away) {
  const h = hash(String(home ?? "")) % PALETTE.length;
  let a = hash(String(away ?? "")) % PALETTE.length;
  if (a === h) a = (a + 3) % PALETTE.length;
  return { home: PALETTE[h], away: PALETTE[a] };
}

/** "Kolkata Knight Riders (e)" → "KKR"; "Titans" → "TIT". */
export function shortName(name) {
  const words = String(name ?? "")
    .replace(/\(.*?\)/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "";
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words
    .map((w) => w[0])
    .join("")
    .slice(0, 4)
    .toUpperCase();
}
