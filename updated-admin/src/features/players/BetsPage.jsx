import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Ban, Search } from "lucide-react";
import { Link } from "react-router-dom";

import { playersApi } from "@/api/admin";
import { VoidBetDialog } from "@/features/players/VoidBetDialog";
import { formatDateTime } from "@/lib/format";
import { useDebounced } from "@/lib/hooks/use-debounced";
import { usePagedQuery } from "@/lib/hooks/use-paged-query";
import { formatINR } from "@/lib/utils";
import { DataTable } from "@/shared/data-table";
import { PageHeader, Panel } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/ui/tabs";

const PAGE_SIZE = 20;
const ALL_GAMES = "all";
const RESULTS = {
  voided: ["Voided", "destructive"],
  in_play: ["In play", "default"],
  won: ["Won", "success"],
  returned: ["Returned", "secondary"],
  no_win: ["No win", "outline"],
};

// Every player's bets in one list: find a bet by its reference id, player,
// game or date and void it. (The last 7 days unless a reference id, a
// player or dates are given.)
export default function BetsPage() {
  const queryClient = useQueryClient();
  const [ref, setRef] = useState("");
  const [player, setPlayer] = useState("");
  const [game, setGame] = useState(ALL_GAMES);
  const [status, setStatus] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [voiding, setVoiding] = useState(null);
  const refText = useDebounced(ref.trim());
  const playerText = useDebounced(player.trim());

  const filters = {
    ...(refText ? { ref: refText } : {}),
    ...(playerText ? { player: playerText } : {}),
    ...(game !== ALL_GAMES ? { game } : {}),
    ...(status !== "all" ? { status } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  };
  const resetKey = JSON.stringify(filters);
  const list = usePagedQuery({
    queryKey: ["bets", resetKey],
    fetchPage: (page) => playersApi.allBets({ page, limit: PAGE_SIZE, ...filters }),
    select: (res, page) => ({ rows: res.rows, hasNext: page * PAGE_SIZE < res.total, hasPrev: page > 1, total: res.total, games: res.games }),
    resetKey,
  });
  const { games = [], total } = list.meta;

  return (
    <div>
      <PageHeader
        title="Bets & voids"
        description="Every bet across all players and games. Search by reference id (as shown on the player's statement), player or game, and void a bet from here."
      />
      <Panel
        title={total != null ? `${total} bet${total === 1 ? "" : "s"}` : "Bets"}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Reference id" className="h-9 pl-9 font-mono text-xs" />
            </div>
            <Input value={player} onChange={(e) => setPlayer(e.target.value)} placeholder="Player mobile or name" className="h-9 w-full sm:w-48" />
            <Select value={game} onValueChange={setGame}>
              <SelectTrigger className="h-9 w-full sm:w-44">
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
            <Tabs value={status} onValueChange={setStatus}>
              <TabsList>
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="active">Not voided</TabsTrigger>
                <TabsTrigger value="voided">Voided</TabsTrigger>
              </TabsList>
            </Tabs>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 w-[9.5rem]" aria-label="From" />
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 w-[9.5rem]" aria-label="To" />
          </div>
        }
      >
        <DataTable
          loading={list.isFetching}
          rows={list.rows}
          pager={list}
          empty={refText ? "No bet with that reference id" : "No bets for these filters"}
          columns={[
            {
              key: "bet",
              header: "Bet",
              className: "whitespace-nowrap",
              cell: (row) => (
                <div>
                  <p className="font-semibold">{row.game_name || "—"}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">{row.reference}</p>
                  <p className="text-xs text-muted-foreground">{formatDateTime(row.time)}</p>
                </div>
              ),
            },
            {
              key: "player",
              header: "Player",
              className: "whitespace-nowrap",
              cell: (row) => (
                <Link to={`/players/${row.player._id}`} className="hover:underline">
                  <span className="font-medium">{row.player.name || "Unnamed"}</span>
                  <span className="block text-xs text-muted-foreground">{row.player.mobile}</span>
                </Link>
              ),
            },
            {
              key: "money",
              header: "Debit / Credit",
              className: "whitespace-nowrap text-right tabular-nums",
              cell: (row) => (
                <div>
                  <p className="text-destructive">−{formatINR(row.staked)}</p>
                  <p className="text-success">{row.returned ? `+${formatINR(row.returned)}` : "—"}</p>
                </div>
              ),
            },
            {
              key: "result",
              header: "Result",
              className: "min-w-44 whitespace-normal",
              cell: (row) => {
                const [label, variant] = RESULTS[row.result] ?? [row.result, "outline"];
                return (
                  <div className="space-y-1.5">
                    <Badge variant={variant}>{label}</Badge>
                    {row.voided ? (
                      <p className="max-w-xs break-words text-xs text-muted-foreground">
                        {row.voided.mode === "forfeit" ? "Stake and winnings forfeited · " : "Refunded · "}
                        {row.voided.reason}
                        {row.voided.by ? ` · ${row.voided.by}` : ""}
                      </p>
                    ) : (
                      <Button size="sm" variant="outline" className="flex h-7 px-2 text-xs" onClick={() => setVoiding(row)}>
                        <Ban className="size-3.5" /> Void this bet
                      </Button>
                    )}
                  </div>
                );
              },
            },
          ]}
        />
      </Panel>
      <VoidBetDialog
        playerId={voiding?.player?._id}
        row={voiding}
        onOpenChange={(open) => !open && setVoiding(null)}
        onDone={() => {
          queryClient.invalidateQueries({ queryKey: ["bets"] });
          queryClient.invalidateQueries({ queryKey: ["player"] });
        }}
      />
    </div>
  );
}
