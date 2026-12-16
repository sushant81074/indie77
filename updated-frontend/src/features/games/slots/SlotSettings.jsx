import { BookOpen, Music, Play, Volume2, Zap } from "lucide-react";

import { modalStyle } from "@/features/games/slots/slot-assets";
import { cn } from "@/lib/utils";
import { useSoundStore } from "@/stores/sound-store";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";

function Toggle({ icon: Icon, label, note, on, onChange }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onChange} className="slot-glass flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left">
      <Icon className="size-5 shrink-0 text-amber-200" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-white">{label}</span>
        {note && <span className="block text-[11px] text-white/55">{note}</span>}
      </span>
      <span className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", on ? "bg-gradient-to-b from-amber-300 to-amber-600" : "bg-white/15")}>
        <span className={cn("absolute top-0.5 size-5 rounded-full bg-white shadow transition-all", on ? "left-[22px]" : "left-0.5")} />
      </span>
    </button>
  );
}

/** Slots V2 settings: sound, music, turbo, the paytable and the opening again. */
export function SlotSettings({ open, onOpenChange, theme, turbo, onTurbo, onPaytable, onIntro }) {
  const soundOn = useSoundStore((s) => s.soundOn);
  const musicOn = useSoundStore((s) => s.musicOn);
  const toggleSound = useSoundStore((s) => s.toggleSound);
  const toggleMusic = useSoundStore((s) => s.toggleMusic);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm text-white" style={modalStyle(theme)}>
        <DialogHeader>
          <DialogTitle className="ga-gold-text text-xl" style={{ fontFamily: theme.font }}>
            Settings
          </DialogTitle>
          <DialogDescription className="text-white/60">{theme.title}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Toggle icon={Volume2} label="Sound effects" note="Reels, wins and features" on={soundOn} onChange={toggleSound} />
          <Toggle icon={Music} label="Music" note="The machine's own theme" on={musicOn} onChange={toggleMusic} />
          <Toggle icon={Zap} label="Turbo spin" note="Shorter reel stops and win shows" on={turbo} onChange={onTurbo} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
              onPaytable();
            }}
            className="slot-hud-btn flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-black uppercase"
          >
            <BookOpen className="size-4" /> Paytable
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
              onIntro();
            }}
            className="slot-hud-btn flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-black uppercase"
          >
            <Play className="size-4" /> Show intro
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
