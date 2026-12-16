import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, History, Trophy, Users } from "lucide-react";

import { floor2, multiplierTier } from "@/features/games/crash/crash-math";
import { cn, formatINR } from "@/lib/utils";

// The standard crash colours for multipliers: blue under 2x, purple to 10x, pink from 10x.
const TIER_CLASS = {
  blue: "border-[#34b4ff]/35 bg-[#34b4ff]/10 text-[#5cc4ff]",
  purple: "border-[#a35cff]/40 bg-[#a35cff]/12 text-[#b98aff]",
  pink: "border-[#e441d4]/45 bg-[#e441d4]/14 text-[#f06ae4]",
};
const tier = (value) => TIER_CLASS[multiplierTier(value)];

const AVATAR_COLOURS = ["#f43f5e", "#f97316", "#eab308", "#22c55e", "#06b6d4", "#3b82f6", "#8b5cf6", "#d946ef"];
const avatarColour = (name = "") => AVATAR_COLOURS[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % AVATAR_COLOURS.length];

function Avatar({ name }) {
  const label =
    (name ?? "?")
      .replace(/[^a-z0-9]/gi, "")
      .slice(0, 2)
      .toUpperCase() || "?";
  return (
    <span
      className="flex size-7 shrink-0 items-center justify-center rounded-full text-[10px] font-black text-white ring-2 ring-white/10"
      style={{ background: `linear-gradient(135deg, ${avatarColour(name)}, #0f172a)` }}
    >
      {label}
    </span>
  );
}

// A 5X Aviator pick: the side and target, e.g. "Under 5x".
function Pick({ prediction }) {
  if (!prediction?.side) return <span className="text-muted-foreground">—</span>;
  const over = prediction.side === "over";
  return (
    <span
      className={cn(
        "w-fit truncate rounded-md px-1.5 py-0.5 font-bold tabular-nums",
        over ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300",
      )}
      title={`${floor2(prediction.odds).toFixed(2)}x odds`}
    >
      {over ? "Over" : "Under"} {prediction.target}x
    </span>
  );
}

const GRID = "grid grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)_minmax(0,0.95fr)_minmax(0,0.9fr)] items-center gap-2";

