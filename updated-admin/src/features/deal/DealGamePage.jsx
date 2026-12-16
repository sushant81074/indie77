import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Briefcase, Crown } from "lucide-react";

import { dealAdminApi } from "@/api/admin";
import { useConfirm } from "@/app/confirm";
import { GameSettings } from "@/features/crash/GameSettings";
import { formatDateTime } from "@/lib/format";
import { usePagedQuery } from "@/lib/hooks/use-paged-query";
import { notifySuccess } from "@/lib/notify";
import { cn, formatINR } from "@/lib/utils";
import { PlayerCell } from "@/shared/cells";
import { DataTable } from "@/shared/data-table";
import { PageHeader, Panel, StatCard } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { GameSwitchBar } from "@/features/switches/game-switch";

const PAGE_SIZE = 15;
const floor2 = (value) => Math.floor(value * 100 + 1e-9) / 100;
const fx = (value) => `${floor2(value).toFixed(2)}x`;

// Re-renders a few times a second while `active` (for the countdown).
function useTicker(active) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!active) return undefined;
    const timer = setInterval(() => setTick((t) => t + 1), 250);
    return () => clearInterval(timer);
  }, [active]);
}

function LiveRound({ data }) {
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(null);
  const offset = useRef(0);
  offset.current = data.serverTime - Date.now();
  const round = data.round;
  const betting = round?.status === "betting";
  useTicker(Boolean(round));
  const now = Date.now() + offset.current;
  const left = betting ? Math.max(0, (new Date(round.betting_ends_at).getTime() - now) / 1000) : 0;
  const open = betting && left > 0.3;
  const staked = data.table?.amount ?? 0;
  const rtp = data.rtp;

  const setResult = async (value) => {
    const ok = await confirm({
      title: value != null ? `Put ${fx(value * rtp)} in round ${round.round_no}'s table case?` : "Back to a random table case?",
      description:
        value != null
          ? "Players who keep to the end get this; the other cases are shuffled at random, and the banker's offers follow the cases as they open."
          : "The table case will be picked at random.",
      confirmLabel: value != null ? "Set value" : "Make random",
    });
    if (!ok) return;
    setBusy(value ?? "random");
    try {
      const res = await dealAdminApi.setResult(value);
      if (res.status) {
        notifySuccess(res.message);
        queryClient.invalidateQueries({ queryKey: ["deal-admin"] });
      }
    } catch {
      // Shown by the API client.
    } finally {
      setBusy(null);
    }
  };

  const opened = new Set((round?.opened ?? []).map((o) => o.case));
  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <Briefcase className="size-4 text-primary" /> Round {round?.round_no ?? "—"}
          <Badge variant={open ? "success" : "outline"}>
            {open ? "Taking bets" : betting ? "Closing" : round?.status === "playing" ? "Cases opening" : "Settled"}
          </Badge>
          {!data.enabled && <Badge variant="destructive">Closed</Badge>}
          {round?.forced_value != null && <Badge>Set: {fx(round.forced_value * rtp)}</Badge>}
        </span>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1fr]">
        <div className="space-y-4">
          <dl className="grid grid-cols-3 gap-4">
            <div>
              <dt className="text-xs text-muted-foreground">{betting ? "Bets close in" : "Table case"}</dt>
              <dd className="font-display text-3xl font-semibold tabular-nums">
                {betting ? `${left.toFixed(1)}s` : round?.values ? `#${round.featured + 1} · ${fx(round.values[round.featured] * rtp)}` : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Staked</dt>
              <dd className="text-lg font-semibold tabular-nums">{formatINR(staked)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Players · dealt</dt>
              <dd className="text-lg font-semibold tabular-nums">
                {data.table?.players ?? 0} · {data.table?.dealt ?? 0}
              </dd>
            </div>
          </dl>
          {round?.values && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Cases (admin view)</p>
              <div className="grid grid-cols-6 gap-1.5">
                {round.values.map((value, i) => (
                  <div
                    key={i}
                    className={cn(
                      "rounded-md border px-1 py-1 text-center text-xs",
                      i === round.featured
                        ? "border-primary bg-primary/15 font-semibold"
                        : opened.has(i + 1)
                          ? "bg-secondary/30 text-muted-foreground line-through"
                          : "bg-secondary/50",
                    )}
                  >
                    <p className="text-[10px] text-muted-foreground">#{i + 1}</p>
                    <p className="tabular-nums">{fx(value * rtp)}</p>
                  </div>
                ))}
              </div>
              {round.offer && (
                <p className="text-xs">
                  Offer {round.offer.stage + 1} running: <span className="font-semibold">{fx(round.offer.value)}</span>
                </p>
              )}
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            If everyone keeps to the end, the house pays {formatINR(staked)} × the table case. Offers always equal the average of the closed cases.
          </p>
        </div>
        <div className="space-y-3 rounded-xl border bg-secondary/30 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Crown className="size-4 text-primary" /> Set this round&apos;s table case
          </p>
          <p className="text-xs text-muted-foreground">Until bets close. Pick the value the table case holds (after RTP); leave it and it&apos;s random.</p>
          <div className="grid grid-cols-4 gap-2">
            {data.base_cases.map((value) => (
              <Button
                key={value}
                size="sm"
                variant={round?.forced_value === value ? "default" : "outline"}
                disabled={!open}
                loading={busy === value}
                onClick={() => setResult(value)}
              >
                {fx(value * rtp)}
              </Button>
            ))}
          </div>
          {round?.forced_value != null && (
            <Button variant="ghost" disabled={!open} loading={busy === "random"} onClick={() => setResult(null)}>
              Random
            </Button>
          )}
        </div>
      </div>
    </Panel>
  );
}

function RoundBets({ roundNo, onClose }) {
  const { data: rows = [], isFetching } = useQuery({
    queryKey: ["deal-admin", "round-bets", roundNo],
    queryFn: () => dealAdminApi.roundBets(roundNo),
    select: (res) => res.data,
    enabled: roundNo != null,
  });
  return (
    <Dialog open={roundNo != null} onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Round {roundNo}</DialogTitle>
          <DialogDescription>Every bet and how it ended.</DialogDescription>
        </DialogHeader>
        <DataTable
          loading={isFetching}
          rows={rows}
          empty="No bets"
          columns={[
            { key: "player", header: "Player", cell: (row) => <PlayerCell name={row.user?.name} mobile={row.user?.mobile} /> },
            { key: "amount", header: "Bet", className: "text-right tabular-nums", cell: (row) => formatINR(row.amount) },
            {
              key: "how",
              header: "Ended",
              cell: (row) =>
                row.status === "dealt" ? `Deal at offer ${row.deal_stage + 1} (${fx(row.deal_offer)})` : row.status === "settled" ? "Kept" : row.status,
            },
            { key: "paid", header: "Paid", className: "text-right tabular-nums", cell: (row) => formatINR(row.payout) },
          ]}
        />
      </DialogContent>
    </Dialog>
  );
}

export default function DealGamePage() {
  const queryClient = useQueryClient();
  const [openRound, setOpenRound] = useState(null);
  const { data } = useQuery({ queryKey: ["deal-admin", "overview"], queryFn: dealAdminApi.overview, select: (res) => res.data, refetchInterval: 1500 });
  const rounds = usePagedQuery({
    queryKey: ["deal-admin", "rounds"],
    fetchPage: (page) => dealAdminApi.rounds({ page, limit: PAGE_SIZE }),
    select: (res, page) => ({ rows: res.data, hasNext: page < res.totalPages, hasPrev: page > 1 }),
    refetchInterval: 10_000,
  });
  const totals = data?.totals;

  const save = async (body) => {
    try {
      const res = await dealAdminApi.updateConfig(body);
      if (res.status) {
        notifySuccess(res.message);
        queryClient.invalidateQueries({ queryKey: ["deal-admin"] });
      }
    } catch {
      // Shown by the API client.
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Banker's Deal" description="The shared briefcase table: the live round, its table case, settings and every round." />
      <GameSwitchBar gameKey="bankersdeal" />
      {data ? <LiveRound data={data} /> : <Panel>Loading…</Panel>}
      <div className="grid gap-3 sm:grid-cols-4">
        <StatCard label="Rounds" value={(totals?.rounds ?? 0).toLocaleString("en-IN")} />
        <StatCard label="Staked" value={formatINR(totals?.staked)} />
        <StatCard label="Paid out" value={formatINR(totals?.paid)} />
        <StatCard
          label="Actual return"
          value={totals?.rtp == null ? "—" : `${(totals.rtp * 100).toFixed(2)}%`}
          hint={data ? `Target ${(data.rtp * 100).toFixed(1)}%. Small samples swing.` : undefined}
        />
      </div>
      <Panel title="Settings" description="The case values and the banker's offers scale with this return to player.">
        {data && (
          <GameSettings
            key={`${data.rtp}-${data.min_bet}-${data.max_bet}-${data.max_win}-${data.betting_seconds}-${data.enabled}`}
            config={data}
            onSave={save}
            extra={[["betting_seconds", "Betting time (seconds)", "How long each round takes bets (5-120)."]]}
          />
        )}
      </Panel>
      <Panel title="Rounds" description="Newest first. Open a round to see its bets.">
        <DataTable
          loading={rounds.isFetching}
          rows={rounds.rows}
          pager={rounds}
          empty="No rounds yet"
          onRowClick={(row) => setOpenRound(row.round_no)}
          columns={[
            { key: "round", header: "Round", cell: (row) => `#${row.round_no}` },
            {
              key: "case",
              header: "Table case",
              cell: (row) => (row.values ? `#${row.featured + 1} · ${(row.values[row.featured] ?? 0).toFixed(2)}x before RTP` : "—"),
            },
            { key: "set", header: "", cell: (row) => (row.forced_value != null ? <Badge variant="outline">Set</Badge> : null) },
            { key: "bets", header: "Bets", className: "text-right tabular-nums", cell: (row) => row.bets },
            { key: "staked", header: "Staked", className: "text-right tabular-nums", cell: (row) => formatINR(row.staked) },
            { key: "paid", header: "Paid", className: "text-right tabular-nums", cell: (row) => formatINR(row.paid) },
            {
              key: "time",
              header: "Time",
              className: "whitespace-nowrap text-muted-foreground",
              cell: (row) => formatDateTime(row.settled_at ?? row.createdAt),
            },
          ]}
        />
      </Panel>
      <RoundBets roundNo={openRound} onClose={() => setOpenRound(null)} />
    </div>
  );
}
