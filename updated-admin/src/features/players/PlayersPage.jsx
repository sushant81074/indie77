import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, UserPlus } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { playersApi } from "@/api/admin";
import { AddPlayerDialog } from "@/features/players/AddPlayerDialog";
import { useRole } from "@/features/team/role";
import { formatDate } from "@/lib/format";
import { useDebounced } from "@/lib/hooks/use-debounced";
import { usePagedQuery } from "@/lib/hooks/use-paged-query";
import { formatINR } from "@/lib/utils";
import { BanBadge, PlayerCell } from "@/shared/cells";
import { DataTable } from "@/shared/data-table";
import { PageHeader, Panel } from "@/shared/page";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/ui/tabs";

const PAGE_SIZE = 20;

export const playerPath = (player) => `/players/${player._id}`;

export default function PlayersPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const role = useRole();
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [agent, setAgent] = useState("all");
  const query = useDebounced(search.trim());
  const { data: agents = [] } = useQuery({ queryKey: ["agents"], queryFn: () => playersApi.agents().then((r) => r.data), staleTime: 60 * 1000 });

  const list = usePagedQuery({
    queryKey: ["players", query, status, agent],
    fetchPage: (page) =>
      playersApi.list({
        page,
        limit: PAGE_SIZE,
        ...(query ? { search: query } : {}),
        ...(status !== "all" ? { status } : {}),
        ...(agent !== "all" ? { agent } : {}),
      }),
    select: (res, page) => ({
      rows: res.data,
      hasNext: page * PAGE_SIZE < res.total,
      hasPrev: page > 1,
      total: res.total,
    }),
    resetKey: `${query}|${status}|${agent}`,
  });

  return (
    <div>
      <PageHeader
        title="Players"
        description="Verified players. Add a player here (players don't sign themselves up), or open one to see their wallet, bets and referrals, or to ban them."
        actions={
          role.add_players && (
            <Button onClick={() => setAdding(true)}>
              <UserPlus /> Add player
            </Button>
          )
        }
      />
      <AddPlayerDialog
        open={adding}
        onOpenChange={setAdding}
        agents={agents}
        onDone={() => {
          queryClient.invalidateQueries({ queryKey: ["players"] });
          queryClient.invalidateQueries({ queryKey: ["agents"] });
        }}
      />
      <Panel
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Tabs value={status} onValueChange={setStatus}>
              <TabsList>
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="active">Active</TabsTrigger>
                <TabsTrigger value="banned">Banned</TabsTrigger>
              </TabsList>
            </Tabs>
            {agents.length > 0 && (
              <Select value={agent} onValueChange={setAgent}>
                <SelectTrigger className="h-9 w-44" aria-label="Agent">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Any agent</SelectItem>
                  <SelectItem value="none">No agent</SelectItem>
                  {agents.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name} ({a.players})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <div className="relative w-full sm:w-auto">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Name, mobile, email or referral code"
                className="h-9 w-full pl-9 sm:w-80"
                autoFocus
              />
            </div>
          </div>
        }
        title="All players"
      >
        <DataTable
          loading={list.isFetching}
          rows={list.rows}
          pager={list}
          empty={query ? "No player matches that search" : "No players yet"}
          onRowClick={(player) => navigate(playerPath(player))}
          columns={[
            {
              key: "player",
              header: "Player",
              cell: (row) => <PlayerCell name={row.name} mobile={row.mobile} />,
            },
            {
              key: "email",
              header: "Email",
              className: "text-muted-foreground",
              cell: (row) => row.email || "—",
            },
            {
              key: "code",
              header: "Referral code",
              className: "font-mono text-xs",
              cell: (row) => row.referral_code,
            },
            {
              key: "by",
              header: "Referred by",
              className: "font-mono text-xs text-muted-foreground",
              cell: (row) => row.referred_by || "—",
            },
            agents.length > 0 && {
              key: "agent",
              header: "Agent",
              className: "text-muted-foreground",
              cell: (row) => row.agent?.name ?? "—",
            },
            {
              key: "added_by",
              header: "Added by",
              className: "text-muted-foreground",
              cell: (row) => (row.added_by ? `${row.added_by.name}${row.added_by.role ? ` (${row.added_by.role})` : ""}` : "Signed up"),
            },
            {
              key: "main",
              header: "Main wallet",
              className: "text-right tabular-nums",
              cell: (row) => formatINR(row.wallet_balance),
            },
            {
              key: "bonus",
              header: "Bonus wallet",
              className: "text-right tabular-nums text-muted-foreground",
              cell: (row) => formatINR(row.bonus_wallet_balance),
            },
            {
              key: "status",
              header: "Status",
              cell: (row) => <BanBadge player={row} />,
            },
            {
              key: "joined",
              header: "Joined",
              className: "whitespace-nowrap text-muted-foreground",
              cell: (row) => formatDate(row.createdAt),
            },
          ].filter(Boolean)}
        />
      </Panel>
    </div>
  );
}
