import { useEffect, useRef } from "react";

import lossRibbon from "@assets/common/ribbon-loss.png";
import winRibbon from "@assets/common/ribbon-win.png";
import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/ui/dialog";

// Round outcome for a player who had bets in the round. Closes itself when
// the round settles.
export function ResultDialog({ open, outcome, roomType, period, children }) {
  // Keep the last content while the close animation runs.
  const shown = useRef({ outcome, period, children });
  if (open) shown.current = { outcome, period, children };
  ({ outcome, period, children } = shown.current);
  const won = outcome === "win";
  useEffect(() => {
    if (!open) return;
    if (outcome === "win") {
      sfx.win();
      voice.result({ win: 1, multiplier: 2 });
    } else sfx.lose();
  }, [open, outcome]);
  return (
    <Dialog open={open}>
      <DialogContent
        hideClose
        onEscapeKeyDown={(event) => event.preventDefault()}
        onPointerDownOutside={(event) => event.preventDefault()}
        className={cn(
          "max-w-sm overflow-hidden border-2 p-0 text-center",
          won ? "border-primary/60 bg-gradient-to-b from-[#3d3905] to-card" : "border-sky-400/40 bg-gradient-to-b from-[#0c1637] to-card"
        )}
      >
        <img src={won ? winRibbon : lossRibbon} alt="" className="mx-auto -mb-4 mt-4 w-56" />
        <div className="space-y-5 px-6 pb-6">
          <DialogTitle className={cn("font-display text-3xl font-bold", won ? "text-gold-gradient" : "text-sky-300")}>
            {won ? "Congratulations" : "Sorry"}
          </DialogTitle>
          <DialogDescription className="sr-only">Round result</DialogDescription>
          <div className="flex items-center justify-center gap-3 rounded-xl border bg-background/50 px-4 py-3">
            <span className="text-xs text-muted-foreground">Lottery result</span>
            {children}
          </div>
          <p className="rounded-full border bg-background/60 px-4 py-2 font-mono text-xs text-muted-foreground">
            Period {roomType} {period}
          </p>
          <p className="text-xs text-muted-foreground">3 seconds auto close</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
