import { useQuery } from "@tanstack/react-query";

import { userApi } from "@/api/user";
import { queryClient } from "@/lib/query-client";
import { getAccessToken, useIsAuthenticated } from "@/stores/session-store";

export const profileQueryKey = ["profile"];

const fetchProfile = async () => {
  // The session can end between render and fetch; don't send a request
  // that can only fail.
  if (!getAccessToken()) return null;
  const res = await userApi.getProfile();
  if (!res?.status) throw new Error(res?.message ?? "Unable to load profile");
  // { user, bankDetail, profileCompleteStatus }
  return res.data;
};

export const useProfile = (options) => {
  const isAuthenticated = useIsAuthenticated();
  return useQuery({
    queryKey: profileQueryKey,
    queryFn: fetchProfile,
    enabled: isAuthenticated,
    ...options,
  });
};

// Re-reads the profile (and with it the wallet balance) everywhere it is shown.
export const refreshProfile = () => queryClient.invalidateQueries({ queryKey: profileQueryKey });

/** Sets the wallet shown everywhere from a game reply's `wallet` (no profile request). */
export const setWallet = (wallet) => {
  if (!wallet || typeof wallet.wallet_balance !== "number") return false;
  queryClient.setQueryData(profileQueryKey, (old) => (old?.user ? { ...old, user: { ...old.user, ...wallet } } : old));
  return true;
};

/**
 * Applies the wallet a game reply carries; only when a reply has none does
 * it fall back to re-reading the profile.
 */
export const applyWallet = (res) => {
  if (!setWallet(res?.wallet)) refreshProfile();
};

/** The wallet as it was before a win of `payout` (shown until the game reveals the win). */
export const withoutPayout = (wallet, payout) =>
  wallet && typeof wallet.wallet_balance === "number" ? { ...wallet, wallet_balance: Math.round((wallet.wallet_balance - (payout ?? 0)) * 100) / 100 } : null;

/** Moves the shown wallet by `amount` (games with several bets in flight, like Plinko). */
export const addToWallet = (amount) =>
  queryClient.setQueryData(profileQueryKey, (old) =>
    old?.user && typeof old.user.wallet_balance === "number" ? { ...old, user: { ...old.user, wallet_balance: Math.round((old.user.wallet_balance + amount) * 100) / 100 } } : old,
  );
