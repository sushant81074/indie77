import { useState } from "react";

import { findGame } from "@/config/catalog";
import { historyGames } from "@/features/history/history-tables";
import { cn } from "@/lib/utils";
import { useGameArt } from "@/config/game-art";

export default function GameHistoryPage() {
  const artOf = useGameArt();
  const [selected, setSelected] = useState(historyGames[0].id);
  const active = historyGames.find((game) => game.id === selected);
  const ActiveTable = active.Component;

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
      <nav className="surface-panel h-fit p-2" aria-label="Games">
        <p className="px-3 pb-2 pt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Games</p>
        <div className="flex gap-1 overflow-x-auto lg:flex-col">
          {historyGames.map(({ id, label }) => {
            const art = artOf(findGame(id));
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSelected(id)}
                className={cn(
                  "flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  selected === id ? "bg-primary/10 text-foreground" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                )}
              >
                {art && <img src={art} alt="" className="size-7 rounded-md bg-secondary object-cover" />}
                {label}
              </button>
            );
          })}
        </div>
      </nav>
      <section className="surface-panel min-w-0 p-4 md:p-6">
        <h2 className="mb-4 text-lg font-semibold">{active.label}</h2>
        <ActiveTable key={active.id} />
      </section>
    </div>
  );
}
