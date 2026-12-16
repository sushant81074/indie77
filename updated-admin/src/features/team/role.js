import { useQuery } from "@tanstack/react-query";

import { teamApi } from "@/api/admin";
import { env } from "@/config/env";
import { useSessionStore } from "@/stores/session-store";

// What the signed-in admin's role lets them do (the server enforces it; this
// only hides what they can't use). Until it loads, and in control mode, the
// admin is treated as an owner.

export const ROLES = [
  { value: "owner", label: "Owner", hint: "Everything, including every other admin." },
  { value: "admin", label: "Admin", hint: "Everything an owner can, but manages only managers, agents and the roles below." },
  { value: "manager", label: "Manager", hint: "Their own players and agents: approves deposits and withdrawals, adds players, blocks and bans them, sets their agents' share and sees their commissions. No balance changes, settings or games." },
  { value: "agent", label: "Agent", hint: "Only their own players: adds them, sees each player's statement, a summary and their commission and invoices." },
  { value: "finance", label: "Finance", hint: "Deposits, withdrawals, balances, payment and bonus settings, voiding bets." },
  { value: "support", label: "Support", hint: "Players: blocking and banning. Reads everything else." },
  { value: "viewer", label: "Viewer", hint: "Reads everything, changes nothing." },
];

export const roleLabel = (value) => ROLES.find((r) => r.value === value)?.label ?? value;

const OWNER = { role: "owner", money: true, requests: true, players: true, assign_agents: true, add_players: true, site: true, games: true, team: true, commissions: true, commissions_close: true, commissions_settings: true, set_manager_share: true, set_agent_share: true, team_roles: ROLES.map((r) => r.value), agent: false, read_only: false };

export const useAdminMe = () => {
  const token = useSessionStore((s) => s.token);
  return useQuery({
    queryKey: ["admin-me", token],
    queryFn: () => teamApi.me().then((r) => r.data),
    enabled: Boolean(token) && !env.controlMode,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
};

/** { role, money, requests, players, assign_agents, games, team, team_roles, agent, read_only } for the signed-in admin. */
export const useRole = () => {
  const { data } = useAdminMe();
  return data ?? OWNER;
};
