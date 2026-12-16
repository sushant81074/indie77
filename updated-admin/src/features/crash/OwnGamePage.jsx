import { useQuery, useQueryClient } from "@tanstack/react-query";

import { ownGameAdminApi } from "@/api/admin";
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

const GAMES = {
  lines: {
    title: "Lines",
    description: "Players set 1-3 lines and win if every line reaches its target. Settings, every bet and the return paid.",
    detail: (row) => row.targets.map((t, i) => `${row.values[i]}/${t}`).join(" · "),
    detailHeader: "Rolled / target",
    won: (row) => row.won,
    multiplier: (row) => row.multiplier,
  },
  goal: {
    title: "Goal",
    description: "Players kick forward column by column past hidden defenders, collecting or scoring. Settings, every finished game and the return paid.",
    detail: (row) => `${row.difficulty} · ${row.cleared} of 6 columns`,
    detailHeader: "Game",
    won: (row) => row.status === "collected",
    multiplier: (row) => row.multiplier,
  },
  hilo: {
    title: "Crash Hi-Lo",
    description: "Players guess the next card until they collect or miss. Settings, every finished game and the return paid.",
    detail: (row) => `${row.guesses} guesses`,
    detailHeader: "Game",
    won: (row) => row.status === "collected",
    multiplier: (row) => row.multiplier,
  },
};

/** Lines, Hi-Lo or Goal: settings, totals and every bet. */
export function OwnGamePage({ gameKey }) {
  const game = GAMES[gameKey];
  const api = ownGameAdminApi(gameKey);
  const queryClient = useQueryClient();
  const { data: config } = useQuery({ queryKey: ["own-game", gameKey, "config"], queryFn: api.config, select: (res) => res.data });
  const bets = usePagedQuery({
    queryKey: ["own-game", gameKey, "bets"],
    fetchPage: (page) => api.bets({ page, limit: PAGE_SIZE }),
    select: (res, page) => ({ rows: res.data, hasNext: page < res.totalPages, hasPrev: page > 1, summary: res.summary }),
    refetchInterval: 10_000,
  });
  const summary = bets.meta.summary;

  const save = async (body) => {
    try {
      const res = await api.updateConfig(body);
      if (res.status) {
        notifySuccess(res.message);
        queryClient.invalidateQueries({ queryKey: ["own-game", gameKey, "config"] });
      }
    } catch {
      // Shown by the API client.
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader title={game.title} description={game.description} />
      <GameSwitchBar gameKey={gameKey} />
      <div className="grid gap-3 sm:grid-cols-4">
        <StatCard label={gameKey === "lines" ? "Bets" : "Games"} value={((summary?.bets ?? summary?.games) || 0).toLocaleString("en-IN")} />
        <StatCard label="Staked" value={formatINR(summary?.staked)} />
        <StatCard label="Paid out" value={formatINR(summary?.paid)} />
        <StatCard
          label="Actual return"
          value={summary?.rtp == null ? "—" : `${(summary.rtp * 100).toFixed(2)}%`}
          hint={config ? `Target ${(config.rtp * 100).toFixed(1)}%. Small samples swing.` : undefined}
        />
      </div>
      <Panel title="Settings">{config && <GameSettings key={config.updatedAt} config={config} onSave={save} />}</Panel>
      <Panel title={gameKey === "lines" ? "Bets" : "Games"} description="Newest first.">
        <DataTable
          loading={bets.isFetching}
          rows={bets.rows}
          pager={bets}
          empty="Nothing yet"
          columns={[
            { key: "player", header: "Player", cell: (row) => <PlayerCell name={row.user?.name} mobile={row.user?.mobile} /> },
            { key: "detail", header: game.detailHeader, className: "text-muted-foreground", cell: game.detail },
            { key: "amount", header: "Bet", className: "text-right tabular-nums", cell: (row) => formatINR(row.amount) },
            { key: "x", header: "Multiplier", className: "tabular-nums", cell: (row) => `${floor2(game.multiplier(row)).toFixed(2)}x` },
            { key: "result", header: "Result", cell: (row) => <Badge variant={game.won(row) ? "success" : "outline"}>{game.won(row) ? "Won" : "Lost"}</Badge> },
            { key: "paid", header: "Paid", className: "text-right tabular-nums", cell: (row) => (row.payout ? formatINR(row.payout) : "—") },
            { key: "time", header: "Time", className: "whitespace-nowrap text-muted-foreground", cell: (row) => formatDateTime(row.createdAt) },
          ]}
        />
      </Panel>
    </div>
  );
}

export function LinesAdminPage() {
  return <OwnGamePage gameKey="lines" />;
}

export function HiloAdminPage() {
  return <OwnGamePage gameKey="hilo" />;
}

export function GoalAdminPage() {
  return <OwnGamePage gameKey="goal" />;
}
