import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { useGameArt } from "@/config/game-art";
import { useGameOff } from "@/features/games/shared/game-switch";
import { useProfile } from "@/features/account/profile-query";
import { useExposure, useMyBets } from "@/features/sports/use-sports";
import { BetRow } from "@/features/sports/parts";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { guestTo } from "@/app/routes/open-paths";

// Pieces both exchange skins (brand layouts "onex" and "fairplay") share.

/** "1,234.50", or a dash while loading. */
export const money = (value) => (value == null ? "–" : Number(value).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

/** The player's balance and what is at risk on open bets. */
export function useFunds() {
  const { data } = useProfile();
  const exposure = useExposure();
  return { balance: data?.user?.wallet_balance, exposure, name: data?.user?.name || data?.user?.mobile || "Player" };
}

/** The time of day, "14:05", kept current. */
export function Clock({ className }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);
  return <time className={cn("tabular-nums", className)}>{now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</time>;
}

/** How many matches each sport has (`live`: only those in play), from the lobby's fixtures. */
export function useSportCounts(fixtures, live = false) {
  return useMemo(() => {
    const counts = {};
    for (const f of fixtures ?? []) if (!live || f.inPlay) counts[f.sport] = (counts[f.sport] ?? 0) + 1;
    return counts;
  }, [fixtures, live]);
}

/** A game as the skins show it: the brand's banner for it, the name over its foot. */
export function SkinTile({ game, className, imageClassName }) {
  const isAuthenticated = useIsAuthenticated();
  const off = useGameOff(game.id);
  const art = useGameArt();
  return (
    <Link
      to={guestTo(game.path, isAuthenticated)}
      onClick={(event) => off && event.preventDefault()}
      aria-disabled={off || undefined}
      className={cn("group relative block overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-ring", off && "cursor-not-allowed", className)}
    >
      <img
        src={art(game)}
        alt={game.name}
        loading="lazy"
        className={cn("size-full object-cover transition-transform duration-300 group-hover:scale-105", (game.comingSoon || off) && "opacity-50 grayscale-[40%]", imageClassName)}
      />
      {(off || game.comingSoon) && <span className="absolute inset-x-0 top-0 bg-black/70 py-0.5 text-center text-[10px] font-bold uppercase text-white">{off ? "Maintenance" : "Coming soon"}</span>}
      <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/80 to-transparent px-2 pb-1.5 pt-5 text-left text-xs font-bold text-white">{game.name}</span>
    </Link>
  );
}

/** The signed-in player's bets that are still open, newest first. */
function OpenBets({ empty }) {
  const { bets } = useMyBets();
  const open = (bets ?? []).filter((b) => b.status === "PENDING" || b.status === "ACCEPTED");
  if (!bets) return <p className="p-4 text-center text-sm opacity-70">Loading…</p>;
  if (open.length === 0) return empty;
  return (
    <ul className="max-h-[360px] divide-y divide-border overflow-y-auto scrollbar-thin">
      {open.slice(0, 20).map((bet) => (
        <BetRow key={bet.id} bet={bet} />
      ))}
    </ul>
  );
}

/**
 * The bet slip and the open bets, as two tabs. A price picked on any match opens that match
 * with the bet ready (the slip itself lives on the match page), so the slip tab says how to start.
 */
export function SlipTabs({ tabClassName, activeClassName, bodyClassName, emptyClassName }) {
  const isAuthenticated = useIsAuthenticated();
  const [tab, setTab] = useState("slip");
  const empty = (text) => <p className={cn("px-4 py-6 text-center text-sm", emptyClassName)}>{text}</p>;
  return (
    <div>
      <div className="grid grid-cols-2">
        {[
          ["slip", "Bet slip"],
          ["mine", "My bets"],
        ].map(([key, label]) => (
          <button key={key} type="button" onClick={() => setTab(key)} className={cn(tabClassName, tab === key && activeClassName)}>
            {label}
          </button>
        ))}
      </div>
      <div className={bodyClassName}>
        {tab === "slip" ? (
          empty("Your bet slip is empty. Tap a price on any match to add a bet.")
        ) : !isAuthenticated ? (
          <p className={cn("px-4 py-6 text-center text-sm", emptyClassName)}>
            <Link to="/login" className="font-bold underline">
              Log in
            </Link>{" "}
            to see your bets.
          </p>
        ) : (
          <OpenBets empty={empty("You have no open bets.")} />
        )}
      </div>
    </div>
  );
}
