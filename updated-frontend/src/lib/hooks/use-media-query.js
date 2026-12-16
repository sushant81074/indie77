import { useEffect, useState } from "react";

/** Whether `query` (a CSS media query) matches, kept up to date. */
export function useMediaQuery(query) {
  const read = () => typeof window !== "undefined" && window.matchMedia(query).matches;
  const [matches, setMatches] = useState(read);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener("change", update);
    return () => list.removeEventListener("change", update);
  }, [query]);
  return matches;
}
