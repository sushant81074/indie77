import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, LockOpen, Settings2 } from "lucide-react";

import { commissionsApi } from "@/api/admin";
import { useConfirm } from "@/app/confirm";
import { formatDate } from "@/lib/format";
import { notifySuccess } from "@/lib/notify";
import { DataTable } from "@/shared/data-table";
import { Field, PageHeader, Panel, StatCard } from "@/shared/page";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/ui/tabs";
import { useRole } from "@/features/team/role";

import { CYCLES, InvoiceStatus, KIND_LABEL, Money, PrintButton, cycleLabel, periodLabel } from "./shared";

// Commissions: who brought which players, what they deposited and lost, and each manager's and
// agent's share of that house profit, for any weekly, 15-day or monthly period (or custom dates).
// Owners, admins and finance close an ended period into invoices and mark them paid; managers
// see themselves and their agents.

const pct = (v) => (v == null ? "—" : `${Number(v)}%`);
const count = (f) => (
  <span className="tabular-nums">
    {f.players}
    {f.new_players > 0 && <span className="text-xs text-success"> +{f.new_players}</span>}
  </span>
);

function SettingsDialog({ open, onOpenChange, settings, onDone }) {
  const [form, setForm] = useState({ panel_share: "", cycle: "weekly" });
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (open && settings) setForm({ panel_share: String(settings.panel_share), cycle: settings.cycle });
  }, [open, settings]);
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await commissionsApi.saveSettings({ panel_share: Number(form.panel_share), cycle: form.cycle });
      if (res.status) {
        notifySuccess(res.message);
        onDone();
        onOpenChange(false);
      }
    } catch {
      // The toast says why.
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Commission settings</DialogTitle>
          <DialogDescription>{"House profit is split: the provider keeps what isn't the panel's share; managers get a share of the panel's part, and agents a share of their manager's."}</DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={submit}>
          <Field label="Panel’s share of house profit %" hint="As in the deal with the provider (e.g. 30: the provider keeps 70%).">
            <Input type="number" min={0} max={100} step="0.01" value={form.panel_share} onChange={(e) => setForm({ ...form, panel_share: e.target.value })} required />
          </Field>
          <Field label="Usual payout period" hint="The period the page opens on, and agents see.">
            <Select value={form.cycle} onValueChange={(cycle) => setForm({ ...form, cycle })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CYCLES.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="flex justify-end">
            <Button type="submit" loading={saving}>
              Save
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Statement({ role }) {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [cycle, setCycle] = useState(null);
  const [pick, setPick] = useState(null); // "from|to", or "custom"
  const [custom, setCustom] = useState({ from: "", to: "" });
  const [editing, setEditing] = useState(false);

  const overview = useQuery({ queryKey: ["commissions", cycle], queryFn: () => commissionsApi.overview(cycle ? { cycle } : undefined).then((r) => r.data) });
  const periods = overview.data?.periods ?? [];
  const activeCycle = cycle ?? overview.data?.cycle ?? "weekly";
  // Opens on the latest ended period.
  const chosen = pick && pick !== "custom" ? periods.find((p) => `${p.from}|${p.to}` === pick) : pick === "custom" ? null : periods.find((p) => p.ended) ?? periods[0];
  const range = pick === "custom" ? custom : chosen ? { from: chosen.from, to: chosen.to } : null;
  const ready = range?.from && range?.to && range.from <= range.to;

  const statement = useQuery({
    queryKey: ["commission-statement", range?.from, range?.to],
    queryFn: () => commissionsApi.statement(range).then((r) => r.data),
    enabled: Boolean(ready),
  });
  const data = statement.data;
  const reload = () => {
    queryClient.invalidateQueries({ queryKey: ["commissions"] });
    queryClient.invalidateQueries({ queryKey: ["commission-invoices"] });
  };

  const close = async () => {
    if (!(await confirm({ title: `Close ${periodLabel(chosen.from, chosen.to)}?`, description: "Makes an invoice for the panel, each manager and each agent from these figures. Losses carry into the next period. You can reopen it while nothing in it is paid.", confirmLabel: "Close period" }))) return;
    try {
      const res = await commissionsApi.close({ cycle: activeCycle, from: chosen.from });
      if (res.status) notifySuccess(res.message);
    } catch {
      // The toast says why.
    }
    reload();
  };
  const reopen = async () => {
    if (!(await confirm({ title: `Reopen ${periodLabel(chosen.from, chosen.to)}?`, description: "Removes its invoices (none may be paid). Close it again to make them afresh.", tone: "danger", confirmLabel: "Reopen" }))) return;
    try {
      const res = await commissionsApi.reopen({ from: chosen.from, to: chosen.to });
      if (res.status) notifySuccess(res.message);
    } catch {
      // The toast says why.
    }
    reload();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Period">
          <Select
            value={activeCycle}
            onValueChange={(v) => {
              setCycle(v);
              setPick(null);
            }}
          >
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CYCLES.map((c) => (
                <SelectItem key={c.value} value={c.value}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Dates">
          <Select value={pick ?? (chosen ? `${chosen.from}|${chosen.to}` : "")} onValueChange={setPick}>
            <SelectTrigger className="w-72">
              <SelectValue placeholder="Pick a period" />
            </SelectTrigger>
            <SelectContent>
              {periods.map((p) => (
                <SelectItem key={p.from} value={`${p.from}|${p.to}`}>
                  {periodLabel(p.from, p.to)}
                  {!p.ended ? " (so far)" : p.closed ? " · closed" : ""}
                </SelectItem>
              ))}
              <SelectItem value="custom">Custom dates…</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        {pick === "custom" && (
          <>
            <Field label="From">
              <Input type="date" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
            </Field>
            <Field label="To">
              <Input type="date" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
            </Field>
          </>
        )}
        <div className="ml-auto flex gap-2">
          {role.commissions_close && chosen?.ended && !chosen.closed && (
            <Button onClick={close}>
              <Lock /> Close period
            </Button>
          )}
          {role.commissions_close && chosen?.closed && (
            <Button variant="outline" onClick={reopen}>
              <LockOpen /> Reopen
            </Button>
          )}
          {role.commissions_settings && (
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Settings2 /> Settings
            </Button>
          )}
        </div>
      </div>

      {data?.panel && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard label="House profit (GGR)" value={<Money value={data.panel.figures.ggr} />} hint={`Deposits ${Number(data.panel.figures.deposits).toLocaleString("en-IN")} from ${data.panel.figures.depositors} players`} />
          <StatCard label={`Provider ${pct(data.panel.provider_share_pct)}`} value={<Money value={data.panel.provider_amount} />} />
          <StatCard label={`Panel ${pct(data.panel_share)}`} value={<Money value={data.panel.gross} />} />
          <StatCard label="Managers and agents" value={<Money value={data.panel.to_managers_and_agents} />} />
          <StatCard label="Panel keeps" value={<Money value={data.panel.amount} />} tone="success" hint={data.panel.unplaced_players === 1 ? "1 player has no manager or agent" : `${data.panel.unplaced_players} players have no manager or agent`} />
        </div>
      )}

      <Panel title="Managers" description="Each manager's players (its agents' and its own), and its share: a % of the panel's share; it pays its agents from it and keeps the rest." bodyClassName="p-0 pb-2">
        <DataTable
          loading={statement.isLoading}
          rows={data?.managers ?? []}
          rowKey={(m) => m.id}
          empty="No managers yet"
          columns={[
            { key: "name", header: "Manager", cell: (m) => <p className="font-medium">{m.name}</p> },
            { key: "pct", header: "Share %", cell: (m) => pct(m.share_pct) },
            { key: "agents", header: "Agents", className: "tabular-nums", cell: (m) => m.agents },
            { key: "players", header: "Players", cell: (m) => count(m.figures) },
            { key: "dep", header: "Deposited", className: "tabular-nums", cell: (m) => m.figures.depositors },
            { key: "deposits", header: "Deposits", className: "text-right", cell: (m) => <Money value={m.figures.deposits} /> },
            { key: "wd", header: "Withdrawals", className: "text-right", cell: (m) => <Money value={m.figures.withdrawals} /> },
            { key: "ggr", header: "House profit", className: "text-right", cell: (m) => <Money value={m.figures.ggr} /> },
            { key: "pot", header: "Manager's pot", className: "text-right", cell: (m) => <Money value={m.pot} /> },
            { key: "agents_amt", header: "To agents", className: "text-right", cell: (m) => <Money value={m.to_agents} /> },
            { key: "keeps", header: "Manager keeps", className: "text-right", cell: (m) => <Money value={m.amount} strong /> },
          ]}
        />
      </Panel>

      <Panel title="Agents" description="Each agent's players and its share: a % of its manager's share from those players." bodyClassName="p-0 pb-2">
        <DataTable
          loading={statement.isLoading}
          rows={data?.agents ?? []}
          rowKey={(a) => a.id}
          empty="No agents yet"
          columns={[
            {
              key: "name",
              header: "Agent",
              cell: (a) => (
                <div>
                  <p className="font-medium">{a.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">{a.agent_code}</p>
                </div>
              ),
            },
            { key: "manager", header: "Manager", className: "text-muted-foreground", cell: (a) => a.manager_name ?? "—" },
            { key: "pct", header: "Share %", cell: (a) => pct(a.share_pct) },
            { key: "players", header: "Players", cell: (a) => count(a.figures) },
            { key: "dep", header: "Deposited", className: "tabular-nums", cell: (a) => a.figures.depositors },
            { key: "deposits", header: "Deposits", className: "text-right", cell: (a) => <Money value={a.figures.deposits} /> },
            { key: "wd", header: "Withdrawals", className: "text-right", cell: (a) => <Money value={a.figures.withdrawals} /> },
            { key: "ggr", header: "House profit", className: "text-right", cell: (a) => <Money value={a.figures.ggr} /> },
            { key: "amount", header: "Agent's share", className: "text-right", cell: (a) => <Money value={a.amount} strong /> },
          ]}
        />
      </Panel>
      <p className="text-xs text-muted-foreground">
        House profit is what players staked less refunds, winnings and voided bets ({data?.timezone ?? "India"} days). A player counts under their agent, or under the manager who added them. Losses in a closed period carry into the next one instead of being owed.
      </p>
      <SettingsDialog open={editing} onOpenChange={setEditing} settings={overview.data?.settings} onDone={() => queryClient.invalidateQueries({ queryKey: ["commissions"] })} />
    </div>
  );
}

function Invoices({ role }) {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [status, setStatus] = useState("all");
  const [kind, setKind] = useState("all");
  const params = useMemo(() => ({ ...(status !== "all" ? { status } : {}), ...(kind !== "all" ? { kind } : {}) }), [status, kind]);
  const { data, isLoading } = useQuery({ queryKey: ["commission-invoices", params], queryFn: () => commissionsApi.invoices(params).then((r) => r.data) });

  const [paying, setPaying] = useState(null);
  const reload = () => queryClient.invalidateQueries({ queryKey: ["commission-invoices"] });
  const setUnpaid = async (invoice) => {
    if (!(await confirm({ title: `Mark ${invoice.number} unpaid?`, confirmLabel: "Mark unpaid" }))) return;
    try {
      const res = await commissionsApi.setPaid(invoice._id, { paid: false });
      if (res.status) notifySuccess(res.message);
    } catch {
      // The toast says why.
    }
    reload();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <Tabs value={status} onValueChange={setStatus}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="unpaid">Unpaid</TabsTrigger>
            <TabsTrigger value="paid">Paid</TabsTrigger>
            <TabsTrigger value="nothing_due">Nothing due</TabsTrigger>
          </TabsList>
        </Tabs>
        <Tabs value={kind} onValueChange={setKind}>
          <TabsList>
            <TabsTrigger value="all">Everyone</TabsTrigger>
            {role.role !== "manager" && <TabsTrigger value="panel">Panel</TabsTrigger>}
            <TabsTrigger value="manager">Managers</TabsTrigger>
            <TabsTrigger value="agent">Agents</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <Panel bodyClassName="p-0 pb-2">
        <DataTable
          loading={isLoading}
          rows={data ?? []}
          rowKey={(i) => i._id}
          empty="No invoices yet: close a period on the Statement tab."
          columns={[
            {
              key: "number",
              header: "Invoice",
              cell: (i) => (
                <div>
                  <p className="font-mono text-xs">{i.number}</p>
                  <p className="text-xs text-muted-foreground">
                    {cycleLabel(i.cycle)} · {periodLabel(i.from, i.to)}
                  </p>
                </div>
              ),
            },
            {
              key: "party",
              header: "For",
              cell: (i) => (
                <div>
                  <p className="font-medium">{i.name}</p>
                  <p className="text-xs text-muted-foreground">{KIND_LABEL[i.kind]}</p>
                </div>
              ),
            },
            { key: "players", header: "Players", className: "tabular-nums", cell: (i) => i.figures?.players ?? 0 },
            { key: "ggr", header: "House profit", className: "text-right", cell: (i) => <Money value={i.figures?.ggr} /> },
            { key: "amount", header: "This period", className: "text-right", cell: (i) => <Money value={i.amount} /> },
            { key: "carried", header: "Loss brought", className: "text-right", cell: (i) => (i.carried_in ? <Money value={i.carried_in} /> : <span className="text-muted-foreground">—</span>) },
            { key: "payable", header: "Payable", className: "text-right", cell: (i) => <Money value={i.payable} strong /> },
            {
              key: "status",
              header: "Status",
              cell: (i) => (
                <div>
                  <InvoiceStatus status={i.status} />
                  {i.paid_at && <p className="mt-0.5 text-xs text-muted-foreground">{formatDate(i.paid_at)}</p>}
                  {i.note && <p className="max-w-40 truncate text-xs text-muted-foreground">{i.note}</p>}
                </div>
              ),
            },
            {
              key: "actions",
              header: "",
              className: "text-right",
              cell: (i) => (
                <div className="flex justify-end gap-2">
                  <PrintButton invoice={i} />
                  {role.commissions_close && i.status === "unpaid" && (
                    <Button size="sm" onClick={() => setPaying(i)}>
                      Mark paid
                    </Button>
                  )}
                  {role.commissions_close && i.status === "paid" && (
                    <Button size="sm" variant="outline" onClick={() => setUnpaid(i)}>
                      Unpaid
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Panel>
      <PayDialog invoice={paying} onOpenChange={(o) => !o && setPaying(null)} onDone={reload} />
    </div>
  );
}

function PayDialog({ invoice, onOpenChange, onDone }) {
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => setNote(invoice?.note ?? ""), [invoice]);
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await commissionsApi.setPaid(invoice._id, { paid: true, note });
      if (res.status) {
        notifySuccess(res.message);
        onOpenChange(false);
      }
    } catch {
      // The toast says why.
    } finally {
      setSaving(false);
      onDone();
    }
  };
  return (
    <Dialog open={Boolean(invoice)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Mark paid</DialogTitle>
          <DialogDescription>{invoice && `${invoice.number} · ${invoice.name}`}</DialogDescription>
        </DialogHeader>
        {invoice && (
          <form className="space-y-3" onSubmit={submit}>
            <p className="text-sm">
              Paid <Money value={invoice.payable} strong /> for {periodLabel(invoice.from, invoice.to)}.
            </p>
            <Field label="Note" hint="Optional: how it was paid, e.g. the UPI or bank reference.">
              <Input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
            </Field>
            <div className="flex justify-end">
              <Button type="submit" loading={saving}>
                Mark paid
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function CommissionsPage() {
  const role = useRole();
  const [tab, setTab] = useState("statement");
  return (
    <div className="space-y-6">
      <PageHeader
        title="Commissions"
        description={role.role === "manager" ? "Your players and your agents': what they deposited and lost, your share and your agents' shares, and your invoices." : "Who brought which players, what they deposited and lost, each manager's and agent's share of the house profit, and their invoices."}
        actions={
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              <TabsTrigger value="statement">Statement</TabsTrigger>
              <TabsTrigger value="invoices">Invoices</TabsTrigger>
            </TabsList>
          </Tabs>
        }
      />
      {tab === "statement" ? <Statement role={role} /> : <Invoices role={role} />}
    </div>
  );
}
