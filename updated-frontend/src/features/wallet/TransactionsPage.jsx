import { StatementView } from "@/features/wallet/StatementView";

// /transactions: the player's statement (every entry with its game, debit,
// credit, balance and voided bets).
export default function TransactionsPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <div className="surface-panel p-3 md:p-5">
        <StatementView />
      </div>
    </div>
  );
}
