import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { aviatorApi } from "@/api/games";
import { truncate } from "@/lib/format";
import { usePagedQuery } from "@/lib/hooks/use-paged-query";
import { cn } from "@/lib/utils";
import { Pager } from "@/ui/pager";
import { Tabs, TabsList, TabsTrigger } from "@/ui/tabs";

const TOP_PERIODS = ["today", "month", "year"];

function BetRow({ name, betAmount, multiplyNumber, hasMultiplier, winnings }) {
  return (
    <div className="grid grid-cols-3 items-center gap-2 border-b border-border/50 px-2 py-2.5 text-xs">
      <span className="flex items-center gap-2 truncate text-muted-foreground">
        <span className="size-5 shrink-0 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-700" />
        {truncate(name ?? "d3***y6")}
      </span>
      <span className="flex items-center justify-center gap-1.5 tabular-nums">
        {betAmount ?? 8000}.00
        {hasMultiplier && <span className="rounded-full bg-black px-2 py-0.5 text-[11px] text-sky-400">{multiplyNumber}x</span>}
      </span>
      <span className="text-right tabular-nums text-muted-foreground">{truncate(winnings?.toString() ?? "0")}.00</span>
    </div>
  );
}

function FeedList({ rows }) {
  return (
    <div>
      <div className="grid grid-cols-3 px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        <span>User</span>
        <span className="text-center">Bet</span>
        <span className="text-right">Cash out</span>
      </div>
      <div className="max-h-[60vh] overflow-y-auto scrollbar-thin">{rows}</div>
    </div>
  );
}

// All bets (live), top bets (by period) and the player's own bets.
export function BetsFeed({ liveBets }) {
  const [tab, setTab] = useState("all");
  const [period, setPeriod] = useState(TOP_PERIODS[0]);

  const myBets = usePagedQuery({
    queryKey: ["aviator", "my-bets"],
    fetchPage: (page) => aviatorApi.getLatestBets({ page, limit: 10 }),
    select: (res) => ({ rows: res.bets, hasNext: res.nextPage, hasPrev: res.prevPage }),
  });
  const topBets = useQuery({
    queryKey: ["aviator", "top-bets", period],
    queryFn: () => aviatorApi.getTopBets({ type: period }),
    select: (res) => (res?.status ? res.data ?? [] : []),
    enabled: tab === "top",
  });

  const count = tab === "all" ? liveBets.length : myBets.rows.length;

  return (
    <section className="surface-panel flex h-full flex-col gap-4 p-4">
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="all">All Bets</TabsTrigger>
          <TabsTrigger value="top">Top Bets</TabsTrigger>
          <TabsTrigger value="mine">My Bets</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === "top" && (
        <div className="grid grid-cols-3 gap-1 rounded-lg border p-1">
          {TOP_PERIODS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setPeriod(value)}
              className={cn(
                "rounded-md py-1.5 text-xs font-semibold capitalize transition-colors",
                period === value ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {value}
            </button>
          ))}
        </div>
      )}

      {tab !== "top" && (
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">All Bets</p>
            <p className="font-display text-lg font-semibold">{count}</p>
          </div>
          {tab === "mine" && <Pager page={myBets.page} hasNext={myBets.hasNext} hasPrev={myBets.hasPrev} onChange={myBets.setPage} />}
        </div>
      )}

      {tab === "all" && (
        <FeedList
          rows={liveBets.map((bet, index) => (
            <BetRow
              key={index}
              name={bet.name}
              betAmount={bet.betAmount}
              multiplyNumber={bet.multiplyNumber}
              hasMultiplier={"multiplyNumber" in bet}
              winnings={bet.winingAmount}
            />
          ))}
        />
      )}
      {tab === "mine" && (
        <FeedList
          rows={myBets.rows.map((bet, index) => (
            <BetRow
              key={bet._id ?? index}
              name={bet.name}
              betAmount={bet.betAmount}
              multiplyNumber={bet.multiplyNumber}
              hasMultiplier={"multiplyNumber" in bet}
              winnings={bet.winingAmount}
            />
          ))}
        />
      )}
      {tab === "top" && (
        <FeedList
          rows={(topBets.data ?? []).map((bet, index) => (
            <BetRow
              key={index}
              name={bet.demoDataArr?.name}
              betAmount={bet.demoDataArr?.betAmount}
              multiplyNumber={bet.demoDataArr?.multiplyNumber}
              hasMultiplier={Boolean(bet.demoDataArr && "multiplyNumber" in bet.demoDataArr)}
              winnings={bet.winingAmount}
            />
          ))}
        />
      )}
    </section>
  );
}
