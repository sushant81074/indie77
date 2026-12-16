import { useProfile } from "@/features/account/profile-query";

// Game pages read the wallet from every bet reply; this slow re-read only
// catches changes made elsewhere (a deposit in another tab, an admin credit).
export function useBalancePolling(intervalMs = 60000) {
  return useProfile({ refetchInterval: intervalMs });
}
