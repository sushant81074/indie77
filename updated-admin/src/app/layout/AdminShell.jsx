import { Outlet } from "react-router-dom";

import { ExchangeShell } from "@/app/layout/exchange/ExchangeShell";
import { Sidebar } from "@/app/layout/Sidebar";
import { Topbar } from "@/app/layout/Topbar";
import { useShell } from "@/app/layout/use-shell";
import { useExchange } from "@/config/brand";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/ui/sheet";

/** The admin frame, in the panel's layout (brand `layout`: "classic", "exchange" or an exchange skin, "onex" / "fairplay", drawn by the exchange frame in its colours; always classic in control mode). */
export function AdminShell() {
  return useExchange() ? <ExchangeShell /> : <ClassicShell />;
}

function ClassicShell() {
  const [navOpen, setNavOpen] = useShell();

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[var(--shell-sidebar-width)] border-r border-sidebar-border bg-sidebar lg:block">
        <Sidebar />
      </aside>
      <Sheet open={navOpen} onOpenChange={setNavOpen}>
        <SheetContent side="left" className="w-[var(--shell-sidebar-width)] p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Admin sections</SheetDescription>
          <Sidebar onNavigate={() => setNavOpen(false)} />
        </SheetContent>
      </Sheet>
      <div className="flex min-h-screen flex-col lg:pl-[var(--shell-sidebar-width)]">
        <Topbar onOpenNav={() => setNavOpen(true)} />
        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
