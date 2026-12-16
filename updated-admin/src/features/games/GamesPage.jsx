import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react";

import { gamesApi } from "@/api/admin";
import { useConfirm } from "@/app/confirm";
import { ROUND_GAMES } from "@/config/round-games";
import { GameSettingsDialog } from "@/features/games/GameSettingsDialog";
import { NumberSeries } from "@/features/games/NumberSeries";
import { notifySuccess } from "@/lib/notify";
import { formatINR } from "@/lib/utils";
import { DataTable } from "@/shared/data-table";
import { PageHeader, Panel } from "@/shared/page";
import { Button } from "@/ui/button";
import { Switch } from "@/ui/switch";

const NAMES = Object.fromEntries(ROUND_GAMES.map((game) => [game.slug, game.name]));
const fee = (setting = {}) =>
  setting.platform_charges == null
    ? "Default (10%)"
    : setting.platform_charges_type === "flat"
      ? formatINR(setting.platform_charges)
      : `${setting.platform_charges}%`;

// "wingo30sec" → 30, "k3lotre5min" → 300, so room types sort by length.
const roomSeconds = (type) => {
  const match = /(\d+)(sec|min)$/i.exec(type ?? "");
  return match ? Number(match[1]) * (match[2].toLowerCase() === "min" ? 60 : 1) : 0;
};

export default function GamesPage() {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [editing, setEditing] = useState(null);
  const [toggling, setToggling] = useState(null);
  const { data: games = [], isFetching } = useQuery({
    queryKey: ["games"],
    queryFn: gamesApi.list,
    select: (res) =>
      [...(res.data ?? [])].sort((a, b) => (a.game_name ?? "").localeCompare(b.game_name ?? "") || roomSeconds(a.game_type) - roomSeconds(b.game_type)),
  });

  const toggle = async (game) => {
    const enabling = !game.game_status;
    const ok = await confirm({
      title: `${enabling ? "Enable" : "Disable"} ${game.game_name}${game.game_type ? ` (${game.game_type})` : ""}?`,
      description: enabling ? "Players can open new rounds again." : "No new rounds open. A round in progress still settles normally.",
      confirmLabel: enabling ? "Enable" : "Disable",
      tone: enabling ? "default" : "danger",
    });
    if (!ok) return;
    setToggling(game._id);
    try {
      const res = await gamesApi.update(game._id, {
        name: game.game_name,
        status: enabling ? 1 : 0,
        setting: game.setting ?? {},
      });
      if (res.status) {
        notifySuccess(enabling ? "Game enabled" : "Game disabled");
        queryClient.invalidateQueries({ queryKey: ["games"] });
      }
    } catch {
      // Shown by the API client.
    } finally {
      setToggling(null);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Games & settings"
        description="Turn games on or off and set each one's round timing, bet limits, fees and referral commission."
        actions={
          <Button onClick={() => setEditing({ create: true })}>
            <Plus /> Add game / room type
          </Button>
        }
      />
      <Panel>
        <DataTable
          loading={isFetching}
          rows={games}
          empty="No games configured"
          columns={[
            {
              key: "name",
              header: "Game",
              cell: (row) => (
                <div>
                  <p className="font-medium">{row.game_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {NAMES[row.game_slug] ?? row.game_slug}
                    {row.game_type ? ` · ${row.game_type}` : ""}
                  </p>
                </div>
              ),
            },
            {
              key: "round",
              header: "Round / bets close",
              className: "tabular-nums text-muted-foreground",
              cell: (row) => (row.setting?.room_timimer ? `${row.setting.room_timimer}s / ${row.setting.bet_close_timer ?? "—"}s` : "—"),
            },
            {
              key: "min",
              header: "Min bet",
              className: "tabular-nums",
              cell: (row) => (row.setting?.min_betting_amount != null ? formatINR(row.setting.min_betting_amount) : "Default"),
            },
            { key: "fee", header: "Fee", cell: (row) => fee(row.setting) },
            {
              key: "multi",
              header: "Several bets",
              cell: (row) => (row.setting?.multibet_status ? "Yes" : "No"),
            },
            {
              key: "commission",
              header: "Commission",
              className: "text-muted-foreground",
              cell: (row) => (row.setting?.referral_bet_commission_status ? `${row.setting.referral_bet_commission_level ?? 3} levels` : "Off"),
            },
            {
              key: "status",
              header: "Enabled",
              cell: (row) => <Switch checked={row.game_status} disabled={toggling === row._id} onCheckedChange={() => toggle(row)} aria-label="Enabled" />,
            },
            {
              key: "edit",
              header: "",
              className: "text-right",
              cell: (row) => (
                <Button variant="ghost" size="sm" onClick={() => setEditing(row)}>
                  <Pencil /> Edit
                </Button>
              ),
            },
          ]}
        />
      </Panel>
      <NumberSeries />
      {editing && <GameSettingsDialog game={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
