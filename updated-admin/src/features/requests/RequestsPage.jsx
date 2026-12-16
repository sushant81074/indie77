import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ImageIcon, Search, X } from "lucide-react";

import { useConfirm } from "@/app/confirm";
import { assetUrl } from "@/config/env";
import { formatDateTime } from "@/lib/format";
import { useDebounced } from "@/lib/hooks/use-debounced";
import { usePagedQuery } from "@/lib/hooks/use-paged-query";
import { notifySuccess } from "@/lib/notify";
import { formatINR } from "@/lib/utils";
import { PlayerCell, RequestStatus } from "@/shared/cells";
import { DataTable } from "@/shared/data-table";
import { Field, PageHeader, Panel } from "@/shared/page";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Input } from "@/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/ui/tabs";
import { Textarea } from "@/ui/textarea";

const STATUSES = [
  ["under_process", "Pending"],
  ["approved", "Approved"],
  ["rejected", "Rejected"],
];

// Search results come back with the player as `user`, plain lists as `user_id`.
const playerOf = (row) => row.user ?? row.user_id ?? {};

function RejectDialog({ request, kind, onClose, onReject }) {
  const [reason, setReason] = useState("");
  return (
    <Dialog open={Boolean(request)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reject {kind}</DialogTitle>
          <DialogDescription>
            {formatINR(request?.amount)} from {playerOf(request ?? {}).name ?? "this player"}.
            {kind === "withdrawal" && " The amount goes back to the player's wallet."}
          </DialogDescription>
        </DialogHeader>
        <Field label="Reason (shown to the player)">
          <Textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="e.g. Payment not received" />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={() => onReject(reason)}>
            Reject
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Review screen for deposits or withdrawals.
 * config: { kind, title, description, list, settle(request, status, reason), select, columns }
 */
export function RequestsPage({ config }) {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [status, setStatus] = useState("under_process");
  const [search, setSearch] = useState("");
  const [rejecting, setRejecting] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const query = useDebounced(search.trim());

  const list = usePagedQuery({
    queryKey: ["requests", config.kind, status, query],
    fetchPage: (page) =>
      config.list({
        status,
        page,
        limit: 15,
        ...(query ? { search: query } : {}),
      }),
    select: config.select,
    resetKey: `${status}|${query}`,
    refetchInterval: 15_000,
  });

  const settle = async (request, nextStatus, reason = "") => {
    setBusyId(request._id);
    try {
      const res = await config.settle(request, nextStatus, reason);
      if (res.status) {
        notifySuccess(res.message);
        setRejecting(null);
        queryClient.invalidateQueries({ queryKey: ["requests", config.kind] });
        queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      }
    } catch {
      // Shown by the API client.
    } finally {
      setBusyId(null);
    }
  };

  const approve = async (request) => {
    const ok = await confirm({
      title: `Approve ${config.kind}?`,
      description: `${formatINR(request.amount)} for ${playerOf(request).name ?? "this player"}. ${config.approveNote}`,
      confirmLabel: "Approve",
    });
    if (ok) settle(request, "approved");
  };

  const columns = [
    {
      key: "player",
      header: "Player",
      cell: (row) => <PlayerCell {...playerOf(row)} />,
    },
    {
      key: "amount",
      header: "Amount",
      className: "text-right tabular-nums font-semibold",
      cell: (row) => formatINR(row.amount),
    },
    ...config.columns({ setPreview }),
    {
      key: "created",
      header: "Requested",
      className: "whitespace-nowrap text-muted-foreground",
      cell: (row) => formatDateTime(row.createdAt),
    },
    // Every row on the Pending tab is pending: its actions take this room.
    ...(status === "under_process"
      ? []
      : [
          {
            key: "status",
            header: "Status",
            cell: (row) => <RequestStatus status={row.status} />,
          },
        ]),
    ...(status === "rejected"
      ? [
          {
            key: "remarks",
            header: "Reason",
            className: "max-w-56 text-muted-foreground",
            cell: (row) => row.remarks || "—",
          },
        ]
      : []),
    ...(status === "under_process"
      ? [
          {
            key: "actions",
            header: "",
            className: "text-right",
            cell: (row) => (
              <div className="flex flex-col items-stretch justify-end gap-1.5 2xl:flex-row">
                <Button size="sm" variant="success" loading={busyId === row._id} onClick={() => approve(row)}>
                  <Check /> Approve
                </Button>
                <Button size="sm" variant="outline" disabled={busyId === row._id} onClick={() => setRejecting(row)}>
                  <X /> Reject
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div>
      <PageHeader title={config.title} description={config.description} />
      <Panel
        title={
          <Tabs value={status} onValueChange={setStatus}>
            <TabsList>
              {STATUSES.map(([value, label]) => (
                <TabsTrigger key={value} value={value}>
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        }
        actions={
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={config.searchHint} className="h-9 w-72 pl-9" />
          </div>
        }
      >
        <DataTable
          loading={list.isFetching}
          rows={list.rows}
          columns={columns}
          empty={status === "under_process" ? "Nothing waiting for review" : "No requests"}
          pager={list}
        />
      </Panel>

      <RejectDialog
        key={rejecting?._id}
        request={rejecting}
        kind={config.kind}
        onClose={() => setRejecting(null)}
        onReject={(reason) => settle(rejecting, "rejected", reason)}
      />

      <Dialog open={Boolean(preview)} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Payment proof</DialogTitle>
          </DialogHeader>
          {preview && (
            <a href={preview} target="_blank" rel="noreferrer">
              <img src={preview} alt="Payment proof" className="max-h-[70vh] w-full rounded-lg object-contain" />
            </a>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export const ProofButton = ({ path, onOpen }) =>
  path ? (
    <Button variant="ghost" size="sm" onClick={() => onOpen(assetUrl(path))}>
      <ImageIcon /> View
    </Button>
  ) : (
    <span className="text-muted-foreground">—</span>
  );
