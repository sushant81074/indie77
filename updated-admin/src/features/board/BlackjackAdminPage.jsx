import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, ScrollText } from "lucide-react";

import { bjAdminApi as api } from "@/api/admin";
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

// Blackjack tables: bet limits and timers per table; who sits where; every
// bet (main, double, split, insurance); a table's recent rounds.
const BLANK = { name: "", min_bet: 10, max_bet: 500, seat_count: 6, bet_seconds: 15, turn_seconds: 15, sort: 50, enabled: true };
const PHASE = { betting: "Taking bets", insurance: "Insurance", play: "Round in play", result: "Result" };
const STATUS = { active: ["On the table", "success"], won: ["Won", "success"], lost: ["Lost", "outline"], push: ["Push", "secondary"], refunded: ["Refunded", "secondary"] };
const SUIT = { S: "♠", H: "♥", D: "♦", C: "♣" };
const card = (c) => (c ? `${c[0] === "T" ? "10" : c[0]}${SUIT[c[1]] ?? ""}` : "?");

/** One log entry as a line. */
const logLine = (e, nameOf) => {
  const who = e.seat != null ? nameOf(e.seat) : "";
  if (e.type === "sit") return `${e.name || who} sat down`;
  if (e.type === "leave") return `${e.name || who} stood up`;
  if (e.type === "deal") return `round ${e.round_no + 1} dealt`;
  if (e.type === "result")
    return `round ${e.round_no}: dealer ${(e.dealer ?? []).map(card).join(" ")} · ${(e.hands ?? []).map((h) => `${nameOf(h.seat)} ${h.cards.map(card).join(" ")} ${h.result} (${formatINR(h.bet * (h.doubled ? 2 : 1))} → ${formatINR(h.back ?? 0)})`).join(" · ")}`;
  if (["hit", "stand", "double", "split", "surrender"].includes(e.type)) return `round ${e.round_no} ${who}: ${e.type}${e.auto ? " (time ran out)" : ""}`;
  if (e.type === "dealer_blackjack") return `round ${e.round_no}: dealer blackjack`;
  if (e.type === "closed") return "Table closed: every open bet refunded";
  return e.type;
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
          <DialogTitle>{table ? `Edit ${table.name}` : "New blackjack table"}</DialogTitle>
          <DialogDescription>Players bet each round against the dealer: blackjack 3:2, insurance 2:1, dealer stands on soft 17, 6-deck shoe.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Name" className="col-span-2">
            <Input value={form.name} onChange={set("name")} placeholder="Table 25" />
          </Field>
          <Field label="Smallest bet (₹)">
            <Input type="number" min="1" value={form.min_bet} onChange={set("min_bet")} />
          </Field>
          <Field label="Largest bet (₹)">
            <Input type="number" min="1" value={form.max_bet} onChange={set("max_bet")} />
          </Field>
          <Field label="Seats" hint={seated ? "Change when the table is empty." : undefined}>
            <select className="h-9 w-full rounded-md border bg-background px-2 text-sm disabled:opacity-60" value={form.seat_count} onChange={set("seat_count")} disabled={seated}>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Betting (seconds)">
            <Input type="number" min="5" max="60" value={form.bet_seconds} onChange={set("bet_seconds")} />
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
  const log = useQuery({ queryKey: ["bj-log", table.id], queryFn: () => api.log(table.id), select: (res) => res.data, refetchInterval: 5_000 });
  const names = new Map((table.seats ?? []).filter(Boolean).map((s) => [s.seat, s.name]));
  // Names from the log itself (who sat where), else the seats now.
  for (const e of log.data?.log ?? []) if (e.type === "sit" && e.name) names.set(e.seat, e.name);
  const nameOf = (seat) => names.get(seat) ?? `seat ${seat + 1}`;
  const rows = [...(log.data?.log ?? [])].reverse();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{table.name}: recent rounds</DialogTitle>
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

export default function BlackjackAdminPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(null);
  const [logOf, setLogOf] = useState(null);
  const [filter, setFilter] = useState("all");
  const tables = useQuery({ queryKey: ["bjtables", "tables"], queryFn: api.tables, refetchInterval: 5_000 });
  const stakes = useQuery({ queryKey: ["bjtables", "bets", filter], queryFn: () => api.bets({ status: filter === "active" ? "active" : undefined, limit: 200 }), select: (res) => res.data, refetchInterval: 6_000 });
  const summary = tables.data?.summary ?? {};
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["bjtables"] });

  return (
    <div className="space-y-4">
      <PageHeader title="Blackjack Tables" description="Up to six players against the dealer, round after round, from a 6-deck shoe. The house keeps what the players lose." />
      <GameSwitchBar gameKey="blackjacktable" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Seated now" value={`${summary.seated ?? 0} players`} />
        <StatCard label="On the table now" value={formatINR(summary.on_table ?? 0)} hint="Bets in rounds being played" />
        <StatCard label="Rounds played" value={(summary.rounds ?? 0).toLocaleString("en-IN")} />
        <StatCard label="Staked · paid" value={formatINR(summary.staked ?? 0)} hint={`Paid back ${formatINR(summary.paid ?? 0)}`} />
        <StatCard label="House result" value={formatINR(summary.house ?? 0)} tone={(summary.house ?? 0) >= 0 ? "success" : "destructive"} />
      </div>

      <Panel
        title="Tables"
        description="Limits and timers apply from the next round; seats change only on an empty table."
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
            { key: "bets", header: "Bets", className: "tabular-nums", cell: (t) => `${formatINR(t.min_bet)} – ${formatINR(t.max_bet)}` },
            { key: "timers", header: "Bet · turn", className: "tabular-nums text-muted-foreground", cell: (t) => `${t.bet_seconds}s · ${t.turn_seconds}s` },
            {
              key: "seats",
              header: "Seats",
              cell: (t) => (
                <div className="space-y-0.5">
                  <span className="text-xs text-muted-foreground">
                    {t.seated}/{t.seat_count} · {PHASE[t.phase] ?? t.phase} · round {t.round_no}
                  </span>
                  {t.seats.filter(Boolean).map((s) => (
                    <div key={s.seat} className="flex items-center gap-1.5 text-xs">
                      <span className="font-medium">{s.account || s.name}</span>
                      <span className="text-muted-foreground">{s.mobile}</span>
                      {s.state === "leaving" && <Badge variant="outline">Leaving</Badge>}
                    </div>
                  ))}
                </div>
              ),
            },
            { key: "rounds", header: "Rounds · house", className: "tabular-nums text-muted-foreground", cell: (t) => `${t.rounds_played.toLocaleString("en-IN")} · ${formatINR(t.staked - t.paid)}` },
            { key: "on", header: "Lobby", cell: (t) => <Badge variant={t.enabled ? "success" : "outline"}>{t.enabled ? "Open" : "Closed"}</Badge> },
            {
              key: "edit",
              header: "",
              cell: (t) => (
                <div className="flex">
                  <Button size="sm" variant="ghost" onClick={() => setLogOf(t)} aria-label={`Rounds at ${t.name}`}>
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
        title="Bets"
        description="Every bet, double, split hand and insurance: what was put up, what came back."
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
          empty="No bets"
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
            { key: "table", header: "Round", cell: (s) => `${s.table_name} #${s.round_no}` },
            { key: "kind", header: "Bet", cell: (s) => s.kind },
            { key: "amount", header: "Put up", className: "text-right tabular-nums", cell: (s) => formatINR(s.amount) },
            { key: "payout", header: "Paid back", className: "text-right tabular-nums", cell: (s) => (s.status === "active" ? "—" : formatINR(s.payout)) },
            { key: "result", header: "Result", className: "text-muted-foreground", cell: (s) => s.result ?? "—" },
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
