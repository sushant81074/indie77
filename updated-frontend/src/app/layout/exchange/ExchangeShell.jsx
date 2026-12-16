import { Outlet, useLocation } from "react-router-dom";

import { ExchangeSidebar } from "@/app/layout/exchange/ExchangeSidebar";
import { ExchangeTopbar } from "@/app/layout/exchange/ExchangeTopbar";
import { Footer } from "@/app/layout/exchange/Footer";
import { useShell } from "@/app/layout/use-shell";
import { exchangeTitle } from "@/config/exchange-nav";
import { GameMusic } from "@/features/games/music/GameMusic";
import { NativeBack } from "@/features/games/shared/NativeBack";
import { isGameScreen } from "@/features/games/shared/exit-guard";
import { GameDownNotice } from "@/features/games/shared/game-switch";
import { NoticePopup } from "@/features/notice/SiteNotice";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/ui/sheet";

// The exchange layout (brand layout "exchange"): the coloured bar and menu
// across the top, the grey menu column on the left (wide screens; a drawer on
// phones), the page beside it and the coloured bar at the foot.
export function ExchangeShell() {
  const { pathname } = useLocation();
  const [navOpen, setNavOpen] = useShell();
  const title = exchangeTitle(pathname);
  // A match page lays out its own exchange header, like a game screen.
  // The casino lists and the sports lists fill the page as the exchange's do, without the frame.
  const bare = /^\/(casino-list|game-list)(\/|$)/.test(pathname) || pathname === "/sports";
  // Game screens draw their own table: no report frame, and no menu column, so the game gets the width.
  const game = isGameScreen(pathname);
  const framed = pathname !== "/" && !bare && !game && !/^\/sports\/[^/]+/.test(pathname) && Boolean(title);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <ExchangeTopbar onOpenNav={() => setNavOpen(true)} />
      <NoticePopup />
      <GameMusic />
      <NativeBack />

      <Sheet open={navOpen} onOpenChange={setNavOpen}>
        <SheetContent side="left" className="w-[260px] border-r-0 p-0" onOpenAutoFocus={(event) => event.preventDefault()}>
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Sports, account pages and games</SheetDescription>
          <ExchangeSidebar inDrawer onNavigate={() => setNavOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex flex-1 items-start">
        <aside className={cn("sticky top-[var(--shell-topbar-height)] hidden h-[calc(100vh-var(--shell-topbar-height))] w-[var(--shell-sidebar-width)] shrink-0 lg:block", game && "lg:hidden")}>
          <ExchangeSidebar />
        </aside>
        <main className="min-w-0 flex-1 px-[5px] py-1 sm:px-1.5">
          {framed ? (
            // Account and sports pages sit in the exchange's report frame: the page's name on a slate bar.
            <section className="exch-frame border border-black/10 bg-card">
              <h1 className="flex h-[41px] items-center bg-exch-slate px-4 font-sans text-xl font-normal text-white">{title}</h1>
              <div className="p-1.5 sm:p-2">
                <Outlet />
              </div>
            </section>
          ) : (
            <Outlet />
          )}
          <GameDownNotice />
        </main>
      </div>
      <Footer />
    </div>
  );
}
