import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Link, NavLink, useLocation } from "react-router-dom";

import { gameCategories } from "@/config/catalog";
import { primaryNav } from "@/config/navigation";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { Badge } from "@/ui/badge";
import { LogoMark } from "@/ui/logo-mark";
import { guestTo } from "@/app/routes/open-paths";

function SectionLabel({ children }) {
  return (
    <p className="px-3 pb-2 pt-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
      {children}
    </p>
  );
}

const itemClass = ({ isActive }) =>
  cn(
    "group relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
    isActive
      ? "bg-primary/10 text-foreground before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-primary"
      : "text-sidebar-foreground hover:bg-accent/60 hover:text-foreground"
  );

function GameGroup({ category, isAuthenticated, onNavigate }) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(true);
  const Icon = category.icon;
  const hasActive = category.games.some((game) => pathname === game.path);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className={cn(
          "flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors hover:bg-accent/60 hover:text-foreground",
          hasActive ? "text-foreground" : "text-sidebar-foreground"
        )}
      >
        <Icon className="size-[18px] text-muted-foreground" />
        <span className="flex-1 text-left">{category.title}</span>
        <ChevronDown
          className={cn("size-4 text-muted-foreground transition-transform", !open && "-rotate-90")}
        />
      </button>
      {open && (
        <div className="ml-[22px] mt-0.5 space-y-0.5 border-l border-sidebar-border pl-2.5">
          {category.games.map((game) => (
            <NavLink
              key={game.id}
              to={guestTo(game.path, isAuthenticated)}
              end
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  "flex h-9 items-center gap-2.5 rounded-lg px-2 text-[13px] transition-colors",
                  isActive && isAuthenticated
                    ? "bg-accent text-foreground"
                    : "text-sidebar-foreground hover:bg-accent/60 hover:text-foreground"
                )
              }
            >
              <img
                src={game.art}
                alt=""
                loading="lazy"
                className={cn(
                  "size-6 shrink-0 rounded-md object-cover",
                  game.variant === "token" && "bg-secondary object-contain p-0.5"
                )}
              />
              <span className="truncate">{game.name}</span>
              {game.comingSoon && (
                <Badge variant="outline" className="ml-auto px-1.5 py-0 text-[9px]">
                  Soon
                </Badge>
              )}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

export function Sidebar({ onNavigate }) {
  const isAuthenticated = useIsAuthenticated();

  return (
    <div className="flex h-full flex-col">
      <Link
        to="/"
        onClick={onNavigate}
        className="flex h-[var(--shell-topbar-height)] shrink-0 items-center gap-3 border-b border-sidebar-border px-5"
      >
        <LogoMark />
      </Link>

      <nav className="flex-1 overflow-y-auto px-3 pb-6 scrollbar-thin" aria-label="Main">
        <SectionLabel>Menu</SectionLabel>
        <div className="space-y-0.5">
          {primaryNav.map(({ label, path, icon: Icon, public: isPublic }) => (
            <NavLink
              key={path}
              to={isPublic ? path : guestTo(path, isAuthenticated)}
              end={path === "/"}
              onClick={onNavigate}
              className={itemClass}
            >
              <Icon className="size-[18px]" />
              {label}
            </NavLink>
          ))}
        </div>

        <SectionLabel>Games</SectionLabel>
        <div className="space-y-1">
          {gameCategories.map((category) => (
            <GameGroup
              key={category.id}
              category={category}
              isAuthenticated={isAuthenticated}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      </nav>
    </div>
  );
}
