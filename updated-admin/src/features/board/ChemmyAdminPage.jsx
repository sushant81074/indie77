import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, ScrollText } from "lucide-react";

import { chemmyAdminApi as api } from "@/api/admin";
import { GameSwitchBar } from "@/features/switches/game-switch";
import { formatDateTime } from "@/lib/format";
import { notifySuccess } from "@/lib/notify";
import { formatINR } from "@/lib/utils";
import { DataTable } from "@/shared/data-table";
import { Field, PageHeader, Panel, StatCard } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Input } from "@/ui/input";
import { Switch } from "@/ui/switch";

// Chemin de fer tables: banks, stakes and commission per table; who sits
// where and who holds the shoe; every stake; a table's recent coups.
const BLANK = { name: "", min_bank: 100, max_bank: 1000, min_stake: 10, seat_count: 6, commission_pct: 5, turn_seconds: 15, sort: 50, enabled: true };
const PHASE = { idle: "Waiting", bank: "Setting the bank", offers: "Covering the bank", play: "Coup in play", result: "Result" };
const STATUS = { active: ["On the table", "success"], won: ["Won", "success"], lost: ["Lost", "outline"], push: ["Tie", "secondary"], refunded: ["Refunded", "secondary"] };
const SUIT = { S: "♠", H: "♥", D: "♦", C: "♣" };
const card = (c) => (c ? `${c[0] === "T" ? "10" : c[0]}${SUIT[c[1]] ?? ""}` : "?");

/** One log entry as a line. */
const logLine = (e, nameOf) => {
  const who = e.seat != null ? nameOf(e.seat) : "";
  switch (e.type) {
    case "sit":
      return `${e.name || who} sat down`;
    case "leave":
      return `${e.name || who} stood up`;
    case "bank":
      return `#${e.coup_no} ${who} set a bank of ${formatINR(e.amount)}`;
    case "continue":
      return `#${e.coup_no} ${who} continued with ${formatINR(e.amount)}`;
    case "pass":
      return `${e.coup_no ? `#${e.coup_no} ` : ""}${who} passed${e.auto ? " (time ran out)" : ""}`;
    case "banco":
      return `#${e.coup_no} ${who}: banco ${formatINR(e.amount)}${e.winner ? ` · ${e.winner} wins` : ""}`;
    case "stake":
      return `#${e.coup_no} ${who} staked ${formatINR(e.amount)}${e.winner ? ` · ${e.winner} wins` : ""}`;
    case "deal":
      return `#${e.coup_no} dealt: bank ${formatINR(e.bank)}, covered ${formatINR(e.covered)}${e.winner ? ` · ${e.winner} wins` : ""}`;
    case "decide":
      return `#${e.coup_no} ${e.who} (${who}) ${e.decision === "draw" ? "drew" : "stood"}${e.auto ? " (time ran out)" : ""}`;
    case "result":
      return `#${e.coup_no} ${e.winner} wins: P ${(e.player ?? []).map(card).join(" ")} (${e.totals?.player}) · B ${(e.banker ?? []).map(card).join(" ")} (${e.totals?.banker})${e.commission ? ` · commission ${formatINR(e.commission)}` : ""}`;
    case "void":
      return `#${e.coup_no} nobody covered: bank returned`;
    case "closed":
      return "Table closed: every stake refunded";
    default:
      return e.type;
  }
};