function Row({ player, avatar, amount, x, pick, win, highlight }) {
  return (
    <div
      className={cn(
        GRID,
        "mx-2 my-1 rounded-xl px-2 py-1.5 text-xs transition-colors",
        highlight ? "bg-emerald-500/12 ring-1 ring-emerald-400/30" : "bg-white/[0.03]",
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        {avatar && <Avatar name={player} />}
        <span className="truncate font-semibold">{player}</span>
      </span>
      <span className="tabular-nums text-white/85">{formatINR(amount)}</span>
      {pick ??
        (x ? (
          <span className={cn("w-fit rounded-md border px-1.5 py-0.5 font-bold tabular-nums", tier(x))}>{floor2(x).toFixed(2)}x</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ))}
      <span className={cn("text-right tabular-nums", win > 0 ? "font-bold text-emerald-300" : "text-muted-foreground")}>{win > 0 ? formatINR(win) : "—"}</span>
    </div>
  );
}

/** This round's bets from everyone, and the player's own recent bets. */
export function CrashBetsList({ game }) {
  const [tab, setTab] = useState("all");
  const predict = game.config?.mode === "predict";
  const { data: myBets = [] } = useQuery({
    queryKey: ["crash", game.game, "my-bets"],
    queryFn: () => game.api.getMyBets({ limit: 30 }),
    select: (res) => res?.data ?? [],
    enabled: tab === "mine",
  });

  const all = game.bets;
  const staked = all.reduce((sum, bet) => sum + bet.amount, 0);
  const paid = all.reduce((sum, bet) => sum + (bet.payout ?? 0), 0);
  const tabButton = (key, label) => (
    <button
      type="button"
      onClick={() => setTab(key)}
      className={cn(
        "h-9 flex-1 rounded-full text-xs font-bold transition-colors",
        tab === key ? "bg-white/15 text-white shadow-inner" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </button>
  );

  return (
    <aside className="flex max-h-[820px] min-h-[420px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.06] to-white/[0.02] shadow-card">
      <div className="m-2 flex gap-1 rounded-full bg-black/40 p-1">
        {tabButton("all", "All bets")}
        {tabButton("mine", "My bets")}
      </div>
      {tab === "all" && (
        <div className="mx-2 mb-1 grid grid-cols-3 gap-2 text-center">
          {[
            [Users, "Bets", all.length],
            [History, "Staked", formatINR(staked)],
            [Trophy, "Won", formatINR(paid)],
          ].map(([Icon, label, value]) => (
            <div key={label} className="rounded-xl bg-black/30 px-2 py-2">
              <p className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Icon className="size-3" /> {label}
              </p>
              <p className="truncate text-sm font-bold tabular-nums">{value}</p>
            </div>
          ))}
        </div>
      )}
      <div className={cn(GRID, "mx-2 px-2 py-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground")}>
        <span>{tab === "all" ? "Player" : "Round"}</span>
        <span>Bet</span>
        <span>{predict ? "Pick" : "Cash out"}</span>
        <span className="text-right">Win</span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pb-2 scrollbar-thin">
        {tab === "all" &&
          (all.length === 0 ? (
            <p className="p-6 text-center text-xs text-muted-foreground">No bets on this round yet.</p>
          ) : (
            all.map((bet) => (
              <Row
                key={bet._id}
                avatar
                player={bet.player}
                amount={bet.amount}
                x={predict ? null : bet.cashout_at}
                pick={predict ? <Pick prediction={bet.prediction} /> : null}
                win={bet.payout}
                highlight={bet.status === "won"}
              />
            ))
          ))}
        {tab === "mine" &&
          (myBets.length === 0 ? (
            <p className="p-6 text-center text-xs text-muted-foreground">No bets yet.</p>
          ) : (
            myBets.map((bet) => (
              <Row
                key={bet._id}
                player={`#${bet.round_no}${bet.crash_point ? ` · ${floor2(bet.crash_point).toFixed(2)}x` : ""}`}
                amount={bet.amount}
                x={predict ? null : bet.cashout_at}
                pick={predict ? <Pick prediction={bet.prediction} /> : null}
                win={bet.payout}
                highlight={bet.status === "won"}
              />
            ))
          ))}
      </div>
    </aside>
  );
}

/** How many past multipliers the strip keeps. */
export const HISTORY_SIZE = 30;

/**
 * Recent crash points, newest first: the last 30, in a strip that scrolls sideways. The
 * history button opens them all at once as a grid (and closes it again).
 */
export function CrashHistory({ history }) {
  const [open, setOpen] = useState(false);
  const items = history.slice(0, HISTORY_SIZE);
  return (
    <div className="flex min-w-0 flex-1 items-start gap-1.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? "Hide past multipliers" : `Show the last ${HISTORY_SIZE} multipliers`}
        className={cn(
          "flex h-7 shrink-0 items-center gap-0.5 rounded-full border px-2 transition-colors",
          open ? "border-white/40 bg-white/15 text-white" : "border-white/15 bg-white/5 text-white/70 hover:text-white",
        )}
      >
        <History className="size-4" />
        <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
      </button>
      <div
        className={cn(
          "min-w-0 flex-1 gap-1.5",
          open ? "grid grid-cols-[repeat(auto-fill,minmax(58px,1fr))]" : "flex overflow-x-auto pb-1 scrollbar-thin [-webkit-overflow-scrolling:touch]",
        )}
      >
        {items.map((item, index) => (
          <span
            key={item.round_no ?? index}
            className={cn(
              "shrink-0 rounded-full border px-2.5 py-1 text-center text-xs font-bold tabular-nums",
              tier(item.crash_point),
              index === 0 && "animate-history-in ring-1 ring-white/30",
            )}
          >
            {floor2(item.crash_point).toFixed(2)}x
          </span>
        ))}
      </div>
    </div>
  );
}
