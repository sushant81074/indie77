import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import { request } from "@/features/sports/use-sports-admin";
import { notifyError, notifySuccess } from "@/lib/notify";
import { formatINR } from "@/lib/utils";
import { Field } from "@/shared/page";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Switch } from "@/ui/switch";

const ALL = "ALL";
const SPORTS = [
  [ALL, "Every sport"],
  ["CRICKET", "Cricket"],
  ["FOOTBALL", "Football"],
  ["HOCKEY", "Hockey"],
  ["BASKETBALL", "Basketball"],
];
const BLANK = { name: "", sport: null, entryFee: 50, maxEntries: 10, maxEntriesPerUser: 1, minEntries: 2, feePercent: 15, prizeTable: [{ from: 1, to: 1, percent: 100 }], isGuaranteed: false, isEnabled: true, sortOrder: 10 };
const NUMBERS = [
  ["entryFee", "Entry fee (₹)"],
  ["maxEntries", "Spots"],
  ["maxEntriesPerUser", "Teams per player"],
  ["minEntries", "Fewest teams to go ahead"],
  ["feePercent", "Your share (%)"],
  ["sortOrder", "Order in the list"],
];

/** Add or change a contest template. `template` is null (closed), `{}` (new) or the template to edit. */
export function TemplateDialog({ template, onClose, onSaved }) {
  const [form, setForm] = useState(BLANK);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (template) setForm({ ...BLANK, ...template });
  }, [template]);
  if (!template) return null;

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const setBand = (index, key, value) => set("prizeTable", form.prizeTable.map((band, i) => (i === index ? { ...band, [key]: value } : band)));
  const lastPlace = form.prizeTable.reduce((max, band) => Math.max(max, Number(band.to) || 0), 0);
  const total = form.prizeTable.reduce((sum, band) => sum + (Number(band.percent) || 0) * Math.max(0, (Number(band.to) || 0) - (Number(band.from) || 0) + 1), 0);
  const fullPool = (Number(form.entryFee) || 0) * (Number(form.maxEntries) || 0) * (1 - (Number(form.feePercent) || 0) / 100);

  const save = async () => {
    setBusy(true);
    const reply = await request("fantasy:template:save", {
      ...(template.id ? { id: template.id } : {}),
      name: form.name,
      sport: form.sport || null,
      ...Object.fromEntries(NUMBERS.map(([key]) => [key, Number(form[key])])),
      prizeTable: form.prizeTable.map((band) => ({ from: Number(band.from), to: Number(band.to), percent: Number(band.percent) })),
      isGuaranteed: form.isGuaranteed,
      isEnabled: form.isEnabled,
    });
    setBusy(false);
    if (!reply.ok) return notifyError(reply.message ?? "Check the values and try again.");
    notifySuccess(template.id ? "Template saved. Contests already open keep their terms." : "Template added. Matches that have not started get this contest now.");
    onSaved();
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{template.id ? "Edit template" : "Add a contest template"}</DialogTitle>
          <DialogDescription>
            A full contest takes in {formatINR((Number(form.entryFee) || 0) * (Number(form.maxEntries) || 0))} and pays {formatINR(fullPool)} in prizes.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name">
            <Input value={form.name} onChange={(event) => set("name", event.target.value)} placeholder="e.g. Head to Head" />
          </Field>
          <Field label="Sport">
            <Select value={form.sport ?? ALL} onValueChange={(value) => set("sport", value === ALL ? null : value)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SPORTS.map(([code, label]) => (
                  <SelectItem key={code} value={code}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          {NUMBERS.map(([key, label]) => (
            <Field key={key} label={label}>
              <Input type="number" min="0" value={form[key]} onChange={(event) => set(key, event.target.value)} />
            </Field>
          ))}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium">Prizes: the share of the prize pool for each place</p>
            <span className={`text-xs tabular-nums ${Math.abs(total - 100) > 0.01 ? "text-destructive" : "text-muted-foreground"}`}>Adds up to {Math.round(total * 100) / 100}%</span>
          </div>
          {form.prizeTable.map((band, index) => (
            <div key={index} className="flex items-end gap-2">
              <Field label="From place" className="flex-1">
                <Input type="number" min="1" value={band.from} onChange={(event) => setBand(index, "from", event.target.value)} />
              </Field>
              <Field label="To place" className="flex-1">
                <Input type="number" min="1" value={band.to} onChange={(event) => setBand(index, "to", event.target.value)} />
              </Field>
              <Field label="Each wins (%)" className="flex-1">
                <Input type="number" min="0" step="0.1" value={band.percent} onChange={(event) => setBand(index, "percent", event.target.value)} />
              </Field>
              <Button type="button" variant="ghost" size="icon" disabled={form.prizeTable.length === 1} onClick={() => set("prizeTable", form.prizeTable.filter((_, i) => i !== index))} aria-label={`Remove prize ${index + 1}`}>
                <Trash2 />
              </Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => set("prizeTable", [...form.prizeTable, { from: lastPlace + 1, to: lastPlace + 1, percent: 0 }])}>
            <Plus className="size-4" /> Add a prize
          </Button>
        </div>

        <div className="space-y-3">
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>
              <span className="block font-medium">Guaranteed</span>
              <span className="block text-xs text-muted-foreground">Runs and pays the full prize pool even if it does not fill. You cover the difference.</span>
            </span>
            <Switch checked={form.isGuaranteed} onCheckedChange={(checked) => set("isGuaranteed", checked)} />
          </label>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>
              <span className="block font-medium">On</span>
              <span className="block text-xs text-muted-foreground">New matches get a contest from this template.</span>
            </span>
            <Switch checked={form.isEnabled} onCheckedChange={(checked) => set("isEnabled", checked)} />
          </label>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={busy || form.name.trim().length < 2} onClick={save}>
            {busy ? "Saving…" : "Save template"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
