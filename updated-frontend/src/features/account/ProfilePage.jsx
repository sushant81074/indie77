import { ArrowDownToLine, ArrowUpFromLine, ChevronRight, Gift, History, LogOut, Pencil, ReceiptText, RotateCw } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { assetUrl } from "@/config/env";
import { useProfile } from "@/features/account/profile-query";
import { signOut } from "@/features/auth/session";
import { notifySuccess } from "@/lib/notify";
import { cn, formatINR } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/ui/avatar";
import { Button } from "@/ui/button";
import { Skeleton } from "@/ui/skeleton";

const shortcuts = [
  { label: "Game History", description: "My game history", to: "/game-history", icon: History, tone: "text-sky-400 bg-sky-400/10" },
  { label: "Transactions", description: "My transaction history", to: "/transactions", icon: ReceiptText, tone: "text-emerald-400 bg-emerald-400/10" },
  { label: "Deposit", description: "My deposit", to: "/wallet/fund-req", icon: ArrowDownToLine, tone: "text-rose-400 bg-rose-400/10" },
  { label: "Withdraw", description: "My withdraw", to: "/wallet/withdraw-req", icon: ArrowUpFromLine, tone: "text-amber-400 bg-amber-400/10" },
  { label: "Promotions", description: "Invite friends and earn commission", to: "/promotion", icon: Gift, tone: "text-violet-400 bg-violet-400/10" },
];

export default function ProfilePage() {
  const navigate = useNavigate();
  const { data, isPending, isFetching, refetch } = useProfile();
  const user = data?.user;

  const handleRefresh = async () => {
    const result = await refetch();
    if (result.isSuccess) notifySuccess("Wallet balance fetched successfully");
  };

  const handleLogout = () => {
    signOut();
    navigate("/");
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <section className="surface-panel relative overflow-hidden p-6 md:p-8">
        <div className="absolute -right-24 -top-24 size-72 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-6">
          {isPending ? (
            <Skeleton className="size-24 rounded-full" />
          ) : (
            <Avatar className="size-24 ring-4 ring-primary/30">
              <AvatarImage src={assetUrl(user?.image)} alt="" />
              <AvatarFallback className="text-2xl">{user?.name?.[0]?.toUpperCase() ?? "U"}</AvatarFallback>
            </Avatar>
          )}
          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="truncate text-2xl font-semibold">{user?.name ?? "—"}</h2>
            <p className="text-sm text-muted-foreground">{user?.mobile}</p>
            <Button variant="secondary" size="sm" className="mt-2" onClick={() => navigate("/edit-profile")}>
              <Pencil /> Edit Profile
            </Button>
          </div>
          <div className="rounded-2xl border bg-background/50 px-6 py-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Wallet Balance</p>
            <div className="mt-1 flex items-center gap-3">
              <p className="font-display text-3xl font-bold tabular-nums text-gold-gradient">
                {formatINR(user?.wallet_balance)}
              </p>
              <Button variant="ghost" size="icon" className="size-8" onClick={handleRefresh} aria-label="Refresh balance">
                <RotateCw className={cn(isFetching && "animate-spinner")} />
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {shortcuts.map(({ label, description, to, icon: Icon, tone }) => (
          <Link
            key={to}
            to={to}
            className="surface-panel group flex items-center gap-4 p-5 transition-all hover:-translate-y-0.5 hover:border-primary/40"
          >
            <span className={cn("flex size-12 items-center justify-center rounded-xl", tone)}>
              <Icon className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{label}</p>
              <p className="truncate text-xs text-muted-foreground">{description}</p>
            </div>
            <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
        ))}
        <button
          type="button"
          onClick={handleLogout}
          className="surface-panel group flex items-center gap-4 p-5 text-left transition-all hover:-translate-y-0.5 hover:border-destructive/50"
        >
          <span className="flex size-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <LogOut className="size-5" />
          </span>
          <div className="flex-1">
            <p className="font-semibold">Logout</p>
            <p className="text-xs text-muted-foreground">Sign out of this device</p>
          </div>
        </button>
      </section>
    </div>
  );
}
