import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Ban } from "lucide-react";

import { playersApi } from "@/api/admin";
import { VoidBetDialog } from "@/features/players/VoidBetDialog";
import { formatDateTime } from "@/lib/format";
import { usePagedQuery } from "@/lib/hooks/use-paged-query";
import { formatINR } from "@/lib/utils";
import { DataTable } from "@/shared/data-table";
import { Panel } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/ui/tabs";

const PAGE_SIZE = 20;
const ALL_GAMES = "all";
const KINDS = [
  ["all", "All"],
  ["bets", "Bets"],
  ["voids", "Voids"],
  ["money", "Deposits & more"],
];

// The player's statement: every wallet entry with its game, debit, credit and
// balance. A bet's stake row has a Void button (until the bet is voided).
// `load` reads a page (an agent's view passes its own); `canVoid` shows the Void buttons.
export function StatementTab({ playerId, load = playersApi.statement, canVoid = true }) {
  const [kind, setKind] = useState("all");
  const [game, setGame] = useState(ALL_GAMES);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [voiding, setVoiding] = useState(null);
  const queryClient = useQueryClient();

  const filters = { kind, ...(game !== ALL_GAMES ? { game } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}) };
  const resetKey = JSON.stringify(filters);
  const list = usePagedQuery({
    queryKey: ["player", playerId, "statement", resetKey],
    fetchPage: (page) => load(playerId, { page, limit: PAGE_SIZE, ...filters }),
    select: (res, page) => ({ rows: res.rows, hasNext: page * PAGE_SIZE < res.total, hasPrev: page > 1, totals: res.totals, games: res.games }),
    resetKey,
  });
  const { totals, games = [] } = list.meta;

  return (
    <Panel
      title="Statement"
      description={totals ? `Debits ${formatINR(totals.debit)} · Credits ${formatINR(totals.credit)} for these filters` : undefined}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Tabs value={kind} onValueChange={setKind}>
            <TabsList>
              {KINDS.map(([value, label]) => (
                <TabsTrigger key={value} value={value}>
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <Select value={game} onValueChange={setGame}>
            <SelectTrigger className="h-9 w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_GAMES}>All games</SelectItem>
              {games.map((g) => (
                <SelectItem key={g.key} value={g.key}>
                  {g.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 w-[9.5rem]" aria-label="From" />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 w-[9.5rem]" aria-label="To" />
        </div>
      }
    >
      <DataTable
        loading={list.isFetching}
        rows={list.rows}
        pager={list}
        empty="No entries for these filters"
        columns={[
          {
            key: "when",
            header: "Game",
            className: "whitespace-nowrap",
            cell: (row) => (
              <div>
                <p className="font-medium">{row.game_name || "—"}</p>
                <p className="text-xs text-muted-foreground">{formatDateTime(row.time)}</p>
              </div>
            ),
          },
          {
            key: "type",
            header: "Type",
            className: "whitespace-nowrap tabular-nums",
            cell: (row) => (
              <div className="space-y-1">
                <Badge variant={row.direction === "Credit" ? "success" : "destructive"}>{row.direction}</Badge>
                <p className={row.credit ? "font-semibold text-success" : "font-semibold text-destructive"}>
                  {row.credit ? `+${formatINR(row.credit)}` : `−${formatINR(row.debit)}`}
                </p>
              </div>
            ),
          },
          {
            key: "entry",
            header: "Details",
            className: "min-w-56 whitespace-normal",
            cell: (row) => (
              <div className="space-y-1">
                <p className="break-words">{row.description}</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {row.wallet === "bonus" && <Badge variant="outline">bonus wallet</Badge>}
                  {row.voided && row.type !== "bet_void" && <Badge variant="destructive">{row.voided.mode === "forfeit" ? "voided, forfeited" : "voided"}</Badge>}
                  {/* Every line of a bet (stake, win, refund) can void it; the void covers the whole bet. */}
                  {canVoid && row.bet && row.type !== "bet_void" && !row.voided && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 border-destructive/50 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setVoiding(row)}
                    >
                      <Ban className="size-3.5" /> Void this bet
                    </Button>
                  )}
                </div>
                {row.note && <p className="max-w-md break-words text-xs text-muted-foreground">{row.note}</p>}
              </div>
            ),
          },
          { key: "balance", header: "Balance", className: "whitespace-nowrap text-right tabular-nums", cell: (row) => formatINR(row.balance_after) },
        ]}
      />
      <VoidBetDialog playerId={playerId} row={voiding} onOpenChange={(open) => !open && setVoiding(null)} onDone={() => queryClient.invalidateQueries({ queryKey: ["player", playerId] })} />
    </Panel>
  );
}
