import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, useParams } from "react-router-dom";

import { arcadeAdminApi } from "@/api/admin";
import { ARCADE_GAMES, describePlay } from "@/features/arcade/games";
import { GameSettings } from "@/features/crash/GameSettings";
import { formatDateTime } from "@/lib/format";
import { usePagedQuery } from "@/lib/hooks/use-paged-query";
import { notifySuccess } from "@/lib/notify";
import { formatINR } from "@/lib/utils";
import { PlayerCell } from "@/shared/cells";
import { DataTable } from "@/shared/data-table";
import { PageHeader, Panel, StatCard } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { GameSwitchBar } from "@/features/switches/game-switch";

const PAGE_SIZE = 15;
const floor2 = (value) => Math.floor(value * 100 + 1e-9) / 100;

function ArcadeGame({ game }) {
  const api = arcadeAdminApi(game.key);
  const queryClient = useQueryClient();
  const { data: config } = useQuery({ queryKey: ["arcade-admin", game.key, "config"], queryFn: api.config, select: (res) => res.data });
  const plays = usePagedQuery({
    queryKey: ["arcade-admin", game.key, "plays"],
    fetchPage: (page) => api.plays({ page, limit: PAGE_SIZE }),
    select: (res, page) => ({ rows: res.data, hasNext: page < res.totalPages, hasPrev: page > 1, summary: res.summary }),
    refetchInterval: 10_000,
  });
  const summary = plays.meta.summary;

  const save = async (body) => {
    try {
      const res = await api.updateConfig(body);
      if (res.status) {
        notifySuccess(res.message);
        queryClient.invalidateQueries({ queryKey: ["arcade-admin", game.key, "config"] });
      }
    } catch {
      // Shown by the API client.
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader title={game.name} description="Settings, totals and every finished play. Every bet's odds come from this return to player." />
      <GameSwitchBar gameKey={game.key} />
      <div className="grid gap-3 sm:grid-cols-4">
        <StatCard label="Plays" value={(summary?.games ?? 0).toLocaleString("en-IN")} />
        <StatCard label="Staked" value={formatINR(summary?.staked)} />
        <StatCard label="Paid out" value={formatINR(summary?.paid)} />
        <StatCard
          label="Actual return"
          value={summary?.rtp == null ? "—" : `${(summary.rtp * 100).toFixed(2)}%`}
          hint={config ? `Target ${(config.rtp * 100).toFixed(1)}%. Small samples swing.` : undefined}
        />
      </div>
      <Panel title="Settings">{config && <GameSettings key={config.updatedAt ?? config.rtp} config={config} onSave={save} />}</Panel>
      <Panel title="Plays" description="Newest first.">
        <DataTable
          loading={plays.isFetching}
          rows={plays.rows}
          pager={plays}
          empty="Nothing yet"
          columns={[
            { key: "player", header: "Player", cell: (row) => <PlayerCell name={row.user?.name} mobile={row.user?.mobile} /> },
            { key: "detail", header: "Play", className: "text-muted-foreground", cell: (row) => describePlay(game.key, row) },
            { key: "amount", header: "Staked", className: "text-right tabular-nums", cell: (row) => formatINR(row.amount) },
            { key: "x", header: "Multiplier", className: "tabular-nums", cell: (row) => `${floor2(row.multiplier).toFixed(2)}x` },
            {
              key: "result",
              header: "Result",
              cell: (row) => (
                <Badge variant={row.payout > row.amount ? "success" : "outline"}>
                  {row.payout > row.amount ? "Won" : row.payout > 0 ? "Part back" : "Lost"}
                </Badge>
              ),
            },
            { key: "paid", header: "Paid", className: "text-right tabular-nums", cell: (row) => (row.payout ? formatINR(row.payout) : "—") },
            { key: "time", header: "Time", className: "whitespace-nowrap text-muted-foreground", cell: (row) => formatDateTime(row.createdAt) },
          ]}
        />
      </Panel>
    </div>
  );
}

export default function ArcadeAdminPage() {
  const { game } = useParams();
  const found = ARCADE_GAMES.find((g) => g.key === game);
  if (!found) return <Navigate to="/" replace />;
  return <ArcadeGame key={found.key} game={found} />;
}
