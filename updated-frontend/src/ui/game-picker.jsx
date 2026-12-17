import { useMemo, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";

import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/popover";

/**
 * Picks one game out of the backend's whole list (`games`: [{ key, name, played? }]), with a search
 * box. `value` is a game's key, or "" for all of them. The ones marked `played` come first.
 */
export function GamePicker({ games = [], value, onChange, allLabel = "All games", className }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const groups = useMemo(() => {
    const wanted = text.trim().toLowerCase();
    const found = wanted ? games.filter((g) => g.name.toLowerCase().includes(wanted)) : games;
    const played = found.filter((g) => g.played);
    const rest = found.filter((g) => !g.played);
    return played.length ? [["Played", played], ["Other games", rest]] : [["", rest]];
  }, [games, text]);
  const pick = (key) => {
    onChange(key);
    setOpen(false);
  };
  const row = (key, name) => (
    <button
      key={key || "all"}
      type="button"
      role="option"
      aria-selected={value === key}
      onClick={() => pick(key)}
      className={cn("flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent focus:bg-accent focus:outline-none", value === key && "font-semibold")}
    >
      <Check className={cn("size-4 shrink-0 text-primary", value !== key && "invisible")} />
      <span className="min-w-0 truncate">{name}</span>
    </button>
  );

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setText("");
      }}
    >
      <PopoverTrigger
        aria-label="Game"
        className={cn("flex h-9 items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-sm text-foreground", className)}
      >
        <span className="truncate">{value ? (games.find((g) => g.key === value)?.name ?? value) : allLabel}</span>
        <ChevronDown className="size-4 shrink-0 opacity-60" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 overflow-hidden p-0">
        <label className="flex items-center gap-2 border-b border-border px-3">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`Search ${games.length} games`}
            aria-label="Search games"
            className="h-10 w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </label>
        <div role="listbox" aria-label="Games" className="max-h-72 overflow-y-auto overscroll-contain py-1">
          {!text.trim() && row("", allLabel)}
          {groups.map(([title, list]) =>
            list.length ? (
              <div key={title || "games"}>
                {title && <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>}
                {list.map((g) => row(g.key, g.name))}
              </div>
            ) : null,
          )}
          {groups.every(([, list]) => !list.length) && <p className="px-3 py-6 text-center text-sm text-muted-foreground">No game with that name</p>}
        </div>
      </PopoverContent>
    </Popover>
  );
}
