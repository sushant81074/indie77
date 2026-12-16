import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X, ZoomIn } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { useExchange } from "@/config/brand";
import { gameCategories } from "@/config/catalog";
import { useGameSwitches, switchKeyOf } from "@/features/games/shared/game-switch";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/ui/dialog";
import { gameArt, isBannerArt } from "@/config/game-art";
import { guestTo } from "@/app/routes/open-paths";

// Every lobby game once (a game can sit in one category only), with what a
// search matches on: its name and its category, squashed so "hilo" finds
// "Hi-Lo" and "wingo" finds "Win Go".
const squash = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
const ALL = gameCategories.flatMap((category) =>
  category.games.map((game) => ({ ...game, category: category.title, key: squash(game.name), words: game.name.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean), cat: squash(category.title) })),
);
const POPULAR = ["aviator", "ludo30x", "win-go", "plinko", "doublewheel", "chickenroad", "spinstrike", "table-teenpatti", "mines"];

/** Games for a query, best first: name starts with it, a word starts with it, the name contains it, then the category matches. */
export function searchGames(query, limit = 12) {
  const q = squash(query);
  if (!q) return POPULAR.map((id) => ALL.find((g) => g.id === id)).filter(Boolean);
  const raw = query.toLowerCase().trim();
  const scored = [];
  for (const g of ALL) {
    let score = 0;
    if (g.key.startsWith(q)) score = 4;
    else if (g.words.some((w) => w.startsWith(raw) || w.startsWith(q))) score = 3;
    else if (g.key.includes(q)) score = 2;
    else if (g.cat.includes(q)) score = 1;
    if (score) scored.push([score, g]);
  }
  return scored
    .sort((a, b) => b[0] - a[0] || a[1].name.localeCompare(b[1].name))
    .slice(0, limit)
    .map(([, g]) => g);
}

