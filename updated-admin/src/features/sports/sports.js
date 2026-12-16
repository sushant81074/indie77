// The sports the sportsbook offers, in the order the player site lists them. Each has its
// own page in the admin (/sports/sport/<slug>): its matches, its bets and its totals.
export const SPORTS = [
  { code: "CRICKET", slug: "cricket", name: "Cricket" },
  { code: "VCRICKET", slug: "virtual-cricket", name: "Virtual cricket" },
  { code: "FOOTBALL", slug: "football", name: "Football" },
  { code: "HOCKEY", slug: "hockey", name: "Hockey" },
  { code: "BASKETBALL", slug: "basketball", name: "Basketball" },
  { code: "TENNIS", slug: "tennis", name: "Tennis" },
];

export const sportBySlug = (slug) => SPORTS.find((s) => s.slug === slug) ?? null;
export const sportName = (code) => SPORTS.find((s) => s.code === code)?.name ?? (code ? String(code).charAt(0) + String(code).slice(1).toLowerCase() : "");
