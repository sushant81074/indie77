import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

import { profileQueryKey } from "@/features/account/profile-query";
import { useGameVisits } from "@/features/games/shared/popular";
import { queryClient } from "@/lib/query-client";
import { useSessionStore } from "@/stores/session-store";

/**
 * What every shell does on navigation: refresh the balance, close the menu
 * drawer and go back to the top. Returns the drawer's [open, setOpen].
 */
export function useShell() {
  const { pathname } = useLocation();
  const [navOpen, setNavOpen] = useState(false);
  useGameVisits();

  useEffect(() => {
    // Every navigation refreshes the balance shown in the top bar.
    if (useSessionStore.getState().accessToken) {
      queryClient.invalidateQueries({ queryKey: profileQueryKey });
    }
    setNavOpen(false);
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return [navOpen, setNavOpen];
}
