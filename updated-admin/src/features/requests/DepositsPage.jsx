import { requestsApi } from "@/api/admin";
import { ProofButton, RequestsPage } from "@/features/requests/RequestsPage";

const config = {
  kind: "deposit",
  title: "Deposit requests",
  description: "Check the payment arrived (UTR and proof), then approve to credit the player's wallet.",
  approveNote: "This credits their wallet, plus any deposit bonus and first-deposit referral commission.",
  searchHint: "Search UTR, name, email or mobile",
  list: requestsApi.deposits,
  select: (res) => ({
    rows: res.data?.data,
    hasNext: res.data?.pagination?.hasNextPage,
    hasPrev: res.data?.pagination?.hasPrevPage,
  }),
  settle: (request, status, reason) =>
    requestsApi.settleDeposit({
      fundRequestId: request._id,
      status,
      remarks: reason,
    }),
  columns: ({ setPreview }) => [
    {
      key: "utr",
      header: "UTR",
      className: "font-mono text-xs",
      cell: (row) => row.utr_no || "—",
    },
    {
      key: "proof",
      header: "Proof",
      cell: (row) => <ProofButton path={row.image} onOpen={setPreview} />,
    },
  ],
};

export default function DepositsPage() {
  return <RequestsPage config={config} />;
}
