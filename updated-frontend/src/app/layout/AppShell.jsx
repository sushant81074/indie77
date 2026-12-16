import { Outlet } from "react-router-dom";

import { ExchangeShell } from "@/app/layout/exchange/ExchangeShell";
import { FairplayShell } from "@/app/layout/skins/FairplayShell";
import { OnexShell } from "@/app/layout/skins/OnexShell";
import { HyperShell } from "@/app/layout/skins/HyperShell";
import { ParimthShell } from "@/app/layout/skins/ParimthShell";
import { FreshShell } from "@/app/layout/skins/FreshShell";
import { IndieShell } from "@/app/layout/skins/IndieShell";
import { JackShell } from "@/app/layout/skins/JackShell";
import { InlineShell } from "@/app/layout/skins/InlineShell";
import { KasinoShell } from "@/app/layout/skins/KasinoShell";
import { WinstlerShell } from "@/app/layout/skins/WinstlerShell";
import { TopNavShell } from "@/app/layout/skins/TopNavShell";
import { Sidebar } from "@/app/layout/Sidebar";
import { Topbar } from "@/app/layout/Topbar";
import { useShell } from "@/app/layout/use-shell";
import { useExchange, useSkin } from "@/config/brand";
import { GameMusic } from "@/features/games/music/GameMusic";
import { NativeBack } from "@/features/games/shared/NativeBack";
import { GameDownNotice } from "@/features/games/shared/game-switch";
import { NoticeBar, NoticePopup } from "@/features/notice/SiteNotice";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/ui/sheet";

const SKIN_SHELLS = { onex: OnexShell, fairplay: FairplayShell, hyper: HyperShell, parimth: ParimthShell, jetsetspn: TopNavShell, goldenbt: TopNavShell, rolletto: TopNavShell, winstler: WinstlerShell, frestbt: FreshShell, jackofalltrades: JackShell, mystakebt: InlineShell, donbt: InlineShell, kasino: KasinoShell, indie: IndieShell };

/** The page frame, in the panel's layout (brand `layout`: "classic", "exchange", or an exchange skin: "onex", "fairplay", "hyper"). */
export function AppShell() {
  const exchange = useExchange();
  const skin = useSkin();
  const Shell = !exchange ? ClassicShell : (SKIN_SHELLS[skin] ?? ExchangeShell);
  return (
    <>
      <Shell />
    </>
  );
}

// The classic layout: the menu column fixed on the left, the top bar over the page.
function ClassicShell() {
  const [navOpen, setNavOpen] = useShell();

  return (
    <div className="min-h-screen bg-felt">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[var(--shell-sidebar-width)] border-r border-sidebar-border bg-sidebar lg:block">
        <Sidebar />
      </aside>

      <Sheet open={navOpen} onOpenChange={setNavOpen}>
        <SheetContent side="left" className="w-[var(--shell-sidebar-width)] p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Lobby, account pages and games</SheetDescription>
          <Sidebar onNavigate={() => setNavOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-h-screen flex-col lg:pl-[var(--shell-sidebar-width)]">
        <Topbar onOpenNav={() => setNavOpen(true)} />
        <NoticeBar />
        <NoticePopup />
        <GameMusic />
        <NativeBack />
        <main className="mx-auto w-full max-w-[1680px] flex-1 px-4 py-6 lg:px-8 lg:py-8">
          <Outlet />
          <GameDownNotice />
        </main>
      </div>
    </div>
  );
}
