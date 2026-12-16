import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { agentApi } from "@/api/admin";
import { StatementTab } from "@/features/players/StatementTab";
import { formatDate } from "@/lib/format";
import { formatINR } from "@/lib/utils";
import { PageHeader, StatCard } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { EmptyState } from "@/ui/empty-state";
import { Skeleton } from "@/ui/skeleton";

// One of the agent's own players: wallets and their statement (read only).
export default function AgentPlayerPage() {
  const { id } = useParams();
  const { data: player, isPending } = useQuery({ queryKey: ["agent-player", id], queryFn: () => agentApi.player(id).then((r) => r.data), retry: false });

  if (isPending) return <Skeleton className="h-64 rounded-xl" />;
  if (!player) return <EmptyState title="Player not found" description="Only your own players can be opened." />;

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/">
          <ArrowLeft /> My players
        </Link>
      </Button>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {player.name || "Unnamed player"} <Badge variant={player.status === "banned" ? "destructive" : "success"}>{player.status === "banned" ? "Banned" : "Active"}</Badge>
          </span>
        }
        description={`${player.mobile}${player.email ? ` · ${player.email}` : ""} · joined ${formatDate(player.joined_at)}`}
      />
      {player.status === "banned" && player.ban_reason && <p className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">Banned: {player.ban_reason}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard label="Main wallet" value={formatINR(player.balance)} />
        <StatCard label="Bonus wallet" value={formatINR(player.bonus_balance)} />
      </div>
      <StatementTab playerId={player.id} load={agentApi.statement} canVoid={false} />
    </div>
  );
}
