import { RotateCw, Wallet } from "lucide-react";

import { useProfile } from "@/features/account/profile-query";
import { notifySuccess } from "@/lib/notify";
import { cn, formatINR } from "@/lib/utils";
import { Button } from "@/ui/button";

export function BalanceCard({ className, children }) {
  const { data, isFetching, refetch } = useProfile();

  const handleRefresh = async () => {
    const result = await refetch();
    if (result.isSuccess) notifySuccess("Wallet balance fetched successfully");
  };

  return (
    <section className={cn("surface-panel relative overflow-hidden p-6", className)}>
      <div className="absolute -right-16 -top-16 size-56 rounded-full bg-primary/15 blur-3xl" />
      <div className="relative space-y-4">
        <div className="flex items-center justify-between">
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Wallet className="size-5" />
          </span>
          <Button variant="ghost" size="icon" className="size-9" onClick={handleRefresh} aria-label="Refresh balance">
            <RotateCw className={cn(isFetching && "animate-spinner")} />
          </Button>
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Total Balance</p>
          <p className="mt-1 font-display text-4xl font-bold tabular-nums text-gold-gradient">
            {formatINR(data?.user?.wallet_balance)}
          </p>
        </div>
        {children}
      </div>
    </section>
  );
}
