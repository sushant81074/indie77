import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

/** What every shell does on navigation: close the menu drawer and go back to the top. Returns the drawer's [open, setOpen]. */
export function useShell() {
  const { pathname } = useLocation();
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    setNavOpen(false);
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return [navOpen, setNavOpen];
}
