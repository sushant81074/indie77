import { useState } from "react";
import { Info, Volume2, VolumeX } from "lucide-react";

import "@/features/games/art/game-art.css";
import { useSoundStore } from "@/stores/sound-store";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";

const plate = "ga-plate flex size-8 shrink-0 items-center justify-center rounded-full text-amber-100 sm:size-9";

/**
 * The two round buttons at the top right of a crash game, as on the slot games: (i) opens the
 * game's rules in a dialog, the speaker turns the game sound on and off.
 *  - `title`: the dialog's heading (the game's name).
 *  - `children`: the rules.
 */
export function InfoSoundButtons({ title, children }) {
  const [open, setOpen] = useState(false);
  const soundOn = useSoundStore((s) => s.soundOn);
  const toggleSound = useSoundStore((s) => s.toggleSound);
  return (
    <div className="flex shrink-0 items-center gap-2">
      {children && (
        <button type="button" onClick={() => setOpen(true)} className={plate} aria-label="How to play">
          <Info className="size-4" />
        </button>
      )}
      <button type="button" onClick={() => toggleSound()} className={plate} aria-label={soundOn ? "Sound off" : "Sound on"} aria-pressed={soundOn}>
        {soundOn ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] max-w-md overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{title}: how to play</DialogTitle>
            <DialogDescription className="sr-only">The rules of {title}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 text-sm text-muted-foreground">{children}</div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** The balance, on the same plate as the buttons. */
export function BalancePlate({ children }) {
  return <div className="ga-plate shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold text-amber-100/90 sm:text-xs">{children}</div>;
}
