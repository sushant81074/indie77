import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Plus } from "lucide-react";

import { teamApi } from "@/api/admin";
import { useConfirm } from "@/app/confirm";
import { formatDate } from "@/lib/format";
import { notifySuccess } from "@/lib/notify";
import { DataTable } from "@/shared/data-table";
import { Field, PageHeader, Panel } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Switch } from "@/ui/switch";

import { ROLES, roleLabel, useAdminMe, useRole } from "./role";

/** The roles the signed-in admin may hand out (the server says which). */
const useAssignable = () => {
  const { team_roles: allowed = [] } = useRole();
  return ROLES.filter((r) => allowed.includes(r.value));
};

function RoleSelect({ value, onChange, disabled }) {
  const roles = useAssignable();
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger className="h-8 w-36">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {roles.map((r) => (
          <SelectItem key={r.value} value={r.value}>
            {r.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const SHARE_HINT = {
  manager: "Of the panel's share of house profit from this manager's players (its agents' included).",
  agent: "Of its manager's share from this agent's players (of the panel's share when it has no manager). The manager keeps the rest.",
};

/** A share percentage that saves when it changes and loses focus. */
function ShareInput({ admin, onSave, disabled }) {
  const [value, setValue] = useState(admin.share_pct ?? "");
  useEffect(() => setValue(admin.share_pct ?? ""), [admin.share_pct]);
  const save = () => {
    const next = value === "" ? null : Number(value);
    if (next === (admin.share_pct ?? null)) return;
    onSave(next);
  };
  return (
    <div className="flex items-center gap-1">
      <Input
        type="number"
        min={0}
        max={100}
        step="0.01"
        className="h-8 w-20"
        aria-label={`${admin.name}'s share %`}
        value={value}
        disabled={disabled}
        placeholder="0"
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
      <span className="text-xs text-muted-foreground">%</span>
    </div>
  );
}

function AddDialog({ open, onOpenChange, onDone }) {
  const roles = useAssignable();
  const firstRole = roles.some((r) => r.value === "support") ? "support" : roles[0]?.value ?? "agent";
  const blank = { name: "", email: "", password: "", role: firstRole, share_pct: "", manager: "" };
  const [form, setForm] = useState(blank);
  const me = useRole();
  const { data: team } = useQuery({ queryKey: ["admin-team"], queryFn: () => teamApi.list().then((r) => r.data), enabled: open });
  const managers = team?.managers ?? [];
  const canShare = (form.role === "manager" && me.set_manager_share) || (form.role === "agent" && me.set_agent_share);
  const [saving, setSaving] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { share_pct, manager, ...rest } = form;
      const body = { ...rest, ...(canShare && share_pct !== "" ? { share_pct: Number(share_pct) } : {}), ...(form.role === "agent" && manager ? { manager } : {}) };
      const res = await teamApi.add(body);
      if (res.status) {
        notifySuccess(res.message ?? "Admin added.");
        setForm(blank);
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
          <DialogTitle>Add an admin</DialogTitle>
          <DialogDescription>They sign in to this panel with this email and password, and see only what their role allows.</DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={submit}>
          <Field label="Name">
            <Input value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </Field>
          <Field label="Email">
            <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </Field>
          <Field label="Password" hint="8 characters or more. Share it with them privately.">
            <Input type="password" autoComplete="new-password" minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          </Field>
          <Field label="Role" hint={ROLES.find((r) => r.value === form.role)?.hint}>
            <RoleSelect value={form.role} onChange={(role) => setForm({ ...form, role })} />
          </Field>
          {form.role === "agent" && managers.length > 0 && (
            <Field label="Manager" hint="The agent's players count towards this manager.">
              <Select value={form.manager || "none"} onValueChange={(v) => setForm({ ...form, manager: v === "none" ? "" : v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No manager</SelectItem>
                  {managers.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
          {canShare && (
            <Field label="Share %" hint={SHARE_HINT[form.role]}>
              <Input type="number" min={0} max={100} step="0.01" value={form.share_pct} onChange={(e) => setForm({ ...form, share_pct: e.target.value })} placeholder="0" />
            </Field>
          )}
          <div className="flex justify-end">
            <Button type="submit" loading={saving}>
              <Plus /> Add
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PasswordDialog({ admin, onOpenChange }) {
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await teamApi.update(admin.id, { password });
      if (res.status) {
        notifySuccess("Password set. They are signed out everywhere.");
        setPassword("");
        onOpenChange(false);
      }
    } catch {
      // The toast says why.
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open={Boolean(admin)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>New password for {admin?.name}</DialogTitle>
          <DialogDescription>Signs them out of every device.</DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={submit}>
          <Field label="Password" hint="8 characters or more.">
            <Input type="password" autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Field>
          <div className="flex justify-end">
            <Button type="submit" loading={saving}>
              Set password
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function TeamPage() {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const { data: me } = useAdminMe();
  const role = useRole();
  const { data, isLoading } = useQuery({ queryKey: ["admin-team"], queryFn: () => teamApi.list().then((r) => r.data) });
  const [adding, setAdding] = useState(false);
  const [resetting, setResetting] = useState(null);
  const reload = () => queryClient.invalidateQueries({ queryKey: ["admin-team"] });

  const update = async (admin, body, done) => {
    try {
      const res = await teamApi.update(admin.id, body);
      if (res.status) notifySuccess(done ?? res.message);
    } catch {
      // The toast says why.
    }
    reload();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team"
        description={me?.role === "manager" ? "Your agents: add them, reset their passwords or stop them signing in." : "The people who run this panel, and what each may do. You see the roles you can manage."}
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus /> {me?.role === "manager" ? "Add an agent" : "Add an admin"}
          </Button>
        }
      />
      <Panel bodyClassName="p-0 pb-2">
        <DataTable
          loading={isLoading}
          rows={data?.admins ?? []}
          rowKey={(a) => a.id}
          columns={[
            {
              key: "name",
              header: "Admin",
              cell: (a) => (
                <div>
                  <p className="font-medium">
                    {a.name}
                    {a.id === me?.id && <span className="ml-1.5 text-xs text-muted-foreground">(you)</span>}
                  </p>
                  <p className="text-xs text-muted-foreground">{a.email}</p>
                </div>
              ),
            },
            {
              key: "role",
              header: "Role",
              cell: (a) =>
                a.id === me?.id || me?.role === "manager" ? (
                  <Badge variant="outline">{roleLabel(a.role)}</Badge>
                ) : (
                  <RoleSelect
                    value={a.role}
                    onChange={async (role) =>
                      (await confirm({ title: `Make ${a.name} ${roleLabel(role).toLowerCase()}?`, description: `${ROLES.find((r) => r.value === role)?.hint} They are signed out and sign in again with the new role.`, confirmLabel: "Change role" })) &&
                      update(a, { role }, "Role changed.")
                    }
                  />
                ),
            },
            {
              key: "active",
              header: "Can sign in",
              cell: (a) => (
                <Switch
                  checked={!a.disabled}
                  disabled={a.id === me?.id}
                  aria-label="Can sign in"
                  onCheckedChange={async (on) =>
                    (on || (await confirm({ title: `Disable ${a.name}?`, description: "They are signed out at once and can't sign in until enabled again.", tone: "danger", confirmLabel: "Disable" }))) &&
                    update(a, { disabled: !on }, on ? "Enabled." : "Disabled.")
                  }
                />
              ),
            },
            {
              key: "agent",
              header: "Agent code",
              cell: (a) =>
                a.role === "agent" ? (
                  <div>
                    <p className="font-mono text-xs">{a.agent_code ?? "—"}</p>
                    <p className="text-xs text-muted-foreground">{a.players ?? 0} players</p>
                  </div>
                ) : (
                  <span className="text-muted-foreground">—</span>
                ),
            },
            {
              key: "share",
              header: "Share",
              cell: (a) =>
                a.role === "manager" || a.role === "agent" ? (
                  <ShareInput admin={a} disabled={a.role === "manager" ? !role.set_manager_share : !role.set_agent_share} onSave={(share_pct) => update(a, { share_pct }, "Share saved.")} />
                ) : (
                  <span className="text-muted-foreground">—</span>
                ),
            },
            {
              key: "manager",
              header: "Manager",
              cell: (a) =>
                a.role !== "agent" ? (
                  <span className="text-muted-foreground">—</span>
                ) : data?.managers?.length ? (
                  <Select value={a.manager ?? "none"} onValueChange={(v) => update(a, { manager: v === "none" ? null : v }, "Manager changed.")}>
                    <SelectTrigger className="h-8 w-36">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No manager</SelectItem>
                      {data.managers.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <span className="text-xs">{a.manager_name ?? "—"}</span>
                ),
            },
            { key: "added", header: "Added", cell: (a) => <span className="text-xs text-muted-foreground">{formatDate(a.created_at)}</span> },
            {
              key: "password",
              header: "",
              className: "text-right",
              cell: (a) =>
                a.id !== me?.id && (
                  <Button size="sm" variant="outline" onClick={() => setResetting(a)}>
                    <KeyRound /> Password
                  </Button>
                ),
            },
          ]}
        />
      </Panel>
      <div className="grid gap-3 text-sm sm:grid-cols-2">
        {ROLES.filter((r) => (me?.team_roles ?? []).includes(r.value)).map((r) => (
          <div key={r.value} className="rounded-lg border p-3">
            <p className="font-medium">{r.label}</p>
            <p className="text-xs text-muted-foreground">{r.hint}</p>
          </div>
        ))}
      </div>
      <AddDialog open={adding} onOpenChange={setAdding} onDone={reload} />
      <PasswordDialog admin={resetting} onOpenChange={(o) => !o && setResetting(null)} />
    </div>
  );
}