function Results({ results, active, setActive, open, query, off, exchange }) {
  if (!results.length)
    return (
      <p className="px-4 py-8 text-center text-sm text-muted-foreground">
        No game matches “{query}”. Try a shorter word, like <span className="text-foreground">roulette</span> or <span className="text-foreground">dice</span>.
      </p>
    );
  return (
    <ul role="listbox" className="max-h-[min(60dvh,460px)] overflow-y-auto p-1.5">
      {!query && <li className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Popular</li>}
      {results.map((g, i) => (
        <li key={g.id} role="option" aria-selected={i === active}>
          <button
            type="button"
            onMouseEnter={() => setActive(i)}
            onClick={() => open(g)}
            className={cn(
              "flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors",
              i === active ? "bg-primary/15" : "hover:bg-white/5",
              exchange && ["rounded-none py-1.5", i === active ? "bg-accent" : "hover:bg-accent"]
            )}
          >
            <img src={gameArt(g, exchange)} alt="" loading="lazy" className={cn("h-12 w-9 shrink-0 rounded-md object-cover", isBannerArt(g, exchange) && "w-[85px] rounded-none")} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{g.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{g.category}</span>
            </span>
            {off[switchKeyOf(g.id)] === false && (
              <span className={cn("shrink-0 rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200", exchange && "rounded-none bg-destructive text-white")}>Maintenance</span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * Game search: a box in the top bar on wide screens (Ctrl/⌘+K to focus) and
 * a button opening a full-screen search on phones. Arrow keys move through
 * the results, Enter opens one, Escape closes.
 */
/**
 * `mode`: "auto" (a field on wide screens, an icon on phones), "icon" (always the
 * icon, opening the search sheet) or "field" (always the field, e.g. in a drawer).
 */
export function GameSearch({ mode = "auto", placeholder = "Search games", look }) {
  const navigate = useNavigate();
  // The exchange layout puts the search on its coloured top bar: a white, square box.
  const exchange = useExchange();
  const hyper = look === "hyper";
  const isAuthenticated = useIsAuthenticated();
  const switches = useGameSwitches();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [panel, setPanel] = useState(false);
  const [sheet, setSheet] = useState(false);
  const input = useRef(null);
  const box = useRef(null);
  const results = useMemo(() => searchGames(query), [query]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (window.matchMedia("(min-width: 768px)").matches) {
          input.current?.focus();
          setPanel(true);
        } else setSheet(true);
      }
    };
    const onClick = (e) => {
      if (box.current && !box.current.contains(e.target)) setPanel(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
    };
  }, []);

  const open = (g) => {
    if (switches[switchKeyOf(g.id)] === false) return;
    setPanel(false);
    setSheet(false);
    setQuery("");
    input.current?.blur();
    navigate(guestTo(g.path, isAuthenticated));
  };
  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(results.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      open(results[active]);
    } else if (e.key === "Escape") {
      setPanel(false);
      setSheet(false);
      e.currentTarget.blur();
    }
  };
  const field = (autoFocus) => (
    <div className="relative flex items-center">
      <Search className={cn("pointer-events-none absolute left-3 size-4 text-muted-foreground", hyper && "left-3.5 size-[18px] text-sk-text")} />
      <input
        ref={autoFocus ? undefined : input}
        autoFocus={autoFocus}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setPanel(true);
        }}
        onFocus={() => setPanel(true)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        aria-label="Search games"
        role="combobox"
        aria-expanded={panel || sheet}
        className={cn(
          "h-10 w-full rounded-xl border border-white/10 bg-white/5 pl-9 pr-16 text-sm outline-none transition placeholder:text-muted-foreground focus:border-primary/50 focus:bg-white/[.08]",
          exchange && "h-9 rounded-none border-input bg-background text-foreground focus:border-primary focus:bg-background",
          // Hyper.EX.69's search: a tall box with a slate edge, darker than the page (white in light mode).
          hyper && "h-[50px] rounded-xl border-sk-edge bg-black/30 pl-10 text-base text-foreground shadow-card hover:border-sk-sub focus:border-sk-sub focus:bg-black/30 [:root[data-mode=light]_&]:bg-white"
        )}
      />
      {query ? (
        <button type="button" onClick={() => setQuery("")} className="absolute right-2 flex size-6 items-center justify-center rounded-md text-muted-foreground hover:text-foreground" aria-label="Clear search">
          <X className="size-4" />
        </button>
      ) : (
        <kbd className={cn("pointer-events-none absolute right-2 hidden rounded-md border border-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground lg:block", exchange && "rounded-none border-input", hyper && "right-3 rounded-md border-0 bg-sk-btn px-2 py-1 text-xs text-sk-btn-fg")}>Ctrl + K</kbd>
      )}
    </div>
  );

  return (
    <>
      <div ref={box} className={cn("relative hidden w-[clamp(200px,24vw,340px)] md:block", exchange && "w-[clamp(180px,20vw,280px)]", mode === "icon" && "md:hidden", mode === "field" && "block w-full")}>
        {field(false)}
        {panel && (
          <div
            className={cn(
              "absolute left-0 right-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-2xl border border-white/10 bg-popover/95 shadow-2xl backdrop-blur-xl",
              exchange && "top-[calc(100%+4px)] rounded-none border-border bg-popover text-popover-foreground shadow-lg backdrop-blur-none",
              hyper && "rounded-xl"
            )}
          >
            <Results results={results} active={active} setActive={setActive} open={open} query={query} off={switches} exchange={exchange} />
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={() => setSheet(true)}
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-xl text-foreground hover:bg-white/5 sm:size-10 md:hidden",
          exchange && "size-8 rounded-none text-current hover:bg-transparent hover:opacity-80 sm:size-8",
          // The exchange's phone bar: a white disc with a dark glass.
          look === "round" && "size-[30px] rounded-full bg-white text-black hover:bg-white hover:opacity-90 sm:size-[30px]",
          hyper && "size-10 rounded-full text-current hover:bg-sk-btn hover:opacity-100 sm:size-10",
          mode === "icon" && "md:flex",
          mode === "field" && "hidden"
        )}
        aria-label="Search games"
      >
        {look === "plus" ? <ZoomIn className="size-7" strokeWidth={2.5} /> : <Search className={look === "round" ? "size-4" : hyper ? "size-5" : exchange ? "size-6" : "size-5"} strokeWidth={look === "round" ? 3 : 2} />}
      </button>
      <Dialog open={sheet} onOpenChange={setSheet}>
        <DialogContent className="top-4 max-w-[calc(100vw-24px)] translate-y-0 gap-2 p-3 sm:max-w-md">
          <DialogTitle className="sr-only">Search games</DialogTitle>
          <DialogDescription className="sr-only">Type a game name or a category</DialogDescription>
          <div className="pr-8">{field(true)}</div>
          <Results results={results} active={active} setActive={setActive} open={open} query={query} off={switches} exchange={exchange} />
        </DialogContent>
      </Dialog>
    </>
  );
}
