import { RotateCw, Wallet } from "lucide-react";

import { useProfile } from "@/features/account/profile-query";
import { notifySuccess } from "@/lib/notify";
import { cn, formatINR } from "@/lib/utils";
import { Skeleton } from "@/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/tooltip";

export function BalancePill({ className }) {
  const { data, isPending, isFetching, refetch } = useProfile();

  const handleRefresh = async () => {
    const result = await refetch();
    if (result.isSuccess) notifySuccess("Wallet balance fetched successfully");
  };

  return (
    <div
      className={cn(
        "flex h-11 min-w-0 items-center gap-1 rounded-xl border bg-card/80 pl-2 pr-0.5 shadow-card sm:gap-3 sm:pl-3 sm:pr-1.5",
        className
      )}
    >
      <span className="hidden size-7 items-center justify-center rounded-lg bg-primary/15 text-primary sm:flex">
        <Wallet className="size-4" />
      </span>
      <div className="flex flex-col leading-tight">
        <span className="hidden text-[10px] font-medium uppercase tracking-wider text-muted-foreground sm:block">
          Balance
        </span>
        {isPending ? (
          <Skeleton className="mt-0.5 h-4 w-20" />
        ) : (
          <span className="whitespace-nowrap font-display text-sm font-semibold tabular-nums text-gold-gradient">
            {formatINR(data?.user?.wallet_balance)}
          </span>
        )}
      </div>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isFetching}
            aria-label="Refresh balance"
            className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-60"
          >
            <RotateCw className={cn("size-4", isFetching && "animate-spinner")} />
          </button>
        </TooltipTrigger>
        <TooltipContent>Refresh balance</TooltipContent>
      </Tooltip>
    </div>
  );
}
