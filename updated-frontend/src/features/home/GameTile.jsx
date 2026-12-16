import { ChevronRight, Play } from "lucide-react";
import { Link } from "react-router-dom";

import { useExchange } from "@/config/brand";
import { useGameOff } from "@/features/games/shared/game-switch";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { Badge } from "@/ui/badge";
import { gameArt, hasSaffronArt } from "@/config/game-art";
import { guestTo } from "@/app/routes/open-paths";

// `token` tiles show transparent lottery artwork on a branded card; the rest
// are full-bleed cover art. The exchange layout has its own, flatter tile.
export function GameTile({ game, className }) {
  const isAuthenticated = useIsAuthenticated();
  const exchange = useExchange();
  const isToken = game.variant === "token";
  const off = useGameOff(game.id);
  const to = guestTo(game.path, isAuthenticated);

  if (exchange) return <ExchangeTile game={game} to={to} off={off} className={className} />;

  return (
    <Link
      to={to}
      onClick={(event) => off && event.preventDefault()}
      aria-disabled={off || undefined}
      className={cn(
        "group relative block overflow-hidden rounded-2xl border bg-card shadow-card outline-none transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-glow focus-visible:ring-2 focus-visible:ring-ring",
        off && "cursor-not-allowed hover:translate-y-0 hover:border-border hover:shadow-card",
        className
      )}
    >
      <div
        className={cn(
          "relative aspect-[3/4] overflow-hidden",
          isToken &&
            "bg-[radial-gradient(120%_80%_at_50%_0%,hsl(156_72%_42%/0.35),transparent_70%),linear-gradient(180deg,hsl(228_24%_14%),hsl(228_28%_9%))]"
        )}
      >
        <img
          src={game.art}
          alt={game.name}
          loading="lazy"
          className={cn(
            "size-full transition-transform duration-500 group-hover:scale-105",
            isToken ? "object-contain p-6" : "object-cover",
            (game.comingSoon || off) && "opacity-50 grayscale-[40%]"
          )}
        />
        <div className={cn("absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity duration-300", !off && "group-hover:opacity-100")}>
          <span className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-glow">
            <Play className="ml-0.5 size-6 fill-current" />
          </span>
        </div>

        {off && (
          <Badge className="absolute inset-x-2 top-2 justify-center border-amber-300/30 bg-black/75 text-[11px] text-amber-200 backdrop-blur">
            Down for maintenance
          </Badge>
        )}
        {game.comingSoon && (
          <Badge className="absolute left-3 top-3 border-white/10 bg-black/60 text-white backdrop-blur">
            Coming soon
          </Badge>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 border-t px-3.5 py-3">
        <p className="truncate font-display text-sm font-semibold">{game.name}</p>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-all group-hover:translate-x-0.5 group-hover:text-primary" />
      </div>
    </Link>
  );
}

// The exchange way: the wide Saffron banner with the name on an accent-to-slate
// strip under it. A `token` game without a banner shows its transparent lottery
// art on a slate card.
function ExchangeTile({ game, to, off, className }) {
  const isToken = game.variant === "token" && !hasSaffronArt(game);
  return (
    <Link
      to={to}
      onClick={(event) => off && event.preventDefault()}
      aria-disabled={off || undefined}
      className={cn("group relative block overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-ring", off && "cursor-not-allowed", className)}
    >
      <div className={cn("relative aspect-video overflow-hidden", isToken && "bg-exch-slate")}>
        <img
          src={gameArt(game, true)}
          alt={game.name}
          loading="lazy"
          className={cn(
            "size-full transition-transform duration-300 group-hover:scale-105",
            isToken ? "object-contain p-4" : "object-cover",
            (game.comingSoon || off) && "opacity-50 grayscale-[40%]"
          )}
        />
        {off && <span className="absolute inset-x-0 top-0 bg-black/75 py-0.5 text-center text-[10px] font-bold uppercase text-white">Maintenance</span>}
        {game.comingSoon && <span className="absolute inset-x-0 top-0 bg-black/60 py-0.5 text-center text-[10px] font-bold uppercase text-white">Coming soon</span>}
      </div>
      <p className="gradient-label truncate px-[3px] py-[3px] text-center text-[10px] font-bold uppercase leading-[14px] sm:text-[11px]">{game.name}</p>
    </Link>
  );
}
