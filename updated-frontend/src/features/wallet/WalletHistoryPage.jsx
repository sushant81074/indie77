import { useNavigate, useParams } from "react-router-dom";

import { DepositHistoryTable, WithdrawalHistoryTable } from "@/features/wallet/WalletHistoryTables";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/tabs";

// /wallet-history/1 = fund (deposit) requests, /wallet-history/2 = withdrawals.
export function WalletHistoryTabs({ value, onValueChange }) {
  return (
    <Tabs value={value} onValueChange={onValueChange}>
      <TabsList>
        <TabsTrigger value="1">Fund Request</TabsTrigger>
        <TabsTrigger value="2">Withdrawal Request</TabsTrigger>
      </TabsList>
      <TabsContent value="1" className="surface-panel p-2">
        <DepositHistoryTable />
      </TabsContent>
      <TabsContent value="2" className="surface-panel p-2">
        <WithdrawalHistoryTable />
      </TabsContent>
    </Tabs>
  );
}

export default function WalletHistoryPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const value = id === "2" ? "2" : "1";

  return (
    <div className="mx-auto max-w-5xl">
      <WalletHistoryTabs value={value} onValueChange={(next) => navigate(`/wallet-history/${next}`, { replace: true })} />
    </div>
  );
}
