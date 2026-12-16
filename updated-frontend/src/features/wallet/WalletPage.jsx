import { useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, ChevronRight, FileClock, FileSpreadsheet } from "lucide-react";
import { Link } from "react-router-dom";

import { BalanceCard } from "@/features/wallet/BalanceCard";
import { WalletHistoryTabs } from "@/features/wallet/WalletHistoryPage";
import { cn } from "@/lib/utils";

const actions = [
  { label: "Deposit", to: "/wallet/fund-req", icon: ArrowDownToLine, tone: "text-rose-400 bg-rose-400/10" },
  { label: "Withdraw", to: "/wallet/withdraw-req", icon: ArrowUpFromLine, tone: "text-amber-400 bg-amber-400/10" },
  { label: "Deposit History", to: "/wallet-history/1", icon: FileSpreadsheet, tone: "text-sky-400 bg-sky-400/10" },
  { label: "Withdrawal History", to: "/wallet-history/2", icon: FileClock, tone: "text-emerald-400 bg-emerald-400/10" },
];

export default function WalletPage() {
  const [historyTab, setHistoryTab] = useState("1");

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <BalanceCard />
        <div className="grid grid-cols-2 gap-4">
          {actions.map(({ label, to, icon: Icon, tone }) => (
            <Link
              key={to}
              to={to}
              className="surface-panel group flex flex-col justify-between gap-6 p-5 transition-all hover:-translate-y-0.5 hover:border-primary/40"
            >
              <span className={cn("flex size-11 items-center justify-center rounded-xl", tone)}>
                <Icon className="size-5" />
              </span>
              <span className="flex items-center justify-between font-semibold">
                {label}
                <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </div>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Requests</h2>
        <WalletHistoryTabs value={historyTab} onValueChange={setHistoryTab} />
      </section>
    </div>
  );
}
