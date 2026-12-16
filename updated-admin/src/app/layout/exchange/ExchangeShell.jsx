import { Outlet } from "react-router-dom";

import { ExchangeSidebar } from "@/app/layout/exchange/ExchangeSidebar";
import { ExchangeTopbar } from "@/app/layout/exchange/ExchangeTopbar";
import { useShell } from "@/app/layout/use-shell";
import { useBrand } from "@/config/brand";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/ui/sheet";

// The exchange layout (brand layout "exchange"): the coloured and slate bars
// across the top, the grey menu column on the left (a drawer on phones), the
// page beside it and the coloured bar at the foot.
export function ExchangeShell() {
  const [navOpen, setNavOpen] = useShell();
  const { name, domain } = useBrand();

  return (
    <div className="flex min-h-screen flex-col bg-background onex:bg-sk-frame fp:bg-sk-frame ck:bg-sk-frame">
      <ExchangeTopbar onOpenNav={() => setNavOpen(true)} />
      <Sheet open={navOpen} onOpenChange={setNavOpen}>
        <SheetContent side="left" className="w-[260px] border-r-0 p-0 onex:bg-sk-frame onex:p-2 fp:bg-sk-frame fp:p-2 ck:bg-sk-frame ck:p-3">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Admin sections</SheetDescription>
          <ExchangeSidebar withLogo onNavigate={() => setNavOpen(false)} />
        </SheetContent>
      </Sheet>
      <div className="flex flex-1 items-start">
        <aside className="sticky top-[var(--shell-topbar-height)] hidden h-[calc(100vh-var(--shell-topbar-height))] w-[var(--shell-sidebar-width)] shrink-0 onex:p-2 onex:pr-0 fp:p-2 fp:pr-0 ck:p-3 ck:pr-0 lg:block">
          <ExchangeSidebar />
        </aside>
        <main className="exch-frame min-w-0 flex-1 px-2 py-2 onex:m-2 onex:rounded-lg onex:bg-background fp:m-2 fp:rounded-[10px] fp:bg-sk-panel ck:px-3 ck:py-3 lg:px-3 ck:lg:px-6">
          <Outlet />
        </main>
      </div>
      <footer className="flex items-center justify-between bg-primary px-3 py-1.5 text-sm text-primary-foreground onex:bg-sk-frame onex:text-sk-bar-fg fp:border-t fp:border-primary fp:bg-sk-frame fp:text-sk-bar-fg ck:border-t ck:border-sk-line ck:bg-sk-frame ck:py-3 ck:text-sk-text">
        <span className="font-bold">{domain || window.location.hostname || name}</span>
        <span>Admin panel</span>
      </footer>
    </div>
  );
}
