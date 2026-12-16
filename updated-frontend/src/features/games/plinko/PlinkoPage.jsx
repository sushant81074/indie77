import { useQuery } from "@tanstack/react-query";
import { Play, Square } from "lucide-react";

import { plinkoApi } from "@/api/games";
import { PlinkoBoard } from "@/features/games/plinko/PlinkoBoard";
import { formatMultiplier, slotColour } from "@/features/games/plinko/geometry";
import { usePlinko } from "@/features/games/plinko/use-plinko";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { formatAmount } from "@/lib/format";
import { cn, formatINR } from "@/lib/utils";
import { Button } from "@/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table";

const RISK_LABELS = { low: "Low", medium: "Medium", high: "High" };
const AUTO_COUNTS = [10, 25, 50, 100];

function Segmented({ options, value, onChange, disabled, label }) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="grid grid-flow-col gap-1 rounded-lg bg-secondary p-1">
        {options.map(([key, text]) => (
          <button
            key={key}
            type="button"
            disabled={disabled}
            onClick={() => onChange(key)}
            className={cn(
              "h-8 rounded-md text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60",
              value === key ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

function History() {
  const { data: rows = [] } = useQuery({ queryKey: ["plinko", "history"], queryFn: () => plinkoApi.getHistory({ limit: 20 }), select: (res) => res?.data ?? [] });
  return (
    <section className="surface-panel overflow-hidden">
      <div className="border-b px-5 py-4">
        <h2 className="font-semibold">My drops</h2>
      </div>
      {rows.length === 0 ? (
        <p className="p-6 text-center text-sm text-muted-foreground">No drops yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Time</TableHead>
              <TableHead>Board</TableHead>
              <TableHead className="text-right">Bet</TableHead>
              <TableHead className="text-right">Multiplier</TableHead>
              <TableHead className="text-right">Payout</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row._id ?? row.createdAt}>
                <TableCell className="text-xs text-muted-foreground">{row.createdAt}</TableCell>
                <TableCell className="text-sm">{row.rows ? `${row.rows} rows · ${RISK_LABELS[row.risk] ?? row.risk}` : row.betType}</TableCell>
                <TableCell className="text-right tabular-nums">{formatAmount(row.bet_amount)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatMultiplier(Number(row.multiple_percentage))}×</TableCell>
                <TableCell className={cn("text-right font-semibold tabular-nums", row.win_amount >= row.bet_amount ? "text-success" : "text-muted-foreground")}>
                  {formatAmount(row.win_amount)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}

export default function PlinkoPage() {
  const game = usePlinko();
  const { data: profile } = useBalancePolling();
  const locked = game.falling || game.autoRunning;
  const rowOptions = (game.config?.rows ?? [8, 9, 10, 11, 12, 13, 14, 15, 16]).map((count) => [count, String(count)]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-3">
          <div className="relative overflow-hidden rounded-[26px] p-[3px] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)] [background:linear-gradient(135deg,#818cf8,#22d3ee_35%,#e879f9_65%,#6366f1)]">
            <div className="relative overflow-hidden rounded-[23px] bg-[radial-gradient(120%_80%_at_50%_0%,#2b2f7a_0%,#121638_55%,#070b1c_100%)] px-2 pb-2 pt-3 sm:p-4">
              <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-2/3 -translate-x-1/2 rounded-full bg-indigo-400/25 blur-3xl" />
              <p className="relative mb-1 text-center font-['Orbitron'] text-xl font-black tracking-[0.2em] text-indigo-100 [text-shadow:0_0_14px_rgba(129,140,248,.9)] sm:text-2xl">PLINKO</p>
              <PlinkoBoard rows={game.rows} multipliers={game.multipliers} balls={game.balls} onLand={game.onLand} />
            </div>
          </div>
          {/* Phones: drop right under the board so the ball stays in view. */}
          <div className="sticky bottom-2 z-10 flex items-center gap-2 rounded-2xl border bg-background/95 p-2 shadow-lg backdrop-blur lg:hidden">
            <input
              value={game.amount}
              disabled={game.autoRunning}
              inputMode="decimal"
              onChange={(event) => game.setAmount(Number(event.target.value.replace(/[^\d.]/g, "")) || 0)}
              className="h-11 w-24 rounded-lg border border-input bg-background px-3 text-sm font-semibold tabular-nums outline-none"
              aria-label="Bet amount"
            />
            <Button size="lg" className="h-11 flex-1" disabled={Boolean(game.problem) || game.autoRunning} onClick={game.drop}>
              <Play /> Drop ball
            </Button>
          </div>
          <div className="flex min-h-9 flex-wrap items-center gap-1.5" aria-label="Recent results">
            {game.recent.map((item) => (
              <span
                key={item.id}
                className="rounded-md px-2 py-1 text-xs font-bold text-slate-950 animate-in fade-in-0 zoom-in-95"
                style={{ background: slotColour(game.multipliers.indexOf(item.multiplier) === -1 ? game.rows / 2 : game.multipliers.indexOf(item.multiplier), game.rows) }}
              >
                {formatMultiplier(item.multiplier)}×
              </span>
            ))}
          </div>
        </div>

        <aside className="space-y-4">
          <section className="surface-panel space-y-4 p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">Wallet</p>
              <p className="text-gold-gradient font-display text-lg font-bold">{formatINR(profile?.user?.wallet_balance)}</p>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">Bet amount (₹)</p>
              <div className="flex gap-2">
                <input
                  value={game.amount}
                  disabled={game.autoRunning}
                  inputMode="decimal"
                  onChange={(event) => game.setAmount(Number(event.target.value.replace(/[^\d.]/g, "")) || 0)}
                  className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-sm font-semibold tabular-nums outline-none focus:ring-2 focus:ring-ring"
                  aria-label="Bet amount"
                />
                <Button variant="outline" size="sm" className="h-10" disabled={game.autoRunning} onClick={() => game.setAmount((value) => Math.max(game.config?.min_bet ?? 1, Math.floor(value / 2)))}>
                  ½
                </Button>
                <Button variant="outline" size="sm" className="h-10" disabled={game.autoRunning} onClick={() => game.setAmount((value) => Math.min(game.config?.max_bet ?? value * 2, value * 2))}>
                  2×
                </Button>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[10, 50, 100, 500].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={game.autoRunning}
                    onClick={() => game.setAmount(preset)}
                    className={cn("h-8 rounded-md border text-xs font-semibold transition-colors", game.amount === preset ? "border-primary bg-primary/15 text-foreground" : "text-muted-foreground hover:text-foreground")}
                  >
                    ₹{preset}
                  </button>
                ))}
              </div>
            </div>

            <Segmented label="Risk" options={Object.entries(RISK_LABELS)} value={game.risk} onChange={game.setRisk} disabled={locked} />

            <label className="block space-y-1.5">
              <span className="text-xs text-muted-foreground">Rows</span>
              <select
                value={game.rows}
                disabled={locked}
                onChange={(event) => game.setRows(Number(event.target.value))}
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-semibold outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
              >
                {rowOptions.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {locked && <p className="text-xs text-muted-foreground">Risk and rows can change once every ball has landed.</p>}

            <div className="rounded-lg bg-secondary/60 px-3 py-2 text-xs text-muted-foreground">
              Max win this drop: <span className="font-semibold text-foreground tabular-nums">{formatINR(game.maxWin)}</span>
              {game.config && <span> · Return to player {(game.config.rtp * 100).toFixed(0)}%</span>}
            </div>
            {game.problem && game.config && <p className="text-xs text-destructive">{game.problem}</p>}

            <Button size="lg" className="w-full" disabled={Boolean(game.problem) || game.autoRunning} onClick={game.drop}>
              <Play /> Drop ball
            </Button>

            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">Auto drop</p>
              {game.autoRunning ? (
                <Button variant="destructive" className="w-full" onClick={game.stop}>
                  <Square /> Stop ({game.autoLeft} left)
                </Button>
              ) : (
                <div className="grid grid-cols-4 gap-1.5">
                  {AUTO_COUNTS.map((count) => (
                    <Button key={count} variant="outline" size="sm" disabled={Boolean(game.problem)} onClick={() => game.startAuto(count)}>
                      {count}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="surface-panel space-y-2 p-5 text-xs text-muted-foreground">
            <p className="font-semibold text-foreground">How it works</p>
            <p>The ball bounces left or right at every row with equal chance and pays the multiplier of the slot it lands in. More rows and higher risk mean bigger edges and smaller middles.</p>
          </section>
        </aside>
      </div>
      <History />
    </div>
  );
}
