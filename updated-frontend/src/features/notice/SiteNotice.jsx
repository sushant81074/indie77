import { Megaphone } from "lucide-react";
import { useState } from "react";
import { useLocation } from "react-router-dom";

import { useSite } from "@/config/site";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";

// The panel's notice (set on the admin panel's "Player site" page): a line scrolling across
// the top of the site, a popup shown once per notice, or both. It shows only on the home page
// and the sports page, never over a game.

const NOTICE_PAGES = new Set(["/", "/sports"]);

/** Whether this page may show the notice (the home page and the sports page). */
export const useNoticePage = () => NOTICE_PAGES.has(useLocation().pathname);

const SEEN_KEY = "notice:seen";

/** The notice when it runs as a scrolling line (mode "ticker" or "both"), else null. */
export const useTickerNotice = () => useSite((site) => (site.notice && site.notice.mode !== "popup" ? site.notice : null));

/** The classic layout's line under the top bar. (The exchange layout runs it in its own notice line.) */
export function NoticeBar() {
  const notice = useTickerNotice();
  const here = useNoticePage();
  if (!notice || !here) return null;
  return (
    <div role="status" className="flex items-center gap-2 border-b border-primary/20 bg-primary/10 px-4 py-1.5 text-sm font-medium lg:px-8">
      <Megaphone className="size-4 shrink-0 text-primary" aria-hidden />
      <div className="min-w-0 flex-1 overflow-hidden whitespace-nowrap">
        <span className="exch-marquee">{notice.text}</span>
      </div>
    </div>
  );
}

const seen = () => {
  try {
    return localStorage.getItem(SEEN_KEY);
  } catch {
    return null;
  }
};

/** The popup (mode "popup" or "both"): once per notice; a changed notice shows again. */
export function NoticePopup() {
  const notice = useSite((site) => (site.notice && site.notice.mode !== "ticker" ? site.notice : null));
  const here = useNoticePage();
  const [closed, setClosed] = useState(null);
  const id = notice ? String(notice.id) : null;
  // Not over a game: it waits until the player is on the home or sports page.
  const open = Boolean(notice) && here && closed !== id && seen() !== id;
  const close = () => {
    try {
      localStorage.setItem(SEEN_KEY, id);
    } catch {
      // Private mode: it shows again next visit.
    }
    setClosed(id);
  };
  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Megaphone className="size-5 text-primary" aria-hidden /> Notice
          </DialogTitle>
          <DialogDescription className="whitespace-pre-line text-base text-foreground">{notice?.text}</DialogDescription>
        </DialogHeader>
        <div className="flex justify-end">
          <Button onClick={close} className="w-full sm:w-auto">
            OK
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
