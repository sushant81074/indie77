import { ShieldBan } from "lucide-react";

import { endSessionForBan, closeBanNotice, useBanNotice } from "@/features/auth/ban-notice";
import { useGameSocket, useSocketEvent } from "@/features/games/shared/socket";
import { setPanelStatus } from "@/features/panel/panel-status";
import { useIsAuthenticated } from "@/stores/session-store";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";

// While signed in, every page keeps one connection to the server's account
// channel, so a ban reaches the player at once, mid-game or not.
function AccountConnection() {
  const socket = useGameSocket("account");
  useSocketEvent(socket, "account_banned", endSessionForBan);
  // The provider switched the site off mid-game: the notice covers every page.
  useSocketEvent(socket, "panel_suspended", (notice) => setPanelStatus({ level: "suspended", message: notice?.message }));
  return null;
}

function BanNoticeDialog() {
  const notice = useBanNotice((state) => state.notice);
  return (
    <Dialog open={Boolean(notice)} onOpenChange={(open) => !open && closeBanNotice()}>
      <DialogContent hideClose className="max-w-sm text-center" onPointerDownOutside={(event) => event.preventDefault()}>
        <div className="mx-auto grid size-14 place-items-center rounded-full bg-destructive/15 text-destructive ring-1 ring-destructive/30">
          <ShieldBan className="size-7" />
        </div>
        <DialogHeader className="items-center text-center">
          <DialogTitle>Account suspended</DialogTitle>
          <DialogDescription className="text-balance">{notice?.message}</DialogDescription>
        </DialogHeader>
        <Button className="w-full" onClick={closeBanNotice}>
          OK
        </Button>
      </DialogContent>
    </Dialog>
  );
}

export function AccountWatch() {
  const isAuthenticated = useIsAuthenticated();
  return (
    <>
      {isAuthenticated && <AccountConnection />}
      <BanNoticeDialog />
    </>
  );
}
