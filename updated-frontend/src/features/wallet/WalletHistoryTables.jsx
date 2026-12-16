import { useQuery } from "@tanstack/react-query";
import { Info } from "lucide-react";

import { userApi } from "@/api/user";
import { assetUrl } from "@/config/env";
import { StatusBadge } from "@/features/wallet/StatusBadge";
import { formatAmount, formatDate, humanize } from "@/lib/format";
import { EmptyState } from "@/ui/empty-state";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/popover";
import { LoadingOverlay } from "@/ui/spinner-overlay";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table";

const listOf = (res) => (res?.status ? res.data?.data ?? [] : []);

export function DepositHistoryTable() {
  const { data, isFetching } = useQuery({ queryKey: ["wallet", "fund-requests"], queryFn: userApi.getFundRequests });
  const rows = listOf(data);

  return (
    <LoadingOverlay loading={isFetching && !data}>
      {rows.length === 0 ? (
        <EmptyState />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Proof</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => (
              <TableRow key={row._id ?? index}>
                <TableCell>{formatDate(row.createdAt)}</TableCell>
                <TableCell className="font-medium tabular-nums">{formatAmount(row.amount)}</TableCell>
                <TableCell>
                  {row.image ? (
                    <a href={assetUrl(row.image)} target="_blank" rel="noreferrer">
                      <img
                        src={assetUrl(row.image)}
                        crossOrigin="anonymous"
                        alt="Payment proof"
                        className="size-9 rounded-lg border object-cover transition-transform hover:scale-110"
                      />
                    </a>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell>
                  <StatusBadge status={row.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </LoadingOverlay>
  );
}

export function WithdrawalHistoryTable() {
  const { data, isFetching } = useQuery({ queryKey: ["wallet", "withdraw-requests"], queryFn: userApi.getWithdrawRequests });
  const rows = listOf(data);

  return (
    <LoadingOverlay loading={isFetching && !data}>
      {rows.length === 0 ? (
        <EmptyState />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Bank Detail</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => (
              <TableRow key={row._id ?? index}>
                <TableCell>{formatDate(row.createdAt)}</TableCell>
                <TableCell className="font-medium tabular-nums">{formatAmount(row.amount)}</TableCell>
                <TableCell>
                  <Popover>
                    <PopoverTrigger className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-accent">
                      <Info className="size-3.5" /> View
                    </PopoverTrigger>
                    <PopoverContent className="w-64 space-y-1.5 text-xs">
                      {Object.entries(row.bank_detail ?? {}).map(([key, value]) => (
                        <p key={key} className="flex justify-between gap-3">
                          <span className="capitalize text-muted-foreground">{humanize(key)}</span>
                          <span className="truncate font-medium">{String(value)}</span>
                        </p>
                      ))}
                    </PopoverContent>
                  </Popover>
                </TableCell>
                <TableCell>
                  <StatusBadge status={row.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </LoadingOverlay>
  );
}
