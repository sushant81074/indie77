import { roundApi } from "@/api/admin";
import { optionLabel } from "@/config/round-games";
import { formatDateTime } from "@/lib/format";
import { usePagedQuery } from "@/lib/hooks/use-paged-query";
import { formatINR } from "@/lib/utils";
import { PlayerCell } from "@/shared/cells";
import { DataTable } from "@/shared/data-table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";

const PAGE_SIZE = 15;

// Every bet on one finished round.
export function RoundBetsDialog({ game, round, onClose }) {
  const api = roundApi(game.prefix);
  const list = usePagedQuery({
    queryKey: ["round-bets", game.id, round?._id],
    fetchPage: (page) => api.bets({ roomId: round._id, page, limit: PAGE_SIZE }),
    select: (res, page) => ({
      rows: res.data,
      hasNext: page < (res.pagination?.totalPages ?? 0),
      hasPrev: page > 1,
    }),
    enabled: Boolean(round),
    resetKey: round?._id,
  });

  return (
    <Dialog open={Boolean(round)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Bets on round {round?.room_period ?? round?.room_id}</DialogTitle>
          <DialogDescription>{formatDateTime(round?.room_start_time)}</DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto scrollbar-thin">
          <DataTable
            loading={list.isFetching}
            rows={list.rows}
            pager={list}
            empty="No bets on this round"
            columns={[
              {
                key: "player",
                header: "Player",
                cell: (row) => {
                  const user = Array.isArray(row.UserDetails) ? row.UserDetails[0] : row.UserDetails;
                  return <PlayerCell name={user?.name} mobile={user?.mobile} />;
                },
              },
              {
                key: "pick",
                header: "Pick",
                cell: (row) => {
                  const option = Array.isArray(row.optionDetails) ? row.optionDetails[0] : null;
                  if (option) return <span className="capitalize">{optionLabel(game, option)}</span>;
                  return Array.isArray(row.choose_option_id) ? row.choose_option_id.join(", ") : row.choose_option_id;
                },
              },
              {
                key: "stake",
                header: "Stake",
                className: "text-right tabular-nums",
                cell: (row) => formatINR(row.bet_amount),
              },
              {
                key: "won",
                header: "Won",
                className: "text-right tabular-nums",
                cell: (row) => (row.winning_amt > 0 ? <span className="text-success">+{formatINR(row.winning_amt)}</span> : "—"),
              },
            ]}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
