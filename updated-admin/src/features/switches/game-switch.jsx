import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Power, PowerOff } from "lucide-react";

import { gameSwitchApi } from "@/api/admin";
import { notifySuccess } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Input } from "@/ui/input";
import { Switch } from "@/ui/switch";

export const SWITCHES_KEY = ["game-switches"];

/** Every game's switch: `[{ key, name, group, on, switched_at, reason }]`. */
export function useSwitches() {
  return useQuery({ queryKey: SWITCHES_KEY, queryFn: gameSwitchApi.list, select: (res) => res?.data ?? [], refetchInterval: 10_000 });
}

/**
 * Asks before flipping a switch (off explains the refunds and takes an
 * optional reason), then flips it. Render the returned `dialog` once.
 */
export function useSwitchAction() {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(null);
  // What the dialog shows (kept while it fades out after closing).
  const [shown, setShown] = useState(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const ask = (game, on) => {
    setReason("");
    setPending({ game, on });
    setShown({ game, on });
  };
  const apply = async () => {
    setBusy(true);
    try {
      const res = await gameSwitchApi.set(pending.game.key, pending.on, reason.trim());
      if (res?.status) notifySuccess(res.message);
      await queryClient.invalidateQueries({ queryKey: SWITCHES_KEY });
      setPending(null);
    } finally {
      setBusy(false);
    }
  };

  const turningOff = shown && !shown.on;
  const dialog = (
    <Dialog open={Boolean(pending)} onOpenChange={(open) => !open && !busy && setPending(null)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{turningOff ? `Switch off ${shown?.game.name}?` : `Switch on ${shown?.game.name}?`}</DialogTitle>
          <DialogDescription>
            {turningOff
              ? "Players can't bet or carry on with it straight away. Every open bet and game in progress is refunded in full to the player's wallet, with a statement note that the game had an issue."
              : "Players can play it again; a new round starts on its usual schedule."}
          </DialogDescription>
        </DialogHeader>
        {turningOff && (
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Reason (for the admin log, optional)</span>
            <Input value={reason} maxLength={200} placeholder="e.g. Payout mismatch on round 1234" onChange={(e) => setReason(e.target.value)} />
          </label>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" disabled={busy} onClick={() => setPending(null)}>
            Cancel
          </Button>
          <Button variant={turningOff ? "destructive" : "default"} loading={busy} onClick={apply}>
            {turningOff ? (
              <>
                <PowerOff /> Switch off and refund
              </>
            ) : (
              <>
                <Power /> Switch on
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
  return { ask, dialog };
}

/** One game's switch for its own admin page (`gameKey`: the server's key). */
export function GameSwitchBar({ gameKey, className }) {
  const { data: switches = [] } = useSwitches();
  const { ask, dialog } = useSwitchAction();
  const game = switches.find((entry) => entry.key === gameKey);
  if (!game) return null;
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3",
        game.on ? "border-success/30 bg-success/5" : "border-destructive/40 bg-destructive/10",
        className,
      )}
    >
      <div className="min-w-0">
        <p className="text-sm font-semibold">{game.on ? "Live: players can play" : "Switched off: players can't play"}</p>
        <p className="text-xs text-muted-foreground">
          {game.on ? "Switching off refunds every open bet at once." : game.reason ? `Reason: ${game.reason}` : "Open bets were refunded when it went off."}
        </p>
      </div>
      <label className="flex items-center gap-2 text-sm font-medium">
        {game.on ? "On" : "Off"}
        <Switch checked={game.on} onCheckedChange={(on) => ask(game, on)} aria-label={`${game.name} on or off`} />
      </label>
      {dialog}
    </div>
  );
}
