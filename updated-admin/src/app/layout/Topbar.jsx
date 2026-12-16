import { useState } from "react";
import { KeyRound, LogOut, Menu, UserCog } from "lucide-react";
import { useLocation } from "react-router-dom";

import { accountApi } from "@/api/admin";
import { ChangePasswordDialog } from "@/features/account/ChangePasswordDialog";
import { env } from "@/config/env";
import { titleFor } from "@/config/navigation";
import { useSessionStore } from "@/stores/session-store";
import { Button } from "@/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/ui/dropdown-menu";
import { useRole } from "@/features/team/role";

export function Topbar({ onOpenNav }) {
  const { pathname } = useLocation();
  const profile = useSessionStore((state) => state.profile);
  const { role } = useRole();
  const signOut = useSessionStore((state) => state.signOut);
  const [passwordOpen, setPasswordOpen] = useState(false);

  const logout = async () => {
    await accountApi.logout().catch(() => {});
    signOut();
  };

  return (
    <header className="sticky top-0 z-30 flex h-[var(--shell-topbar-height)] items-center gap-3 border-b bg-background/80 px-4 backdrop-blur-xl lg:px-8">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onOpenNav} aria-label="Open navigation">
        <Menu className="size-5" />
      </Button>
      <h1 className="truncate text-xl font-semibold">{role === "agent" && pathname === "/" ? "My players" : titleFor(pathname)}</h1>

      {env.controlMode ? (
        <span className="ml-auto rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">Provider access</span>
      ) : (
      <div className="ml-auto">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="gap-2">
              <UserCog />
              <span className="hidden sm:inline">{profile?.name ?? "Admin"}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal">
              <p className="text-sm font-semibold">{profile?.name ?? "Admin"}</p>
              {profile?.email && <p className="truncate text-xs text-muted-foreground">{profile.email}</p>}
              {!env.controlMode && <p className="text-xs capitalize text-muted-foreground">Role: {role}</p>}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setPasswordOpen(true)}>
              <KeyRound /> Change password
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={logout} className="text-destructive focus:text-destructive">
              <LogOut /> Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      )}
      <ChangePasswordDialog open={passwordOpen} onOpenChange={setPasswordOpen} />
    </header>
  );
}
