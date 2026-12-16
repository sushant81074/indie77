import { ChevronRight, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";

import { useNavSections } from "@/config/navigation";
import { storage } from "@/lib/storage";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/ui/logo-mark";

const itemClass = ({ isActive }) =>
  cn(
    "relative flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
    isActive
      ? "bg-primary/10 text-foreground before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-primary"
      : "text-sidebar-foreground hover:bg-accent/60 hover:text-foreground",
  );

// Which groups the admin left open, kept between visits.
const OPEN_KEY = "admin.nav.open";
// Sections that stay open, without a header to fold them (a single everyday link).
const ALWAYS_OPEN = new Set(["Overview", "Agent"]);

const holds = (section, pathname) => section.items.some((item) => (item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`)));

function Items({ items, onNavigate }) {
  return (
    <div className="space-y-0.5">
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} onClick={onNavigate} className={itemClass}>
          <Icon className="size-[17px] shrink-0 text-muted-foreground" />
          <span className="truncate">{label}</span>
        </NavLink>
      ))}
    </div>
  );
}

/**
 * The menu, one fold-out group per genre (Money, Sports, Slots, Card games…), so the list stays
 * short: the group holding the open page unfolds by itself, the rest stay as the admin left them.
 * The search box finds any page by name across every group.
 */
export function Sidebar({ onNavigate }) {
  const sections = useNavSections();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(() => new Set(storage.get(OPEN_KEY) ?? []));
  const [query, setQuery] = useState("");

  // Arriving on a page (a link, the address bar) unfolds its group.
  useEffect(() => {
    const here = sections.find((section) => holds(section, pathname));
    if (!here || ALWAYS_OPEN.has(here.title)) return;
    setOpen((current) => (current.has(here.title) ? current : new Set([...current, here.title])));
  }, [pathname, sections]);
  useEffect(() => storage.set(OPEN_KEY, [...open]), [open]);

  const toggle = (title) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });

  const text = query.trim().toLowerCase();
  const found = useMemo(
    () =>
      text
        ? sections
            .map((section) => ({ ...section, items: section.items.filter((item) => item.label.toLowerCase().includes(text) || section.title.toLowerCase().includes(text)) }))
            .filter((section) => section.items.length)
        : null,
    [sections, text],
  );

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-[var(--shell-topbar-height)] items-center gap-2.5 border-b border-sidebar-border px-5">
        <LogoMark size="sm" />
        <span className="font-display text-sm font-semibold tracking-wide text-muted-foreground">Admin</span>
      </div>
      <div className="px-3 pt-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => event.key === "Escape" && setQuery("")}
            placeholder="Find a page"
            aria-label="Find a page"
            className="h-9 w-full rounded-lg border border-sidebar-border bg-transparent pl-8 pr-8 text-sm outline-none placeholder:text-muted-foreground focus:border-primary/60"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground" aria-label="Clear">
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 pb-6 scrollbar-thin" aria-label="Admin sections">
        {found ? (
          found.length ? (
            found.map((section) => (
              <div key={section.title}>
                <p className="px-3 pb-1.5 pt-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">{section.title}</p>
                <Items items={section.items} onNavigate={onNavigate} />
              </div>
            ))
          ) : (
            <p className="px-3 pt-4 text-sm text-muted-foreground">No page called “{query.trim()}”.</p>
          )
        ) : (
          sections.map((section) => {
            if (ALWAYS_OPEN.has(section.title)) {
              return (
                <div key={section.title} className="pt-3">
                  <Items items={section.items} onNavigate={onNavigate} />
                </div>
              );
            }
            const isOpen = open.has(section.title);
            const active = holds(section, pathname);
            return (
              <div key={section.title} className="pt-1">
                <button
                  type="button"
                  onClick={() => toggle(section.title)}
                  aria-expanded={isOpen}
                  className={cn(
                    "flex h-9 w-full items-center gap-2 rounded-lg px-3 text-left text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors hover:bg-accent/40",
                    active ? "text-foreground" : "text-muted-foreground/80",
                  )}
                >
                  <ChevronRight className={cn("size-3.5 shrink-0 transition-transform", isOpen && "rotate-90")} />
                  <span className="flex-1 truncate">{section.title}</span>
                  {!isOpen && <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium tracking-normal text-muted-foreground">{section.items.length}</span>}
                </button>
                {isOpen && (
                  <div className="ml-3 border-l border-sidebar-border pb-1 pl-2">
                    <Items items={section.items} onNavigate={onNavigate} />
                  </div>
                )}
              </div>
            );
          })
        )}
      </nav>
    </div>
  );
}
