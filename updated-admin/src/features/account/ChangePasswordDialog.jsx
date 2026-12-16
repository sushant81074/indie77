import { useState } from "react";

import { accountApi } from "@/api/admin";
import { notifySuccess } from "@/lib/notify";
import { Field } from "@/shared/page";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Input } from "@/ui/input";

const EMPTY = { oldPassword: "", newPassword: "", confirmPassword: "" };

export function ChangePasswordDialog({ open, onOpenChange }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const close = (value) => {
    if (!value) {
      setForm(EMPTY);
      setError("");
    }
    onOpenChange(value);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (form.newPassword.length < 6) return setError("Use at least 6 characters.");
    if (form.newPassword !== form.confirmPassword) return setError("The new passwords don't match.");
    setError("");
    setSaving(true);
    try {
      const res = await accountApi.changePassword(form);
      if (res.status) {
        notifySuccess(res.message ?? "Password changed");
        close(false);
      }
    } catch {
      // Shown by the API client.
    } finally {
      setSaving(false);
    }
  };

  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>You stay signed in on this device.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Current password">
            <Input type="password" autoComplete="current-password" value={form.oldPassword} onChange={set("oldPassword")} />
          </Field>
          <Field label="New password">
            <Input type="password" autoComplete="new-password" value={form.newPassword} onChange={set("newPassword")} />
          </Field>
          <Field label="Repeat new password" error={error}>
            <Input type="password" autoComplete="new-password" value={form.confirmPassword} onChange={set("confirmPassword")} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => close(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save password
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
