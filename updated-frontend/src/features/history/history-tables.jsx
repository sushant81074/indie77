import { useState } from "react";

import { aviatorApi, andarBaharApi, dragonTigerApi, fiveDApi, k3Api, winGoApi } from "@/api/games";
import dragonImage from "@assets/games/dragon-tiger/dragon.png";
import tigerImage from "@assets/games/dragon-tiger/tiger.png";
import { describeFiveDBet } from "@/features/games/five-d/constants";
import { describeK3Bet, diceImages, rollSummary } from "@/features/games/k3/constants";
import { WIN_GO_ROOMS, getWinGoOption, hasColourChip } from "@/features/games/win-go/constants";
import { formatAmount, formatDate, formatDateTime } from "@/lib/format";
import { usePagedQuery } from "@/lib/hooks/use-paged-query";
import { StatementView } from "@/features/wallet/StatementView";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/ui/empty-state";
import { Pager } from "@/ui/pager";
import { LoadingOverlay } from "@/ui/spinner-overlay";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table";

const PAGE_SIZE = 10;
const DRAGON_TIGER_RESULTS = { 1: "Dragon", 2: "Tiger", 3: "Tie" };
const ANDAR_BAHAR_RESULTS = { 1: "Andar", 2: "Bahar" };

// Pagination shapes differ per endpoint; these map each to { rows, hasNext, hasPrev }.
const nestedPrevNext = (res) => ({ rows: res.data?.data, hasNext: res.data?.nextPage, hasPrev: res.data?.prevPage });
const topLevelPrevNext = (key) => (res) => ({ rows: key(res), hasNext: res.nextPage, hasPrev: res.prevPage });
const totalPages = (res, page) => ({
  rows: res.data?.data,
  hasNext: page < res.data?.pagination?.totalPages,
  hasPrev: page > 1,
});

// Payout of one bet: the amount won, "Lost", or "Pending" until the round settles.
function Outcome({ won, settled }) {
  if (Number(won) > 0) return <span className="font-semibold text-success">+{formatAmount(won)}</span>;
  return settled ? <span className="text-muted-foreground">Lost</span> : <span className="text-muted-foreground">Pending</span>;
}

