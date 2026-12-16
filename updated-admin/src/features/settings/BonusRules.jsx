import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";

import { settingsApi } from "@/api/admin";
import { useConfirm } from "@/app/confirm";
import { notifySuccess } from "@/lib/notify";
import { formatINR } from "@/lib/utils";
import { ActiveBadge } from "@/shared/cells";
import { DataTable } from "@/shared/data-table";
import { Field, Panel } from "@/shared/page";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Switch } from "@/ui/switch";

const EMPTY = {
  min_amount: "",
  max_amount: "",
  bonus_type: "percentage",
  bonus_value: "",
  description: "",
  is_active: true,
};

function RuleDialog({ rule, onClose }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(rule === "new" ? EMPTY : { ...EMPTY, ...rule, id: rule._id });
  const [saving, setSaving] = useState(false);
  const min = Number(form.min_amount);
  const max = Number(form.max_amount);
  const value = Number(form.bonus_value);
  const error = !(min > 0) || !(max >= min) ? "Set a deposit range (max at least the min)." : !(value > 0) ? "Set the bonus." : "";

  const save = async () => {
    setSaving(true);
    try {
      const res = await settingsApi.saveBonusRule({
        ...(form.id ? { id: form.id } : {}),
        min_amount: min,
        max_amount: max,
        bonus_type: form.bonus_type,
        bonus_value: value,
        description: form.description,
        is_active: form.is_active,
      });
      if (res.status) {
        notifySuccess(res.message);
        queryClient.invalidateQueries({ queryKey: ["settings", "bonus"] });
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
          <DialogTitle>{form.id ? "Edit deposit bonus" : "New deposit bonus"}</DialogTitle>
          <DialogDescription>Paid into the bonus wallet when a deposit in this range is approved.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Deposit from (₹)">
            <Input type="number" min="1" value={form.min_amount} onChange={(e) => setForm({ ...form, min_amount: e.target.value })} />
          </Field>
          <Field label="Deposit up to (₹)">
            <Input type="number" min="1" value={form.max_amount} onChange={(e) => setForm({ ...form, max_amount: e.target.value })} />
          </Field>
          <Field label="Bonus type">
            <Select value={form.bonus_type} onValueChange={(bonus_type) => setForm({ ...form, bonus_type })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="percentage">% of the deposit</SelectItem>
                <SelectItem value="fixed">Fixed ₹</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label={form.bonus_type === "percentage" ? "Bonus (%)" : "Bonus (₹)"}>
            <Input type="number" min="0" step="0.01" value={form.bonus_value} onChange={(e) => setForm({ ...form, bonus_value: e.target.value })} />
          </Field>
        </div>
        <Field label="Description (optional)">
          <Input value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <label className="flex items-center gap-3 text-sm">
          <Switch checked={form.is_active !== false} onCheckedChange={(is_active) => setForm({ ...form, is_active })} /> Active
        </label>
        {error && <p className="text-xs text-destructive">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={Boolean(error)} loading={saving}>
            Save bonus
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function BonusRules() {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [editing, setEditing] = useState(null);
  const { data = [], isFetching } = useQuery({
    queryKey: ["settings", "bonus"],
    queryFn: settingsApi.bonusRules,
    select: (res) => res.data ?? [],
  });

  const remove = async (rule) => {
    const ok = await confirm({
      title: "Delete this bonus?",
      description: `${formatINR(rule.min_amount)} – ${formatINR(rule.max_amount)} deposits stop getting it.`,
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    try {
      const res = await settingsApi.deleteBonusRule(rule._id);
      if (res.status) {
        notifySuccess("Bonus deleted");
        queryClient.invalidateQueries({ queryKey: ["settings", "bonus"] });
      }
    } catch {
      // Shown by the API client.
    }
  };

  return (
    <Panel
      title="Deposit bonuses"
      description="Extra bonus-wallet credit for approved deposits in a range. If ranges overlap, the one starting lowest applies."
      actions={
        <Button size="sm" onClick={() => setEditing("new")}>
          <Plus /> Add bonus
        </Button>
      }
    >
      <DataTable
        loading={isFetching}
        rows={data}
        empty="No deposit bonuses"
        columns={[
          {
            key: "range",
            header: "Deposit range",
            className: "tabular-nums",
            cell: (row) => `${formatINR(row.min_amount)} – ${formatINR(row.max_amount)}`,
          },
          {
            key: "bonus",
            header: "Bonus",
            className: "font-semibold",
            cell: (row) => (row.bonus_type === "percentage" ? `${row.bonus_value}%` : formatINR(row.bonus_value)),
          },
          {
            key: "desc",
            header: "Description",
            className: "text-muted-foreground",
            cell: (row) => row.description || "—",
          },
          {
            key: "status",
            header: "Status",
            cell: (row) => <ActiveBadge active={row.is_active !== false} off="Off" />,
          },
          {
            key: "actions",
            header: "",
            className: "text-right",
            cell: (row) => (
              <div className="flex justify-end gap-1">
                <Button variant="ghost" size="sm" onClick={() => setEditing(row)}>
                  <Pencil /> Edit
                </Button>
                <Button variant="ghost" size="sm" onClick={() => remove(row)} aria-label="Delete bonus">
                  <Trash2 />
                </Button>
              </div>
            ),
          },
        ]}
      />
      {editing && <RuleDialog rule={editing} onClose={() => setEditing(null)} />}
    </Panel>
  );
}
