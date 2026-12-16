import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";

import { minesApi } from "@/api/admin";
import { formatDateTime } from "@/lib/format";
import { usePagedQuery } from "@/lib/hooks/use-paged-query";
import { notifySuccess } from "@/lib/notify";
import { formatINR } from "@/lib/utils";
import { ActiveBadge, PlayerCell } from "@/shared/cells";
import { DataTable } from "@/shared/data-table";
import { Field, PageHeader, Panel } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Input } from "@/ui/input";
import { Switch } from "@/ui/switch";

const PAGE_SIZE = 15;

function BoardDialog({ board, onClose }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    sequence: (board.multipication_sequense ?? []).join(", "),
    reserveFund: String(board.reserveFund ?? 0),
    active: board.bet_option_status !== false,
    commission: Boolean(board.referral_bet_commission_status),
    levels: String(board.referral_bet_commission_level ?? 0),
  });
  const [saving, setSaving] = useState(false);
  const sequence = form.sequence
    .split(",")
    .map((value) => Number(value.trim()))
    .filter((value) => value > 0);
  const error =
    sequence.length === 0 ? "Enter at least one multiplier, e.g. 1.1, 1.2, 1.5" : !(Number(form.reserveFund) >= 0) ? "Reserve fund must be a number." : "";

  const save = async () => {
    setSaving(true);
    try {
      const res = await minesApi.updateSetting(board._id, {
        multipication_sequense: sequence,
        reserveFund: Number(form.reserveFund),
        bet_option_status: form.active,
        referral_bet_commission_status: form.commission,
        referral_bet_commission_level: Number(form.levels) || 0,
      });
      if (res.status) {
        notifySuccess(`${board.bet_option}-mine board saved`);
        queryClient.invalidateQueries({ queryKey: ["mines", "settings"] });
        onClose();
      }
    } catch {
      // Shown by the API client.
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{board.bet_option} mines</DialogTitle>
          <DialogDescription>Multipliers revealed on a win, in order, and the fund winnings are paid from.</DialogDescription>
        </DialogHeader>
        <Field label="Multipliers" hint="Comma-separated. A cash-out pays the stake back plus stake × each revealed multiplier.">
          <Input value={form.sequence} onChange={(e) => setForm({ ...form, sequence: e.target.value })} />
        </Field>
        <Field label="Reserve fund (₹)" hint="Wins are capped at 10% of this.">
          <Input type="number" value={form.reserveFund} onChange={(e) => setForm({ ...form, reserveFund: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <label className="flex items-center gap-3 text-sm">
            <Switch checked={form.active} onCheckedChange={(active) => setForm({ ...form, active })} /> Board active
          </label>
          <label className="flex items-center gap-3 text-sm">
            <Switch checked={form.commission} onCheckedChange={(commission) => setForm({ ...form, commission })} /> Referral commission
          </label>
        </div>
        {form.commission && (
          <Field label="Commission levels" hint="How many referral levels earn commission on bets.">
            <Input type="number" min="0" max="10" value={form.levels} onChange={(e) => setForm({ ...form, levels: e.target.value })} />
          </Field>
        )}
        {error && <p className="text-xs text-destructive">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={Boolean(error)} loading={saving}>
            Save
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function MinesPage() {
  const [editing, setEditing] = useState(null);
  const { data: boards = [], isFetching } = useQuery({
    queryKey: ["mines", "settings"],
    queryFn: minesApi.settings,
    select: (res) => [...(res.data ?? [])].sort((a, b) => a.bet_option - b.bet_option),
  });
  const bets = usePagedQuery({
    queryKey: ["mines", "bets"],
    fetchPage: (page) => minesApi.latestBets({ page, limit: PAGE_SIZE }),
    select: (res, page) => ({
      rows: res.bets,
      hasNext: page < (res.pagination?.totalPages ?? 0),
      hasPrev: page > 1,
    }),
  });

  return (
    <div className="space-y-4">
      <PageHeader title="Mines" description="One board per mine count: its multipliers, reserve fund and whether it's playable." />
      <Panel title="Boards">
        <DataTable
          loading={isFetching}
          rows={boards}
          empty="No boards configured"
          columns={[
            {
              key: "mines",
              header: "Mines",
              className: "font-semibold",
              cell: (row) => row.bet_option,
            },
            {
              key: "seq",
              header: "Multipliers",
              className: "font-mono text-xs",
              cell: (row) => row.multipication_sequense?.join(" · "),
            },
            {
              key: "fund",
              header: "Reserve fund",
              className: "text-right tabular-nums",
              cell: (row) => formatINR(row.reserveFund),
            },
            {
              key: "comm",
              header: "Commission",
              className: "text-muted-foreground",
              cell: (row) => (row.referral_bet_commission_status ? `${row.referral_bet_commission_level} levels` : "Off"),
            },
            {
              key: "status",
              header: "Status",
              cell: (row) => <ActiveBadge active={row.bet_option_status !== false} off="Off" />,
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
      <Panel title="Latest bets" description="All players, newest first. A player's own Mines bets are on their page.">
        <DataTable
          loading={bets.isFetching}
          rows={bets.rows}
          pager={bets}
          empty="No bets yet"
          columns={[
            {
              key: "player",
              header: "Player",
              cell: (row) => <PlayerCell name={row.userName} mobile={row.userMobile} />,
            },
            { key: "mines", header: "Mines", cell: (row) => row.game_option },
            {
              key: "stake",
              header: "Stake",
              className: "text-right tabular-nums",
              cell: (row) => formatINR(row.bet_amount),
            },
            {
              key: "result",
              header: "Result",
              cell: (row) =>
                row.is_win ? <Badge variant="success">{row.multiple_percentage_sequence?.join(" · ")}×</Badge> : <Badge variant="destructive">Bomb</Badge>,
            },
            {
              key: "time",
              header: "Time",
              className: "whitespace-nowrap text-muted-foreground",
              cell: (row) => formatDateTime(row.createdAt),
            },
          ]}
        />
      </Panel>
      {editing && <BoardDialog board={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
