import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Star, Trash2 } from "lucide-react";

import { bankApi } from "@/api/admin";
import { useConfirm } from "@/app/confirm";
import { assetUrl } from "@/config/env";
import { notifySuccess } from "@/lib/notify";
import { Field, PageHeader, Panel } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { EmptyState } from "@/ui/empty-state";
import { Input } from "@/ui/input";
import { Skeleton } from "@/ui/skeleton";
import { Switch } from "@/ui/switch";

const EMPTY = {
  bank: "",
  ifsc_code: "",
  ac_no: "",
  ac_holder_name: "",
  upi_id: "",
  usdt_bep_address: "",
  usdt_trc_address: "",
  is_default: false,
};

function AddAccountDialog({ open, onOpenChange }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const [files, setFiles] = useState({});
  const [saving, setSaving] = useState(false);

  const hasBank = form.ac_no.trim();
  const error =
    !hasBank && !form.upi_id.trim() && !form.usdt_bep_address.trim() && !form.usdt_trc_address.trim()
      ? "Add a bank account, a UPI id or a USDT address."
      : hasBank && (!form.bank.trim() || !form.ifsc_code.trim() || !form.ac_holder_name.trim())
        ? "Bank accounts need the bank name, IFSC and account holder."
        : form.usdt_bep_address.trim() && !files.bep_image
          ? "Add the QR image for the BEP20 address."
          : form.usdt_trc_address.trim() && !files.trc_image
            ? "Add the QR image for the TRC20 address."
            : "";

  const save = async () => {
    const data = new FormData();
    for (const [key, value] of Object.entries(form)) {
      if (key === "is_default") continue;
      if (String(value).trim()) data.append(key, String(value).trim());
    }
    if (form.is_default) data.append("is_default", "true");
    for (const [key, file] of Object.entries(files)) if (file) data.append(key, file);

    setSaving(true);
    try {
      const res = await bankApi.add(data);
      if (res.status) {
        notifySuccess("Payment account added");
        queryClient.invalidateQueries({ queryKey: ["payment-accounts"] });
        setForm(EMPTY);
        setFiles({});
        onOpenChange(false);
      }
    } catch {
      // Shown by the API client.
    } finally {
      setSaving(false);
    }
  };

  const text = (key, label, props = {}) => (
    <Field label={label}>
      <Input value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} />
    </Field>
  );
  const file = (key, label) => (
    <Field label={label}>
      <Input type="file" accept="image/*" onChange={(e) => setFiles({ ...files, [key]: e.target.files?.[0] })} />
    </Field>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto scrollbar-thin">
        <DialogHeader>
          <DialogTitle>Add payment account</DialogTitle>
          <DialogDescription>Shown to players on the deposit page. Fill any of bank, UPI or USDT.</DialogDescription>
        </DialogHeader>
        <p className="text-sm font-semibold">Bank transfer</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {text("ac_holder_name", "Account holder")}
          {text("bank", "Bank")}
          {text("ac_no", "Account number")}
          {text("ifsc_code", "IFSC")}
        </div>
        <p className="text-sm font-semibold">UPI</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {text("upi_id", "UPI id", { placeholder: "name@bank" })}
          {file("qr_image", "UPI QR image")}
        </div>
        <p className="text-sm font-semibold">USDT</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {text("usdt_bep_address", "BEP20 address")}
          {file("bep_image", "BEP20 QR image")}
          {text("usdt_trc_address", "TRC20 address")}
          {file("trc_image", "TRC20 QR image")}
        </div>
        <label className="flex items-center gap-3 text-sm">
          <Switch checked={form.is_default} onCheckedChange={(is_default) => setForm({ ...form, is_default })} /> Make this the default account
        </label>
        {error && <p className="text-xs text-destructive">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={Boolean(error)} loading={saving}>
            Add account
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function AccountCard({ account }) {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);

  const update = async (changes, message) => {
    setBusy(true);
    try {
      const res = await bankApi.update({ bank_id: account._id, ...changes });
      if (res.status) {
        notifySuccess(message);
        queryClient.invalidateQueries({ queryKey: ["payment-accounts"] });
      }
    } catch {
      // Shown by the API client.
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: "Remove this account?",
      description: "Players won't see it any more, and its QR image is deleted.",
      confirmLabel: "Remove",
      tone: "danger",
    });
    if (ok) update({ is_deleted: true }, "Account removed");
  };

  const qr = [account.qr_image, account.usdt_bep_address?.image_path, account.usdt_trc_address?.image_path].filter(Boolean);
  return (
    <div className="surface-panel flex flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{account.ac_holder_name || account.upi_id || "USDT wallet"}</p>
          <p className="text-xs text-muted-foreground">{account.bank || (account.upi_id ? "UPI" : "USDT")}</p>
        </div>
        <div className="flex gap-1.5">
          {account.is_default && <Badge>Default</Badge>}
          <Badge variant={account.is_active ? "success" : "outline"}>{account.is_active ? "Active" : "Hidden"}</Badge>
        </div>
      </div>
      <dl className="grid gap-2 text-sm">
        {[
          ["Account", account.ac_no],
          ["IFSC", account.ifsc_code],
          ["UPI", account.upi_id],
          ["USDT BEP20", account.usdt_bep_address?.walletAddress],
          ["USDT TRC20", account.usdt_trc_address?.walletAddress],
        ]
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="truncate font-mono text-xs">{value}</dd>
            </div>
          ))}
      </dl>
      {qr.length > 0 && (
        <div className="flex gap-2">
          {qr.map((src) => (
            <a key={src} href={assetUrl(src)} target="_blank" rel="noreferrer">
              <img src={assetUrl(src)} alt="QR code" className="size-16 rounded-md border bg-white object-contain p-1" />
            </a>
          ))}
        </div>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-2 border-t pt-4">
        <label className="mr-auto flex items-center gap-2 text-sm">
          <Switch
            checked={account.is_active}
            disabled={busy}
            onCheckedChange={(is_active) => update({ is_active }, is_active ? "Account shown to players" : "Account hidden")}
          />
          {account.is_active ? "Shown to players" : "Hidden from players"}
        </label>
        {!account.is_default && (
          <Button size="sm" variant="outline" disabled={busy || !account.is_active} onClick={() => update({ is_default: true }, "Default account changed")}>
            <Star /> Make default
          </Button>
        )}
        <Button size="sm" variant="ghost" disabled={busy} onClick={remove} aria-label="Remove account">
          <Trash2 />
        </Button>
      </div>
    </div>
  );
}

export default function PaymentAccountsPage() {
  const [adding, setAdding] = useState(false);
  const { data = [], isPending } = useQuery({
    queryKey: ["payment-accounts"],
    queryFn: bankApi.list,
    select: (res) => res.data ?? [],
  });

  return (
    <div>
      <PageHeader
        title="Payment accounts"
        description="Where players send deposits. The default account is shown first on the deposit page."
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus /> Add account
          </Button>
        }
      />
      {isPending ? (
        <Skeleton className="h-48 rounded-xl" />
      ) : data.length === 0 ? (
        <Panel>
          <EmptyState title="No payment accounts" description="Players can't deposit until you add one." />
        </Panel>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.map((account) => (
            <AccountCard key={account._id} account={account} />
          ))}
        </div>
      )}
      <AddAccountDialog open={adding} onOpenChange={setAdding} />
    </div>
  );
}
