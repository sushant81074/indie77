import { playersApi } from "@/api/admin";
import { formatDateTime } from "@/lib/format";
import { usePagedQuery } from "@/lib/hooks/use-paged-query";
import { DataTable } from "@/shared/data-table";
import { Panel } from "@/shared/page";
import { Badge } from "@/ui/badge";

const PAGE_SIZE = 15;
const ACTIONS = {
  ban: { label: "Banned", variant: "destructive" },
  unban: { label: "Ban lifted", variant: "success" },
  expired: { label: "Ban ran out", variant: "secondary" },
};

// Every ban and unban of the player (the audit trail; entries are never edited).
export function BanHistoryTab({ playerId }) {
  const list = usePagedQuery({
    queryKey: ["player", playerId, "bans"],
    fetchPage: (page) => playersApi.bans(playerId, { page, limit: PAGE_SIZE }),
    select: (res, page) => ({ rows: res.data, hasNext: page * PAGE_SIZE < res.total, hasPrev: page > 1 }),
  });
  return (
    <Panel title="Ban history">
      <DataTable
        loading={list.isFetching}
        rows={list.rows}
        pager={list}
        empty="Never banned"
        columns={[
          { key: "time", header: "Time", className: "whitespace-nowrap text-muted-foreground", cell: (row) => formatDateTime(row.createdAt) },
          {
            key: "action",
            header: "Action",
            cell: (row) => <Badge variant={ACTIONS[row.action]?.variant ?? "secondary"}>{ACTIONS[row.action]?.label ?? row.action}</Badge>,
          },
          { key: "reason", header: "Reason", className: "min-w-48 max-w-xs whitespace-normal break-words", cell: (row) => row.reason || "—" },
          {
            key: "until",
            header: "Until",
            className: "whitespace-nowrap",
            cell: (row) => (row.action === "ban" ? (row.until ? formatDateTime(row.until) : "Permanent") : "—"),
          },
          { key: "by", header: "By", className: "text-muted-foreground", cell: (row) => row.admin?.name ?? (row.action === "expired" ? "System" : "—") },
          { key: "ip", header: "Admin IP", className: "font-mono text-xs text-muted-foreground", cell: (row) => row.ip || "—" },
          {
            key: "kicked",
            header: "Kicked",
            className: "text-right tabular-nums",
            cell: (row) => (row.action === "ban" ? row.kicked : "—"),
          },
        ]}
      />
    </Panel>
  );
}
