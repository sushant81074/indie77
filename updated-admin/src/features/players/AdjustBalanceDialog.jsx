import { useState } from "react";

import { playersApi } from "@/api/admin";
import { useConfirm } from "@/app/confirm";
import { notifySuccess } from "@/lib/notify";
import { formatINR } from "@/lib/utils";
import { Field } from "@/shared/page";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Input } from "@/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/ui/tabs";

// Manual credit/debit of the player's main wallet (logged as admin credit/debit).
export function AdjustBalanceDialog({ player, open, onOpenChange, onDone }) {
  const confirm = useConfirm();
  const [type, setType] = useState("cr");
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const value = Number(amount);
  const invalid = !(value > 0) || (type === "dr" && value > Number(player?.wallet_balance ?? 0));

  const submit = async () => {
    const ok = await confirm({
      title: type === "cr" ? "Credit wallet?" : "Debit wallet?",
      description: `${type === "cr" ? "Add" : "Take"} ${formatINR(value)} ${type === "cr" ? "to" : "from"} ${player.name ?? "this player"}'s main wallet.`,
      confirmLabel: type === "cr" ? "Credit" : "Debit",
      tone: type === "dr" ? "danger" : "default",
    });
    if (!ok) return;
    setSaving(true);
    try {
      const res = await playersApi.adjustBalance({
        userId: player._id,
        amount: value,
        amountType: type,
      });
      if (res.status) {
        notifySuccess(res.message);
        setAmount("");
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
          <DialogTitle>Adjust balance</DialogTitle>
          <DialogDescription>Main wallet: {formatINR(player?.wallet_balance)}</DialogDescription>
        </DialogHeader>
        <Tabs value={type} onValueChange={setType}>
          <TabsList className="w-full">
            <TabsTrigger value="cr" className="flex-1">
              Credit
            </TabsTrigger>
            <TabsTrigger value="dr" className="flex-1">
              Debit
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <Field label="Amount (₹)" error={type === "dr" && value > Number(player?.wallet_balance ?? 0) ? "More than the wallet holds." : undefined}>
          <Input type="number" min="1" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} autoFocus />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={invalid} loading={saving} variant={type === "dr" ? "destructive" : "default"}>
            {type === "cr" ? "Credit" : "Debit"} {value > 0 ? formatINR(value) : ""}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
