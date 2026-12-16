import { useState } from "react";
import { ChevronDown, Minus, Plus } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { gameCategories } from "@/config/catalog";
import { otherLinks, racingLinks, sidebarSports } from "@/config/exchange-nav";
import { GameSearch } from "@/features/home/GameSearch";
import { useLobby } from "@/features/sports/use-sports";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { guestTo } from "@/app/routes/open-paths";

// The exchange layout's left column, in the exchange's order: Others (the casino
// lists and fantasy), Racing Sports, then All Sports, each sport unfolding
// ("+") into its competitions and each competition into its matches.

const GENRE_ICON = Object.fromEntries(gameCategories.map((c) => [c.id, c.icon]));

const ROW = "flex h-[26px] items-center gap-1.5 border-b border-sidebar-border bg-sidebar-item px-[15px] text-sm text-sidebar-foreground hover:brightness-90";

/** A row, marked while its page (with the same query) is open. */
function SideLink({ to, onNavigate, className, children }) {
  const { pathname, search } = useLocation();
  const active = to.includes("?") ? `${pathname}${search}` === to : pathname === to;
  return (
    <Link to={to} onClick={onNavigate} className={cn(ROW, className, active && "font-bold brightness-[.88]")}>
      {children}
    </Link>
  );
}

function Section({ title, children, startOpen = true }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="mt-px flex h-[30px] w-full items-center justify-between bg-primary px-1.5 text-left text-lg font-medium text-primary-foreground"
      >
        {title}
        <ChevronDown className={cn("size-5 transition-transform", open && "rotate-180")} strokeWidth={3} />
      </button>
      {open && <div>{children}</div>}
    </div>
  );
}

const Toggle = ({ open }) => (open ? <Minus className="size-3.5 shrink-0 border border-current" /> : <Plus className="size-3.5 shrink-0 border border-current" />);

/** A competition that unfolds into its matches. */
function Competition({ name, fixtures, onNavigate }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={cn(ROW, "w-full pl-6 pr-2 text-left")}>
        <Toggle open={open} />
        <span className="truncate">{name}</span>
      </button>
      {open &&
        fixtures.map((f) => (
          <SideLink key={f.id} to={`/sports/${f.id}`} onNavigate={onNavigate} className="pl-10 pr-2">
            <span className="truncate">
              {f.home} v {f.away}
            </span>
          </SideLink>
        ))}
    </div>
  );
}

/** A sport that unfolds into its competitions ("+"). */
function Sport({ link, fixtures, open, onToggle, onNavigate, isAuthenticated }) {
  const mine = (fixtures ?? []).filter((f) => f.sport === link.sport);
  const competitions = [...new Set(mine.map((f) => f.competition || "Other"))];
  return (
    <div>
      <button type="button" onClick={onToggle} aria-expanded={open} className={cn(ROW, "w-full px-[5px] text-left")}>
        <Toggle open={open} />
        <span className="truncate">{link.label}</span>
      </button>
      {open &&
        (!isAuthenticated ? (
          <SideLink to="/login" onNavigate={onNavigate} className="pl-6">
            Log in to see matches
          </SideLink>
        ) : !fixtures ? (
          <p className={cn(ROW, "pl-6 text-muted-foreground")}>Loading…</p>
        ) : competitions.length === 0 ? (
          <p className={cn(ROW, "pl-6 text-muted-foreground")}>No Record Found</p>
        ) : (
          competitions.map((name) => <Competition key={name} name={name} fixtures={mine.filter((f) => (f.competition || "Other") === name)} onNavigate={onNavigate} />)
        ))}
    </div>
  );
}

/**
 * `inDrawer` heads it with the search box (the phone drawer). A visitor's
 * links that need an account lead to the login page.
 */
export function ExchangeSidebar({ onNavigate, inDrawer = false }) {
  const isAuthenticated = useIsAuthenticated();
  const [openSports, setOpenSports] = useState(() => new Set());
  // The matches are only fetched once a sport is unfolded.
  const { fixtures } = useLobby(isAuthenticated && openSports.size > 0);
  const to = (link) => (link.auth ? guestTo(link.to, isAuthenticated) : link.to);
  const toggle = (code) =>
    setOpenSports((set) => {
      const next = new Set(set);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });

  return (
    <div className="flex h-full flex-col bg-sidebar">
      {inDrawer && (
        <div className="flex shrink-0 items-center gap-2 bg-sidebar p-2 pr-10">
          <div className="min-w-0 flex-1">
            <GameSearch mode="field" placeholder="Search here" />
          </div>
        </div>
      )}
      <nav className="flex-1 overflow-y-auto scrollbar-thin" aria-label="Main">
        <Section title="Others">
          {otherLinks.map((link) => {
            const Icon = link.genre && GENRE_ICON[link.genre];
            return (
              <SideLink key={link.to} to={to(link)} onNavigate={onNavigate}>
                {Icon && <Icon className="size-3.5 shrink-0" />}
                {link.label}
              </SideLink>
            );
          })}
        </Section>
        <Section title="Racing Sports">
          {racingLinks.map((link) => (
            <SideLink key={link.to} to={guestTo(link.to, isAuthenticated)} onNavigate={onNavigate}>
              {link.label}
            </SideLink>
          ))}
        </Section>
        <Section title="All Sports">
          {sidebarSports.map((link) => (
            <Sport key={link.sport} link={link} fixtures={fixtures} open={openSports.has(link.sport)} onToggle={() => toggle(link.sport)} onNavigate={onNavigate} isAuthenticated={isAuthenticated} />
          ))}
        </Section>
      </nav>
    </div>
  );
}
