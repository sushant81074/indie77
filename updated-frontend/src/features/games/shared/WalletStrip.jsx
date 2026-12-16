import { RotateCw } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { useProfile } from "@/features/account/profile-query";
import { notifySuccess } from "@/lib/notify";
import { cn, formatINR } from "@/lib/utils";
import { Button } from "@/ui/button";

export function WalletStrip() {
  const navigate = useNavigate();
  const { data, isFetching, refetch } = useProfile();

  const handleRefresh = async () => {
    const result = await refetch();
    if (result.isSuccess) notifySuccess("Wallet balance fetched successfully");
  };

  return (
    // Phones show the balance and Deposit in the header: the strip would only push the bets down.
    <section className="surface-panel hidden space-y-4 p-5 lg:block">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-muted-foreground">Wallet Balance</p>
          <p className="font-display text-2xl font-bold tabular-nums text-gold-gradient">
            {formatINR(data?.user?.wallet_balance)}
          </p>
        </div>
        <Button variant="ghost" size="icon" className="size-8" onClick={handleRefresh} aria-label="Refresh balance">
          <RotateCw className={cn(isFetching && "animate-spinner")} />
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" size="sm" onClick={() => navigate("/wallet")}>
          Withdrawal
        </Button>
        <Button size="sm" onClick={() => navigate("/wallet")}>
          Deposit
        </Button>
      </div>
    </section>
  );
}