function HistoryTable({ query, columns, renderRow }) {
  const { rows, page, setPage, hasNext, hasPrev, isFetching } = query;
  return (
    <div className="space-y-3">
      <LoadingOverlay loading={isFetching} className="min-h-40">
        {rows.length === 0 && !isFetching ? (
          <EmptyState />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((column) => (
                  <TableHead key={column}>{column}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>{rows.map(renderRow)}</TableBody>
          </Table>
        )}
      </LoadingOverlay>
      {rows.length > 0 && <Pager page={page} hasNext={hasNext} hasPrev={hasPrev} onChange={setPage} />}
    </div>
  );
}

function WinGoHistory() {
  const [room, setRoom] = useState(WIN_GO_ROOMS[0].type);
  const query = usePagedQuery({
    queryKey: ["history", "win-go", room],
    fetchPage: (page) => winGoApi.getMyBets({ limit: PAGE_SIZE, page, type: room }),
    select: nestedPrevNext,
    resetKey: room,
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {WIN_GO_ROOMS.map(({ type, label }) => (
          <button
            key={type}
            type="button"
            onClick={() => setRoom(type)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
              room === type ? "border-primary bg-primary/15 text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            Win Go {label}
          </button>
        ))}
      </div>
      <HistoryTable
        query={query}
        columns={["Period", "Your bet", "Amount", "Result", "Won"]}
        renderRow={(row, index) => {
          const option = getWinGoOption(row.option?.id);
          const result = row.room?.winner_option ? getWinGoOption(row.room.winner_option) : null;
          return (
            <TableRow key={row._id ?? index}>
              <TableCell className="font-mono text-xs">{row.room?.room_period ?? row.room?.room_id}</TableCell>
              <TableCell>
                <span className="flex items-center gap-2">
                  {hasColourChip(row.option?.id) && option && <img src={option.image} alt="" className="size-7 object-contain" />}
                  {option?.name}
                </span>
              </TableCell>
              <TableCell className="tabular-nums">{formatAmount(row.bet_amount)}</TableCell>
              <TableCell>{result?.name ?? "—"}</TableCell>
              <TableCell className="tabular-nums">
                <Outcome won={row.winning_amt} settled={Boolean(row.room?.winner_option)} />
              </TableCell>
            </TableRow>
          );
        }}
      />
    </div>
  );
}

function AviatorHistory() {
  const query = usePagedQuery({
    queryKey: ["history", "aviator"],
    fetchPage: (page) => aviatorApi.getLatestBets({ page, limit: PAGE_SIZE }),
    select: topLevelPrevNext((res) => res.bets),
  });
  return (
    <HistoryTable
      query={query}
      columns={["Time", "Round", "Bet", "Cashed out at", "Won"]}
      renderRow={(row, index) => (
        <TableRow key={row._id ?? index}>
          <TableCell>{formatDateTime(row.createdAt)}</TableCell>
          <TableCell className="font-mono text-xs">{row.gameId}</TableCell>
          <TableCell className="tabular-nums">{formatAmount(row.bettingAmount)}</TableCell>
          <TableCell>
            {row.cahsoutBeforeFlewAway ? (
              <span className="rounded-full bg-black px-2 py-0.5 text-xs text-sky-400">{row.multiplyNumber}x</span>
            ) : (
              "—"
            )}
          </TableCell>
          <TableCell className="tabular-nums">
            {row.cahsoutBeforeFlewAway ? (
              <span className="font-semibold text-success">+{formatAmount(row.winingAmount)}</span>
            ) : (
              <span className="text-muted-foreground">Flew away</span>
            )}
          </TableCell>
        </TableRow>
      )}
    />
  );
}

function K3History() {
  const query = usePagedQuery({
    queryKey: ["history", "k3"],
    fetchPage: (page) => k3Api.getMyBets({ page, limit: PAGE_SIZE }),
    // This endpoint returns the bets as `data` with pagination alongside.
    select: (res, page) => ({ rows: res.data, hasNext: res.pagination?.hasNextPage, hasPrev: page > 1 }),
  });
  return (
    <HistoryTable
      query={query}
      columns={["Period", "Your bet", "Amount", "Sum", "Results", "Won"]}
      renderRow={(row, index) => (
        <TableRow key={row._id ?? index}>
          <TableCell className="font-mono text-xs">{row.room?.room_period ?? row.room?.room_id}</TableCell>
          <TableCell>{describeK3Bet(row.option, row.select_format)}</TableCell>
          <TableCell className="tabular-nums">{formatAmount(row.bet_amount)}</TableCell>
          <TableCell>
            {rollSummary(row.room?.outcome) && (
              <span className="flex gap-3">
                <span className="font-semibold tabular-nums">{rollSummary(row.room.outcome).sum}</span>
                <span>{rollSummary(row.room.outcome).size}</span>
                <span>{rollSummary(row.room.outcome).parity}</span>
              </span>
            )}
          </TableCell>
          <TableCell>
            <span className="flex gap-1.5">
              {row.room?.outcome?.map((face, i) => (
                <img key={i} src={diceImages[face]} alt={`Dice ${face}`} className="size-6" />
              ))}
            </span>
          </TableCell>
          <TableCell className="tabular-nums">
            <Outcome won={row.winning_amt} settled={row.room?.winner_option?.length > 0} />
          </TableCell>
        </TableRow>
      )}
    />
  );
}

function FiveDHistory() {
  const query = usePagedQuery({
    queryKey: ["history", "5d"],
    fetchPage: (page) => fiveDApi.getMyBets({ limit: PAGE_SIZE, page }),
    select: totalPages,
  });
  return (
    <HistoryTable
      query={query}
      columns={["Period", "Your bet", "Amount", "Result", "Won"]}
      renderRow={(row, index) => (
        <TableRow key={row._id ?? index}>
          <TableCell className="font-mono text-xs">{row.room?.room_period ?? row.room?.room_id}</TableCell>
          <TableCell>
            <span className="capitalize">{describeFiveDBet(row.option)}</span>
          </TableCell>
          <TableCell className="tabular-nums">{formatAmount(row.bet_amount)}</TableCell>
          <TableCell className="font-mono tracking-widest">{row.room?.outcome?.length ? row.room.outcome.join("") : "—"}</TableCell>
          <TableCell className="tabular-nums">
            <Outcome won={row.winning_amt} settled={row.room?.winner_option?.length > 0} />
          </TableCell>
        </TableRow>
      )}
    />
  );
}

function DragonTigerHistory() {
  const query = usePagedQuery({
    queryKey: ["history", "dragon-tiger"],
    fetchPage: (page) => dragonTigerApi.getMyBets({ limit: PAGE_SIZE, page }),
    select: nestedPrevNext,
  });
  return (
    <HistoryTable
      query={query}
      columns={["Date", "Period", "Your bet", "Amount", "Result", "Won"]}
      renderRow={(row, index) => {
        const name = row.option?.option_name;
        const image = name === "Tiger" ? tigerImage : name === "Dragon" ? dragonImage : null;
        return (
          <TableRow key={row._id ?? index}>
            <TableCell>{formatDate(row.createdAt)}</TableCell>
            <TableCell className="font-mono text-xs">{row.room?.room_id}</TableCell>
            <TableCell>
              <span className="flex items-center gap-2">
                {image ? <img src={image} alt="" className="size-8 rounded-full object-contain" /> : <span className="size-8" />}
                {name}
              </span>
            </TableCell>
            <TableCell className="tabular-nums">{formatAmount(row.bet_amount)}</TableCell>
            <TableCell>{DRAGON_TIGER_RESULTS[row.room?.winner_option] ?? "—"}</TableCell>
            <TableCell className="tabular-nums">
              <Outcome won={row.winning_amt} settled={row.room?.winner_option > 0} />
            </TableCell>
          </TableRow>
        );
      }}
    />
  );
}

function AndarBaharHistory() {
  const query = usePagedQuery({
    queryKey: ["history", "andar-bahar"],
    fetchPage: (page) => andarBaharApi.getMyBets({ limit: PAGE_SIZE, page }),
    select: nestedPrevNext,
  });
  return (
    <HistoryTable
      query={query}
      columns={["Date", "Period", "Your bet", "Amount", "Result", "Won"]}
      renderRow={(row, index) => (
        <TableRow key={row._id ?? index}>
          <TableCell>{formatDate(row.createdAt)}</TableCell>
          <TableCell className="font-mono text-xs">{row.room?.room_id}</TableCell>
          <TableCell>{row.option?.option_name}</TableCell>
          <TableCell className="tabular-nums">{formatAmount(row.bet_amount)}</TableCell>
          <TableCell>{ANDAR_BAHAR_RESULTS[row.room?.winner_option] ?? "—"}</TableCell>
          <TableCell className="tabular-nums">
            <Outcome won={row.winning_amt} settled={row.room?.winner_option > 0} />
          </TableCell>
        </TableRow>
      )}
    />
  );
}

export const historyGames = [
  // Every game's bets, wins and voids in one statement.
  { id: "statement", label: "All games (statement)", Component: StatementView },
  { id: "win-go", label: "Win Go", Component: WinGoHistory },
  { id: "aviator", label: "Aviator", Component: AviatorHistory },
  { id: "k3", label: "K3", Component: K3History },
  { id: "5d", label: "5D", Component: FiveDHistory },
  { id: "dragon-tiger", label: "Dragon Tiger", Component: DragonTigerHistory },
  { id: "andar-bahar", label: "Andar Bahar", Component: AndarBaharHistory },
];
