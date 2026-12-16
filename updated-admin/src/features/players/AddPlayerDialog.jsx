import { useState } from "react";
import { Plus } from "lucide-react";

import { playersApi } from "@/api/admin";
import { notifySuccess } from "@/lib/notify";
import { Field } from "@/shared/page";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";

const EMPTY = { name: "", mobile: "", email: "", password: "", agent: "none" };

/**
 * Adds a player (owners, admins and managers; agents add their own with `save` = agentApi.addPlayer).
 * `agents` lets the player be put under an agent.
 */
export function AddPlayerDialog({ open, onOpenChange, onDone, agents = [], save = playersApi.add }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await save({ ...form, email: form.email.trim() || null, agent: form.agent === "none" ? null : form.agent });
      if (res.status) {
        notifySuccess("Player added. They sign in with this mobile number and password.");
        setForm(EMPTY);
        onDone?.(res.data);
        onOpenChange(false);
      }
    } catch {
      // The toast says why.
    } finally {
      setSaving(false);
    }
  };
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add a player</DialogTitle>
          <DialogDescription>The player can sign in on the site straight away with this mobile number and password.</DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={submit}>
          <Field label="Name">
            <Input value={form.name} maxLength={80} onChange={set("name")} />
          </Field>
          <Field label="Mobile number" hint="10 digits, without +91. This is their login.">
            <Input inputMode="numeric" pattern="[3-9][0-9]{9}" maxLength={10} value={form.mobile} onChange={set("mobile")} required />
          </Field>
          <Field label="Email (optional)">
            <Input type="email" value={form.email} onChange={set("email")} />
          </Field>
          <Field label="Password" hint="8 characters or more. Share it with the player privately.">
            <Input type="password" autoComplete="new-password" minLength={8} value={form.password} onChange={set("password")} required />
          </Field>
          {agents.length > 0 && (
            <Field label="Agent (optional)" hint="The agent sees this player under their own players.">
              <Select value={form.agent} onValueChange={(agent) => setForm({ ...form, agent })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No agent</SelectItem>
                  {agents.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
          <div className="flex justify-end">
            <Button type="submit" loading={saving}>
              <Plus /> Add player
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
