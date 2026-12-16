import { useState } from "react";

import { Field } from "@/shared/page";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";

/**
 * Settings shared by the platform's own games: open/closed, return to
 * player, bet limits and maximum win; `extra` adds fields such as the
 * crash games' betting time ([key, label, hint]).
 */
export function GameSettings({ config, onSave, extra = [] }) {
  const [form, setForm] = useState(() => ({
    rtp: String(Math.round(config.rtp * 1000) / 10),
    min_bet: String(config.min_bet),
    max_bet: String(config.max_bet),
    max_win: String(config.max_win),
    ...Object.fromEntries(extra.map(([key]) => [key, String(config[key] ?? "")])),
  }));
  const [saving, setSaving] = useState(false);
  const values = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, Number(value)]));
  const error = !(values.rtp >= 50 && values.rtp <= 99)
    ? "RTP must be between 50% and 99%."
    : Object.values(values).some((value) => !(value > 0))
      ? "Every amount must be above zero."
      : values.min_bet > values.max_bet
        ? "The minimum bet is above the maximum."
        : "";

  const save = async () => {
    setSaving(true);
    try {
      await onSave({ ...values, rtp: values.rtp / 100 });
    } finally {
      setSaving(false);
    }
  };

  const field = (key, label, hint, step) => (
    <Field key={key} label={label} hint={hint}>
      <Input type="number" step={step ?? "1"} min="0" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </Field>
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {field("rtp", "Return to player (%)", "What players get back on average; the rest is the house edge.", "0.1")}
        {field("min_bet", "Minimum bet (₹)")}
        {field("max_bet", "Maximum bet (₹)")}
        {field("max_win", "Maximum win per bet (₹)", "Larger wins are refused or cashed out at the cap.")}
        {extra.map(([key, label, hint]) => field(key, label, hint))}
      </div>
      <p className="text-xs text-muted-foreground">Open or close the game with its switch at the top of this page.</p>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <Button onClick={save} loading={saving} disabled={Boolean(error)}>
        Save settings
      </Button>
    </div>
  );
}
