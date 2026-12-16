import { Timer } from "lucide-react";

import { cn } from "@/lib/utils";

export function RoomTypeTabs({ gameName, rooms, value, onChange }) {
  return (
    <div className="grid grid-cols-4 gap-2 xl:grid-cols-2" role="tablist" aria-label={`${gameName} rooms`}>
      {rooms.map(({ type, label }) => {
        const active = value === type;
        return (
          <button
            key={type}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(type)}
            className={cn(
              "flex flex-col items-center gap-1 rounded-xl border px-2 py-3 text-xs font-semibold transition-all",
              active
                ? "border-primary bg-primary/15 text-foreground shadow-glow"
                : "bg-background/40 text-muted-foreground hover:border-primary/40 hover:text-foreground"
            )}
          >
            <Timer className={cn("size-5", active ? "text-primary" : "text-muted-foreground")} />
            <span className="text-[11px] font-medium opacity-80">{gameName}</span>
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
