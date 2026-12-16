import { useQuery } from "@tanstack/react-query";

import { commissionsApi } from "@/api/admin";
import { formatDate } from "@/lib/format";
import { DataTable } from "@/shared/data-table";
import { PageHeader, Panel, StatCard } from "@/shared/page";

import { InvoiceStatus, Money, PrintButton, cycleLabel, periodLabel } from "./shared";

// An agent's own commission: its share and what its players brought this period so far, and its
// invoices from closed periods (the panel pays them).
export default function AgentCommissionPage() {
  const { data, isLoading } = useQuery({ queryKey: ["my-commission"], queryFn: () => commissionsApi.mine().then((r) => r.data) });
  const me = data?.me;
  const f = me?.figures;
  return (
    <div className="space-y-6">
      <PageHeader
        title="My commission"
        description={
          me
            ? `Your share is ${me.share_pct ?? 0}% of ${me.manager_name ? `${me.manager_name}'s share` : "the panel's share"} of the house profit from your players. ${cycleLabel(data.period.cycle)} period: ${periodLabel(data.period.from, data.period.to)}.`
            : "Your share of the house profit from your players."
        }
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Players" value={f ? `${f.players}` : "—"} hint={f ? `${f.new_players} new this period` : undefined} />
        <StatCard label="Deposited" value={f ? <Money value={f.deposits} /> : "—"} hint={f ? `${f.depositors} players deposited` : undefined} />
        <StatCard label="House profit" value={f ? <Money value={f.ggr} /> : "—"} />
        <StatCard label="My share so far" value={me ? <Money value={me.amount} /> : "—"} tone="success" />
      </div>
      <Panel title="Invoices" description="A closed period's share; a loss carries into the next one." bodyClassName="p-0 pb-2">
        <DataTable
          loading={isLoading}
          rows={data?.invoices ?? []}
          rowKey={(i) => i._id}
          empty="No closed periods yet"
          columns={[
            { key: "period", header: "Period", cell: (i) => `${cycleLabel(i.cycle)} · ${periodLabel(i.from, i.to)}` },
            { key: "players", header: "Players", className: "tabular-nums", cell: (i) => i.figures?.players ?? 0 },
            { key: "ggr", header: "House profit", className: "text-right", cell: (i) => <Money value={i.figures?.ggr} /> },
            { key: "payable", header: "Payable", className: "text-right", cell: (i) => <Money value={i.payable} strong /> },
            {
              key: "status",
              header: "Status",
              cell: (i) => (
                <div>
                  <InvoiceStatus status={i.status} />
                  {i.paid_at && <p className="mt-0.5 text-xs text-muted-foreground">{formatDate(i.paid_at)}</p>}
                </div>
              ),
            },
            { key: "print", header: "", className: "text-right", cell: (i) => <PrintButton invoice={i} /> },
          ]}
        />
      </Panel>
    </div>
  );
}
