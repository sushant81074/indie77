// Wording and the team rules as the app shows them. The sportsbook checks every
// team again when it is saved (it is the authority); this only guides the player.

const ROLES = {
  WK: ["Wicket-keeper", "Wicket-keepers"],
  BAT: ["Batter", "Batters"],
  AR: ["All-rounder", "All-rounders"],
  BOWL: ["Bowler", "Bowlers"],
  GK: ["Goalkeeper", "Goalkeepers"],
  DEF: ["Defender", "Defenders"],
  MID: ["Midfielder", "Midfielders"],
  FWD: ["Forward", "Forwards"],
  PG: ["Point guard", "Point guards"],
  SG: ["Shooting guard", "Shooting guards"],
  SF: ["Small forward", "Small forwards"],
  PF: ["Power forward", "Power forwards"],
  C: ["Center", "Centers"],
  OTHER: ["Other", "Others"],
};
export const roleName = (role, many = false) => ROLES[role]?.[many ? 1 : 0] ?? role;
const counted = (role, n) => `${n} ${roleName(role, n !== 1).toLowerCase()}`;

/** The first thing still wrong with the picked players, or null when the team is complete. */
export const pickProblem = (rules, picks) => {
  if (picks.length < rules.teamSize) return `Pick ${rules.teamSize - picks.length} more player${rules.teamSize - picks.length === 1 ? "" : "s"}.`;
  for (const rule of rules.roles) {
    const n = picks.filter((p) => p.role === rule.role).length;
    if (n < rule.min) return `Pick at least ${counted(rule.role, rule.min)}.`;
  }
  return null;
};

/** Why this player cannot be added right now, or null if they can. */
export const addProblem = (rules, picks, player) => {
  if (player.isRemoved) return "No longer in the squad";
  if (picks.length >= rules.teamSize) return "Your team is full";
  if (picks.filter((p) => p.side === player.side).length >= rules.maxPerSide) return `At most ${rules.maxPerSide} from one team`;
  const rule = rules.roles.find((r) => r.role === player.role);
  if (rule && picks.filter((p) => p.role === player.role).length >= rule.max) return `At most ${counted(player.role, rule.max)}`;
  // Leave room for the roles that still need their minimum.
  const needed = rules.roles.reduce((sum, r) => sum + Math.max(0, r.min - picks.filter((p) => p.role === r.role).length - (r.role === player.role ? 1 : 0)), 0);
  if (picks.length + 1 + needed > rules.teamSize) return "Leave room for the other roles";
  return null;
};

/** A team's points from the live player points (captain and vice-captain multiplied). */
export const teamTotal = (rules, team, players) => {
  const byId = new Map(players.map((p) => [p.id, p]));
  const total = team.playerIds.reduce((sum, id) => sum + (byId.get(id)?.points ?? 0) * (id === team.captainId ? rules.captainMultiplier : id === team.viceCaptainId ? rules.viceMultiplier : 1), 0);
  return Math.round(total * 100) / 100;
};

export const CONTEST_STATE = {
  OPEN: { label: "Open", variant: "success" },
  LIVE: { label: "Live", variant: "destructive" },
  SETTLED: { label: "Finished", variant: "secondary" },
  CANCELLED: { label: "Cancelled", variant: "outline" },
};

export const ENTRY_STATE = {
  PENDING: { label: "Joining…", variant: "secondary" },
  JOINED: { label: "Joined", variant: "default" },
  REJECTED: { label: "Not joined", variant: "outline" },
  SETTLED: { label: "Finished", variant: "secondary" },
  REFUNDED: { label: "Refunded", variant: "outline" },
};

export const ordinal = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
export const pointsText = (points) => (Math.round((points ?? 0) * 100) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
