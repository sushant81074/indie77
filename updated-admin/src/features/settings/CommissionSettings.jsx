import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";

import { settingsApi } from "@/api/admin";
import { notifySuccess } from "@/lib/notify";
import { Panel } from "@/shared/page";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";

const PROCESSES = [
  { value: "deposit", label: "On deposits" },
  { value: "winning", label: "On winnings" },
];

function ProcessCard({ process, saved }) {
  const queryClient = useQueryClient();
  const [rows, setRows] = useState(() =>
    (saved ?? []).map((row) => ({
      commissionLevel: row.commissionLevel,
      commissionType: row.commissionType,
      commissionAmount: String(row.commissionAmount),
    })),
  );
  const [saving, setSaving] = useState(false);
  const update = (index, changes) => setRows(rows.map((row, i) => (i === index ? { ...row, ...changes } : row)));
  const valid = rows.every((row) => Number(row.commissionAmount) >= 0 && row.commissionAmount !== "");

  const save = async () => {
    setSaving(true);
    try {
      const res = await settingsApi.updateCommissionSetting({
        commissionProcess: process.value,
        commissionSetting: rows.map((row) => ({
          ...row,
          commissionAmount: Number(row.commissionAmount),
        })),
      });
      if (res.status) {
        notifySuccess(res.message);
        queryClient.invalidateQueries({ queryKey: ["settings", "commission"] });
      }
    } catch {
      // Shown by the API client.
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-xl border p-4">
      <p className="mb-3 font-medium">{process.label}</p>
      <div className="space-y-2">
        {rows.length === 0 && <p className="text-sm text-muted-foreground">No levels set.</p>}
        {rows.map((row, index) => (
          <div key={row.commissionLevel} className="flex items-center gap-2">
            <span className="w-16 text-sm text-muted-foreground">Level {row.commissionLevel}</span>
            <Input
              type="number"
              min="0"
              step="0.01"
              className="h-9 w-28"
              value={row.commissionAmount}
              onChange={(e) => update(index, { commissionAmount: e.target.value })}
            />
            <Select value={row.commissionType} onValueChange={(commissionType) => update(index, { commissionType })}>
              <SelectTrigger className="h-9 w-24">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="percentage">%</SelectItem>
                <SelectItem value="rs">₹</SelectItem>
              </SelectContent>
            </Select>
          </div>
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            setRows([
              ...rows,
              {
                commissionLevel: (rows.at(-1)?.commissionLevel ?? 0) + 1,
                commissionType: "percentage",
                commissionAmount: "0",
              },
            ])
          }
        >
          <Plus /> Level
        </Button>
        <Button size="sm" onClick={save} disabled={!valid || rows.length === 0} loading={saving}>
          Save
        </Button>
      </div>
    </div>
  );
}

// Stored for the operator's records and any external payout process; the
// games themselves pay referral commission from the levels above.
export function CommissionSettings() {
  const { data, isFetched } = useQuery({
    queryKey: ["settings", "commission"],
    queryFn: settingsApi.commissionSettings,
    select: (res) => res.data ?? [],
  });
  if (!isFetched) return null;
  const byProcess = Object.fromEntries((data ?? []).map((doc) => [doc.commissionProcess, doc]));
  return (
    <Panel
      title="Deposit & winning commission plan"
      description="Saved per referral level for reference. The platform doesn't pay these automatically: automatic payouts use the commission levels above."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        {PROCESSES.map((process) => (
          <ProcessCard key={`${process.value}-${byProcess[process.value]?.updatedAt}`} process={process} saved={byProcess[process.value]?.commissionSetting} />
        ))}
      </div>
    </Panel>
  );
}
