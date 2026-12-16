import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Crown, Spade } from "lucide-react";
import { Navigate, useParams } from "react-router-dom";

import { tableAdminApi } from "@/api/admin";
import { useConfirm } from "@/app/confirm";
import { GameSettings } from "@/features/crash/GameSettings";
import { TABLE_GAMES, describeResult, mainVerdict, tableName } from "@/features/tables/games";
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
const MULTIPLIER = { win: null, push: 1, half: 0.5, lose: 0 };

// Re-renders a few times a second while `active` (for the countdown).
function useTicker(active) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!active) return undefined;
    const timer = setInterval(() => setTick((t) => t + 1), 250);
    return () => clearInterval(timer);
  }, [active]);
}

function LiveRound({ game, data }) {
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

  const mainBets = data.bets.filter((b) => b.group === "main");
  const stakeOf = (key) => data.stakes[key]?.amount ?? 0;
  const totalStaked = Object.values(data.stakes).reduce((s, v) => s + v.amount, 0);
  // What the main bets would pay for each main result.
  const scenarios = data.outcomes.map((outcome) => {
    const pays = mainBets.reduce((sum, bet) => {
      const verdict = mainVerdict(game, outcome.key, bet.key);
      const factor = verdict === "win" ? bet.odds : MULTIPLIER[verdict];
      return sum + stakeOf(bet.key) * factor;
    }, 0);
    return { ...outcome, pays };
  });
  const mainStaked = mainBets.reduce((s, b) => s + stakeOf(b.key), 0);

  const setResult = async (outcome) => {
    const label = data.outcomes.find((o) => o.key === outcome)?.label;
    const ok = await confirm({
      title: outcome ? `Make round ${round.round_no} ${label}?` : "Back to a random result?",
      description: outcome
        ? "The cards dealt when betting closes will give this result. Side bets settle on those cards as usual."
        : "The round will be dealt at random.",
      confirmLabel: outcome ? "Set result" : "Make random",
    });
    if (!ok) return;
    setBusy(outcome ?? "random");
    try {
      const res = await tableAdminApi.setResult(game, outcome);
      if (res.status) {
        notifySuccess(res.message);
        queryClient.invalidateQueries({ queryKey: ["table-admin"] });
      }
    } catch {
      // Shown by the API client.
    } finally {
      setBusy(null);
    }
  };

  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <Spade className="size-4 text-primary" /> Round {round?.round_no ?? "—"}
          <Badge variant={open ? "success" : "outline"}>{open ? "Taking bets" : betting ? "Closing" : round?.status === "closed" ? "Closed" : "Dealt"}</Badge>
          {!data.enabled && <Badge variant="destructive">Closed</Badge>}
          {round?.forced_outcome && <Badge>Set: {data.outcomes.find((o) => o.key === round.forced_outcome)?.label}</Badge>}
        </span>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1fr]">
        <div className="space-y-4">
          <dl className="grid grid-cols-3 gap-4">
            <div>
              <dt className="text-xs text-muted-foreground">{betting ? "Bets close in" : "Result"}</dt>
              <dd className="font-display text-3xl font-semibold tabular-nums">
                {betting ? `${left.toFixed(1)}s` : (data.outcomes.find((o) => o.key === round?.result?.winner)?.label ?? "—")}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Staked</dt>
              <dd className="text-lg font-semibold tabular-nums">{formatINR(totalStaked)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Players</dt>
              <dd className="text-lg font-semibold tabular-nums">{Math.max(0, ...Object.values(data.stakes).map((v) => v.players))}</dd>
            </div>
          </dl>
          {!betting && round?.result && <p className="rounded-lg bg-secondary/50 px-3 py-2 text-xs">{describeResult(game, round.result)}</p>}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Main bets: what each result would pay</p>
            {scenarios.map((s) => (
              <div key={s.key} className="flex items-center justify-between rounded-md bg-secondary/40 px-3 py-1.5 text-sm">
                <span className="font-medium">{s.label}</span>
                <span className="tabular-nums">
                  pays {formatINR(s.pays)} ·{" "}
                  <span className={mainStaked - s.pays >= 0 ? "text-success" : "text-destructive"}>house {formatINR(mainStaked - s.pays)}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-3 rounded-xl border bg-secondary/30 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Crown className="size-4 text-primary" /> {data.outcomes.length ? <>Set this round&apos;s result</> : "Dealt from a real shoe"}
          </p>
          <p className="text-xs text-muted-foreground">
            {data.outcomes.length
              ? "Until bets close. The cards are dealt to give the result you pick; leave it and the deal is random."
              : "Every coup comes off one 8-deck shoe in order, so results can't be set. Payouts are fixed: Player 1:1, Banker 0.95:1, Tie 8:1, pairs 11:1 (the RTP setting doesn't change them)."}
          </p>
          <div className="flex flex-wrap gap-2">
            {data.outcomes.map((outcome) => (
              <Button
                key={outcome.key}
                variant={round?.forced_outcome === outcome.key ? "default" : "outline"}
                disabled={!open}
                loading={busy === outcome.key}
                onClick={() => setResult(outcome.key)}
              >
                {outcome.label}
              </Button>
            ))}
            {round?.forced_outcome && (
              <Button variant="ghost" disabled={!open} loading={busy === "random"} onClick={() => setResult(null)}>
                Random
              </Button>
            )}
          </div>
          <div className="space-y-1 border-t pt-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Stakes this round</p>
            <div className="grid max-h-56 grid-cols-2 gap-x-4 gap-y-1 overflow-y-auto text-xs scrollbar-thin">
              {data.bets.map((bet) => (
                <div key={bet.key} className={cn("flex justify-between", stakeOf(bet.key) ? "text-foreground" : "text-muted-foreground")}>
                  <span className="truncate">
                    {bet.label} <span className="text-muted-foreground">{floor2(bet.odds).toFixed(2)}x</span>
                  </span>
                  <span className="tabular-nums">{stakeOf(bet.key) ? formatINR(stakeOf(bet.key)) : "—"}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Panel>
  );
}

function RoundBets({ game, bets, roundNo, onClose }) {
  const { data = [], isFetching } = useQuery({
    queryKey: ["table-admin", game, "bets", roundNo],
    queryFn: () => tableAdminApi.roundBets(game, roundNo),
    select: (res) => res.data ?? [],
    enabled: roundNo != null,
  });
  const label = (key) => bets.find((b) => b.key === key)?.label ?? key;
  return (
    <Dialog open={roundNo != null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Bets on round {roundNo}</DialogTitle>
          <DialogDescription>Every stake with how it settled.</DialogDescription>
        </DialogHeader>
        <DataTable
          loading={isFetching}
          rows={data}
          empty="No bets on this round"
          columns={[
            { key: "player", header: "Player", cell: (row) => <PlayerCell name={row.user?.name} mobile={row.user?.mobile} /> },
            { key: "bet", header: "Bet", cell: (row) => label(row.key) },
            { key: "amount", header: "Stake", className: "text-right tabular-nums", cell: (row) => formatINR(row.amount) },
            { key: "odds", header: "Odds", className: "tabular-nums", cell: (row) => `${floor2(row.odds).toFixed(2)}x` },
            {
              key: "status",
              header: "Result",
              cell: (row) => <Badge variant={row.status === "won" ? "success" : row.status === "lost" ? "outline" : "default"}>{row.status}</Badge>,
            },
            { key: "payout", header: "Paid", className: "text-right tabular-nums", cell: (row) => (row.payout ? formatINR(row.payout) : "—") },
          ]}
        />
      </DialogContent>
    </Dialog>
  );
}

function TableGame({ game }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(null);
  const { data: overview = [] } = useQuery({
    queryKey: ["table-admin", "overview"],
    queryFn: tableAdminApi.overview,
    select: (res) => res.data ?? [],
    refetchInterval: 1000,
  });
  const data = overview.find((row) => row.key === game);
  const rounds = usePagedQuery({
    queryKey: ["table-admin", game, "rounds"],
    fetchPage: (page) => tableAdminApi.rounds(game, { page, limit: PAGE_SIZE }),
    select: (res, page) => ({ rows: res.data, hasNext: page < res.totalPages, hasPrev: page > 1 }),
    refetchInterval: 5000,
  });

  const saveSettings = async (body) => {
    try {
      const res = await tableAdminApi.updateConfig(game, body);
      if (res.status) {
        notifySuccess(res.message);
        queryClient.invalidateQueries({ queryKey: ["table-admin", "overview"] });
      }
    } catch {
      // Shown by the API client.
    }
  };

  const totals = data?.totals;
  const outcomeLabel = (key) => data?.outcomes.find((o) => o.key === key)?.label ?? key;
  return (
    <div className="space-y-4">
      <PageHeader
        title={tableName(game)}
        description="A shared table: everyone bets on the same round. Watch the stakes, set the result, and see every round."
      />
      <GameSwitchBar gameKey={game} />
      {data ? <LiveRound game={game} data={data} /> : <Panel>Loading…</Panel>}
      <div className="grid gap-3 sm:grid-cols-4">
        <StatCard label="Rounds" value={(totals?.rounds ?? 0).toLocaleString("en-IN")} />
        <StatCard label="Staked" value={formatINR(totals?.staked)} />
        <StatCard label="Paid out" value={formatINR(totals?.paid)} />
        <StatCard
          label="Actual return"
          value={totals?.rtp == null ? "—" : `${(totals.rtp * 100).toFixed(2)}%`}
          hint={data ? `Target ${(data.rtp * 100).toFixed(1)}%. Set results change it.` : undefined}
        />
      </div>
      <Panel title="Settings" description="Every bet's odds are worked out from this return to player.">
        {data && (
          <GameSettings
            key={`${game}-${data.rtp}-${data.min_bet}-${data.max_bet}-${data.max_win}-${data.enabled}-${data.betting_seconds}`}
            config={data}
            onSave={saveSettings}
            extra={[["betting_seconds", "Betting time (seconds)", "How long each round takes bets (5-120)."]]}
          />
        )}
      </Panel>
      <Panel title="Rounds" description="Newest first. Open a round to see its bets.">
        <DataTable
          loading={rounds.isFetching}
          rows={rounds.rows}
          pager={rounds}
          onRowClick={(row) => setOpen(row.round_no)}
          empty="No rounds yet"
          columns={[
            { key: "round", header: "Round", className: "font-mono text-xs", cell: (row) => row.round_no },
            {
              key: "time",
              header: "Dealt",
              className: "whitespace-nowrap text-muted-foreground",
              cell: (row) => formatDateTime(row.settled_at ?? row.createdAt),
            },
            {
              key: "winner",
              header: "Result",
              cell: (row) => (
                <span className="font-semibold">
                  {row.status === "closed" ? <Badge variant="destructive">Closed · refunded</Badge> : outcomeLabel(row.result?.winner)}{" "}
                  {row.forced_outcome && row.status !== "closed" && <Badge variant="outline">set</Badge>}
                </span>
              ),
            },
            {
              key: "cards",
              header: "Cards",
              className: "max-w-[340px] truncate text-xs text-muted-foreground",
              cell: (row) => describeResult(game, row.result),
            },
            { key: "bets", header: "Bets", className: "tabular-nums", cell: (row) => row.bets },
            { key: "staked", header: "Staked", className: "text-right tabular-nums", cell: (row) => formatINR(row.staked) },
            { key: "paid", header: "Paid", className: "text-right tabular-nums", cell: (row) => formatINR(row.paid) },
            {
              key: "house",
              header: "House",
              className: "text-right tabular-nums",
              cell: (row) => <span className={row.staked - row.paid >= 0 ? "text-success" : "text-destructive"}>{formatINR(row.staked - row.paid)}</span>,
            },
          ]}
        />
      </Panel>
      <RoundBets game={game} bets={data?.bets ?? []} roundNo={open} onClose={() => setOpen(null)} />
    </div>
  );
}

export default function TableGamePage() {
  const { game } = useParams();
  if (!TABLE_GAMES.some((g) => g.key === game)) return <Navigate to="/" replace />;
  return <TableGame key={game} game={game} />;
}
