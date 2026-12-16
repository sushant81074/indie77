import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownToLine, ArrowUpFromLine, Coins, Table2, Users } from "lucide-react";
import { Link } from "react-router-dom";

import { dashboardApi } from "@/api/admin";
import { BetsByGameChart, CHART, ProfitChart } from "@/features/dashboard/charts";
import { daysAgo, isoDay } from "@/lib/format";
import { formatINR } from "@/lib/utils";
import { DataTable } from "@/shared/data-table";
import { PageHeader, Panel, StatCard } from "@/shared/page";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Skeleton } from "@/ui/skeleton";

// Games the profit report covers (its `gameName` values); `all` adds them all up.
const REPORT_GAMES = [
  ["all", "All games"],
  ["colorGame", "Win Go"],
  ["k3", "K3"],
  ["fiveD", "5D"],
  ["aviator", "Aviator"],
  ["DragonTiger", "Dragon Tiger"],
  ["andar-bhar", "Andar Bahar"],
  ["sevenUpAndDown", "7 Up Down"],
  ["mines", "Mines"],
  ["plinko", "Plinko"],
  ["car_roulette", "Car Roulette"],
  ["zooRoulette", "Zoo Roulette"],
  ["rouletteGame", "Roulette"],
  ["fortuneWheel", "Fortune Wheel"],
  ["crashGames", "Crash games"],
  ["cardTables", "Card tables"],
  ["lines", "Lines"],
  ["hilo", "Crash Hi-Lo"],
  ["bankersDeal", "Banker's Deal"],
  ["goal", "Goal"],
  ["arcade", "Arcade games"],
];

const RANGES = [
  [7, "Last 7 days"],
  [30, "Last 30 days"],
  [90, "Last 90 days"],
];

