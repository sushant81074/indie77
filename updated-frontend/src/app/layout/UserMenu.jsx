import { ChevronDown, Gift, History, LogOut, ReceiptText, UserRound, Wallet } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { assetUrl } from "@/config/env";
import { useProfile } from "@/features/account/profile-query";
import { signOut } from "@/features/auth/session";
import { Avatar, AvatarFallback, AvatarImage } from "@/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/ui/dropdown-menu";

const initials = (name) =>
  (name ?? "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "U";

export function UserMenu() {
  const navigate = useNavigate();
  const { data } = useProfile();
  const user = data?.user;

  const handleLogout = () => {
    signOut();
    navigate("/");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="group flex h-11 items-center gap-1 rounded-xl border border-transparent pl-1 pr-1 outline-none sm:gap-2.5 sm:pr-2 transition-colors hover:border-border hover:bg-card focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:border-border data-[state=open]:bg-card">
        <Avatar className="size-9 ring-2 ring-primary/40">
          <AvatarImage src={assetUrl(user?.image)} alt="" />
          <AvatarFallback>{initials(user?.name)}</AvatarFallback>
        </Avatar>
        <div className="hidden text-left leading-tight xl:block">
          <p className="max-w-[140px] truncate text-sm font-semibold">{user?.name ?? "Player"}</p>
          <p className="text-xs text-muted-foreground">{user?.mobile}</p>
        </div>
        <ChevronDown className="hidden size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180 min-[400px]:block" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <p className="truncate font-semibold">{user?.name ?? "Player"}</p>
          <p className="truncate text-xs text-muted-foreground">{user?.mobile}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem onSelect={() => navigate("/profile")}>
            <UserRound /> Profile
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => navigate("/wallet")}>
            <Wallet /> Wallet
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => navigate("/transactions")}>
            <ReceiptText /> Statement
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => navigate("/game-history")}>
            <History /> Game history
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => navigate("/promotion")}>
            <Gift /> Promotions
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={handleLogout}
          className="text-destructive focus:bg-destructive/10 focus:text-destructive [&_svg]:text-destructive"
        >
          <LogOut /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
