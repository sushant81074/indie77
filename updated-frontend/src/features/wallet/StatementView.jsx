import { useState } from "react";
import { Ban } from "lucide-react";

import { userApi } from "@/api/user";
import { formatDateTime } from "@/lib/format";
import { usePagedQuery } from "@/lib/hooks/use-paged-query";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/ui/empty-state";
import { Pager } from "@/ui/pager";
import { LoadingOverlay } from "@/ui/spinner-overlay";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table";

const PAGE_SIZE = 20;
const KINDS = [
  ["all", "All"],
  ["bets", "Bets & wins"],
  ["voids", "Voided"],
  ["money", "Deposits & more"],
];
const rupees = (value) => `₹${Number(value ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const TypeBadge = ({ row }) => (
  <span
    className={cn(
      "inline-flex rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide",
      row.direction === "Credit" ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive",
    )}
  >
    {row.direction}
  </span>
);

// The entry in words (amount, what for, game, reference id), plus marks.
function Entry({ row }) {
  return (
    <div className="min-w-0 space-y-1">
      <p className="break-words text-sm leading-snug">{row.description}</p>
      <div className="flex flex-wrap items-center gap-1.5">
        {row.wallet === "bonus" && <span className="rounded border border-border px-1 text-[10px] uppercase text-muted-foreground">bonus wallet</span>}
        {row.voided && row.type !== "bet_void" && (
          <span className="inline-flex items-center gap-1 rounded bg-destructive/15 px-1.5 text-[10px] font-semibold uppercase text-destructive">
            <Ban className="size-3" /> voided
          </span>
        )}
      </div>
      {row.note && <p className="break-words text-xs leading-snug text-amber-200/90 saffron:text-[#8a5a00]">{row.note}</p>}
      {row.voided && row.type !== "bet_void" && !row.note && <p className="break-words text-xs text-muted-foreground">Voided: {row.voided.reason}</p>}
    </div>
  );
}

const Money = ({ row }) =>
  row.credit ? <span className="text-success">+{rupees(row.credit)}</span> : <span className="text-destructive">−{rupees(row.debit)}</span>;

/**
 * The player's statement: every wallet entry with its game, debit or credit,
 * the balance after it, and voided bets marked, with filters.
 */
export function StatementView() {
  const [kind, setKind] = useState("all");
  const [game, setGame] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const filters = { kind, ...(game ? { game } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}) };
  const resetKey = JSON.stringify(filters);
  const list = usePagedQuery({
    queryKey: ["wallet", "statement", resetKey],
    fetchPage: (page) => userApi.getStatement({ page, limit: PAGE_SIZE, ...filters }),
    select: (res, page) => ({ rows: res.rows, hasNext: page * PAGE_SIZE < res.total, hasPrev: page > 1, totals: res.totals, games: res.games }),
    resetKey,
  });
  const { totals, games = [] } = list.meta;
  const rows = list.rows;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex max-w-full gap-1 overflow-x-auto rounded-lg bg-secondary/60 p-1">
          {KINDS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setKind(value)}
              className={cn(
                "shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                kind === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <select
          value={game}
          onChange={(e) => setGame(e.target.value)}
          className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-sm sm:max-w-48 sm:flex-none"
          aria-label="Game"
        >
          <option value="">All games</option>
          {games.map((g) => (
            <option key={g.key} value={g.key}>
              {g.name}
            </option>
          ))}
        </select>
        <div className="flex w-full gap-2 sm:w-auto">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From" className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-sm sm:w-36" />
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-sm sm:w-36" />
        </div>
      </div>

      {totals && (
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-lg border border-border/60 bg-secondary/30 px-3 py-2">
            <p className="text-xs text-muted-foreground">Debits</p>
            <p className="font-semibold tabular-nums text-destructive">{rupees(totals.debit)}</p>
          </div>
          <div className="rounded-lg border border-border/60 bg-secondary/30 px-3 py-2">
            <p className="text-xs text-muted-foreground">Credits</p>
            <p className="font-semibold tabular-nums text-success">{rupees(totals.credit)}</p>
          </div>
        </div>
      )}

      <LoadingOverlay loading={list.isLoading}>
        {rows.length === 0 && !list.isLoading ? (
          <EmptyState title="Nothing here yet" description="Bets, wins, voids, deposits and withdrawals show up here." />
        ) : (
          <>
            {/* Phones to laptops (with the side menu): one card per entry. */}
            <ul className="divide-y divide-border/60 xl:hidden">
              {rows.map((row) => (
                <li key={row._id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0 space-y-1">
                    <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <TypeBadge row={row} />
                      {row.game_name ? <span className="font-semibold text-foreground">{row.game_name}</span> : null}
                      <span>{formatDateTime(row.time)}</span>
                    </p>
                    <Entry row={row} />
                  </div>
                  <div className="shrink-0 text-right text-sm tabular-nums">
                    <p className="font-semibold">
                      <Money row={row} />
                    </p>
                    <p className="text-xs text-muted-foreground">Bal {rupees(row.balance_after)}</p>
                  </div>
                </li>
              ))}
            </ul>
            {/* Wide screens: a statement table. */}
            <div className="hidden xl:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Game</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Details</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={row._id}>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(row.time)}</TableCell>
                      <TableCell className="whitespace-nowrap">{row.game_name || "—"}</TableCell>
                      <TableCell>
                        <TypeBadge row={row} />
                      </TableCell>
                      <TableCell className="min-w-[260px] max-w-[460px] whitespace-normal">
                        <Entry row={row} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right font-semibold tabular-nums">
                        <Money row={row} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{rupees(row.balance_after)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </LoadingOverlay>
      <Pager page={list.page} hasPrev={list.hasPrev} hasNext={list.hasNext} onChange={list.setPage} />
    </div>
  );
}
