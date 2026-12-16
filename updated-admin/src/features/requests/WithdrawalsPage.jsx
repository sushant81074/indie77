import { requestsApi } from "@/api/admin";
import { RequestsPage } from "@/features/requests/RequestsPage";

const BankDetail = ({ detail }) =>
  detail ? (
    <div className="text-xs leading-relaxed">
      <p className="font-medium">{detail.ac_holder_name}</p>
      <p className="text-muted-foreground">
        {detail.bank} · <span className="font-mono">{detail.ac_no}</span>
      </p>
      <p className="font-mono text-muted-foreground">{detail.ifsc_code}</p>
    </div>
  ) : (
    "—"
  );

const config = {
  kind: "withdrawal",
  title: "Withdrawal requests",
  description: "The amount is already held from the player's wallet. Pay it to their bank, then approve; rejecting refunds it.",
  approveNote: "Approve only after you have paid it to the bank account shown.",
  searchHint: "Search name, mobile or bank details",
  list: requestsApi.withdrawals,
  select: (res, page) => ({
    rows: res.data?.data,
    hasNext: page < (res.data?.totalPages ?? 0),
    hasPrev: page > 1,
  }),
  settle: (request, status, reason) =>
    requestsApi.settleWithdrawal({
      withDrawReqId: request._id,
      status,
      remark: reason,
    }),
  columns: () => [
    {
      key: "bank",
      header: "Pay to",
      cell: (row) => <BankDetail detail={row.bank_detail} />,
    },
  ],
};

export default function WithdrawalsPage() {
  return <RequestsPage config={config} />;
}
