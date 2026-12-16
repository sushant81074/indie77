import { ChevronDown } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { useProfile } from "@/features/account/profile-query";
import { signOut } from "@/features/auth/session";
import { cn } from "@/lib/utils";
import { useSoundStore } from "@/stores/sound-store";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/ui/dropdown-menu";

// The account menu under the player's name in the exchange layout: plain text rows.
const ITEMS = [
  { label: "Account Statement", to: "/transactions" },
  { label: "Current Bet", to: "/sports?tab=bets" },
  { label: "Casino Results", to: "/game-history" },
  { label: "Set Button Values", to: "/stake-buttons" },
  { label: "Wallet", to: "/wallet" },
  { label: "Deposit", to: "/wallet/fund-req" },
  { label: "Withdraw", to: "/wallet/withdraw-req" },
  { label: "Promotions", to: "/promotion" },
  { label: "Profile", to: "/profile" },
];

/** `compact`: the phone bar's underlined name. `trigger`: an element of the skin's own to open it with. */
export function ExchangeUserMenu({ compact = false, trigger, contentClassName, itemClassName }) {
  const navigate = useNavigate();
  const { data } = useProfile();
  const user = data?.user;
  const name = user?.name || user?.mobile || "Player";
  const { soundOn, musicOn, toggleSound, toggleMusic } = useSoundStore();

  return (
    <DropdownMenu>
      {trigger ? (
        <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      ) : compact ? (
        <DropdownMenuTrigger className="group flex items-center gap-0.5 text-sm outline-none">
          <span className="max-w-[90px] truncate underline">{name.split(" ")[0]}</span>
          <ChevronDown className="size-4 fill-white transition-transform group-data-[state=open]:rotate-180" strokeWidth={3} />
        </DropdownMenuTrigger>
      ) : (
        <DropdownMenuTrigger className="group flex items-center gap-1 text-base outline-none focus-visible:underline">
          <span className="max-w-[140px] truncate">{name}</span>
          <ChevronDown className="size-4 transition-transform group-data-[state=open]:rotate-180" strokeWidth={3} />
        </DropdownMenuTrigger>
      )}
      <DropdownMenuContent align="end" className={cn("w-48 rounded-none p-0 py-1", contentClassName)}>
        {ITEMS.map((item) => (
          <DropdownMenuItem key={item.to} onSelect={() => navigate(item.to)} className={cn("rounded-none px-3 py-1.5 text-sm", itemClassName)}>
            {item.label}
          </DropdownMenuItem>
        ))}
        {/* The exchange's bar has no sound button, so the switches live here. */}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={(e) => (e.preventDefault(), toggleSound())} className={cn("rounded-none px-3 py-1.5 text-sm", itemClassName)}>
          Game sounds: {soundOn ? "On" : "Off"}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={(e) => (e.preventDefault(), toggleMusic())} className={cn("rounded-none px-3 py-1.5 text-sm", itemClassName)}>
          Music: {musicOn ? "On" : "Off"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => {
            signOut();
            navigate("/login");
          }}
          className={cn("rounded-none px-3 py-1.5 text-sm", itemClassName)}
        >
          SignOut
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