function TableDialog({ table, onClose, onSaved }) {
  const [form, setForm] = useState(() => (table ? { ...table } : { ...BLANK }));
  const [saving, setSaving] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const seated = table ? table.seated > 0 : false;
  const save = async () => {
    setSaving(true);
    const body = Object.fromEntries(Object.keys(BLANK).map((k) => [k, ["name", "enabled"].includes(k) ? form[k] : Number(form[k])]));
    try {
      const res = table ? await api.updateTable(table.id, body) : await api.createTable(body);
      if (res?.status) {
        notifySuccess(table ? "Table saved." : "Table added.");
        onSaved();
      }
    } catch {
      // Shown by the API client.
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{table ? `Edit ${table.name}` : "New Chemin de fer table"}</DialogTitle>
          <DialogDescription>Players hold the bank in turn and stake against it each coup; the platform takes a commission on what the bank wins.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Name" className="col-span-2">
            <Input value={form.name} onChange={set("name")} placeholder="Salon 100" />
          </Field>
          <Field label="Smallest bank (₹)">
            <Input type="number" min="1" value={form.min_bank} onChange={set("min_bank")} />
          </Field>
          <Field label="Largest new bank (₹)" hint="A winning bank may grow past it.">
            <Input type="number" min="1" value={form.max_bank} onChange={set("max_bank")} />
          </Field>
          <Field label="Smallest stake (₹)">
            <Input type="number" min="1" value={form.min_stake} onChange={set("min_stake")} />
          </Field>
          <Field label="Seats" hint={seated ? "Change when the table is empty." : undefined}>
            <select className="h-9 w-full rounded-md border bg-background px-2 text-sm disabled:opacity-60" value={form.seat_count} onChange={set("seat_count")} disabled={seated}>
              {[2, 3, 4, 5, 6, 7].map((n) => (
                <option key={n} value={n}>
                  {n === 2 ? "2 (heads-up)" : n}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Commission (%)" hint="Of what the bank wins from the punters.">
            <Input type="number" min="0" max="10" step="0.5" value={form.commission_pct} onChange={set("commission_pct")} />
          </Field>
          <Field label="Turn (seconds)">
            <Input type="number" min="8" max="60" value={form.turn_seconds} onChange={set("turn_seconds")} />
          </Field>
          <Field label="Lobby order">
            <Input type="number" value={form.sort} onChange={set("sort")} />
          </Field>
          <Field label="Open in the lobby" hint="Closing it lets no one new sit; those seated play on.">
            <div className="flex h-9 items-center">
              <Switch checked={form.enabled} onCheckedChange={(on) => setForm((f) => ({ ...f, enabled: on }))} />
            </div>
          </Field>
        </div>
        <div className="mt-2 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving || !String(form.name).trim()}>
            {table ? "Save" : "Add table"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function LogDialog({ table, onClose }) {
  const log = useQuery({ queryKey: ["chemmy-log", table.id], queryFn: () => api.log(table.id), select: (res) => res.data, refetchInterval: 5_000 });
  const names = new Map((table.seats ?? []).filter(Boolean).map((s) => [s.seat, s.name]));
  // Names from the log itself (who sat where), else the seats now.
  for (const e of log.data?.log ?? []) if (e.type === "sit" && e.name) names.set(e.seat, e.name);
  const nameOf = (seat) => names.get(seat) ?? `seat ${seat + 1}`;
  const rows = [...(log.data?.log ?? [])].reverse();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{table.name}: recent coups</DialogTitle>
          <DialogDescription>Newest first.</DialogDescription>
        </DialogHeader>
        <ol className="space-y-1 text-sm">
          {rows.length === 0 && <li className="text-muted-foreground">{log.isFetching ? "Loading…" : "Nothing yet."}</li>}
          {rows.map((e, i) => (
            <li key={i} className="flex gap-3 border-b border-border/60 py-1">
              <span className="w-32 shrink-0 text-xs text-muted-foreground">{e.at ? formatDateTime(e.at) : ""}</span>
              <span>{logLine(e, nameOf)}</span>
            </li>
          ))}
        </ol>
      </DialogContent>
    </Dialog>
  );
}

export default function ChemmyAdminPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(null);
  const [logOf, setLogOf] = useState(null);
  const [filter, setFilter] = useState("all");
  const tables = useQuery({ queryKey: ["chemmy", "tables"], queryFn: api.tables, refetchInterval: 5_000 });
  const stakes = useQuery({ queryKey: ["chemmy", "stakes", filter], queryFn: () => api.stakes({ status: filter === "active" ? "active" : undefined, limit: 200 }), select: (res) => res.data, refetchInterval: 6_000 });
  const summary = tables.data?.summary ?? {};
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["chemmy"] });

  return (
    <div className="space-y-4">
      <PageHeader title="Chemin de fer" description="Player-banked baccarat: the players hold the bank in turn and stake against it each coup. The platform keeps a commission on what the bank wins." />
      <GameSwitchBar gameKey="chemmy" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Seated now" value={`${summary.seated ?? 0} players`} />
        <StatCard label="On the table now" value={formatINR(summary.on_table ?? 0)} hint="Banks and stakes in coups being played" />
        <StatCard label="Coups played" value={(summary.coups ?? 0).toLocaleString("en-IN")} />
        <StatCard label="Punters staked" value={formatINR(summary.punted ?? 0)} />
        <StatCard label="Commission" value={formatINR(summary.commission ?? 0)} tone="success" />
      </div>

      <Panel
        title="Tables"
        description="Banks and stakes apply from the next coup; seats change only on an empty table."
        actions={
          <Button size="sm" onClick={() => setEditing("new")}>
            <Plus className="size-4" /> New table
          </Button>
        }
      >
        <DataTable
          loading={tables.isFetching && !tables.data}
          rows={tables.data?.data ?? []}
          rowKey={(row) => row.id}
          empty="No tables"
          columns={[
            { key: "name", header: "Table", cell: (t) => <span className="font-medium">{t.name}</span> },
            { key: "bank", header: "Bank · stake", className: "tabular-nums", cell: (t) => `${formatINR(t.min_bank)} – ${formatINR(t.max_bank)} · from ${formatINR(t.min_stake)}` },
            { key: "commission", header: "Commission", className: "tabular-nums", cell: (t) => `${t.commission_pct}%` },
            {
              key: "seats",
              header: "Seats",
              cell: (t) => (
                <div className="space-y-0.5">
                  <span className="text-xs text-muted-foreground">
                    {t.seated}/{t.seat_count} · {PHASE[t.phase] ?? t.phase}
                    {t.bank ? ` · bank ${formatINR(t.bank)}` : ""}
                  </span>
                  {t.seats.filter(Boolean).map((s) => (
                    <div key={s.seat} className="flex items-center gap-1.5 text-xs">
                      <span className="font-medium">{s.account || s.name}</span>
                      <span className="text-muted-foreground">{s.mobile}</span>
                      {s.banker && <Badge variant="success">Bank</Badge>}
                      {s.state === "leaving" && <Badge variant="outline">Leaving</Badge>}
                    </div>
                  ))}
                </div>
              ),
            },
            { key: "coups", header: "Coups · commission", className: "tabular-nums text-muted-foreground", cell: (t) => `${t.coups_played.toLocaleString("en-IN")} · ${formatINR(t.commission_total)}` },
            { key: "on", header: "Lobby", cell: (t) => <Badge variant={t.enabled ? "success" : "outline"}>{t.enabled ? "Open" : "Closed"}</Badge> },
            {
              key: "edit",
              header: "",
              cell: (t) => (
                <div className="flex">
                  <Button size="sm" variant="ghost" onClick={() => setLogOf(t)} aria-label={`Coups at ${t.name}`}>
                    <ScrollText className="size-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditing(t)} aria-label={`Edit ${t.name}`}>
                    <Pencil className="size-4" />
                  </Button>
                </div>
              ),
            },
          ]}
        />
      </Panel>

      <Panel
        title="Stakes"
        description="Every bank and every punter's stake: what was put up, what came back."
        actions={
          <div className="flex gap-1">
            {[
              ["all", "All"],
              ["active", "On the table"],
            ].map(([key, label]) => (
              <Button key={key} size="sm" variant={filter === key ? "default" : "ghost"} onClick={() => setFilter(key)}>
                {label}
              </Button>
            ))}
          </div>
        }
      >
        <DataTable
          loading={stakes.isFetching && !stakes.data}
          rows={stakes.data ?? []}
          rowKey={(row) => row.id}
          empty="No stakes"
          columns={[
            {
              key: "player",
              header: "Player",
              cell: (s) => (
                <div className="leading-tight">
                  <p className="font-medium">{s.player}</p>
                  <p className="text-xs text-muted-foreground">{s.mobile}</p>
                </div>
              ),
            },
            { key: "table", header: "Coup", cell: (s) => `${s.table_name} #${s.coup_no}` },
            { key: "role", header: "As", cell: (s) => (s.role === "banker" ? "Banker" : s.banco ? "Banco" : "Punter") },
            { key: "amount", header: "Put up", className: "text-right tabular-nums", cell: (s) => `${formatINR(s.amount)}${s.role === "banker" && s.covered != null && s.covered < s.amount ? ` (covered ${formatINR(s.covered)})` : ""}` },
            // A bank's uncovered part went straight back when the cards were dealt: counted here too.
            { key: "payout", header: "Paid back", className: "text-right tabular-nums", cell: (s) => (s.status === "active" ? "—" : formatINR(s.payout + (s.role === "banker" && s.covered != null && s.status !== "refunded" ? s.amount - s.covered : 0))) },
            { key: "commission", header: "Commission", className: "text-right tabular-nums text-muted-foreground", cell: (s) => (s.commission ? formatINR(s.commission) : "—") },
            { key: "status", header: "", cell: (s) => <Badge variant={STATUS[s.status]?.[1] ?? "outline"}>{STATUS[s.status]?.[0] ?? s.status}</Badge> },
            { key: "at", header: "When", className: "text-muted-foreground", cell: (s) => formatDateTime(s.at) },
          ]}
        />
      </Panel>

      {editing && (
        <TableDialog
          table={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refresh();
          }}
        />
      )}
      {logOf && <LogDialog table={logOf} onClose={() => setLogOf(null)} />}
    </div>
  );
}
