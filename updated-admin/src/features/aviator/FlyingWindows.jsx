import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react";

import { aviatorApi } from "@/api/admin";
import { notifySuccess } from "@/lib/notify";
import { ActiveBadge } from "@/shared/cells";
import { DataTable } from "@/shared/data-table";
import { Field, Panel } from "@/shared/page";
import { Button } from "@/ui/button";
import { Checkbox } from "@/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Input } from "@/ui/input";
import { Switch } from "@/ui/switch";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const EMPTY = {
  startTime: "18:00",
  endTime: "20:00",
  minMultiplier: "1.5",
  maxMultiplier: "3",
  activeDays: [...DAYS],
  isActive: true,
  notes: "",
};

const toForm = (rule) => ({
  id: rule._id,
  startTime: rule.timeRange?.startTime ?? "",
  endTime: rule.timeRange?.endTime ?? "",
  minMultiplier: String(rule.flyRange?.minMultiplier ?? ""),
  maxMultiplier: String(rule.flyRange?.maxMultiplier ?? ""),
  activeDays: rule.activeDays ?? [],
  isActive: rule.isActive !== false,
  notes: rule.notes ?? "",
});

function WindowDialog({ rule, onClose }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(rule === "new" ? EMPTY : toForm(rule));
  const [saving, setSaving] = useState(false);
  const min = Number(form.minMultiplier);
  const max = Number(form.maxMultiplier);
  const error =
    !form.startTime || !form.endTime
      ? "Set a start and end time."
      : form.endTime <= form.startTime
        ? "The window must end after it starts (same day)."
        : !(min >= 1) || !(max > min)
          ? "Max multiplier must be above the min (min at least 1)."
          : form.activeDays.length === 0
            ? "Pick at least one day."
            : "";

  const save = async () => {
    setSaving(true);
    try {
      const body = {
        ...form,
        minMultiplier: min,
        maxMultiplier: max,
        notes: form.notes || undefined,
      };
      const res = form.id ? await aviatorApi.updateWindow(body) : await aviatorApi.addWindow({ ...body, id: undefined });
      if (res.success) {
        notifySuccess("Flying window saved");
        queryClient.invalidateQueries({ queryKey: ["aviator", "windows"] });
        onClose();
      }
    } catch {
      // Shown by the API client.
    } finally {
      setSaving(false);
    }
  };

  const toggleDay = (day) =>
    setForm({
      ...form,
      activeDays: form.activeDays.includes(day) ? form.activeDays.filter((d) => d !== day) : [...form.activeDays, day],
    });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{form.id ? "Edit flying window" : "New flying window"}</DialogTitle>
          <DialogDescription>
            During the window every flight crashes at a random point between the two multipliers, and cash-outs don’t bring it forward.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Field label="From">
            <Input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
          </Field>
          <Field label="To">
            <Input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
          </Field>
          <Field label="Crash at least at (×)">
            <Input type="number" step="0.01" min="1" value={form.minMultiplier} onChange={(e) => setForm({ ...form, minMultiplier: e.target.value })} />
          </Field>
          <Field label="Crash at most at (×)">
            <Input type="number" step="0.01" min="1" value={form.maxMultiplier} onChange={(e) => setForm({ ...form, maxMultiplier: e.target.value })} />
          </Field>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">Days</p>
          <div className="flex flex-wrap gap-3">
            {DAYS.map((day) => (
              <label key={day} className="flex items-center gap-2 text-sm">
                <Checkbox checked={form.activeDays.includes(day)} onCheckedChange={() => toggleDay(day)} />
                {day.slice(0, 3)}
              </label>
            ))}
          </div>
        </div>
        <Field label="Note (optional)">
          <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </Field>
        <label className="flex items-center gap-3 text-sm">
          <Switch checked={form.isActive} onCheckedChange={(isActive) => setForm({ ...form, isActive })} /> Active
        </label>
        {error && <p className="text-xs text-destructive">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={Boolean(error)} loading={saving}>
            Save window
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function FlyingWindows() {
  const [editing, setEditing] = useState(null);
  const { data = [], isFetching } = useQuery({
    queryKey: ["aviator", "windows"],
    queryFn: aviatorApi.windows,
    select: (res) => res.data ?? [],
  });
  return (
    <Panel
      title="Flying windows"
      description="Time slots (server time) where crash points come from a fixed range."
      actions={
        <Button size="sm" onClick={() => setEditing("new")}>
          <Plus /> Add window
        </Button>
      }
    >
      <DataTable
        loading={isFetching}
        rows={data}
        empty="No flying windows"
        columns={[
          {
            key: "time",
            header: "Time",
            className: "font-mono",
            cell: (row) => `${row.timeRange?.startTime} – ${row.timeRange?.endTime}`,
          },
          {
            key: "range",
            header: "Crash range",
            cell: (row) => `${row.flyRange?.minMultiplier}× – ${row.flyRange?.maxMultiplier}×`,
          },
          {
            key: "days",
            header: "Days",
            className: "text-muted-foreground",
            cell: (row) => (row.activeDays?.length === 7 ? "Every day" : row.activeDays?.map((d) => d.slice(0, 3)).join(", ")),
          },
          {
            key: "notes",
            header: "Note",
            className: "text-muted-foreground",
            cell: (row) => row.notes || "—",
          },
          {
            key: "status",
            header: "Status",
            cell: (row) => <ActiveBadge active={row.isActive} off="Off" />,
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
      {editing && <WindowDialog rule={editing} onClose={() => setEditing(null)} />}
    </Panel>
  );
}
