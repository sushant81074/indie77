import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";

import { userApi } from "@/api/user";
import { allGames } from "@/config/catalog";
import { useGameArt } from "@/config/game-art";
import { switchKeyOf } from "@/features/games/shared/game-switch";
import { HISTORY_TABLES } from "@/features/history/history-tables";
import { StatementView } from "@/features/wallet/StatementView";
import { cn } from "@/lib/utils";
import { GamePicker } from "@/ui/game-picker";

// The lobby's game for a backend key (for its picture).
const lobbyGame = new Map(allGames.map((game) => [switchKeyOf(game.id), game]));

/** A player's bets, game by game. The games come from the backend: all of them, played ones first. */
export default function GameHistoryPage() {
  const artOf = useGameArt();
  const [selected, setSelected] = useState("");
  const [text, setText] = useState("");
  const { data: games = [] } = useQuery({
    queryKey: ["wallet", "statement-games"],
    queryFn: () => userApi.getStatement({ page: 1, limit: 1 }),
    select: (res) => res.games ?? [],
    staleTime: 60_000,
  });
  const listed = useMemo(() => {
    const wanted = text.trim().toLowerCase();
    const found = games.filter((g) => g.name.toLowerCase().includes(wanted)).sort((a, b) => Number(b.played ?? 0) - Number(a.played ?? 0));
    return wanted ? found : [{ key: "", name: "All games" }, ...found];
  }, [games, text]);
  const OwnTable = HISTORY_TABLES[selected];

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
      <GamePicker games={games} value={selected} onChange={setSelected} className="h-11 w-full lg:hidden" />
      <nav className="surface-panel hidden h-fit p-2 lg:block" aria-label="Games">
        <p className="px-3 pb-2 pt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Games</p>
        <label className="mb-2 flex items-center gap-2 rounded-md border border-border px-2">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`Search ${games.length} games`}
            aria-label="Search games"
            className="h-9 w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </label>
        <div className="flex max-h-[65vh] flex-col gap-1 overflow-y-auto overscroll-contain">
          {listed.map(({ key, name }) => {
            const art = artOf(lobbyGame.get(key));
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelected(key)}
                className={cn(
                  "flex shrink-0 items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors",
                  selected === key ? "bg-primary/10 text-foreground" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                )}
              >
                {art && <img src={art} alt="" loading="lazy" className="size-7 shrink-0 rounded-md bg-secondary object-cover" />}
                <span className="min-w-0 truncate">{name}</span>
              </button>
            );
          })}
          {listed.length === 0 && <p className="px-3 py-4 text-sm text-muted-foreground">No game with that name</p>}
        </div>
      </nav>
      <section className="surface-panel min-w-0 p-4 md:p-6">
        <h2 className="mb-4 text-lg font-semibold">{games.find((g) => g.key === selected)?.name ?? "All games"}</h2>
        {OwnTable ? <OwnTable key={selected} /> : <StatementView key={selected} only={selected} />}
      </section>
    </div>
  );
}
