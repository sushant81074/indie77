import { ArrowDownToLine, ArrowUpFromLine, Landmark, Users } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { sportsApi } from "@/api/sports";
import { formatDateTime } from "@/lib/format";
import { useDebounced } from "@/lib/hooks/use-debounced";
import { usePagedQuery } from "@/lib/hooks/use-paged-query";
import { formatINR } from "@/lib/utils";
import { DataTable } from "@/shared/data-table";
import { PageHeader, Panel, StatCard } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { Input } from "@/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/ui/tabs";

const PAGE_SIZE = 25;
const KIND = {
  stake: ["Stake taken", "outline", "text-destructive", "−"],
  win: ["Win paid", "success", "text-success", "+"],
  refund: ["Stake returned", "secondary", "text-success", "+"],
};
const isoDay = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
const dayStart = (value) => new Date(`${value}T00:00:00`).toISOString();
const dayEnd = (value) => new Date(new Date(`${value}T00:00:00`).getTime() + 86_400_000).toISOString();
const houseTone = (n) => (n > 0 ? "text-success" : n < 0 ? "text-destructive" : "text-muted-foreground");

// Sports money: sports betting has no wallet of its own. A stake comes out of the player's main
// wallet when a bet is taken, and wins and refunds go back into it. This page lists those
// movements and adds them up: money into sports, money out of it, and what the house kept.
export default function SportsMoneyPage() {
  const [type, setType] = useState("all");
  const [player, setPlayer] = useState("");
  const [from, setFrom] = useState(() => isoDay(new Date(Date.now() - 29 * 86_400_000)));
  const [to, setTo] = useState(() => isoDay(new Date()));
  const playerText = useDebounced(player.trim());

  const filters = {
    ...(type !== "all" ? { type } : {}),
    ...(playerText ? { player: playerText } : {}),
    ...(from ? { from: dayStart(from) } : {}),
    ...(to ? { to: dayEnd(to) } : {}),
  };
  const resetKey = JSON.stringify(filters);
  const list = usePagedQuery({
    queryKey: ["sports-money", resetKey],
    fetchPage: (page) => sportsApi.money({ page, limit: PAGE_SIZE, ...filters }),
    select: (res, page) => ({ rows: res.data.rows, hasNext: page * PAGE_SIZE < res.data.total, hasPrev: page > 1, total: res.data.total, totals: res.data.totals, days: res.data.days }),
    resetKey,
    refetchInterval: 15_000,
  });
  const { totals, days = [], total } = list.meta;

  return (
    <div>
      <PageHeader
        title="Sports money"
        description="Sports betting uses the player's main wallet: a stake is taken when a bet is accepted, and wins and refunds are paid back to it. Every movement, with totals for the dates you pick."
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Into sports" value={totals ? formatINR(totals.stakes) : "—"} hint={totals ? `${totals.stake_count} stakes taken` : "Stakes taken from wallets"} icon={ArrowDownToLine} />
        <StatCard label="Paid back" value={totals ? formatINR(totals.wins + totals.refunds) : "—"} hint={totals ? `Wins ${formatINR(totals.wins)} · refunds ${formatINR(totals.refunds)}` : "Wins and refunds"} icon={ArrowUpFromLine} />
        <StatCard label="Kept by the house" value={totals ? formatINR(totals.house) : "—"} tone={!totals ? "default" : totals.house >= 0 ? "success" : "danger"} hint="Into sports less paid back" icon={Landmark} />
        <StatCard label="Players" value={totals ? totals.players : "—"} hint="Who moved money on sports" icon={Users} />
      </div>

      <div className="space-y-6">
        <Panel title="By day" description="India time. Open bets count as money in until they settle." bodyClassName="p-0">
          <DataTable
            rows={days}
            loading={list.isLoading}
            rowKey={(d) => d.day}
            empty="No sports money moved in these dates"
            columns={[
              { key: "day", header: "Day", cell: (d) => <span className="whitespace-nowrap font-medium">{new Date(`${d.day}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span> },
              { key: "bets", header: "Stakes", className: "text-right", cell: (d) => <span className="tabular-nums">{d.bets}</span> },
              { key: "in", header: "Into sports", className: "text-right", cell: (d) => <span className="tabular-nums">{formatINR(d.stakes)}</span> },
              { key: "wins", header: "Wins paid", className: "text-right", cell: (d) => <span className="tabular-nums">{formatINR(d.wins)}</span> },
              { key: "refunds", header: "Refunds", className: "text-right", cell: (d) => <span className="tabular-nums">{formatINR(d.refunds)}</span> },
              { key: "house", header: "Kept", className: "text-right", cell: (d) => <span className={`tabular-nums font-semibold ${houseTone(d.house)}`}>{formatINR(d.house)}</span> },
            ]}
          />
        </Panel>

        <Panel
          title={total != null ? `${total} movement${total === 1 ? "" : "s"}` : "Movements"}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Tabs value={type} onValueChange={setType}>
                <TabsList>
                  <TabsTrigger value="all">All</TabsTrigger>
                  <TabsTrigger value="stake">Stakes</TabsTrigger>
                  <TabsTrigger value="win">Wins</TabsTrigger>
                  <TabsTrigger value="refund">Refunds</TabsTrigger>
                </TabsList>
              </Tabs>
              <Input value={player} onChange={(e) => setPlayer(e.target.value)} placeholder="Player mobile or name" className="h-9 w-full sm:w-48" />
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 w-[9.5rem]" aria-label="From" />
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 w-[9.5rem]" aria-label="To" />
            </div>
          }
        >
          <DataTable
            loading={list.isFetching}
            rows={list.rows}
            pager={list}
            rowKey={(r) => r.id}
            empty="No sports money for these filters"
            columns={[
              { key: "at", header: "When", cell: (r) => <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(r.at)}</span> },
              {
                key: "player",
                header: "Player",
                className: "whitespace-nowrap",
                cell: (r) => (
                  <Link to={`/players/${r.player.id}`} className="hover:underline">
                    <span className="font-medium">{r.player.name || "Unnamed"}</span>
                    <span className="block text-xs text-muted-foreground">{r.player.mobile}</span>
                  </Link>
                ),
              },
              {
                key: "kind",
                header: "Type",
                cell: (r) => {
                  const [label, variant] = KIND[r.kind] ?? [r.kind, "outline"];
                  return <Badge variant={variant}>{label}</Badge>;
                },
              },
              { key: "bet", header: "Bet", className: "min-w-56 whitespace-normal", cell: (r) => <span className="text-sm">{r.note || "—"}</span> },
              {
                key: "amount",
                header: "Amount",
                className: "text-right",
                cell: (r) => {
                  const [, , tone, sign] = KIND[r.kind] ?? [];
                  return <span className={`tabular-nums font-semibold ${tone ?? ""}`}>{`${sign ?? ""}${formatINR(r.amount)}`}</span>;
                },
              },
              { key: "after", header: "Balance after", className: "text-right", cell: (r) => <span className="tabular-nums text-muted-foreground">{formatINR(r.balance_after)}</span> },
            ]}
          />
        </Panel>
      </div>
    </div>
  );
}
