import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";

import { applyWallet } from "@/features/account/profile-query";
import { notifySuccess } from "@/lib/notify";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";

const PRESETS = [10, 100, 1000, 10000, 100000];

/**
 * Amount picker for a single table bet. `onPlace(amount)` returns the API
 * promise; `onPlaced(res)` receives the successful response.
 */
export function StakeDialog({ open, onOpenChange, title, subtitle, onPlace, onPlaced }) {
  const [amount, setAmount] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) setAmount(0);
  }, [open]);

  const place = async () => {
    setSubmitting(true);
    try {
      const res = await onPlace(Number(amount));
      if (res?.status) {
        notifySuccess("Bet Applied Successfully!");
        applyWallet(res);
        onPlaced?.(res);
        onOpenChange(false);
      }
    } catch {
      // Surfaced by the API client.
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md border-primary/30 bg-gradient-to-b from-[#2b1d0e] to-card">
        <DialogHeader>
          <DialogTitle className="text-gold-gradient font-display text-2xl">{title}</DialogTitle>
          <DialogDescription>{subtitle ?? "Choose your stake"}</DialogDescription>
        </DialogHeader>

        <div className="flex h-14 items-center overflow-hidden rounded-xl border border-primary/30 bg-black/60">
          <button
            type="button"
            onClick={() => setAmount((value) => Math.max(0, Number(value) - 1))}
            className="flex h-full w-14 items-center justify-center bg-orange-600/80 text-white hover:bg-orange-600"
            aria-label="Decrease amount"
          >
            <Minus className="size-5" />
          </button>
          <input
            value={amount}
            inputMode="numeric"
            onChange={(event) => setAmount(event.target.value.replace(/\D/g, ""))}
            className="h-full flex-1 bg-transparent text-center font-display text-2xl font-bold tabular-nums text-white outline-none"
            aria-label="Amount"
          />
          <button
            type="button"
            onClick={() => setAmount((value) => Number(value) + 1)}
            className="flex h-full w-14 items-center justify-center bg-orange-600/80 text-white hover:bg-orange-600"
            aria-label="Increase amount"
          >
            <Plus className="size-5" />
          </button>
        </div>

        <div className="grid grid-cols-5 gap-2">
          {PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setAmount(preset)}
              className="rounded-lg border border-primary/40 bg-[#372513] py-2 text-xs font-bold text-primary transition-colors hover:bg-primary/15"
            >
              ₹ {preset}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="success" loading={submitting} onClick={place}>
            Place Bet
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
