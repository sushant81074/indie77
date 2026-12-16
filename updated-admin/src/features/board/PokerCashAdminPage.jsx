import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, ScrollText } from "lucide-react";

import { pokerCashAdminApi as api } from "@/api/admin";
import { pokerMove } from "@/features/board/poker-log";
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

// Poker cash tables: blinds, buy-in range, seats and rake per table; who is
// sitting where; every player's session (bought in, cashed out); a table's
// recent hands.
const BLANK = { name: "", game: "holdem", small: 1, big: 2, min_buy: 80, max_buy: 200, seat_count: 6, rake_pct: 5, rake_cap: 4, turn_seconds: 20, sort: 50, enabled: true };
const STATE = { playing: ["Playing", "success"], sitting_out: ["Sitting out", "outline"], leaving: ["Leaving", "secondary"] };
const SESSION_FILTERS = [
  ["open", "Seated now"],
  ["all", "All"],
];

function TableDialog({ table, onClose, onSaved }) {
  const [form, setForm] = useState(() => (table ? { ...table } : { ...BLANK }));
  const [saving, setSaving] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const seated = table ? table.seated > 0 : false;
  const save = async () => {
    setSaving(true);
    const body = { ...Object.fromEntries(Object.keys(BLANK).map((k) => [k, form[k]])), enabled: form.enabled };
    for (const k of Object.keys(BLANK)) if (!["name", "enabled", "game"].includes(k)) body[k] = Number(body[k]);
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
  const big = Number(form.big) || 0;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{table ? `Edit ${table.name}` : "New cash table"}</DialogTitle>
          <DialogDescription>Players buy in within the range, play hand after hand and cash out when they stand up. The rake comes from pots that see a flop.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Name" className="col-span-2">
            <Input value={form.name} onChange={set("name")} placeholder="Low 1/2" />
          </Field>
          <Field label="Game" className="col-span-2">
            <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={form.game ?? "holdem"} onChange={set("game")}>
              <option value="holdem">No-Limit Hold&apos;em</option>
              <option value="omaha">Pot-Limit Omaha</option>
            </select>
          </Field>
          <Field label="Small blind (₹)">
            <Input type="number" min="0.01" step="0.01" value={form.small} onChange={set("small")} />
          </Field>
          <Field label="Big blind (₹)" hint="At least twice the small blind.">
            <Input type="number" min="0.02" step="0.01" value={form.big} onChange={set("big")} />
          </Field>
          <Field label="Minimum buy-in (₹)" hint={`At least 10 big blinds (${formatINR(big * 10)}).`}>
            <Input type="number" min="0" step="0.01" value={form.min_buy} onChange={set("min_buy")} />
          </Field>
          <Field label="Maximum buy-in (₹)" hint={big ? `${Math.round((Number(form.max_buy) || 0) / big)} big blinds.` : undefined}>
            <Input type="number" min="0" step="0.01" value={form.max_buy} onChange={set("max_buy")} />
          </Field>
          <Field label="Seats" hint={seated ? "Change when the table is empty." : undefined}>
            <select className="h-9 w-full rounded-md border bg-background px-2 text-sm disabled:opacity-60" value={form.seat_count} onChange={set("seat_count")} disabled={seated}>
              {[2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n === 2 ? "2 (heads-up)" : n}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Turn (seconds)">
            <Input type="number" min="10" max="60" value={form.turn_seconds} onChange={set("turn_seconds")} />
          </Field>
          <Field label="Rake (%)" hint="Of each pot that sees a flop.">
            <Input type="number" min="0" max="10" step="0.5" value={form.rake_pct} onChange={set("rake_pct")} />
          </Field>
          <Field label="Rake cap (₹)" hint="The most taken from one hand; 0 for no cap.">
            <Input type="number" min="0" step="0.5" value={form.rake_cap} onChange={set("rake_cap")} />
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
  const log = useQuery({ queryKey: ["pokercash-log", table.id], queryFn: () => api.log(table.id), select: (res) => res.data, refetchInterval: 5_000 });
  // Who sat where in each hand (from the deal), else the seats now.
  const seatedNow = new Map((table.seats ?? []).filter(Boolean).map((s) => [s.seat, s.name]));
  const byHand = new Map((log.data?.log ?? []).filter((e) => e.type === "deal" && e.names).map((e) => [e.hand_no, e.names]));
  const namer = (e) => (seat) => (e.type === "sit" && e.name) || byHand.get(e.hand_no)?.[seat] || seatedNow.get(seat) || `seat ${seat + 1}`;
  const rows = [...(log.data?.log ?? [])].reverse();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{table.name}: recent hands</DialogTitle>
          <DialogDescription>Newest first, amounts in rupees.</DialogDescription>
        </DialogHeader>
        <ol className="space-y-1 text-sm">
          {rows.length === 0 && <li className="text-muted-foreground">{log.isFetching ? "Loading…" : "No hands yet."}</li>}
          {rows.map((e, i) => (
            <li key={i} className="flex gap-3 border-b border-border/60 py-1">
              <span className="w-32 shrink-0 text-xs text-muted-foreground">{e.at ? formatDateTime(e.at) : ""}</span>
              <span>
                {e.seat != null && e.seat >= 0 && !e.events?.length ? `${namer(e)(e.seat)} ` : ""}
                {e.events?.length ? pokerMove(e, namer(e), (v) => formatINR(v / 100)) : e.type === "sit" ? "sat down" : e.type === "leave" ? "stood up" : e.type}
              </span>
            </li>
          ))}
        </ol>
      </DialogContent>
    </Dialog>
  );
}

export default function PokerCashAdminPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(null); // a table, or "new"
  const [logOf, setLogOf] = useState(null);
  const [filter, setFilter] = useState("open");
  const tables = useQuery({ queryKey: ["pokercash", "tables"], queryFn: api.tables, refetchInterval: 5_000 });
  const sessions = useQuery({ queryKey: ["pokercash", "sessions", filter], queryFn: () => api.sessions({ status: filter === "open" ? "open" : undefined, limit: 150 }), select: (res) => res.data, refetchInterval: 8_000 });
  const summary = tables.data?.summary ?? {};
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["pokercash"] });

  return (
    <div className="space-y-4">
      <PageHeader title="Poker Cash Tables" description="No-limit Hold'em for rupees: players buy in, play hand after hand and cash out their stack when they stand up. The platform keeps the rake." />
      <GameSwitchBar gameKey="pokercash" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Seated now" value={`${summary.seated ?? 0} players`} />
        <StatCard label="Bought in, seated" value={formatINR(summary.on_tables ?? 0)} hint="What seated players paid in" />
        <StatCard label="Hands played" value={(summary.hands ?? 0).toLocaleString("en-IN")} />
        <StatCard label="Rake" value={formatINR(summary.rake ?? 0)} tone="success" />
      </div>

      <Panel
        title="Tables"
        description="Blinds and buy-ins apply from the next hand; seats change only on an empty table."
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
            { key: "game", header: "Game", cell: (t) => (t.game === "omaha" ? "PLO" : "NLHE") },
            { key: "blinds", header: "Blinds", className: "tabular-nums", cell: (t) => `${formatINR(t.small)} / ${formatINR(t.big)}` },
            { key: "buy", header: "Buy-in", className: "tabular-nums", cell: (t) => `${formatINR(t.min_buy)} – ${formatINR(t.max_buy)}` },
            { key: "rake", header: "Rake", className: "tabular-nums", cell: (t) => `${t.rake_pct}%${t.rake_cap ? `, cap ${formatINR(t.rake_cap)}` : ""}` },
            {
              key: "seats",
              header: "Seats",
              cell: (t) => (
                <div className="space-y-0.5">
                  <span className="text-xs text-muted-foreground">
                    {t.seated}/{t.seat_count}
                    {t.playing ? " · hand in play" : ""}
                  </span>
                  {t.seats.filter(Boolean).map((s) => (
                    <div key={s.seat} className="flex items-center gap-1.5 text-xs">
                      <span className="font-medium">{s.account || s.name}</span>
                      <span className="text-muted-foreground">{s.mobile}</span>
                      <span className="tabular-nums">{formatINR(s.stack)}</span>
                      <Badge variant={STATE[s.state]?.[1] ?? "outline"}>{STATE[s.state]?.[0] ?? s.state}</Badge>
                    </div>
                  ))}
                </div>
              ),
            },
            { key: "hands", header: "Hands · rake", className: "tabular-nums text-muted-foreground", cell: (t) => `${t.hands_played.toLocaleString("en-IN")} · ${formatINR(t.rake_total)}` },
            { key: "on", header: "Lobby", cell: (t) => <Badge variant={t.enabled ? "success" : "outline"}>{t.enabled ? "Open" : "Closed"}</Badge> },
            {
              key: "edit",
              header: "",
              cell: (t) => (
                <div className="flex">
                  <Button size="sm" variant="ghost" onClick={() => setLogOf(t)} aria-label={`Hands at ${t.name}`}>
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
        title="Sessions"
        description="Each time a player sits down: what they bought in for (with top-ups) and what they cashed out."
        actions={
          <div className="flex gap-1">
            {SESSION_FILTERS.map(([key, label]) => (
              <Button key={key} size="sm" variant={filter === key ? "default" : "ghost"} onClick={() => setFilter(key)}>
                {label}
              </Button>
            ))}
          </div>
        }
      >
        <DataTable
          loading={sessions.isFetching && !sessions.data}
          rows={sessions.data ?? []}
          rowKey={(row) => row.id}
          empty="No sessions"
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
            { key: "table", header: "Table", cell: (s) => s.table_name },
            { key: "in", header: "Bought in", className: "text-right tabular-nums", cell: (s) => formatINR(s.buyin) },
            { key: "out", header: "Cashed out", className: "text-right tabular-nums", cell: (s) => (s.status === "open" ? "—" : formatINR(s.cashout)) },
            {
              key: "net",
              header: "Net",
              className: "text-right tabular-nums",
              cell: (s) => (s.net == null ? <Badge variant="success">Seated</Badge> : <span className={s.net > 0 ? "text-emerald-600" : s.net < 0 ? "text-rose-600" : ""}>{s.net > 0 ? "+" : ""}{formatINR(s.net)}</span>),
            },
            { key: "when", header: "Sat down", className: "text-muted-foreground", cell: (s) => formatDateTime(s.opened) },
            { key: "closed", header: "Stood up", className: "text-muted-foreground", cell: (s) => (s.closed ? formatDateTime(s.closed) : "—") },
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
