import { useMemo, useState } from "react";
import { Power, PowerOff, Search } from "lucide-react";

import { useSwitchAction, useSwitches } from "@/features/switches/game-switch";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PageHeader, Panel, StatCard } from "@/shared/page";
import { Input } from "@/ui/input";
import { Switch } from "@/ui/switch";

const GROUPS = [
  ["slots", "Slots"],
  ["multiplayer", "Multiplayer"],
  ["crash", "Crash games"],
  ["cards", "Card games"],
  ["lottery", "Lottery"],
  ["mines", "Mines"],
  ["instant", "Instant games"],
  ["roulette", "Roulette"],
];
const FILTERS = [
  ["all", "All"],
  ["on", "On"],
  ["off", "Off"],
];

export default function GameSwitchesPage() {
  const { data: switches = [], isPending } = useSwitches();
  const { ask, dialog } = useSwitchAction();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");

  const shown = useMemo(
    () =>
      switches.filter(
        (game) => (filter === "all" || (filter === "on") === game.on) && game.name.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [switches, filter, query],
  );
  const off = switches.filter((game) => !game.on).length;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Game switches"
        description="Turn any game on or off at once. Switching a game off stops all play on it and refunds every open bet and game in progress to the players' wallets."
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <StatCard label="Games on" value={isPending ? "—" : switches.length - off} tone="success" icon={Power} />
        <StatCard label="Games off" value={isPending ? "—" : off} tone={off ? "danger" : "default"} icon={PowerOff} />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a game" className="pl-9" aria-label="Find a game" />
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-lg border bg-secondary/40 p-1 sm:w-64">
          {FILTERS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={cn("rounded-md py-1.5 text-xs font-semibold", filter === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground")}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {GROUPS.map(([group, title]) => {
        const games = shown.filter((game) => game.group === group);
        if (!games.length) return null;
        return (
          <Panel key={group} title={title}>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {games.map((game) => (
                <div
                  key={game.key}
                  className={cn(
                    "flex min-w-0 items-center justify-between gap-3 rounded-xl border px-3.5 py-3",
                    game.on ? "bg-secondary/30" : "border-destructive/40 bg-destructive/10",
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{game.name}</p>
                    <p className={cn("truncate text-xs", game.on ? "text-success" : "text-destructive")}>
                      {game.on ? "On" : `Off${game.switched_at ? ` since ${formatDateTime(game.switched_at)}` : ""}`}
                      {!game.on && game.reason ? ` · ${game.reason}` : ""}
                    </p>
                  </div>
                  <Switch checked={game.on} onCheckedChange={(on) => ask(game, on)} aria-label={`${game.name} on or off`} />
                </div>
              ))}
            </div>
          </Panel>
        );
      })}
      {!isPending && shown.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No games match.</p>}
      {dialog}
    </div>
  );
}
