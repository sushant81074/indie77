import { useEffect, useRef } from "react";

import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/ui/dialog";

// "You Win" / "You Lost" / "Winner Is" announcement after a table round.
export function TableResultDialog({ open, onOpenChange, title, winner }) {
  // Keep the last content while the close animation runs.
  const shown = useRef({ title, winner });
  if (open) shown.current = { title, winner };
  useEffect(() => {
    if (!open || !winner) return;
    sfx.swell();
    voice.call(typeof winner === "string" ? `${winner}!` : "");
  }, [open, winner]);
  ({ title, winner } = shown.current);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm overflow-hidden border-primary/30 p-0 text-center">
        <div className="bg-[#372513] px-6 py-4 shadow-[inset_0_0_20px_3px_#5c442b]">
          <DialogTitle className="text-gold-gradient font-display text-2xl">{title}</DialogTitle>
        </div>
        <DialogDescription className="sr-only">Round result</DialogDescription>
        <div className="bg-gradient-to-b from-black to-[#575553] px-6 py-8">
          <p className="text-gold-gradient font-display text-3xl font-bold">{winner}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
