import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { plinkoApi } from "@/api/admin";
import { formatDateTime, isoDay } from "@/lib/format";
import { usePagedQuery } from "@/lib/hooks/use-paged-query";
import { notifySuccess } from "@/lib/notify";
import { formatINR } from "@/lib/utils";
import { PlayerCell } from "@/shared/cells";
import { DataTable } from "@/shared/data-table";
import { Field, PageHeader, Panel, StatCard } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { Switch } from "@/ui/switch";
import { GameSwitchBar } from "@/features/switches/game-switch";

const PAGE_SIZE = 15;

function SettingForm({ setting }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    reserveFund: String(setting.reserveFund ?? 0),
    min_bet: String(setting.min_bet ?? 10),
    max_bet: String(setting.max_bet ?? 10000),
    max_payout: String(setting.max_payout ?? 1000000),
  });
  const [enabled, setEnabled] = useState(setting.game_status !== false);
  const [saving, setSaving] = useState(false);
  const values = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, Number(value)]));
  const error =
    Object.values(values).some((value) => !(value >= 0)) || !(values.min_bet > 0)
      ? "Every amount must be a number, the minimum bet above zero."
      : values.min_bet > values.max_bet
        ? "The minimum bet is above the maximum."
        : "";

  const save = async () => {
    setSaving(true);
    try {
      const res = await plinkoApi.updateSetting(setting._id, { ...values, game_status: enabled });
      if (res.status) {
        notifySuccess("Plinko settings saved");
        queryClient.invalidateQueries({ queryKey: ["plinko", "settings"] });
      }
    } catch {
      // Shown by the API client.
    } finally {
      setSaving(false);
    }
  };

  const field = (key, label, hint) => (
    <Field label={label} hint={hint}>
      <Input type="number" min="0" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </Field>
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {field("min_bet", "Minimum bet (₹)")}
        {field("max_bet", "Maximum bet (₹)")}
        {field("max_payout", "Maximum win per drop (₹)", "Bets that could win more are refused.")}
        {field("reserveFund", "Reserve fund (₹)", "Stakes go in, payouts come out.")}
      </div>
      <label className="flex items-center gap-3 text-sm">
        <Switch checked={enabled} onCheckedChange={setEnabled} /> {enabled ? "Plinko is open to players" : "Plinko is closed"}
      </label>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <Button onClick={save} loading={saving} disabled={Boolean(error)}>
        Save
      </Button>
    </div>
  );
}

function ReturnSummary({ summary }) {
  if (!summary) return null;
  const rtp = summary.rtp == null ? "—" : `${(summary.rtp * 100).toFixed(2)}%`;
  return (
    <div className="grid gap-3 sm:grid-cols-4">
      <StatCard label="Drops" value={summary.drops.toLocaleString("en-IN")} />
      <StatCard label="Staked" value={formatINR(summary.staked)} />
      <StatCard label="Paid out" value={formatINR(summary.paid)} />
      <StatCard label="Actual return" value={rtp} hint="Target 93%. Small samples swing; it settles over many drops." />
    </div>
  );
}

export default function PlinkoPage() {
  const [range, setRange] = useState({ from: "", to: isoDay(new Date()) });
  const { data: settings = [] } = useQuery({
    queryKey: ["plinko", "settings"],
    queryFn: plinkoApi.settings,
    select: (res) => res.data ?? [],
  });
  const filter = {
    ...(range.from ? { startDate: range.from } : {}),
    ...(range.to ? { endDate: `${range.to}T23:59:59` } : {}),
  };
  const bets = usePagedQuery({
    queryKey: ["plinko", "bets", filter],
    fetchPage: (page) => plinkoApi.bets({ page, limit: PAGE_SIZE, ...filter }),
    select: (res) => ({
      rows: res.betDetails,
      hasNext: Boolean(res.nextPage),
      hasPrev: Boolean(res.prevPage),
      summary: res.summary,
    }),
    resetKey: JSON.stringify(filter),
  });

  return (
    <div className="space-y-4">
      <PageHeader title="Plinko" description="Bet limits, the reserve fund, and every drop with the return actually paid (the game is built to return 93%)." />
      <GameSwitchBar gameKey="plinko" />
      <ReturnSummary summary={bets.meta.summary} />
      <Panel title="Settings">
        {settings[0] ? <SettingForm key={settings[0]._id} setting={settings[0]} /> : <p className="text-sm text-muted-foreground">Plinko isn’t configured.</p>}
      </Panel>
      <Panel
        title="Drops"
        actions={
          <div className="flex items-end gap-2">
            <Input
              type="date"
              className="h-9 w-40"
              value={range.from}
              max={range.to}
              onChange={(e) => setRange({ ...range, from: e.target.value })}
              aria-label="From"
            />
            <Input
              type="date"
              className="h-9 w-40"
              value={range.to}
              min={range.from}
              onChange={(e) => setRange({ ...range, to: e.target.value })}
              aria-label="To"
            />
          </div>
        }
      >
        <DataTable
          loading={bets.isFetching}
          rows={bets.rows}
          pager={bets}
          empty="No drops in this range"
          columns={[
            {
              key: "player",
              header: "Player",
              cell: (row) => <PlayerCell name={row.userName} mobile={row.userMobile} />,
            },
            {
              key: "stake",
              header: "Stake",
              className: "text-right tabular-nums",
              cell: (row) => formatINR(row.bet_amount),
            },
            {
              key: "board",
              header: "Board",
              className: "capitalize text-muted-foreground",
              cell: (row) => (row.rows ? `${row.rows} rows · ${row.risk}` : "—"),
            },
            {
              key: "mult",
              header: "Landed on",
              cell: (row) => <Badge variant={row.multiple_percentage >= 1 ? "success" : "outline"}>{row.multiple_percentage}×</Badge>,
            },
            {
              key: "won",
              header: "Paid",
              className: "text-right tabular-nums",
              cell: (row) => formatINR(row.payout ?? (row.is_win ? row.bet_amount * row.multiple_percentage : 0)),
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
    </div>
  );
}
