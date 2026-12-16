import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Plus, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { agentApi } from "@/api/admin";
import { env } from "@/config/env";
import { copyText } from "@/lib/clipboard";
import { formatDate } from "@/lib/format";
import { useDebounced } from "@/lib/hooks/use-debounced";
import { usePagedQuery } from "@/lib/hooks/use-paged-query";
import { formatINR } from "@/lib/utils";
import { AddPlayerDialog } from "@/features/players/AddPlayerDialog";
import { PlayerCell } from "@/shared/cells";
import { DataTable } from "@/shared/data-table";
import { PageHeader, Panel, StatCard } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/ui/tabs";

const PAGE_SIZE = 20;
// An agent's home: how their players are doing, and the players (and their sign-up code while
// the panel lets players sign up). Agents add player IDs of their own here too.
export default function AgentHomePage() {
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const query = useDebounced(search.trim());
  const { data: summary } = useQuery({ queryKey: ["agent-summary"], queryFn: () => agentApi.summary().then((r) => r.data) });
  // The player site is served by the same server as the API.
  const signUpLink = summary?.signup_path ? new URL(summary.signup_path, new URL(env.apiBaseUrl, window.location.origin).origin).href : null;

  const list = usePagedQuery({
    queryKey: ["agent-players", query, status],
    fetchPage: (page) => agentApi.players({ page, limit: PAGE_SIZE, ...(query ? { search: query } : {}), ...(status !== "all" ? { status } : {}) }),
    select: (res, page) => ({ rows: res.data, hasNext: page * PAGE_SIZE < res.total, hasPrev: page > 1, total: res.total }),
    resetKey: `${query}|${status}`,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="My players"
        description="Your players: the IDs you make here, the ones your admin or manager adds for you, and those who sign up with your code. You see only your own."
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus /> Add player
          </Button>
        }
      />
      <AddPlayerDialog
        open={adding}
        onOpenChange={setAdding}
        save={agentApi.addPlayer}
        onDone={() => {
          queryClient.invalidateQueries({ queryKey: ["agent-players"] });
          queryClient.invalidateQueries({ queryKey: ["agent-summary"] });
        }}
      />

      {/* The code only matters while players may sign themselves up (the panel's choice). */}
      {summary?.agent_code && signUpLink && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-muted/30 p-4 text-sm">
          <div className="min-w-0 flex-1">
            <p className="font-medium">Your sign-up code</p>
            <p className="text-muted-foreground">New players who enter it as their referral code when they sign up become yours.</p>
          </div>
          <Badge variant="outline" className="font-mono text-base">
            {summary.agent_code}
          </Badge>
          <Button variant="outline" size="sm" onClick={() => copyText(summary.agent_code)}>
            <Copy /> Copy code
          </Button>
          {signUpLink && (
            <Button variant="ghost" size="sm" onClick={() => copyText(signUpLink)}>
              <Copy /> Copy link
            </Button>
          )}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Players" value={summary?.players ?? "—"} hint={summary ? `${summary.new_this_month} new this month · ${summary.banned} banned` : undefined} />
        <StatCard label="Deposits" value={summary ? formatINR(summary.deposits.total) : "—"} hint={summary ? `${summary.deposits.count} approved · ${formatINR(summary.deposits.pending)} waiting` : undefined} />
        <StatCard label="Withdrawals" value={summary ? formatINR(summary.withdrawals.total) : "—"} hint={summary ? `${summary.withdrawals.count} paid · ${formatINR(summary.withdrawals.pending)} waiting` : undefined} />
        <StatCard
          label="Played"
          value={summary ? formatINR(summary.stakes) : "—"}
          hint={summary ? `Won ${formatINR(summary.wins)} · kept ${formatINR(summary.ggr)} · wallets ${formatINR(summary.balance)}` : undefined}
          tone={summary && summary.ggr < 0 ? "danger" : "default"}
        />
      </div>

      <Panel
        title="Players"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Tabs value={status} onValueChange={setStatus}>
              <TabsList>
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="active">Active</TabsTrigger>
                <TabsTrigger value="banned">Banned</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="relative w-full sm:w-auto">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, mobile or email" className="h-9 w-full pl-9 sm:w-72" />
            </div>
          </div>
        }
      >
        <DataTable
          loading={list.isFetching}
          rows={list.rows}
          pager={list}
          rowKey={(p) => p.id}
          empty={query ? "No player of yours matches that search" : "No players yet. Add one with Add player, or ask your admin or manager."}
          onRowClick={(p) => navigate(`/agent/players/${p.id}`)}
          columns={[
            { key: "player", header: "Player", cell: (p) => <PlayerCell name={p.name} mobile={p.mobile} email={p.email} /> },
            { key: "main", header: "Main wallet", className: "text-right tabular-nums", cell: (p) => formatINR(p.balance) },
            { key: "bonus", header: "Bonus wallet", className: "text-right tabular-nums text-muted-foreground", cell: (p) => formatINR(p.bonus_balance) },
            { key: "status", header: "Status", cell: (p) => <Badge variant={p.status === "banned" ? "destructive" : "success"}>{p.status === "banned" ? "Banned" : "Active"}</Badge> },
            { key: "joined", header: "Joined", className: "whitespace-nowrap text-muted-foreground", cell: (p) => formatDate(p.joined_at) },
          ]}
        />
      </Panel>
    </div>
  );
}
