import { useState } from "react";
import { ChevronDown, Menu } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { accountApi } from "@/api/admin";
import { UpdateButton } from "@/app/AppUpdate";
import { ChangePasswordDialog } from "@/features/account/ChangePasswordDialog";
import { titleFor } from "@/config/navigation";
import { useSessionStore } from "@/stores/session-store";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/ui/dropdown-menu";
import { LogoMark } from "@/ui/logo-mark";

import { ModeSwitch } from "./ModeSwitch";

// The exchange layout's top: the coloured bar (menu, logo, the admin's menu)
// and, on wide screens, the slate bar with the open page's name. It stays at
// the top while the page scrolls. The skins colour it their own way: 1xbt a navy row over a
// rounded menu bar, Fairplay a black bar with an orange-edged title strip.
export function ExchangeTopbar({ onOpenNav }) {
  const { pathname } = useLocation();
  const profile = useSessionStore((state) => state.profile);
  const signOut = useSessionStore((state) => state.signOut);
  const [passwordOpen, setPasswordOpen] = useState(false);

  const logout = async () => {
    await accountApi.logout().catch(() => {});
    signOut();
  };

  return (
    <header className="sticky top-0 z-30 onex:bg-sk-frame onex:pb-1 fp:bg-sk-frame ck:bg-sk-frame ck:shadow-[0_4px_10px_-6px_rgba(0,0,0,.35)]">
      <div className="flex h-[54px] items-center gap-2 bg-primary px-2 text-primary-foreground onex:bg-sk-frame onex:text-sk-bar-fg fp:bg-sk-frame fp:text-sk-bar-fg ck:bg-sk-frame ck:px-3 ck:text-sk-bar-fg lg:h-[73px] ck:lg:px-6">
        <button type="button" onClick={onOpenNav} aria-label="Open navigation" className="flex size-8 shrink-0 items-center justify-center lg:hidden">
          <Menu className="size-7" />
        </button>
        <Link to="/" className="flex min-w-0 items-baseline gap-2 ck:items-center ck:gap-3">
          <LogoMark size="sm" className="h-9 max-w-[130px] text-[17px] sm:text-2xl lg:h-[60px] lg:max-w-[200px] lg:text-[32px] ck:h-10 ck:max-w-[160px] ck:lg:h-12 ck:lg:max-w-[190px]" />
          <span className="hidden text-sm font-bold uppercase tracking-wider opacity-85 fp:rounded-full fp:border fp:border-primary fp:px-3 fp:py-0.5 fp:text-xs fp:text-primary fp:opacity-100 ck:rounded-full ck:bg-sk-btn ck:px-3 ck:py-1 ck:text-xs ck:font-semibold ck:normal-case ck:tracking-normal ck:text-sk-btn-fg ck:opacity-100 sm:inline">Admin</span>
        </Link>

        <div className="ml-auto flex items-center gap-2">
          <UpdateButton />
          <ModeSwitch className="size-8 rounded-lg bg-white/10 hover:bg-white/20 fp:rounded-full fp:border fp:border-sk-bar-fg/30 fp:bg-transparent fp:hover:border-primary ck:size-10 ck:rounded-full ck:bg-transparent ck:hover:bg-sk-btn" />
          <DropdownMenu>
            <DropdownMenuTrigger className="group flex items-center gap-1 text-[15px] outline-none focus-visible:underline onex:h-8 onex:rounded-lg onex:bg-white/10 onex:px-3 onex:text-sm fp:h-8 fp:rounded-[28px] fp:border fp:border-sk-bar-fg/70 fp:px-3 fp:text-sm fp:font-bold fp:text-primary ck:h-10 ck:rounded-xl ck:bg-sk-btn ck:px-4 ck:text-sm ck:font-semibold ck:text-sk-btn-fg ck:hover:brightness-110">
              <span className="max-w-[140px] truncate">{profile?.name ?? "Admin"}</span>
              <ChevronDown className="size-4 transition-transform group-data-[state=open]:rotate-180" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-none p-0 py-1">
              <DropdownMenuLabel className="px-3 font-normal">
                <p className="text-sm font-bold">{profile?.name ?? "Admin"}</p>
                {profile?.email && <p className="truncate text-xs text-muted-foreground">{profile.email}</p>}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setPasswordOpen(true)} className="rounded-none px-3 py-1.5">
                Change Password
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={logout} className="rounded-none px-3 py-1.5">
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div className="hidden h-[41px] items-center bg-exch-slate px-[15px] onex:mx-2 onex:h-[37px] onex:rounded-lg onex:bg-sk-bar fp:border-b-2 fp:border-primary fp:bg-gradient-to-b fp:from-sk-tab fp:to-sk-frame ck:hidden lg:flex ck:lg:hidden">
        <h1 className="truncate text-sm font-bold uppercase text-white onex:font-medium onex:text-sk-bar-fg fp:text-primary ck:text-xl ck:normal-case ck:text-foreground">{titleFor(pathname)}</h1>
      </div>
      <ChangePasswordDialog open={passwordOpen} onOpenChange={setPasswordOpen} />
    </header>
  );
}