function MoneyFlow({ title, icon, approved, pending, rejected, to }) {
  const Icon = icon;
  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <Icon className="size-4 text-muted-foreground" /> {title}
        </span>
      }
      actions={
        <Button asChild variant="outline" size="sm">
          <Link to={to}>Review</Link>
        </Button>
      }
    >
      <dl className="grid grid-cols-3 gap-4">
        {[
          ["Pending", pending, "text-primary"],
          ["Approved", approved, "text-success"],
          ["Rejected", rejected, "text-muted-foreground"],
        ].map(([label, value, tone]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className={`font-display text-lg font-semibold tabular-nums ${tone}`}>{formatINR(value)}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

export default function DashboardPage() {
  const [game, setGame] = useState(REPORT_GAMES[0][0]);
  const [range, setRange] = useState({
    from: isoDay(daysAgo(6)),
    to: isoDay(new Date()),
  });
  const [showTable, setShowTable] = useState(false);

  const { data: counts, isPending } = useQuery({
    queryKey: ["dashboard", "counts"],
    queryFn: dashboardApi.counts,
    select: (res) => res.DashboardData,
    refetchInterval: 30_000,
  });
  const { data: report = [], isFetching: reportLoading } = useQuery({
    queryKey: ["dashboard", "profit", game, range],
    queryFn: () =>
      dashboardApi.profitLoss({
        gameName: game,
        startDate: range.from,
        endDate: range.to,
      }),
    select: (res) => res.data ?? [],
  });

  const money = counts?.fundRequestData ?? {};
  const bets = counts?.Betting_Data ?? {};
  // The ten games with the most staked, the rest together.
  const allGames = (bets.byGame ?? []).map((row) => ({ game: row.name, amount: Number(row.amount ?? 0) }));
  const others = allGames.slice(10).reduce((sum, row) => sum + row.amount, 0);
  const betsByGame = [...allGames.slice(0, 10), ...(others > 0 ? [{ game: `${allGames.length - 10} other games`, amount: Math.round(others * 100) / 100 }] : [])];

  const totals = report.reduce(
    (sum, row) => ({
      bets: sum.bets + row.totalBetAmount,
      paid: sum.paid + row.totalWinningAmount,
      profit: sum.profit + row.totalProfit,
    }),
    { bets: 0, paid: 0, profit: 0 },
  );
  const setPreset = (days) => setRange({ from: isoDay(daysAgo(days - 1)), to: isoDay(new Date()) });

  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" description="Players, money waiting for review and how the games are doing." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isPending ? (
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)
        ) : (
          <>
            <StatCard label="Verified players" value={Number(counts?.userData?.totalUsers ?? 0).toLocaleString("en-IN")} icon={Users} />
            <StatCard label="Bets today" value={formatINR(bets.todayBetAmount)} icon={Coins} />
            <StatCard
              label="Bets all time"
              value={formatINR(bets.totalBetAmount)}
              hint={`Across ${allGames.length} games`}
              icon={Coins}
            />
            <StatCard
              label="Waiting for review"
              value={formatINR(Number(money.underProcessfundRequestAmount ?? 0) + Number(money.underProcessWithdrawalAmount ?? 0))}
              hint="Pending deposits + withdrawals"
              tone={Number(money.underProcessfundRequestAmount) + Number(money.underProcessWithdrawalAmount) > 0 ? "warning" : "default"}
              icon={ArrowDownToLine}
            />
          </>
        )}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <MoneyFlow
          title="Deposits"
          icon={ArrowDownToLine}
          to="/deposits"
          approved={money.ApprovefundRequestAmount}
          pending={money.underProcessfundRequestAmount}
          rejected={money.rejectfundRequestAmount}
        />
        <MoneyFlow
          title="Withdrawals"
          icon={ArrowUpFromLine}
          to="/withdrawals"
          approved={money.approveWithdrawalAmount}
          pending={money.underProcessWithdrawalAmount}
          rejected={money.rejectWithdrawalAmount}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[3fr_2fr]">
        <Panel
          title="House profit by day"
          description={
            game === "all"
              ? "All games together: bets taken (with platform fees) minus winnings paid, per day (India time)."
              : "Bets taken (with platform fees) minus winnings paid, per day (India time)."
          }
          actions={
            <Button variant="ghost" size="sm" onClick={() => setShowTable((value) => !value)}>
              <Table2 /> {showTable ? "Chart" : "Table"}
            </Button>
          }
        >
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Select value={game} onValueChange={setGame}>
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {REPORT_GAMES.map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {RANGES.map(([days, label]) => (
              <Button key={days} variant="outline" size="sm" onClick={() => setPreset(days)}>
                {label}
              </Button>
            ))}
            <Input
              type="date"
              className="h-8 w-36"
              value={range.from}
              max={range.to}
              onChange={(e) => setRange({ ...range, from: e.target.value })}
              aria-label="From"
            />
            <Input
              type="date"
              className="h-8 w-36"
              value={range.to}
              min={range.from}
              onChange={(e) => setRange({ ...range, to: e.target.value })}
              aria-label="To"
            />
          </div>

          <dl className="mb-4 grid grid-cols-3 gap-4 text-sm">
            <div>
              <dt className="text-xs text-muted-foreground">Bets</dt>
              <dd className="font-semibold tabular-nums">{formatINR(totals.bets)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Paid to players</dt>
              <dd className="font-semibold tabular-nums">{formatINR(totals.paid)}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span
                  className="size-2 rounded-sm"
                  style={{
                    background: totals.profit >= 0 ? CHART.profit : CHART.loss,
                  }}
                />
                {totals.profit >= 0 ? "House profit" : "House loss"}
              </dt>
              <dd className="font-semibold tabular-nums">{formatINR(Math.abs(totals.profit))}</dd>
            </div>
          </dl>

          {showTable ? (
            <DataTable
              loading={reportLoading}
              rows={report}
              rowKey={(row) => row._id}
              empty="No bets in this range"
              columns={[
                { key: "_id", header: "Day" },
                {
                  key: "bets",
                  header: "Bets",
                  className: "text-right tabular-nums",
                  cell: (row) => formatINR(row.totalBetAmount),
                },
                {
                  key: "paid",
                  header: "Paid",
                  className: "text-right tabular-nums",
                  cell: (row) => formatINR(row.totalWinningAmount),
                },
                {
                  key: "profit",
                  header: "Profit",
                  className: "text-right tabular-nums",
                  cell: (row) => formatINR(row.totalProfit),
                },
              ]}
            />
          ) : report.length === 0 ? (
            <p className="py-16 text-center text-sm text-muted-foreground">{reportLoading ? "Loading…" : "No bets in this range."}</p>
          ) : (
            <>
              <ProfitChart data={report} />
              <div className="mt-2 flex gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm" style={{ background: CHART.profit }} /> House profit
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm" style={{ background: CHART.loss }} /> House loss
                </span>
              </div>
            </>
          )}
        </Panel>

        <Panel title="Bets by game" description="All-time stakes.">
          {isPending ? <Skeleton className="h-48" /> : <BetsByGameChart data={betsByGame} />}
        </Panel>
      </div>
    </div>
  );
}
