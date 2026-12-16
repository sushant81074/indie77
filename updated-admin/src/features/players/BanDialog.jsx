import { useState } from "react";

import { playersApi } from "@/api/admin";
import { notifySuccess } from "@/lib/notify";
import { Field } from "@/shared/page";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Textarea } from "@/ui/textarea";

// Ban lengths in hours ("permanent" has none; "custom" takes a number of days).
const LENGTHS = [
  { value: "1", label: "1 hour" },
  { value: "24", label: "24 hours" },
  { value: "72", label: "3 days" },
  { value: "168", label: "7 days" },
  { value: "720", label: "30 days" },
  { value: "custom", label: "Custom (days)" },
  { value: "permanent", label: "Permanent" },
];
const REASONS = ["Bonus abuse", "Multiple accounts", "Payment fraud / chargeback", "Cheating or collusion", "Abusive behaviour", "Requested self-exclusion"];
const MAX_DAYS = 3650;

// Bans a player: they are thrown out of every game and session at once and
// see the reason (and end time) on their screen.
export function BanDialog({ player, open, onOpenChange, onDone }) {
  const [reason, setReason] = useState("");
  const [length, setLength] = useState("24");
  const [days, setDays] = useState("");
  const [saving, setSaving] = useState(false);

  const trimmed = reason.trim();
  const customDays = Number(days);
  const customInvalid = length === "custom" && !(customDays > 0 && customDays <= MAX_DAYS);
  const invalid = trimmed.length < 3 || trimmed.length > 300 || customInvalid;
  const hours = length === "permanent" ? null : length === "custom" ? customDays * 24 : Number(length);

  const submit = async () => {
    setSaving(true);
    try {
      const res = await playersApi.ban(player._id, { reason: trimmed, hours });
      if (res.status) {
        notifySuccess(res.message);
        setReason("");
        onOpenChange(false);
        onDone();
      }
    } catch {
      // Shown by the API client.
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ban {player?.name || "this player"}</DialogTitle>
          <DialogDescription>
            They are thrown out of any game they are playing and signed out everywhere at once, and can&apos;t log in, bet or withdraw until the ban ends or you lift it. Bets
            already placed still settle.
          </DialogDescription>
        </DialogHeader>
        <Field label="Reason (the player sees this)" error={trimmed.length > 300 ? "Keep it under 300 characters." : undefined}>
          <Textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={3} maxLength={320} placeholder="Why is this player banned?" autoFocus />
        </Field>
        <div className="flex flex-wrap gap-1.5">
          {REASONS.map((text) => (
            <button
              key={text}
              type="button"
              onClick={() => setReason(text)}
              className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
            >
              {text}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Length">
            <Select value={length} onValueChange={setLength}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LENGTHS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          {length === "custom" && (
            <Field label="Days" error={days && customInvalid ? `1 to ${MAX_DAYS} days.` : undefined}>
              <Input type="number" min="1" max={MAX_DAYS} step="1" value={days} onChange={(event) => setDays(event.target.value)} />
            </Field>
          )}
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={submit} disabled={invalid} loading={saving}>
            Ban player
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
